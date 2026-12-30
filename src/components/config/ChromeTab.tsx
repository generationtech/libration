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

import { useState } from "react";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import { BottomHudEditor } from "./BottomHudEditor";
import { ChromeTopicSelector } from "./ChromeTopicSelector";
import { ConfigStickyTopicNav } from "./ConfigStickyTopicNav";
import { DEFAULT_CHROME_TOPIC, type ChromeTopicId } from "./chromeTopicTypes";
import { HourIndicatorsEditor } from "./HourIndicatorsEditor";
import { NatoTimezoneEditor } from "./NatoTimezoneEditor";
import { ReferenceClockEditor } from "./ReferenceClockEditor";
import { TickTapeEditor } from "./TickTapeEditor";
import { TopBandEditor } from "./TopBandEditor";

export type ChromeTabProps = {
  /** The topic shown at first. */
  initialTopic?: ChromeTopicId;
  config: LibrationConfigV2;
  /** When set, wired display-time controls call into the guarded update path. */
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
};

export function ChromeTab({ initialTopic = DEFAULT_CHROME_TOPIC, config, updateConfig }: ChromeTabProps) {
  const [chromeTopic, setChromeTopic] = useState<ChromeTopicId>(initialTopic);

  return (
    <div className="config-tab-stack">
      <section className="config-section" aria-labelledby="config-chrome-heading">
        <h2 id="config-chrome-heading" className="config-section__title">
          Instrument
        </h2>
        <p className="config-section__hint">
          The time reference, and how the top band and the lower-left readout look.
        </p>
        <ConfigStickyTopicNav topic={chromeTopic} testId="chrome-topic-nav">
          <ChromeTopicSelector value={chromeTopic} onChange={setChromeTopic} />
        </ConfigStickyTopicNav>
        {chromeTopic === "referenceAndClock" ? (
          <ReferenceClockEditor config={config} updateConfig={updateConfig} />
        ) : null}
        {chromeTopic === "bottomHud" ? (
          <BottomHudEditor config={config} updateConfig={updateConfig} />
        ) : null}
        {chromeTopic === "topBand" ? (
          <TopBandEditor config={config} updateConfig={updateConfig} />
        ) : null}
        {chromeTopic === "hourIndicators" ? (
          <HourIndicatorsEditor config={config} updateConfig={updateConfig} />
        ) : null}
        {chromeTopic === "tickTape" ? (
          <TickTapeEditor config={config} updateConfig={updateConfig} />
        ) : null}
        {chromeTopic === "natoTimezone" ? (
          <NatoTimezoneEditor config={config} updateConfig={updateConfig} />
        ) : null}
      </section>
    </div>
  );
}
