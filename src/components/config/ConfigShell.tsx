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

import type { ArchiveStatuses } from "../../app/archiveStatus";
import { useMemo, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID } from "../../config/productFontConstants";
import { resolveConfigUiTextFontAssetId } from "../../config/productTextFont";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import { canvasCssFontFamilyStackForBundledAssetId } from "../../typography/bundledFontCssFamily";
import type { IssConfigStatusHint } from "../../lifecycle/issTrackProvenance";
import type {
  EarthquakeConfigStatusHint,
  EarthquakeProvenance,
} from "../../lifecycle/earthquakeProvenance";
import type {
  CloudsConfigStatusHint,
  CloudsProvenance,
} from "../../lifecycle/cloudProvenance";
import { CONFIG_TAB_DEFS, type ConfigTabId } from "./configTabs";
import type { FactoryLookUiProps } from "./FactoryLookSection";
import type { UserPresetsUiProps } from "./userPresetsPanelTypes";
import { ConfigTabPanel } from "./ConfigTabPanel";
import { ConfigTabStrip } from "./ConfigTabStrip";
import { ChromeTab } from "./ChromeTab";
import { DataTab, type DemoTransportUiProps } from "./DataTab";
import type { EventPlaybackSessionUi } from "./EventPlaybackPanel";
import { GeneralTab } from "./GeneralTab";
import { GeographyTab } from "./GeographyTab";
import { LayersTab } from "./LayersTab";
import { PinsTab } from "./PinsTab";
import "./ConfigShell.css";

export type { UserPresetsUiProps } from "./userPresetsPanelTypes";

export type { DemoTransportUiProps };

/** Taking settings back, and putting them in again. */
export type ConfigHistoryUiProps = {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

export type ConfigShellProps = {
  /** DOM id for the panel root (dialog labelling / launcher `aria-controls`). */
  panelDomId?: string;
  /** Adds a Close button to the header. */
  onClose?: () => void;
  /** Single source of truth for displayed configuration (read via `.current` each render). */
  workingV2Ref: RefObject<LibrationConfigV2 | null>;
  /** Optional guarded updater; inactive while {@link ALLOW_PHASE3_MUTATIONS} is false in App. */
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
  /** Adds the Undo and Redo buttons to the header. */
  historyUi?: ConfigHistoryUiProps;
  /** Product instant for month-aware base-map selector copy (matches render-loop clock). */
  productInstantMs?: number;
  /**
   * When false, current-only live layers are hidden because product time is not
   * live-enough. Checkboxes keep their durable enable preference.
   */
  productTimeLiveEnough?: boolean;
  issConfigStatusHint?: IssConfigStatusHint | null;
  earthquakeConfigStatusHint?: EarthquakeConfigStatusHint | null;
  earthquakeProvenance?: EarthquakeProvenance | null;
  cloudsConfigStatusHint?: CloudsConfigStatusHint | null;
  cloudsProvenance?: CloudsProvenance | null;
  archiveStatuses?: ArchiveStatuses;
  /** User-named full v2 snapshots (Phase 5); optional when panel is read-only. */
  userPresetsUi?: UserPresetsUiProps;
  /** Restoring the factory look, and undoing that; optional when panel is read-only. */
  factoryLookUi?: FactoryLookUiProps;
  /** Demo play / pause / reset; runtime-only, does not mutate persisted config. */
  demoTransport?: DemoTransportUiProps;
  /** Runtime event-playback session; Data → Event playback only. */
  eventPlaybackSession?: EventPlaybackSessionUi;
};

function renderActiveTabContent(
  tabId: ConfigTabId,
  config: LibrationConfigV2,
  updateConfig: ConfigShellProps["updateConfig"],
  productInstantMs: ConfigShellProps["productInstantMs"],
  productTimeLiveEnough: ConfigShellProps["productTimeLiveEnough"],
  issConfigStatusHint: ConfigShellProps["issConfigStatusHint"],
  earthquakeConfigStatusHint: ConfigShellProps["earthquakeConfigStatusHint"],
  earthquakeProvenance: ConfigShellProps["earthquakeProvenance"],
  cloudsConfigStatusHint: ConfigShellProps["cloudsConfigStatusHint"],
  cloudsProvenance: ConfigShellProps["cloudsProvenance"],
  archiveStatuses: ConfigShellProps["archiveStatuses"],
  userPresetsUi: ConfigShellProps["userPresetsUi"],
  factoryLookUi: ConfigShellProps["factoryLookUi"],
  demoTransport: ConfigShellProps["demoTransport"],
  eventPlaybackSession: ConfigShellProps["eventPlaybackSession"],
): ReactNode {
  switch (tabId) {
    case "layers":
      return (
        <LayersTab
          config={config}
          updateConfig={updateConfig}
          productInstantMs={productInstantMs}
          productTimeLiveEnough={productTimeLiveEnough}
          issConfigStatusHint={issConfigStatusHint}
          earthquakeConfigStatusHint={earthquakeConfigStatusHint}
          earthquakeProvenance={earthquakeProvenance}
          cloudsConfigStatusHint={cloudsConfigStatusHint}
          cloudsProvenance={cloudsProvenance}
          archiveStatuses={archiveStatuses}
        />
      );
    case "pins":
      return <PinsTab config={config} updateConfig={updateConfig} />;
    case "chrome":
      return <ChromeTab config={config} updateConfig={updateConfig} />;
    case "geography":
      return <GeographyTab config={config} updateConfig={updateConfig} />;
    case "data":
      return (
        <DataTab
          config={config}
          updateConfig={updateConfig}
          demoTransport={demoTransport}
          eventPlaybackSession={eventPlaybackSession}
        />
      );
    case "general":
      return (
        <GeneralTab
          config={config}
          updateConfig={updateConfig}
          userPresetsUi={userPresetsUi}
          factoryLookUi={factoryLookUi}
        />
      );
  }
}

function HeaderButton({
  label,
  title,
  path,
  disabled,
  onClick,
}: {
  label: string;
  title?: string;
  path: string;
  disabled?: boolean;
  onClick: () => void;
}): ReactNode {
  return (
    <button
      type="button"
      className="config-shell__header-button"
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 14 14" fill="none" aria-hidden>
        <path
          d={path}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

export function ConfigShell({
  panelDomId = "libration-config-shell",
  onClose,
  workingV2Ref,
  updateConfig,
  historyUi,
  productInstantMs,
  productTimeLiveEnough,
  issConfigStatusHint,
  earthquakeConfigStatusHint,
  earthquakeProvenance,
  cloudsConfigStatusHint,
  cloudsProvenance,
  archiveStatuses,
  userPresetsUi,
  factoryLookUi,
  demoTransport,
  eventPlaybackSession,
}: ConfigShellProps) {
  const [activeTabId, setActiveTabId] = useState<ConfigTabId>("layers");
  const config = workingV2Ref.current;
  const titleId = `${panelDomId}-title`;
  const uiFontStack = useMemo(() => {
    if (!config) {
      return undefined;
    }
    const id = resolveConfigUiTextFontAssetId(config.chrome.layout);
    if (id === PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID) {
      return undefined;
    }
    return canvasCssFontFamilyStackForBundledAssetId(id) ?? "system-ui, sans-serif";
  }, [config]);

  if (!config) {
    return (
      <aside
        id={panelDomId}
        className="config-shell"
        aria-label="Configuration"
      >
        <p className="config-shell__empty">Configuration is not available.</p>
      </aside>
    );
  }

  return (
    <aside
      id={panelDomId}
      className="config-shell"
      aria-label="Configuration"
      data-has-update-handler={updateConfig ? "true" : "false"}
      style={
        uiFontStack !== undefined
          ? { ["--config-shell-body-font" as string]: uiFontStack }
          : undefined
      }
    >
      <header className="config-shell__header">
        <h1 id={titleId} className="config-shell__title">
          Configuration
        </h1>
        {historyUi ? (
          <>
            <HeaderButton
              label="Undo"
              title="Undo (Ctrl+Z)"
              path="M5 2L2 5l3 3M2 5h6.5a3.5 3.5 0 0 1 0 7H5"
              disabled={!historyUi.canUndo}
              onClick={historyUi.onUndo}
            />
            <HeaderButton
              label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              path="M9 2l3 3-3 3M12 5H5.5a3.5 3.5 0 0 0 0 7H9"
              disabled={!historyUi.canRedo}
              onClick={historyUi.onRedo}
            />
          </>
        ) : null}
        {onClose ? (
          <HeaderButton label="Close" path="M2 2l10 10M12 2L2 12" onClick={onClose} />
        ) : null}
      </header>
      <ConfigTabStrip
        tabs={CONFIG_TAB_DEFS}
        activeTabId={activeTabId}
        onSelect={setActiveTabId}
      />
      {CONFIG_TAB_DEFS.map((tab) => (
        <ConfigTabPanel
          key={tab.id}
          id={`config-panel-${tab.id}`}
          labelledBy={`config-tab-${tab.id}`}
          hidden={tab.id !== activeTabId}
        >
          {renderActiveTabContent(
            tab.id,
            config,
            updateConfig,
            productInstantMs,
            productTimeLiveEnough,
            issConfigStatusHint,
            earthquakeConfigStatusHint,
            earthquakeProvenance,
            cloudsConfigStatusHint,
            cloudsProvenance,
            archiveStatuses,
            userPresetsUi,
            factoryLookUi,
            demoTransport,
            eventPlaybackSession,
          )}
        </ConfigTabPanel>
      ))}
    </aside>
  );
}
