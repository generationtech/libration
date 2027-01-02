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

import { KeptPictures } from "./canvas/keptPictures";
import { createGeneratedRasterHold } from "./canvas/generatedRasterHold";
import { isCityPinsPayload } from "../layers/cityPinsPayload";
import { isDynamicPointFeaturesPayload } from "../layers/dynamicPointFeaturesPayload";
import { isDynamicTracksPayload } from "../layers/dynamicTracksPayload";
import { isSubsolarMarkerPayload } from "../layers/subsolarMarkerPayload";
import { isSublunarMarkerPayload, sublunarMarkerAppearanceFromPayload } from "../layers/sublunarMarkerPayload";
import { isEquirectangularGridPayload } from "../layers/equirectGridPayload";
import { isEquirectangularPolylinePayload } from "../layers/equirectPolylinePayload";
import { isLunarGroundTrackPayload } from "../layers/lunarGroundTrackPayload";
import { isCivilDatesPayload } from "../layers/civilDatesPayload";
import { isSolarMeridiansPayload } from "../layers/solarMeridiansPayload";
import { isCountryBordersPayload } from "../layers/countryBordersPayload";
import { isClimateBandsPayload } from "../layers/climateBandsPayload";
import { isDayLengthPayload } from "../layers/dayLengthPayload";
import { isTidalPullPayload } from "../layers/tidalPullPayload";
import { isLocatorGridPayload } from "../layers/locatorGridPayload";
import { isTwilightLinesPayload } from "../layers/twilightLinesPayload";
import { isSeasonLinesPayload } from "../layers/seasonLinesPayload";
import { isTectonicPlatesPayload } from "../layers/tectonicPlatesPayload";
import { isOceanCurrentsPayload } from "../layers/oceanCurrentsPayload";
import { isCityLabelsPayload } from "../layers/cityLabelsPayload";
import { isRoutesPayload } from "../layers/routesPayload";
import { isOppositesPayload } from "../layers/oppositesPayload";
import { isLiveAircraftPayload } from "../layers/liveAircraftPayload";
import { isLiveFlightPayload } from "../layers/liveFlightPayload";
import { isTropicalStormsPayload } from "../layers/tropicalStormsPayload";
import { isSatellitesPayload } from "../layers/satellitesPayload";
import { isAirPressurePayload } from "../layers/airPressurePayload";
import { isFlowPayload } from "../layers/flowPayload";
import { isAirQualityPayload } from "../layers/airQualityPayload";
import { isLightningPayload } from "../layers/lightningPayload";
import { isWildfiresPayload } from "../layers/wildfiresPayload";
import { isFloodsPayload } from "../layers/floodsPayload";
import { isVolcanoesPayload } from "../layers/volcanoesPayload";
import { isShippingLanesPayload } from "../layers/shippingLanesPayload";
import { isFlightRoutesPayload } from "../layers/flightRoutesPayload";
import { isTimeZonesPayload } from "../layers/timeZonesPayload";
import { isLunarHorizonPayload } from "../layers/lunarHorizonPayload";
import { isLunarLocusPayload } from "../layers/lunarLocusPayload";
import { isPlanetaryObjectsPayload } from "../layers/planetaryObjectsPayload";
import { isMilkyWayPayload } from "../layers/milkyWayPayload";
import { isEquirectRegionOverlayPayload } from "../layers/equirectRegionPayload";
import { DEFAULT_BASE_MAP_PRESENTATION } from "../config/baseMapPresentation";
import { isAuroraPayload } from "../layers/auroraPayload";
import { buildAuroraRenderPlan } from "./renderPlan/auroraPlan";
import { isEquirectangularRasterPayload } from "../layers/rasterPayload";
import { resolveEmissiveCompositionAsset } from "../config/emissiveCompositionAssetResolve";
import { getMoonlightPolicy } from "../core/moonlightPolicy";
import { DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE } from "../core/sceneIlluminationPresentationDefaults";
import { isSolarShadingPayload } from "../layers/solarShadingPayload";
import { isTextOverlayPayload } from "../layers/textOverlayPayload";
import { executeRenderPlanOnCanvas } from "./renderPlan/canvasRenderPlanExecutor";
import { buildBaseRasterMapRenderPlan } from "./renderPlan/sceneBaseRasterMapPlan";
import { buildEquirectangularGridOverlayRenderPlan } from "./renderPlan/equirectGridOverlayPlan";
import { buildEquirectangularPolylineOverlayRenderPlan } from "./renderPlan/equirectPolylineOverlayPlan";
import { buildLunarGroundTrackRenderPlan } from "./renderPlan/lunarGroundTrackPlan";
import { buildCivilDatesRenderPlan } from "./renderPlan/civilDatesPlan";
import { buildSolarMeridiansRenderPlan } from "./renderPlan/solarMeridiansPlan";
import { buildCountryBordersRenderPlan } from "./renderPlan/countryBordersPlan";
import { buildClimateBandsRenderPlan } from "./renderPlan/climateBandsPlan";
import { buildDayLengthRenderPlan } from "./renderPlan/dayLengthPlan";
import { buildTidalPullRenderPlan } from "./renderPlan/tidalPullPlan";
import { buildLocatorGridRenderPlan } from "./renderPlan/locatorGridPlan";
import { buildTwilightLinesRenderPlan } from "./renderPlan/twilightLinesPlan";
import { buildSeasonLinesRenderPlan } from "./renderPlan/seasonLinesPlan";
import { buildTectonicPlatesRenderPlan } from "./renderPlan/tectonicPlatesPlan";
import { buildOceanCurrentsRenderPlan } from "./renderPlan/oceanCurrentsPlan";
import { buildCityLabelsRenderPlan } from "./renderPlan/cityLabelsPlan";
import { buildRoutesRenderPlan } from "./renderPlan/routesPlan";
import { buildOppositesRenderPlan } from "./renderPlan/oppositesPlan";
import { buildLiveAircraftRenderPlan } from "./renderPlan/liveAircraftPlan";
import { buildLiveFlightRenderPlan } from "./renderPlan/liveFlightPlan";
import { buildTropicalStormsRenderPlan } from "./renderPlan/tropicalStormsPlan";
import { buildSatellitesRenderPlan } from "./renderPlan/satellitesPlan";
import { buildAirPressureRenderPlan } from "./renderPlan/airPressurePlan";
import { buildFlowRenderPlan } from "./renderPlan/flowPlan";
import { buildAirQualityRenderPlan } from "./renderPlan/airQualityPlan";
import { buildLightningRenderPlan } from "./renderPlan/lightningPlan";
import { buildWildfiresRenderPlan } from "./renderPlan/wildfiresPlan";
import { buildFloodsRenderPlan } from "./renderPlan/floodsPlan";
import { buildVolcanoesRenderPlan } from "./renderPlan/volcanoesPlan";
import { buildShippingLanesRenderPlan } from "./renderPlan/shippingLanesPlan";
import { buildFlightRoutesRenderPlan } from "./renderPlan/flightRoutesPlan";
import { buildTimeZonesRenderPlan } from "./renderPlan/timeZonesPlan";
import { buildLunarHorizonRenderPlan } from "./renderPlan/lunarHorizonPlan";
import { buildLunarLocusRenderPlan } from "./renderPlan/lunarLocusPlan";
import { buildPlanetaryObjectsRenderPlan } from "./renderPlan/planetaryObjectsPlan";
import { buildMilkyWayRenderPlan } from "./renderPlan/milkyWayPlan";
import { buildEquirectRegionOverlayRenderPlan } from "./renderPlan/equirectRegionPlan";
import { isResolvedRenderPlanPayload } from "./renderPlan/resolvedRenderPlanPayload";
import { detailTileSrc, type RasterDetail } from "../core/rasterDetail";
import type { EmissiveRasterSampleBuffer } from "./emissiveIlluminationRaster";
import { rgbaBufferFromHtmlImage } from "./emissiveIlluminationRaster";
import type { EmissiveDetailTiles } from "./emissiveRadianceWindow";
import {
  buildSolarShadingIlluminationRenderPlan,
  createSolarShadingRasterCache,
} from "./renderPlan/sceneSolarShadingIlluminationPlan";
import {
  buildSubsolarMarkerRenderPlan,
  buildSublunarMarkerRenderPlan,
} from "./renderPlan/sceneSubsolarSublunarMarkersPlan";
import { buildCityPinsRenderPlan } from "./renderPlan/sceneCityPinsPlan";
import { buildDynamicPointFeaturesRenderPlan } from "./renderPlan/sceneDynamicPointFeaturesPlan";
import { buildDynamicTracksRenderPlan } from "./renderPlan/sceneDynamicTracksPlan";
import { buildSceneTextOverlayRenderPlan } from "./renderPlan/sceneTextOverlayPlan";
import {
  IDENTITY_SCENE_CAMERA,
  type SceneCamera,
} from "../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../core/sceneReferenceFrame";
import { NO_FRAME_PROBE, type FrameProbe } from "../core/frameProfiler";
import type { RenderPlan } from "./renderPlan/renderPlanTypes";
import type { RenderBackend } from "./RenderBackend";
import type { RenderableLayerState, SceneRenderInput, Viewport } from "./types";

/** Only a base map asks for its failures to be reported; the app then excludes that map. */
function reportsLoadFailure(layer: RenderableLayerState): boolean {
  return isEquirectangularRasterPayload(layer.data) && layer.data.emitLoadFailure === true;
}

/** True for the tiles drawn over a map's whole image, false for the image itself. */
function isDetailTile(layer: RenderableLayerState, src: string): boolean {
  return isEquirectangularRasterPayload(layer.data) && layer.data.src !== src;
}

/** A failed image is asked for again after this long, not on every frame. */
const RASTER_RETRY_MS = 30_000;

/**
 * Minimal canvas 2D backend: clears to scene background and draws composited layers.
 * Layer-type dispatch stays inside the renderer; layer definitions remain data-only.
 */
export class CanvasRenderBackend implements RenderBackend {
  private readonly rasterImages = new Map<string, HTMLImageElement>();
  private readonly shadingRasterCache = createSolarShadingRasterCache();
  private readonly rasterFailedAtMs = new Map<string, number>();
  private readonly shownDetailTiles = new Set<string>();
  private readonly keptPictures = new KeptPictures();
  private readonly generatedRasters = createGeneratedRasterHold({
    isLoaded: (src) => this.ensureRasterImage(src) !== null,
    release: (src) => this.rasterImages.delete(src),
  });
  /** Decoding a tile takes several milliseconds, so a frame takes on one new tile at most. */
  private mayDecodeTile = true;
  private emissiveRasterCache: {
    assetId: string;
    buf: EmissiveRasterSampleBuffer;
    detailTiles: EmissiveDetailTiles | null;
  } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** Called when a raster image finishes loading so the shell can repaint. */
    private readonly onRasterReady?: () => void,
    /**
     * Product-agnostic: image `src` failed to decode. Base map layers set `emitLoadFailure` on
     * the payload; the app maps this to base map exclusion only.
     */
    private readonly onRasterImageLoadFailed?: (src: string) => void,
    private readonly probe: FrameProbe = NO_FRAME_PROBE,
  ) {}

  async initialize(viewport: Viewport): Promise<void> {
    if (viewport.width <= 0 || viewport.height <= 0) {
      throw new Error("[libration:canvas] invalid viewport dimensions");
    }
    this.applyViewport(viewport);
  }

  resize(viewport: Viewport): void {
    if (viewport.width <= 0 || viewport.height <= 0) {
      return;
    }
    this.applyViewport(viewport);
  }

  render(input: SceneRenderInput): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) {
      throw new Error("[libration:canvas] could not get 2d context");
    }

    this.mayDecodeTile = true;
    const { viewport } = input;
    const dpr = viewport.devicePixelRatio > 0 ? viewport.devicePixelRatio : 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bg = input.scene.backgroundColor ?? "#1a1a1a";
    ctx.globalAlpha = 1;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, viewport.width, viewport.height);

    const r = input.sceneLayerViewportPx;
    const sceneViewport: Viewport = {
      width: r.width,
      height: r.height,
      devicePixelRatio: dpr,
    };
    const useSceneInset =
      r.width > 0 &&
      r.height > 0 &&
      (r.x !== 0 ||
        r.y !== 0 ||
        r.width !== viewport.width ||
        r.height !== viewport.height);
    if (useSceneInset) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(r.x, r.y, r.width, r.height);
      ctx.clip();
      ctx.translate(r.x, r.y);
    }

    const camera = input.sceneCamera ?? IDENTITY_SCENE_CAMERA;
    const sceneReferenceFrame =
      input.sceneReferenceFrame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME;
    const layers = [...input.layers].sort((a, b) => a.zIndex - b.zIndex);
    const keptLayers = new Set<string>();
    for (const layer of layers) {
      if (!layer.visible) continue;
      ctx.save();
      ctx.globalAlpha = layer.opacity;
      const plan = this.probe.measure(`plan ${layer.id}`, () =>
        this.layerPlan(layer, sceneViewport, camera, sceneReferenceFrame),
      );
      if (plan) {
        if (layer.type === "vector") {
          ctx.setLineDash([]);
        }
        const drawPlan = (target: CanvasRenderingContext2D): void =>
          executeRenderPlanOnCanvas(target, plan, {
            resolveRasterImage: (src) =>
              // A tile that fails is no reason to give up a map: the whole image is under it.
              isDetailTile(layer, src)
                ? this.detailTileImage(src)
                : this.ensureRasterImage(src, { reportLoadFailure: reportsLoadFailure(layer) }),
          });
        this.probe.measure(`draw ${layer.id}`, () => {
          if (plan.isKept) {
            keptLayers.add(layer.id);
            this.keptPictures.draw(ctx, layer.id, plan, drawPlan);
          } else {
            drawPlan(ctx);
          }
        });
      }
      ctx.restore();
    }
    this.generatedRasters.endFrame();
    this.keptPictures.keepOnly(keptLayers);

    if (useSceneInset) {
      ctx.restore();
    }
  }

  dispose(): void {
    this.rasterImages.clear();
    this.rasterFailedAtMs.clear();
    this.shownDetailTiles.clear();
    this.emissiveRasterCache = null;
  }

  private applyViewport(viewport: Viewport): void {
    const dpr = viewport.devicePixelRatio > 0 ? viewport.devicePixelRatio : 1;
    // The page's stylesheet sizes the element; only the pixel buffer is set here.
    this.canvas.width = Math.max(1, Math.round(viewport.width * dpr));
    this.canvas.height = Math.max(1, Math.round(viewport.height * dpr));
  }

  /** The layer's plan, or null when its payload is not one this backend draws. */
  private layerPlan(
    layer: RenderableLayerState,
    viewport: Viewport,
    camera: SceneCamera,
    frame: SceneReferenceFrame,
  ): RenderPlan | null {
    if (viewport.width <= 0 || viewport.height <= 0) {
      return null;
    }
    switch (layer.type) {
      case "raster":
        return this.rasterLayerPlan(layer, viewport, camera, frame);
      case "vector":
        return this.vectorLayerPlan(layer, viewport, camera, frame);
      case "text":
        return this.textLayerPlan(layer, viewport);
      case "illumination":
        return this.illuminationLayerPlan(layer, viewport, camera, frame);
      case "points":
        return this.pointsLayerPlan(layer, viewport, camera, frame);
      case "tracks":
        return this.tracksLayerPlan(layer, viewport, camera, frame);
      default:
        return null;
    }
  }

  /**
   * Ensures an image is loading; returns it only once decoded. Triggers {@link onRasterReady} on first successful load.
   */
  private ensureRasterImage(
    src: string,
    options?: { reportLoadFailure?: boolean },
  ): HTMLImageElement | null {
    let img = this.rasterImages.get(src);
    if (!img) {
      const failedAtMs = this.rasterFailedAtMs.get(src);
      if (failedAtMs !== undefined && performance.now() - failedAtMs < RASTER_RETRY_MS) {
        return null;
      }
      img = new Image();
      const report = options?.reportLoadFailure === true;
      img.onload = () => {
        this.rasterFailedAtMs.delete(src);
        this.onRasterReady?.();
      };
      img.onerror = () => {
        console.error(`[libration:canvas] failed to load raster image: ${src}`);
        this.rasterImages.delete(src);
        this.rasterFailedAtMs.set(src, performance.now());
        if (report) {
          this.onRasterImageLoadFailed?.(src);
        }
      };
      // Register before `src` so a synchronous `onload` (browser decode cache) still sees this
      // entry during any re-entrant `render` from `onRasterReady`, and we only construct one
      // `Image` per URL.
      this.rasterImages.set(src, img);
      img.src = src;
      if (img.complete && img.naturalWidth > 0) {
        return img;
      }
      return null;
    }
    if (!img.complete || img.naturalWidth === 0) {
      return null;
    }
    return img;
  }

  /** A loaded tile, or null while it is loading, has failed, or has to wait for a later frame. */
  private detailTileImage(src: string): HTMLImageElement | null {
    const img = this.ensureRasterImage(src);
    if (!img || this.shownDetailTiles.has(src)) {
      return img;
    }
    if (!this.mayDecodeTile) {
      return null;
    }
    this.mayDecodeTile = false;
    this.shownDetailTiles.add(src);
    return img;
  }

  private rasterLayerPlan(
    layer: RenderableLayerState,
    viewport: Viewport,
    camera: SceneCamera,
    frame: SceneReferenceFrame,
  ): RenderPlan | null {
    const { width: w, height: h } = viewport;
    if (isAuroraPayload(layer.data)) {
      return buildAuroraRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (!isEquirectangularRasterPayload(layer.data)) {
      return null;
    }
    return buildBaseRasterMapRenderPlan({
      src: this.generatedRasters.srcToDraw(layer.id, layer.data.src),
      // Tiles are drawn over the whole image, so on a see-through layer both would show.
      detail: layer.opacity >= 1 ? layer.data.detail : undefined,
      devicePixelRatio: viewport.devicePixelRatio,
      viewportWidthPx: w,
      viewportHeightPx: h,
      camera,
      frame,
      presentation: layer.data.presentation ?? { ...DEFAULT_BASE_MAP_PRESENTATION },
      readabilityNightVeil01: layer.data.readability?.nightVeil01,
      overlayReadabilityLiftScale01: layer.data.readability?.overlayReadabilityLiftScale01,
    });
  }

  /** Night-light tiles as gray bytes, each decoded once when a zoomed view first needs it. */
  private emissiveDetailTiles(detail: RasterDetail): EmissiveDetailTiles {
    const decoded = new Map<string, Uint8Array>();
    const unusable = new Set<string>();
    return {
      detail,
      tile: (column, row) => {
        const src = detailTileSrc(detail, column, row);
        const kept = decoded.get(src);
        if (kept) {
          return kept;
        }
        if (unusable.has(src)) {
          return "failed";
        }
        const img = this.ensureRasterImage(src);
        if (!img) {
          return this.rasterFailedAtMs.has(src) ? "failed" : "loading";
        }
        if (!this.mayDecodeTile) {
          return "loading";
        }
        this.mayDecodeTile = false;
        const pixels = rgbaBufferFromHtmlImage(img);
        if (pixels?.width !== detail.tilePx || pixels.height !== detail.tilePx) {
          unusable.add(src);
          return "failed";
        }
        const gray = new Uint8Array(pixels.width * pixels.height);
        for (let i = 0; i < gray.length; i++) {
          gray[i] = pixels.rgba[i * 4]!;
        }
        decoded.set(src, gray);
        this.rasterImages.delete(src);
        return gray;
      },
    };
  }

  /**
   * Solar day/night mask: sampling and patch layout are emitted as {@link RenderPlan} items; execution is mechanical.
   */
  private illuminationLayerPlan(
    layer: RenderableLayerState,
    viewport: Viewport,
    camera: SceneCamera,
    frame: SceneReferenceFrame,
  ): RenderPlan | null {
    if (!isSolarShadingPayload(layer.data)) {
      return null;
    }
    const { width: w, height: h } = viewport;

    const {
      subsolarLatDeg,
      subsolarLonDeg,
      sublunarLatDeg,
      sublunarLonDeg,
      lunarIlluminatedFraction,
      moonlightTransmission01,
      daylightTransmissionField,
      moonlightMode,
      emissiveNightLightsMode,
      emissiveCompositionAssetId,
      emissivePresentationIntensity,
      emissiveDriverExponent,
      cloudParticipationMode,
      cloudParticipationIntensity,
      cloudOpacityRaster,
    } = layer.data;
    const moonlightPolicy = getMoonlightPolicy(moonlightMode ?? DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE);

    let emissiveRaster: EmissiveRasterSampleBuffer | null = null;
    if (emissiveNightLightsMode === "off") {
      this.emissiveRasterCache = null;
    } else {
      if (this.emissiveRasterCache && this.emissiveRasterCache.assetId !== emissiveCompositionAssetId) {
        this.emissiveRasterCache = null;
      }
      if (this.emissiveRasterCache?.assetId === emissiveCompositionAssetId) {
        emissiveRaster = this.emissiveRasterCache.buf;
      } else {
        const asset = resolveEmissiveCompositionAsset(emissiveCompositionAssetId);
        const img = this.ensureRasterImage(asset.src, { reportLoadFailure: false });
        const buf = img ? rgbaBufferFromHtmlImage(img) : null;
        if (buf) {
          this.emissiveRasterCache = {
            assetId: emissiveCompositionAssetId,
            buf,
            detailTiles: asset.detail ? this.emissiveDetailTiles(asset.detail) : null,
          };
        }
        emissiveRaster = buf;
      }
    }

    return buildSolarShadingIlluminationRenderPlan({
      viewportWidthPx: w,
      viewportHeightPx: h,
      camera,
      frame,
      subsolarLatDeg,
      subsolarLonDeg,
      sublunarLatDeg,
      sublunarLonDeg,
      lunarIlluminatedFraction,
      moonlightTransmission01,
      daylightTransmissionField,
      layerOpacity: layer.opacity,
      moonlightPolicy,
      emissiveNightLightsMode,
      emissiveRaster,
      emissiveDetailTiles: this.emissiveRasterCache?.detailTiles ?? null,
      emissivePresentationIntensity,
      emissiveDriverExponent,
      cloudParticipationMode,
      cloudOpacityRaster,
      cloudParticipationIntensity,
      rasterCache: this.shadingRasterCache,
    });
  }

  /**
   * Equirectangular lat/lon grid: complements map + shading without dominating the frame.
   * Plan-backed: geometry and stroke hierarchy are emitted as {@link RenderPlan} line items; execution is mechanical.
   */
  private vectorLayerPlan(
    layer: RenderableLayerState,
    viewport: Viewport,
    camera: SceneCamera,
    frame: SceneReferenceFrame,
  ): RenderPlan | null {
    const { width: w, height: h } = viewport;
    if (isEquirectangularGridPayload(layer.data)) {
      const { meridianStepDeg, parallelStepDeg, readability } = layer.data;
      return buildEquirectangularGridOverlayRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        meridianStepDeg,
        parallelStepDeg,
        layerOpacity: layer.opacity,
        readability: readability ?? null,
      });
    }
    if (isEquirectangularPolylinePayload(layer.data)) {
      const { points, closed, readability, strokeColor, strokeThickness } = layer.data;
      return buildEquirectangularPolylineOverlayRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        points,
        closed,
        layerOpacity: layer.opacity,
        readability: readability ?? null,
        strokeColor,
        strokeThickness,
      });
    }
    if (isResolvedRenderPlanPayload(layer.data)) {
      return layer.data.plan;
    }
    if (isLunarGroundTrackPayload(layer.data)) {
      return buildLunarGroundTrackRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isTimeZonesPayload(layer.data)) {
      return buildTimeZonesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isCivilDatesPayload(layer.data)) {
      return buildCivilDatesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isSolarMeridiansPayload(layer.data)) {
      return buildSolarMeridiansRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isCountryBordersPayload(layer.data)) {
      return buildCountryBordersRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isClimateBandsPayload(layer.data)) {
      return buildClimateBandsRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isDayLengthPayload(layer.data)) {
      return buildDayLengthRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isTidalPullPayload(layer.data)) {
      return buildTidalPullRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isLocatorGridPayload(layer.data)) {
      return buildLocatorGridRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isTwilightLinesPayload(layer.data)) {
      return buildTwilightLinesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isSeasonLinesPayload(layer.data)) {
      return buildSeasonLinesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isTectonicPlatesPayload(layer.data)) {
      return buildTectonicPlatesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isOceanCurrentsPayload(layer.data)) {
      return buildOceanCurrentsRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isCityLabelsPayload(layer.data)) {
      return buildCityLabelsRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isRoutesPayload(layer.data)) {
      return buildRoutesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isLiveAircraftPayload(layer.data)) {
      return buildLiveAircraftRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isLiveFlightPayload(layer.data)) {
      return buildLiveFlightRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isFloodsPayload(layer.data)) {
      return buildFloodsRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isVolcanoesPayload(layer.data)) {
      return buildVolcanoesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isOppositesPayload(layer.data)) {
      return buildOppositesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isShippingLanesPayload(layer.data)) {
      return buildShippingLanesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isSatellitesPayload(layer.data)) {
      return buildSatellitesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isAirPressurePayload(layer.data)) {
      return buildAirPressureRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isFlowPayload(layer.data)) {
      const arrows = buildFlowRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
      if (!layer.data.waves) return arrows;
      const picture = buildBaseRasterMapRenderPlan({
        src: this.generatedRasters.srcToDraw(layer.id, layer.data.waves.src),
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        presentation: { ...DEFAULT_BASE_MAP_PRESENTATION },
      });
      return { items: [...picture.items, ...arrows.items] };
    }
    if (isAirQualityPayload(layer.data)) {
      return buildAirQualityRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isLightningPayload(layer.data)) {
      return buildLightningRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isWildfiresPayload(layer.data)) {
      return buildWildfiresRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isTropicalStormsPayload(layer.data)) {
      return buildTropicalStormsRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isFlightRoutesPayload(layer.data)) {
      return buildFlightRoutesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isLunarHorizonPayload(layer.data)) {
      return buildLunarHorizonRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isLunarLocusPayload(layer.data)) {
      return buildLunarLocusRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isMilkyWayPayload(layer.data)) {
      return buildMilkyWayRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isPlanetaryObjectsPayload(layer.data)) {
      return buildPlanetaryObjectsRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (isEquirectRegionOverlayPayload(layer.data)) {
      return buildEquirectRegionOverlayRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    return null;
  }

  /**
   * Bounded corner readouts (UTC / local): plan-backed text primitives; execution is mechanical.
   */
  private textLayerPlan(
    layer: RenderableLayerState,
    viewport: Viewport,
  ): RenderPlan | null {
    if (!isTextOverlayPayload(layer.data)) {
      return null;
    }

    const { placement, primary, label } = layer.data;
    return buildSceneTextOverlayRenderPlan({
      viewportWidthPx: viewport.width,
      layerOpacity: layer.opacity,
      placement,
      label,
      primary,
    });
  }

  /**
   * Point markers: subsolar/sublunar/dynamic point-features/city pins. Geometry and labels
   * are emitted as {@link RenderPlan} (path2d + text); execution is mechanical.
   */
  private pointsLayerPlan(
    layer: RenderableLayerState,
    viewport: Viewport,
    camera: SceneCamera,
    frame: SceneReferenceFrame,
  ): RenderPlan | null {
    if (isSubsolarMarkerPayload(layer.data)) {
      return buildSubsolarMarkerRenderPlan({
        viewportWidthPx: viewport.width,
        viewportHeightPx: viewport.height,
        camera,
        frame,
        lonDeg: layer.data.lonDeg,
        latDeg: layer.data.latDeg,
        readability: layer.data.readability ?? null,
      });
    }
    if (isSublunarMarkerPayload(layer.data)) {
      return buildSublunarMarkerRenderPlan({
        viewportWidthPx: viewport.width,
        viewportHeightPx: viewport.height,
        camera,
        frame,
        lonDeg: layer.data.lonDeg,
        latDeg: layer.data.latDeg,
        illuminatedFraction: layer.data.illuminatedFraction,
        waxing: layer.data.waxing,
        librationLongitudeDeg: layer.data.librationLongitudeDeg,
        librationLatitudeDeg: layer.data.librationLatitudeDeg,
        librationOrientationDeg: layer.data.librationOrientationDeg,
        appearance: sublunarMarkerAppearanceFromPayload(layer.data),
        readability: layer.data.readability ?? null,
        earthShadowOverlay: layer.data.earthShadowOverlay ?? null,
        earthShadowCue: layer.data.earthShadowCue ?? null,
      });
    }
    if (isDynamicPointFeaturesPayload(layer.data)) {
      const { width: w, height: h } = viewport;
      return buildDynamicPointFeaturesRenderPlan({
        viewportWidthPx: w,
        viewportHeightPx: h,
        camera,
        frame,
        layerOpacity: layer.opacity,
        payload: layer.data,
      });
    }
    if (!isCityPinsPayload(layer.data)) {
      return null;
    }
    const { width: w, height: h } = viewport;
    return buildCityPinsRenderPlan({
      viewportWidthPx: w,
      viewportHeightPx: h,
      camera,
      frame,
      layerOpacity: layer.opacity,
      payload: layer.data,
    });
  }

  /**
   * Dynamic tracks (DLC-3 / DLU-1): ISS orbital paths and similar trail overlays.
   * Dispatched on layer type `tracks` — must not be nested under `points` only.
   */
  private tracksLayerPlan(
    layer: RenderableLayerState,
    viewport: Viewport,
    camera: SceneCamera,
    frame: SceneReferenceFrame,
  ): RenderPlan | null {
    if (!isDynamicTracksPayload(layer.data)) {
      return null;
    }
    const { width: w, height: h } = viewport;
    return buildDynamicTracksRenderPlan({
      viewportWidthPx: w,
      viewportHeightPx: h,
      camera,
      frame,
      layerOpacity: layer.opacity,
      payload: layer.data,
    });
  }
}
