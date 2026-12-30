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

import { Fragment, useRef } from "react";
import {
  cloneHourMarkersConfig,
  DEFAULT_INDICATOR_ENTRIES_AREA_BACKGROUND_COLOR,
  PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
  PRODUCT_TEXT_RENDERER_DEFAULT_SELECT_LABEL,
  TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS,
  type TopBandTimeMode,
} from "../../config/appConfig";
import type {
  HourMarkersAnalogClockAppearance,
  HourMarkersConfig,
  HourMarkersNoonMidnightExpressionMode,
  HourMarkersRadialLineAppearance,
  HourMarkersRadialWedgeAppearance,
  HourMarkersRealizationConfig,
} from "../../config/topBandHourMarkersTypes";
import type { FontAssetId } from "../../typography/fontAssetTypes";
import { defaultFontAssetRegistry } from "../../typography/fontAssetRegistry";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import {
  clampHourMarkerContentRowPaddingPx,
  HOUR_MARKER_CONTENT_ROW_PADDING_MAX_PX,
  HOUR_MARKER_CONTENT_ROW_PADDING_MIN_PX,
} from "../../config/topBandHourMarkerContentRowVerticalMetrics";
import { hourMarkersRealizationConfigForKind } from "../../config/topBandUtcRealizationCoercion";
import { ConfigControlRow } from "./ConfigControlRow";
import { FullTopBandOnly } from "./FullTopBandOnly";

const HOUR_MARKER_REALIZATION_KINDS = [
  "text",
  "analogClock",
  "radialLine",
  "radialWedge",
] as const satisfies readonly HourMarkersRealizationConfig["kind"][];

/** Persisted realization kind from config (entering UTC rewrites procedural kinds to text in the commit path). */
function authoredHourMarkerRealizationKind(hm: HourMarkersConfig): HourMarkersRealizationConfig["kind"] {
  return hm.realization.kind;
}

/**
 * `utc24` hour-label mode forces text-only tape at resolve time
 * ({@link resolveEffectiveTopBandHourMarkers}); the editor offers Text-only kind options in UTC.
 */
function utcLabelModeForcesTextOnlyHourTape(topBandMode: TopBandTimeMode): boolean {
  return topBandMode === "utc24";
}

function hourMarkerRealizationKindOptions(
  topBandMode: TopBandTimeMode,
): readonly HourMarkersRealizationConfig["kind"][] {
  return utcLabelModeForcesTextOnlyHourTape(topBandMode) ? (["text"] as const) : HOUR_MARKER_REALIZATION_KINDS;
}

const NOON_MIDNIGHT_EXPRESSION_MODES = [
  "textWords",
  "boxedNumber",
  "solarLunarPictogram",
  "semanticGlyph",
] as const satisfies readonly HourMarkersNoonMidnightExpressionMode[];

function labelForNoonMidnightExpressionMode(mode: HourMarkersNoonMidnightExpressionMode): string {
  switch (mode) {
    case "textWords":
      return "Words";
    case "boxedNumber":
      return "Boxed number";
    case "solarLunarPictogram":
      return "Sun and moon";
    case "semanticGlyph":
      return "Diamond";
    default: {
      const _exhaustive: never = mode;
      return _exhaustive;
    }
  }
}

/** Placeholder for the native color input when no override is stored (not persisted). */
const TOP_BAND_HOUR_MARKER_COLOR_INPUT_PLACEHOLDER = "#335577";

type HourMarkerEditorBaseProps = {
  hourMarkers: HourMarkersConfig;
  wired: boolean;
  /** When false, subordinate realization/appearance/layout controls are disabled. */
  entriesAreaEnabled: boolean;
  /** Global hour label mode; `utc24` restricts hour-marker realization UI to text-only. */
  topBandMode: TopBandTimeMode;
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
};

function labelForRealizationKind(kind: HourMarkersRealizationConfig["kind"]): string {
  switch (kind) {
    case "text":
      return "Text";
    case "analogClock":
      return "Analog clock";
    case "radialLine":
      return "Radial line";
    case "radialWedge":
      return "Radial wedge";
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

function commitHourMarkers(
  updateConfig: HourMarkerEditorBaseProps["updateConfig"],
  producer: (hm: HourMarkersConfig) => HourMarkersConfig,
): void {
  if (!updateConfig) {
    return;
  }
  updateConfig((draft) => {
    draft.chrome.layout.hourMarkers = cloneHourMarkersConfig(
      producer(cloneHourMarkersConfig(draft.chrome.layout.hourMarkers)),
    );
  });
}

function hourMarkersAfterRealizationKindChange(
  nextKind: HourMarkersRealizationConfig["kind"],
  hm: HourMarkersConfig,
): HourMarkersConfig {
  /** Redundant same-kind commits must not rebuild realization (would wipe text appearance, font defaults, etc.). */
  if (nextKind === hm.realization.kind) {
    return hm;
  }
  return {
    ...hm,
    realization: hourMarkersRealizationConfigForKind(nextKind, hm),
  };
}

function compactAnalogAppearance(a: HourMarkersAnalogClockAppearance): HourMarkersAnalogClockAppearance {
  const out: HourMarkersAnalogClockAppearance = {};
  if (a.handColor !== undefined) {
    out.handColor = a.handColor;
  }
  if (a.faceColor !== undefined) {
    out.faceColor = a.faceColor;
  }
  return out;
}

function compactRadialLineAppearance(a: HourMarkersRadialLineAppearance): HourMarkersRadialLineAppearance {
  const out: HourMarkersRadialLineAppearance = {};
  if (a.lineColor !== undefined) {
    out.lineColor = a.lineColor;
  }
  if (a.faceColor !== undefined) {
    out.faceColor = a.faceColor;
  }
  return out;
}

function compactRadialWedgeAppearance(a: HourMarkersRadialWedgeAppearance): HourMarkersRadialWedgeAppearance {
  const out: HourMarkersRadialWedgeAppearance = {};
  if (a.edgeColor !== undefined) {
    out.edgeColor = a.edgeColor;
  }
  if (a.faceColor !== undefined) {
    out.faceColor = a.faceColor;
  }
  if (a.fillColor !== undefined) {
    out.fillColor = a.fillColor;
  }
  return out;
}

function RealizationSection({
  hourMarkers,
  wired,
  updateConfig,
  entriesAreaEnabled,
  topBandMode,
}: HourMarkerEditorBaseProps) {
  const authoredRealizationKind = authoredHourMarkerRealizationKind(hourMarkers);
  const utcTapeTextOnly = utcLabelModeForcesTextOnlyHourTape(topBandMode);
  const kindOptions = hourMarkerRealizationKindOptions(topBandMode);
  const authoringOff = !wired || !entriesAreaEnabled;
  const realizationSelectDisabled = authoringOff;
  return (
    <>
      <ConfigControlRow label="Style">
        <select
          className="config-input"
          data-testid="chrome-hour-marker-realization-kind-select"
          value={authoredRealizationKind}
          disabled={realizationSelectDisabled}
          aria-label="Hour marker style"
          onChange={
            wired && entriesAreaEnabled && updateConfig
              ? (e) => {
                  const next = e.currentTarget.value as HourMarkersRealizationConfig["kind"];
                  commitHourMarkers(updateConfig, (hm) => hourMarkersAfterRealizationKindChange(next, hm));
                }
              : undefined
          }
        >
          {kindOptions.map((k) => (
            <option key={k} value={k}>
              {labelForRealizationKind(k)}
            </option>
          ))}
        </select>
      </ConfigControlRow>
      {utcTapeTextOnly ? (
        <p className="config-section__hint" data-testid="chrome-hour-marker-utc-text-only-hint">
          In UTC, hours are always shown as numbers.
        </p>
      ) : null}
    </>
  );
}

type AppearanceSectionProps = HourMarkerEditorBaseProps & {
  hourMarkerFontOptions: readonly { id: FontAssetId; label: string }[];
};

function AppearanceSection({
  hourMarkers,
  wired,
  updateConfig,
  entriesAreaEnabled,
  topBandMode: _topBandMode,
  hourMarkerFontOptions,
}: AppearanceSectionProps) {
  const rk = hourMarkers.realization.kind;
  const authoringOff = !wired || !entriesAreaEnabled;

  if (rk === "text") {
    const r = hourMarkers.realization;
    const fontId = r.fontAssetId;
    const textColor = r.appearance.color;
    return (
      <>
        <ConfigControlRow label="Hour marker font">
          <select
            className="config-input"
            value={fontId ?? ""}
            disabled={authoringOff}
            aria-label="Hour marker font"
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "text") {
                        return hm;
                      }
                      const appearance =
                        hm.realization.kind === "text" ? { ...hm.realization.appearance } : {};
                      if (v === "") {
                        return {
                          ...hm,
                          realization: {
                            kind: "text",
                            appearance,
                          },
                        };
                      }
                      return {
                        ...hm,
                        realization: {
                          kind: "text",
                          fontAssetId: v as FontAssetId,
                          appearance,
                        },
                      };
                    });
                  }
                : undefined
            }
          >
            <option value="">Default</option>
            <option value={PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID}>
              {PRODUCT_TEXT_RENDERER_DEFAULT_SELECT_LABEL}
            </option>
            {hourMarkerFontOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </ConfigControlRow>
        <ConfigControlRow label="Hour marker color">
          <input
            type="color"
            className="config-input"
            aria-label="Hour marker color"
            title={
              textColor === undefined
                ? "Using the default color — pick to change it"
                : "Color of the hour markers"
            }
            value={textColor ?? TOP_BAND_HOUR_MARKER_COLOR_INPUT_PLACEHOLDER}
            disabled={authoringOff}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "text") {
                        return hm;
                      }
                      return {
                        ...hm,
                        realization: {
                          kind: "text",
                          fontAssetId: hm.realization.fontAssetId,
                          appearance: { ...hm.realization.appearance, color: v },
                        },
                      };
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default color for hour markers"
            disabled={authoringOff || textColor === undefined}
            onClick={
              wired && entriesAreaEnabled && updateConfig
                ? () => {
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "text") {
                        return hm;
                      }
                      const { color, ...rest } = hm.realization.appearance;
                      void color;
                      return {
                        ...hm,
                        realization: {
                          kind: "text",
                          fontAssetId: hm.realization.fontAssetId,
                          appearance: rest,
                        },
                      };
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
      </>
    );
  }

  if (rk === "analogClock") {
    const r = hourMarkers.realization;
    const hand = r.appearance.handColor;
    const face = r.appearance.faceColor;
    return (
      <>
        <ConfigControlRow label="Hand color">
          <input
            type="color"
            className="config-input"
            aria-label="Clock marker hand color"
            title={hand === undefined ? "Using the default color — pick to change it" : "Color of the clock hands"}
            value={hand ?? TOP_BAND_HOUR_MARKER_COLOR_INPUT_PLACEHOLDER}
            disabled={authoringOff}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "analogClock") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "analogClock",
                        appearance: compactAnalogAppearance({
                          ...cur.appearance,
                          handColor: v,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default color for clock hands"
            disabled={authoringOff || hand === undefined}
            onClick={
              wired && entriesAreaEnabled && updateConfig
                ? () => {
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "analogClock") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "analogClock",
                        appearance: compactAnalogAppearance({
                          ...cur.appearance,
                          handColor: undefined,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
        <ConfigControlRow label="Face color">
          <input
            type="color"
            className="config-input"
            aria-label="Clock marker face color"
            title={face === undefined ? "Using the default color — pick to change it" : "Color of the clock face"}
            value={face ?? TOP_BAND_HOUR_MARKER_COLOR_INPUT_PLACEHOLDER}
            disabled={authoringOff}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "analogClock") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "analogClock",
                        appearance: compactAnalogAppearance({
                          ...cur.appearance,
                          faceColor: v,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default color for the clock face"
            disabled={authoringOff || face === undefined}
            onClick={
              wired && entriesAreaEnabled && updateConfig
                ? () => {
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "analogClock") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "analogClock",
                        appearance: compactAnalogAppearance({
                          ...cur.appearance,
                          faceColor: undefined,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
      </>
    );
  }

  if (rk === "radialLine") {
    const r = hourMarkers.realization;
    const line = r.appearance.lineColor;
    const face = r.appearance.faceColor;
    return (
      <>
        <ConfigControlRow label="Line color">
          <input
            type="color"
            className="config-input"
            aria-label="Line marker line color"
            title={line === undefined ? "Using the default color — pick to change it" : "Color of the line"}
            value={line ?? TOP_BAND_HOUR_MARKER_COLOR_INPUT_PLACEHOLDER}
            disabled={authoringOff}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialLine") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialLine",
                        appearance: compactRadialLineAppearance({
                          ...cur.appearance,
                          lineColor: v,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default color for the line"
            disabled={authoringOff || line === undefined}
            onClick={
              wired && entriesAreaEnabled && updateConfig
                ? () => {
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialLine") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialLine",
                        appearance: compactRadialLineAppearance({
                          ...cur.appearance,
                          lineColor: undefined,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
        <ConfigControlRow label="Face color">
          <input
            type="color"
            className="config-input"
            aria-label="Line marker face color"
            title={face === undefined ? "Using the default color — pick to change it" : "Color of the disk behind the line"}
            value={face ?? TOP_BAND_HOUR_MARKER_COLOR_INPUT_PLACEHOLDER}
            disabled={authoringOff}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialLine") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialLine",
                        appearance: compactRadialLineAppearance({
                          ...cur.appearance,
                          faceColor: v,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default color for the disk behind the line"
            disabled={authoringOff || face === undefined}
            onClick={
              wired && entriesAreaEnabled && updateConfig
                ? () => {
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialLine") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialLine",
                        appearance: compactRadialLineAppearance({
                          ...cur.appearance,
                          faceColor: undefined,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
      </>
    );
  }

  if (rk === "radialWedge") {
    const r = hourMarkers.realization;
    const edge = r.appearance.edgeColor;
    const face = r.appearance.faceColor;
    const fill = r.appearance.fillColor;
    return (
      <>
        <ConfigControlRow label="Edge color">
          <input
            type="color"
            className="config-input"
            aria-label="Wedge marker edge color"
            title={edge === undefined ? "Using the default color — pick to change it" : "Color of the wedge outline"}
            value={edge ?? TOP_BAND_HOUR_MARKER_COLOR_INPUT_PLACEHOLDER}
            disabled={authoringOff}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialWedge") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialWedge",
                        appearance: compactRadialWedgeAppearance({
                          ...cur.appearance,
                          edgeColor: v,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default color for the wedge outline"
            disabled={authoringOff || edge === undefined}
            onClick={
              wired && entriesAreaEnabled && updateConfig
                ? () => {
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialWedge") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialWedge",
                        appearance: compactRadialWedgeAppearance({
                          ...cur.appearance,
                          edgeColor: undefined,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
        <ConfigControlRow label="Face color">
          <input
            type="color"
            className="config-input"
            aria-label="Wedge marker face color"
            title={face === undefined ? "Using the default color — pick to change it" : "Color of the disk behind the wedge"}
            value={face ?? TOP_BAND_HOUR_MARKER_COLOR_INPUT_PLACEHOLDER}
            disabled={authoringOff}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialWedge") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialWedge",
                        appearance: compactRadialWedgeAppearance({
                          ...cur.appearance,
                          faceColor: v,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default color for the disk behind the wedge"
            disabled={authoringOff || face === undefined}
            onClick={
              wired && entriesAreaEnabled && updateConfig
                ? () => {
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialWedge") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialWedge",
                        appearance: compactRadialWedgeAppearance({
                          ...cur.appearance,
                          faceColor: undefined,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
        <ConfigControlRow label="Wedge color">
          <input
            type="color"
            className="config-input"
            aria-label="Wedge marker wedge color"
            title={fill === undefined ? "Using the default color — pick to change it" : "Color inside the wedge"}
            value={fill ?? TOP_BAND_HOUR_MARKER_COLOR_INPUT_PLACEHOLDER}
            disabled={authoringOff}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialWedge") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialWedge",
                        appearance: compactRadialWedgeAppearance({
                          ...cur.appearance,
                          fillColor: v,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default color inside the wedge"
            disabled={authoringOff || fill === undefined}
            onClick={
              wired && entriesAreaEnabled && updateConfig
                ? () => {
                    commitHourMarkers(updateConfig, (hm) => {
                      if (hm.realization.kind !== "radialWedge") {
                        return hm;
                      }
                      const cur = hm.realization;
                      const realization: HourMarkersRealizationConfig = {
                        kind: "radialWedge",
                        appearance: compactRadialWedgeAppearance({
                          ...cur.appearance,
                          fillColor: undefined,
                        }),
                      };
                      return { ...hm, realization };
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
      </>
    );
  }

  throw new Error(`Unhandled hour marker realization kind: ${String(rk)}`);
}

function hourMarkersLayoutOmitPadding(
  layout: HourMarkersConfig["layout"],
  omit: "top" | "bottom",
): HourMarkersConfig["layout"] {
  const out: HourMarkersConfig["layout"] = { sizeMultiplier: layout.sizeMultiplier };
  if (omit !== "top" && layout.contentPaddingTopPx !== undefined) {
    out.contentPaddingTopPx = layout.contentPaddingTopPx;
  }
  if (omit !== "bottom" && layout.contentPaddingBottomPx !== undefined) {
    out.contentPaddingBottomPx = layout.contentPaddingBottomPx;
  }
  return out;
}

function LayoutSection({ hourMarkers, wired, updateConfig, entriesAreaEnabled }: HourMarkerEditorBaseProps) {
  const sm = hourMarkers.layout.sizeMultiplier;
  const padTop = hourMarkers.layout.contentPaddingTopPx;
  const padBottom = hourMarkers.layout.contentPaddingBottomPx;
  const authoringOff = !wired || !entriesAreaEnabled;
  return (
    <>
      <ConfigControlRow label="Hour marker size">
        <input
          type="range"
          className="config-input"
          min={0.5}
          max={2}
          step={0.05}
          disabled={authoringOff}
          aria-label="Hour marker size"
          value={sm}
          onChange={
            wired && entriesAreaEnabled && updateConfig
              ? (e) => {
                  const n = Number(e.currentTarget.value);
                  if (!Number.isFinite(n)) {
                    return;
                  }
                  commitHourMarkers(updateConfig, (hm) => ({
                    ...hm,
                    layout: { ...hm.layout, sizeMultiplier: n },
                  }));
                }
              : undefined
          }
        />
        <span className="config-unit">
          {sm.toFixed(2)}×
        </span>
      </ConfigControlRow>
      <ConfigControlRow label="Space above">
        <input
          type="number"
          className="config-input"
          min={HOUR_MARKER_CONTENT_ROW_PADDING_MIN_PX}
          max={HOUR_MARKER_CONTENT_ROW_PADDING_MAX_PX}
          step={0.5}
          disabled={authoringOff}
          aria-label="Space above the hour markers, in pixels; leave empty for automatic"
          placeholder="Auto"
          value={padTop ?? ""}
          onChange={
            wired && entriesAreaEnabled && updateConfig
              ? (e) => {
                  const raw = e.currentTarget.value.trim();
                  if (raw === "") {
                    commitHourMarkers(updateConfig, (hm) => ({
                      ...hm,
                      layout: hourMarkersLayoutOmitPadding(hm.layout, "top"),
                    }));
                    return;
                  }
                  const n = Number(raw);
                  if (!Number.isFinite(n)) {
                    return;
                  }
                  commitHourMarkers(updateConfig, (hm) => ({
                    ...hm,
                    layout: {
                      ...hm.layout,
                      contentPaddingTopPx: clampHourMarkerContentRowPaddingPx(n),
                    },
                  }));
                }
              : undefined
          }
        />
        <span className="config-unit">
          px (empty = auto)
        </span>
      </ConfigControlRow>
      <ConfigControlRow label="Space below">
        <input
          type="number"
          className="config-input"
          min={HOUR_MARKER_CONTENT_ROW_PADDING_MIN_PX}
          max={HOUR_MARKER_CONTENT_ROW_PADDING_MAX_PX}
          step={0.5}
          disabled={authoringOff}
          aria-label="Space below the hour markers, in pixels; leave empty for automatic"
          placeholder="Auto"
          value={padBottom ?? ""}
          onChange={
            wired && entriesAreaEnabled && updateConfig
              ? (e) => {
                  const raw = e.currentTarget.value.trim();
                  if (raw === "") {
                    commitHourMarkers(updateConfig, (hm) => ({
                      ...hm,
                      layout: hourMarkersLayoutOmitPadding(hm.layout, "bottom"),
                    }));
                    return;
                  }
                  const n = Number(raw);
                  if (!Number.isFinite(n)) {
                    return;
                  }
                  commitHourMarkers(updateConfig, (hm) => ({
                    ...hm,
                    layout: {
                      ...hm.layout,
                      contentPaddingBottomPx: clampHourMarkerContentRowPaddingPx(n),
                    },
                  }));
                }
              : undefined
          }
        />
        <span className="config-unit">
          px (empty = auto)
        </span>
      </ConfigControlRow>
    </>
  );
}

function NoonMidnightSection({ hourMarkers, wired, updateConfig, entriesAreaEnabled }: HourMarkerEditorBaseProps) {
  if (hourMarkers.realization.kind !== "text" || !entriesAreaEnabled) {
    return null;
  }
  const nm = hourMarkers.noonMidnightCustomization;
  const enabled = nm?.enabled === true;
  /** Preserves the last selected expression mode while customization is disabled (not persisted). */
  const lastExpressionModeRef = useRef<HourMarkersNoonMidnightExpressionMode>(
    nm?.expressionMode ?? "boxedNumber",
  );
  if (enabled && nm?.expressionMode !== undefined) {
    lastExpressionModeRef.current = nm.expressionMode;
  }
  const mode: HourMarkersNoonMidnightExpressionMode = enabled
    ? (nm!.expressionMode ?? "boxedNumber")
    : lastExpressionModeRef.current;
  const authoringOff = !wired || !entriesAreaEnabled;

  return (
    <>
      <ConfigControlRow label="Mark noon and midnight">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          disabled={authoringOff}
          aria-label="Mark noon and midnight"
          checked={enabled}
          onChange={
            wired && entriesAreaEnabled && updateConfig
              ? (e) => {
                  const on = e.currentTarget.checked;
                  commitHourMarkers(updateConfig, (hm) => {
                    if (!on) {
                      const next = cloneHourMarkersConfig(hm);
                      delete (next as { noonMidnightCustomization?: unknown }).noonMidnightCustomization;
                      return next;
                    }
                    return {
                      ...hm,
                      noonMidnightCustomization: {
                        enabled: true,
                        expressionMode: lastExpressionModeRef.current,
                      },
                    };
                  });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      {enabled ? (
        <ConfigControlRow label="Noon and midnight style">
          <select
            className="config-input"
            disabled={authoringOff}
            aria-label="Noon and midnight style"
            value={mode}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    const nextMode = e.currentTarget.value as HourMarkersNoonMidnightExpressionMode;
                    commitHourMarkers(updateConfig, (hm) => ({
                      ...hm,
                      noonMidnightCustomization: {
                        enabled: true,
                        expressionMode: nextMode,
                      },
                    }));
                  }
                : undefined
            }
          >
            {NOON_MIDNIGHT_EXPRESSION_MODES.map((m) => (
              <option key={m} value={m}>
                {labelForNoonMidnightExpressionMode(m)}
              </option>
            ))}
          </select>
        </ConfigControlRow>
      ) : null}
    </>
  );
}

export type HourMarkersEditorProps = {
  config: LibrationConfigV2;
  /** When set, wired display-time controls call into the guarded update path. */
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
};

export function HourMarkersEditor({ config, updateConfig }: HourMarkersEditorProps) {
  const lay = config.chrome.layout;
  const hourMarkers = lay.hourMarkers;
  const topBandMode = config.chrome.displayTime.topBandMode;
  const wired = Boolean(updateConfig);
  const entriesAreaEnabled = hourMarkers.indicatorEntriesAreaVisible !== false;
  const hourMarkerFontOptions: readonly { id: FontAssetId; label: string }[] =
    TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS.map((id) => {
      const rec = defaultFontAssetRegistry.getById(id);
      return rec ? { id: rec.id as FontAssetId, label: rec.displayName } : null;
    }).filter((x): x is { id: FontAssetId; label: string } => x !== null);

  const baseProps: HourMarkerEditorBaseProps = {
    hourMarkers,
    wired,
    entriesAreaEnabled,
    topBandMode,
    updateConfig,
  };

  const realizationUiKey = `${topBandMode}:${authoredHourMarkerRealizationKind(hourMarkers)}`;

  return (
    <>
      <fieldset className="config-fieldset config-fieldset--plain">
        <legend className="config-fieldset__legend">Visibility</legend>
        <ConfigControlRow label="Show hour markers">
          <input
            type="checkbox"
            className="config-input config-input--checkbox"
            checked={entriesAreaEnabled}
            disabled={!wired}
            aria-label="Show hour markers"
            onChange={
              wired && updateConfig
                ? (e) => {
                    const on = e.currentTarget.checked;
                    commitHourMarkers(updateConfig, (hm) => ({
                      ...hm,
                      indicatorEntriesAreaVisible: on,
                    }));
                  }
                : undefined
            }
          />
        </ConfigControlRow>
      </fieldset>
      <FullTopBandOnly layout={lay}>
      <fieldset className="config-fieldset config-fieldset--plain">
        <legend className="config-fieldset__legend">Background</legend>
        <ConfigControlRow label="Background color">
          <input
            type="color"
            className="config-input"
            aria-label="Hour marker row background color"
            title={
              hourMarkers.indicatorEntriesAreaBackgroundColor === undefined
                ? "Using the default color — pick to change it"
                : "Color behind the hour markers"
            }
            value={
              hourMarkers.indicatorEntriesAreaBackgroundColor ??
              DEFAULT_INDICATOR_ENTRIES_AREA_BACKGROUND_COLOR
            }
            disabled={!wired || !entriesAreaEnabled}
            onChange={
              wired && entriesAreaEnabled && updateConfig
                ? (e) => {
                    commitHourMarkers(updateConfig, (hm) => ({
                      ...hm,
                      indicatorEntriesAreaBackgroundColor: e.currentTarget.value,
                    }));
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default background for the hour marker row"
            disabled={
              !wired || !entriesAreaEnabled || hourMarkers.indicatorEntriesAreaBackgroundColor === undefined
            }
            onClick={
              wired && entriesAreaEnabled && updateConfig
                ? () => {
                    commitHourMarkers(updateConfig, (hm) => {
                      const next = cloneHourMarkersConfig(hm);
                      delete (next as { indicatorEntriesAreaBackgroundColor?: string })
                        .indicatorEntriesAreaBackgroundColor;
                      return next;
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
      </fieldset>
      <fieldset className="config-fieldset config-fieldset--plain">
        <legend className="config-fieldset__legend">Style</legend>
        <Fragment key={`hm-realization-${realizationUiKey}`}>
          <RealizationSection {...baseProps} />
          <NoonMidnightSection {...baseProps} />
        </Fragment>
      </fieldset>
      <fieldset className="config-fieldset config-fieldset--plain">
        <legend className="config-fieldset__legend">Appearance</legend>
        <Fragment key={`hm-appearance-${realizationUiKey}`}>
          <AppearanceSection {...baseProps} hourMarkerFontOptions={hourMarkerFontOptions} />
        </Fragment>
      </fieldset>
      <fieldset className="config-fieldset config-fieldset--plain">
        <legend className="config-fieldset__legend">Layout</legend>
        <LayoutSection {...baseProps} />
      </fieldset>
      </FullTopBandOnly>
    </>
  );
}
