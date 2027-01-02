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

import type { AuroraStatus } from "../../lifecycle/auroraStatus";
import type { PrecipitationStatus } from "../../lifecycle/precipitationStatus";
import type { TrueColorCloudsStatus } from "../../lifecycle/trueColorCloudsStatus";
import type { WeatherStatuses } from "../../lifecycle/weatherStatus";
import type { ColorMapStatuses } from "../../lifecycle/colorMapStatus";
import type { TropicalStormStatus } from "../../lifecycle/tropicalStormStatus";
import type { SatelliteStatus } from "../../lifecycle/satelliteStatus";
import type { AirQualityStatus } from "../../lifecycle/airQualityStatus";
import type { LightningStatus } from "../../lifecycle/lightningStatus";
import type { WildfireStatus } from "../../lifecycle/wildfireStatus";
import type { FloodStatus } from "../../lifecycle/floodStatus";
import type { VolcanoStatus } from "../../lifecycle/volcanoStatus";
import type { ArchiveStatuses } from "../../app/archiveStatus";
import type { AlertsUi } from "../../app/useAlerts";
import type { SetupTurnsUi } from "../../app/useSetupTurns";
import type { UserPresetsUi } from "../../app/useUserPresets";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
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
import { ConfigTabPanel } from "./ConfigTabPanel";
import { ConfigTabStrip } from "./ConfigTabStrip";
import { AboutTab } from "./AboutTab";
import { ChromeTab } from "./ChromeTab";
import { DataTab, type DemoTransportUiProps } from "./DataTab";
import type { EventPlaybackSessionUi } from "./EventPlaybackPanel";
import { ExtrasTab } from "./ExtrasTab";
import { GeneralTab } from "./GeneralTab";
import { GeographyTab } from "./GeographyTab";
import { LayersTab } from "./LayersTab";
import { PinsTab } from "./PinsTab";
import {
  SETTINGS_VIEWS,
  findSettingsElement,
  readSettingsEntries,
  searchSettings,
  type SettingsEntry,
  type SettingsMatch,
  type SettingsView,
} from "./settingsSearch";
import { SettingsSearch } from "./SettingsSearch";
import "./ConfigShell.css";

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
  /** The tab shown at first. */
  initialTabId?: ConfigTabId;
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
  auroraStatus?: AuroraStatus | null;
  precipitationStatus?: PrecipitationStatus | null;
  trueColorCloudsStatus?: TrueColorCloudsStatus | null;
  weatherStatuses?: WeatherStatuses;
  colorMapStatuses?: ColorMapStatuses;
  volcanoStatus?: VolcanoStatus | null;
  floodStatus?: FloodStatus | null;
  tropicalStormStatus?: TropicalStormStatus | null;
  wildfireStatus?: WildfireStatus | null;
  lightningStatus?: LightningStatus | null;
  airQualityStatus?: AirQualityStatus | null;
  satelliteStatus?: SatelliteStatus | null;
  /** What can be said about all aircraft; null while they are off. */
  aircraftStatus?: string | null;
  archiveStatuses?: ArchiveStatuses;
  /** Saved presets; optional when the panel is read-only. */
  userPresetsUi?: UserPresetsUi;
  /** Setups that take turns; likewise. */
  setupTurnsUi?: SetupTurnsUi;
  /** Alerts on this screen; likewise. */
  alertsUi?: AlertsUi;
  /** Closes the panel and shows the first-visit welcome again. */
  onShowWelcome?: () => void;
  /** After the user added or removed an account with a data provider. */
  onAccountChange?: () => void;
  /** Demo play / pause / reset; runtime-only, does not mutate persisted config. */
  demoTransport?: DemoTransportUiProps;
  /** Runtime event-playback session; Data → Event playback only. */
  eventPlaybackSession?: EventPlaybackSessionUi;
};

/** The content of a tab. `view` gives the topic it starts on. */
function renderTab(
  tabId: ConfigTabId,
  config: LibrationConfigV2,
  props: ConfigShellProps,
  view?: SettingsView,
  isShown = false,
): ReactNode {
  const { updateConfig, productInstantMs } = props;
  switch (tabId) {
    case "layers":
      return (
        <LayersTab
          initialTopic={view?.tab === tabId ? view.topic : undefined}
          config={config}
          updateConfig={updateConfig}
          productInstantMs={productInstantMs}
          productTimeLiveEnough={props.productTimeLiveEnough}
          issConfigStatusHint={props.issConfigStatusHint}
          earthquakeConfigStatusHint={props.earthquakeConfigStatusHint}
          earthquakeProvenance={props.earthquakeProvenance}
          cloudsConfigStatusHint={props.cloudsConfigStatusHint}
          cloudsProvenance={props.cloudsProvenance}
          auroraStatus={props.auroraStatus}
          precipitationStatus={props.precipitationStatus}
          trueColorCloudsStatus={props.trueColorCloudsStatus}
          weatherStatuses={props.weatherStatuses}
          colorMapStatuses={props.colorMapStatuses}
          volcanoStatus={props.volcanoStatus}
          floodStatus={props.floodStatus}
          tropicalStormStatus={props.tropicalStormStatus}
          wildfireStatus={props.wildfireStatus}
          lightningStatus={props.lightningStatus}
          airQualityStatus={props.airQualityStatus}
          satelliteStatus={props.satelliteStatus}
          aircraftStatus={props.aircraftStatus}
          archiveStatuses={props.archiveStatuses}
        />
      );
    case "pins":
      return <PinsTab config={config} updateConfig={updateConfig} />;
    case "chrome":
      return (
        <ChromeTab
          initialTopic={view?.tab === tabId ? view.topic : undefined}
          config={config}
          updateConfig={updateConfig}
        />
      );
    case "geography":
      return <GeographyTab config={config} updateConfig={updateConfig} />;
    case "data":
      return (
        <DataTab
          initialTopic={view?.tab === tabId ? view.topic : undefined}
          config={config}
          updateConfig={updateConfig}
          demoTransport={props.demoTransport}
          eventPlaybackSession={props.eventPlaybackSession}
        />
      );
    case "general":
      return (
        <GeneralTab
          config={config}
          updateConfig={updateConfig}
          userPresetsUi={props.userPresetsUi}
          setupTurnsUi={props.setupTurnsUi}
          alertsUi={props.alertsUi}
          onShowWelcome={props.onShowWelcome}
        />
      );
    case "extras":
      return <ExtrasTab isShown={isShown} onAccountChange={props.onAccountChange} />;
    case "about":
      return <AboutTab />;
  }
}

function renderVisitedTab(
  tabId: ConfigTabId,
  config: LibrationConfigV2,
  props: ConfigShellProps,
  visits: readonly SettingsEntry[],
  isShown: boolean,
): ReactNode {
  const own = visits.filter(({ view }) => view.tab === tabId);
  return (
    <Fragment key={own.length}>
      {renderTab(tabId, config, props, own[own.length - 1]?.view, isShown)}
    </Fragment>
  );
}

/** Renders every tab and topic out of sight and reads what can be searched for. */
function readAllSettings(
  config: LibrationConfigV2,
  props: ConfigShellProps,
): readonly SettingsEntry[] {
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() =>
    root.render(
      SETTINGS_VIEWS.map((view) => (
        <div key={view.path.join("\n")}>{renderTab(view.tab, config, props, view)}</div>
      )),
    ),
  );
  const entries = SETTINGS_VIEWS.flatMap((view, i) => readSettingsEntries(host.children[i]!, view));
  root.unmount();
  return entries;
}

/** About has its button in the header. */
const TABS_IN_STRIP = CONFIG_TAB_DEFS.filter(({ id }) => id !== "about");

const NOTHING_FOUND: readonly SettingsMatch[] = [];
const FOUND_CLASS = "config-found";
const FOUND_MS = 2400;

/** Scrolls to a setting, marks it for a moment, and puts the focus on its control. */
function showSetting(panel: Element, entry: SettingsEntry): void {
  const element = findSettingsElement(panel, entry);
  if (!element || element === panel) {
    panel.scrollTop = 0;
    return;
  }
  element.scrollIntoView({ block: "center" });
  element.classList.add(FOUND_CLASS);
  setTimeout(() => element.classList.remove(FOUND_CLASS), FOUND_MS);
  element
    .querySelector<HTMLElement>("input:enabled, select:enabled, button:enabled")
    ?.focus({ preventScroll: true });
}

function HeaderButton({
  id,
  label,
  title,
  path,
  disabled,
  isPressed,
  onClick,
}: {
  id?: string;
  label: string;
  title?: string;
  path: string;
  disabled?: boolean;
  isPressed?: boolean;
  onClick: () => void;
}): ReactNode {
  return (
    <button
      type="button"
      id={id}
      className="config-shell__header-button"
      aria-pressed={isPressed}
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

export function ConfigShell(props: ConfigShellProps) {
  const {
    panelDomId = "libration-config-shell",
    onClose,
    initialTabId = "layers",
    workingV2Ref,
    updateConfig,
    historyUi,
  } = props;
  const [activeTabId, setActiveTabId] = useState<ConfigTabId>(initialTabId);
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<readonly SettingsEntry[]>([]);
  /** The search results gone to, last one last. A tab starts again on the topic of its own last one. */
  const [visits, setVisits] = useState<readonly SettingsEntry[]>([]);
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

  const isSearching = query.trim() !== "";
  const matches = useMemo(
    () => (isSearching ? searchSettings(entries, query) : NOTHING_FOUND),
    [entries, isSearching, query],
  );

  useEffect(() => {
    const entry = visits[visits.length - 1];
    const panel = entry && document.getElementById(`config-panel-${entry.view.tab}`);
    if (panel) {
      showSetting(panel, entry);
    }
  }, [visits]);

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
        <HeaderButton
          id="config-tab-about"
          label="About and credits"
          title="About and credits"
          path="M7 1.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11M7 6.5v3.2M7 4.3v.01"
          isPressed={activeTabId === "about"}
          onClick={() => {
            setQuery("");
            setActiveTabId("about");
          }}
        />
        {onClose ? (
          <HeaderButton label="Close" path="M2 2l10 10M12 2L2 12" onClick={onClose} />
        ) : null}
      </header>
      <SettingsSearch
        query={query}
        matches={matches}
        onFocus={() => setEntries(readAllSettings(config, props))}
        onQuery={setQuery}
        onChoose={(entry) => {
          setQuery("");
          setActiveTabId(entry.view.tab);
          setVisits([...visits, entry]);
        }}
      />
      {isSearching ? null : (
        <ConfigTabStrip
          tabs={TABS_IN_STRIP}
          activeTabId={activeTabId}
          onSelect={setActiveTabId}
        />
      )}
      {CONFIG_TAB_DEFS.map((tab) => (
        <ConfigTabPanel
          key={tab.id}
          id={`config-panel-${tab.id}`}
          labelledBy={`config-tab-${tab.id}`}
          hidden={isSearching || tab.id !== activeTabId}
        >
          {renderVisitedTab(tab.id, config, props, visits, !isSearching && tab.id === activeTabId)}
        </ConfigTabPanel>
      ))}
    </aside>
  );
}
