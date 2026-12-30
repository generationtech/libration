/*
 * Libration
 * Copyright (C) 2026 Ken McDonald
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 */

import { longitudeDegFromMapX } from "../../core/equirectangularProjection";
import {
  IDENTITY_SCENE_CAMERA,
  sceneDestRectsFromIdentityWorldWrapped,
  type SceneCamera,
} from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import type { CloudParticipationPresentationMode } from "../../core/cloudParticipationPolicy";
import type { EmissiveNightLightsPresentationMode } from "../../core/emissiveNightLightsPolicy";
import type { MoonlightPolicy } from "../../core/moonlightPolicy";
import {
  DEFAULT_CLOUD_PARTICIPATION_PRESENTATION_INTENSITY,
} from "../../core/cloudParticipationPresentationDefaults";
import {
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT,
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY,
} from "../../core/emissiveNightLightsPresentationDefaults";
import {
  DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE,
  DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE,
} from "../../core/sceneIlluminationPresentationDefaults";
import type { CloudOpacitySampleBuffer } from "../../lifecycle/dynamicCloudOpacityMaterializer";
import { sampleCloudOpacity01 } from "../../lifecycle/dynamicCloudOpacityMaterializer";
import type { EmissiveRasterSampleBuffer } from "../emissiveIlluminationRaster";
import { emissiveRadianceGrid01 } from "../emissiveIlluminationRaster";
import {
  emissiveRadianceWindow01,
  type EmissiveDetailTiles,
  type EmissiveRadianceWindow,
} from "../emissiveRadianceWindow";
import {
  carryOverRasterWindow,
  rasterWindowContains,
  sameRasterWindow,
  type RasterWindow,
} from "../rasterWindow";
import { createIlluminationTexelWriter } from "../illuminationShading";
import type { RenderPlan, RenderRasterPatchItem } from "./renderPlanTypes";
import { getActiveNightVeilTransferId } from "../../core/nightVeilFromSolarAltitude";

function wrapLonDeg(lonDeg: number): number {
  let lon = lonDeg;
  while (lon < -180) {
    lon += 360;
  }
  while (lon >= 180) {
    lon -= 360;
  }
  return lon;
}

function sampleDaylightTransmission01(
  field:
    | {
        lonSamples: number;
        latSamples: number;
        transmission01: Float32Array;
      }
    | undefined,
  longitudeDeg: number,
  latitudeDeg: number,
): number {
  if (!field || field.lonSamples < 2 || field.latSamples < 2) {
    return 1;
  }
  const { lonSamples, latSamples, transmission01 } = field;
  const lon = wrapLonDeg(longitudeDeg);
  const lat = Math.max(-90, Math.min(90, latitudeDeg));
  const lonPos = ((lon + 180) / 360) * lonSamples;
  const latPos = ((90 - lat) / 180) * (latSamples - 1);
  let i0 = Math.floor(lonPos);
  const tLon = lonPos - i0;
  i0 = ((i0 % lonSamples) + lonSamples) % lonSamples;
  const i1 = (i0 + 1) % lonSamples;
  const j0 = Math.max(0, Math.min(latSamples - 2, Math.floor(latPos)));
  const j1 = j0 + 1;
  const tLat = Math.max(0, Math.min(1, latPos - j0));
  const a = transmission01[j0 * lonSamples + i0] ?? 1;
  const b = transmission01[j0 * lonSamples + i1] ?? 1;
  const c = transmission01[j1 * lonSamples + i0] ?? 1;
  const d = transmission01[j1 * lonSamples + i1] ?? 1;
  const top = a + (b - a) * tLon;
  const bottom = c + (d - c) * tLon;
  return Math.max(0, Math.min(1, top + (bottom - top) * tLat));
}

/** Matches historical canvas pass: half-res sampling then smooth upscale to the viewport.
 * Sample centers are `(i + 0.5) / worldWidth` on a full-world equirect grid, whatever part of it
 * a zoomed view needs, and do not depend on lifecycle or the current sublunar point.
 */
export const SOLAR_SHADING_PLAN_DOWNSAMPLE = 2;

/**
 * How much finer than the unzoomed raster a zoomed one is: the largest of these the zoom reaches.
 * In steps, because every change of size means working out the whole raster again.
 */
const ZOOM_DETAIL_LEVELS = [8, 6, 4, 3, 2, 1.5];

/**
 * Frames the zoom has to hold still before a raster that already covers the view is replaced by a
 * finer one. Working one out takes several frames' time, which would show as stutter in a zoom.
 */
const FRAMES_BEFORE_SHARPENING = 8;

/** A zoomed raster moves with the view in blocks of this many texels, not at every pixel of a pan. */
const WINDOW_BLOCK_TEXELS = 32;

/** Holds the last raster, so a frame whose illumination has not changed can emit it again. */
export type SolarShadingRasterCache = {
  inputs: readonly unknown[];
  window: RasterWindow;
  cells: Uint8ClampedArray;
  radiance: EmissiveRadianceWindow | null;
  level: number;
  viewportWidthPx: number;
  viewportHeightPx: number;
  zoom: number;
  framesAtZoom: number;
};

export function createSolarShadingRasterCache(): SolarShadingRasterCache {
  return {
    inputs: [],
    window: { x: 0, y: 0, width: 0, height: 0 },
    cells: new Uint8ClampedArray(0),
    radiance: null,
    level: 0,
    viewportWidthPx: 0,
    viewportHeightPx: 0,
    zoom: 0,
    framesAtZoom: 0,
  };
}

type Rect = { x: number; y: number; width: number; height: number };

/** The texels of a full-world raster to work out, and where each copy of them is drawn. */
type RasterPlacement = {
  worldWidthPx: number;
  worldHeightPx: number;
  /** From {@link ZOOM_DETAIL_LEVELS}, or 1 for the whole raster, drawn on each copy of the world. */
  level: number;
  window: RasterWindow;
  dests: readonly Rect[];
};

function placeRasterAtLevel(
  level: number,
  viewportWidthPx: number,
  viewportHeightPx: number,
  worlds: readonly Rect[],
): RasterPlacement {
  const sw = Math.max(1, Math.ceil(viewportWidthPx / SOLAR_SHADING_PLAN_DOWNSAMPLE));
  const sh = Math.max(1, Math.ceil(viewportHeightPx / SOLAR_SHADING_PLAN_DOWNSAMPLE));
  const world = worlds[0]!;
  if (level === 1) {
    return {
      worldWidthPx: sw,
      worldHeightPx: sh,
      level,
      window: { x: 0, y: 0, width: sw, height: sh },
      dests: worlds,
    };
  }
  const worldWidthPx = Math.round(sw * level);
  const worldHeightPx = Math.round(sh * level);
  const texelWidth = world.width / worldWidthPx;
  const texelHeight = world.height / worldHeightPx;
  // One texel more than the view on each side, for the smoothing when the raster is enlarged.
  const blockStart = (texel: number) =>
    Math.floor((texel - 1) / WINDOW_BLOCK_TEXELS) * WINDOW_BLOCK_TEXELS;
  const blockEnd = (texel: number) =>
    Math.ceil((texel + 1) / WINDOW_BLOCK_TEXELS) * WINDOW_BLOCK_TEXELS;
  const left = blockStart(-world.x / texelWidth);
  const right = blockEnd((viewportWidthPx - world.x) / texelWidth);
  const top = Math.max(0, blockStart(-world.y / texelHeight));
  const bottom = Math.min(worldHeightPx, blockEnd((viewportHeightPx - world.y) / texelHeight));
  const window = { x: left, y: top, width: right - left, height: Math.max(0, bottom - top) };
  return {
    worldWidthPx,
    worldHeightPx,
    level,
    window,
    dests: [
      {
        x: world.x + left * texelWidth,
        y: world.y + top * texelHeight,
        width: window.width * texelWidth,
        height: window.height * texelHeight,
      },
    ],
  };
}

function placeRaster(
  viewportWidthPx: number,
  viewportHeightPx: number,
  worlds: readonly Rect[],
  cache: SolarShadingRasterCache | undefined,
): RasterPlacement {
  const zoom = worlds[0]!.width / viewportWidthPx;
  const level = ZOOM_DETAIL_LEVELS.find((candidate) => zoom >= candidate - 1e-6) ?? 1;
  const place = (atLevel: number) =>
    placeRasterAtLevel(atLevel, viewportWidthPx, viewportHeightPx, worlds);
  if (!cache) {
    return place(level);
  }
  cache.framesAtZoom = cache.zoom === zoom ? cache.framesAtZoom + 1 : 0;
  cache.zoom = zoom;
  if (
    cache.level > 0 &&
    cache.level < level &&
    cache.framesAtZoom < FRAMES_BEFORE_SHARPENING &&
    cache.viewportWidthPx === viewportWidthPx &&
    cache.viewportHeightPx === viewportHeightPx
  ) {
    const coarser = place(cache.level);
    if (rasterWindowContains(cache.window, coarser.window)) {
      return coarser;
    }
  }
  return place(level);
}

/**
 * Builds the solar illumination / night-side mask for the equirectangular scene strip
 * (day/night plus a continuous solar-altitude twilight gradient field in {@link createIlluminationTexelWriter}).
 * Twilight is not a separate layer or `RenderPlan` kind; the canvas executor only blits one {@link rasterPatch}.
 */
export function buildSolarShadingIlluminationRenderPlan(options: {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  subsolarLatDeg: number;
  subsolarLonDeg: number;
  sublunarLatDeg: number;
  sublunarLonDeg: number;
  lunarIlluminatedFraction: number;
  /** 0–1 scalar on ordinary moonlight; omitted means 1. */
  moonlightTransmission01?: number;
  layerOpacity: number;
  moonlightPolicy: MoonlightPolicy;
  /**
   * When omitted, defaults to {@link DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE}
   * (aligned with normalized `SceneConfig`). Raster sampling still yields zero when `emissiveRaster` is null.
   */
  emissiveNightLightsMode?: EmissiveNightLightsPresentationMode;
  /** Decoded emissive equirect RGBA; when null/omitted, emissive radiance is treated as zero. */
  emissiveRaster?: EmissiveRasterSampleBuffer | null;
  /** Finer tiles of the same lights, for views zoomed in past the raster's own texels. */
  emissiveDetailTiles?: EmissiveDetailTiles | null;
  /** Scene `presentation.intensity`; omitted defaults per {@link DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY}. */
  emissivePresentationIntensity?: number;
  /** Scene `presentation.driverExponent`; omitted defaults per {@link DEFAULT_EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT}. */
  emissiveDriverExponent?: number;
  /**
   * When omitted, defaults to {@link DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE} (`off`).
   * Sampling still yields zero modulation when `cloudOpacityRaster` is null.
   */
  cloudParticipationMode?: CloudParticipationPresentationMode;
  /** Prepared cloud opacity field; when null/omitted, Model A contribution is zero. */
  cloudOpacityRaster?: CloudOpacitySampleBuffer | null;
  /** Scene `cloudParticipation.presentation.intensity`; omitted defaults to 1. */
  cloudParticipationIntensity?: number;
  /** Optional equirect 0–1 daylight transmission field; omitted means 1. */
  daylightTransmissionField?: {
    lonSamples: number;
    latSamples: number;
    transmission01: Float32Array;
  };
  rasterCache?: SolarShadingRasterCache;
}): RenderPlan {
  const w = options.viewportWidthPx;
  const h = options.viewportHeightPx;
  if (w <= 0 || h <= 0) {
    return { items: [] };
  }

  const worlds = sceneDestRectsFromIdentityWorldWrapped(
    w,
    h,
    options.camera ?? IDENTITY_SCENE_CAMERA,
    options.frame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME,
  );
  const cache = options.rasterCache;
  const { worldWidthPx, worldHeightPx, level, window, dests } = placeRaster(w, h, worlds, cache);
  if (window.height === 0) {
    return { items: [] };
  }

  const emissiveMode =
    options.emissiveNightLightsMode ?? DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE;
  const emissiveRaster = options.emissiveRaster ?? null;
  const emissivePresentationIntensity =
    options.emissivePresentationIntensity ?? DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY;
  const emissiveDriverExponent =
    options.emissiveDriverExponent ?? DEFAULT_EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT;
  const cloudMode =
    options.cloudParticipationMode ?? DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE;
  const cloudOpacityRaster = options.cloudOpacityRaster ?? null;
  const cloudParticipationIntensity =
    options.cloudParticipationIntensity ?? DEFAULT_CLOUD_PARTICIPATION_PRESENTATION_INTENSITY;
  const daylightField = options.daylightTransmissionField;

  const lights = emissiveMode !== "off" ? emissiveRaster : null;
  const radiance =
    lights && level > 1
      ? emissiveRadianceWindow01({
          raster: lights,
          detailTiles: options.emissiveDetailTiles ?? null,
          driverExponent: emissiveDriverExponent,
          worldWidthPx,
          worldHeightPx,
          window,
          previous: cache?.radiance ?? null,
        })
      : null;

  // Everything a texel depends on. The camera and reference frame only choose which are needed.
  const inputs: readonly unknown[] = [
    worldWidthPx,
    worldHeightPx,
    radiance?.epoch,
    options.subsolarLatDeg,
    options.subsolarLonDeg,
    options.sublunarLatDeg,
    options.sublunarLonDeg,
    options.lunarIlluminatedFraction,
    options.moonlightTransmission01,
    options.layerOpacity,
    options.moonlightPolicy,
    emissiveMode,
    emissiveRaster,
    emissivePresentationIntensity,
    emissiveDriverExponent,
    cloudMode,
    cloudOpacityRaster,
    cloudParticipationIntensity,
    daylightField,
    getActiveNightVeilTransferId(),
  ];
  const reusable =
    cache !== undefined &&
    cache.inputs.length === inputs.length &&
    inputs.every((value, i) => Object.is(value, cache.inputs[i]))
      ? cache
      : null;
  const planFor = (rgba: Uint8ClampedArray): RenderPlan => ({
    items: dests.map(
      (dest): RenderRasterPatchItem => ({
        kind: "rasterPatch",
        x: dest.x,
        y: dest.y,
        destWidth: dest.width,
        destHeight: dest.height,
        widthPx: window.width,
        heightPx: window.height,
        rgba,
      }),
    ),
  });
  if (reusable && sameRasterWindow(reusable.window, window)) {
    return planFor(reusable.cells);
  }
  const rgba = new Uint8ClampedArray(window.width * window.height * 4);
  const rects = reusable
    ? carryOverRasterWindow(reusable, { window, cells: rgba }, 4)
    : [window];

  const latS = (options.subsolarLatDeg * Math.PI) / 180;
  const lonS = (options.subsolarLonDeg * Math.PI) / 180;
  const cosLatS = Math.cos(latS);
  const sinLatS = Math.sin(latS);
  const latM = (options.sublunarLatDeg * Math.PI) / 180;
  const lonM = (options.sublunarLonDeg * Math.PI) / 180;
  const cosLatM = Math.cos(latM);
  const sinLatM = Math.sin(latM);

  const cloudField = cloudMode !== "off" ? cloudOpacityRaster : null;
  const radiance01 =
    radiance?.cells ??
    (lights
      ? emissiveRadianceGrid01(lights, emissiveDriverExponent, worldWidthPx, worldHeightPx)
      : null);
  const writeTexel = createIlluminationTexelWriter({
    layerOpacity: options.layerOpacity,
    moon: {
      lunarIlluminatedFraction: options.lunarIlluminatedFraction,
      moonlightTransmission01: options.moonlightTransmission01,
    },
    moonlightPolicy: options.moonlightPolicy,
    emissiveMode,
    emissivePresentationIntensity,
    cloudMode,
    cloudPresentationIntensity: cloudParticipationIntensity,
  });

  const lonDegByColumn = new Float64Array(window.width);
  const cosToSunByColumn = new Float64Array(window.width);
  const cosToMoonByColumn = new Float64Array(window.width);
  for (let i = 0; i < window.width; i++) {
    const column = (((window.x + i) % worldWidthPx) + worldWidthPx) % worldWidthPx;
    const lonDeg = longitudeDegFromMapX(column + 0.5, worldWidthPx);
    const lam = (lonDeg * Math.PI) / 180;
    lonDegByColumn[i] = lonDeg;
    cosToSunByColumn[i] = Math.cos(lam - lonS);
    cosToMoonByColumn[i] = Math.cos(lam - lonM);
  }

  for (const rect of rects) {
    for (let j = rect.y - window.y; j < rect.y - window.y + rect.height; j++) {
      const latDeg = 90 - ((window.y + j + 0.5) / worldHeightPx) * 180;
      const phi = (latDeg * Math.PI) / 180;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      const firstColumn = rect.x - window.x;
      for (let i = firstColumn; i < firstColumn + rect.width; i++) {
        const lonDeg = lonDegByColumn[i]!;
        const texel = j * window.width + i;
        writeTexel(
          cosPhi * cosLatS * cosToSunByColumn[i]! + sinPhi * sinLatS,
          cosPhi * cosLatM * cosToMoonByColumn[i]! + sinPhi * sinLatM,
          radiance01 ? radiance01[texel]! : 0,
          cloudField ? sampleCloudOpacity01(cloudField, lonDeg, latDeg) : 0,
          daylightField ? sampleDaylightTransmission01(daylightField, lonDeg, latDeg) : 1,
          rgba,
          texel * 4,
        );
      }
    }
  }

  if (cache) {
    cache.inputs = inputs;
    cache.window = window;
    cache.cells = rgba;
    cache.radiance = radiance;
    cache.level = level;
    cache.viewportWidthPx = w;
    cache.viewportHeightPx = h;
  }
  return planFor(rgba);
}
