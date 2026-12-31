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
import { useEffect, useState, type ReactElement } from "react";
import { API_KEY_PATTERN, type RelayStatus } from "../../relay/relayApi";
import { createRelayClient, RelayFailure, type RelayClient } from "../../relay/relayClient";
import { flightProblemText } from "../flights/flightProblemText";
import { ConfigControlRow } from "./ConfigControlRow";
import { ExternalLink } from "./ExternalLink";

const RELAY = createRelayClient();

export function DataProvidersSection({
  client = RELAY,
  isShown = true,
}: {
  /** Asks the server nothing until then. */
  isShown?: boolean;
  client?: Pick<RelayClient, "status" | "setKey" | "removeKey">;
}): ReactElement {
  const [status, setStatus] = useState<RelayStatus | null>(null);
  const [entry, setEntry] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const run = async (request: Promise<RelayStatus>, done: string | null): Promise<void> => {
    try {
      setStatus(await request);
      setEntry("");
      setMessage(done);
    } catch (error) {
      if (!(error instanceof RelayFailure)) {
        throw error;
      }
      setMessage(flightProblemText(error.problem, (utcMs) => new Date(utcMs).toLocaleTimeString()));
    }
  };
  useEffect(() => {
    if (isShown) {
      void run(client.status(), null);
    }
  }, [client, isShown]);

  const withoutKey = status?.lookupsWithoutKey ?? null;
  const hasKey = status?.providers.some(({ id, hasKey }) => id === "adsbLol" && hasKey) ?? false;
  return (
    <section className="config-section" aria-labelledby="config-providers-heading">
      <h2 id="config-providers-heading" className="config-section__title">
        Flights
      </h2>
      <p className="config-section__hint">
        A key or an account is between you and the provider. Libration has no part in it.
      </p>
      <h3 className="config-section__title config-section__title--sub">adsb.lol: no account</h3>
      <p className="config-section__hint">
        In use. Finds one flight by its number: where it is, its altitude, speed and aircraft, and the
        way it came. {allowanceText(withoutKey)}
      </p>
      <p className="config-section__hint">
        With a <ExternalLink href="https://www.adsb.lol/mmb">free key from adsb.lol</ExternalLink> you have an allowance
        of your own. The simplest kind needs no account and lasts a month.
      </p>
      <ConfigControlRow label="Your key">
        <form
          className="config-button-row"
          onSubmit={(e) => {
            e.preventDefault();
            const key = entry.trim();
            if (API_KEY_PATTERN.test(key)) {
              void run(client.setKey("adsbLol", key), "The key is saved in this browser.");
            } else {
              setMessage("This does not look like a key.");
            }
          }}
        >
          <input
            type="password"
            className="config-input"
            aria-label="Key for adsb.lol"
            placeholder={hasKey ? "A key is set" : "None"}
            autoComplete="off"
            value={entry}
            disabled={status === null}
            onChange={(e) => setEntry(e.currentTarget.value)}
          />
          <button type="submit" className="config-button" disabled={status === null || entry === ""}>
            Save key
          </button>
          {hasKey ? (
            <button
              type="button"
              className="config-button"
              onClick={() => void run(client.removeKey("adsbLol"), "The key is removed.")}
            >
              Remove key
            </button>
          ) : null}
        </form>
      </ConfigControlRow>
      <p className="config-section__hint" aria-live="polite">
        {message}
      </p>
      <p className="config-section__hint">
        A key is kept in this browser, where the app itself cannot read it. The server passes it on to
        its provider with each lookup and keeps no copy. It is not part of your settings or of the files
        you save.
      </p>
      <h3 className="config-section__title config-section__title--sub">OpenSky: free account</h3>
      <p className="config-section__hint">
        Not available in this version yet. It will show every aircraft that is heard anywhere in the
        world, and needs your own account at{" "}
        <ExternalLink href="https://opensky-network.org">opensky-network.org</ExternalLink>.
      </p>
      <h3 className="config-section__title config-section__title--sub">FlightAware: paid plan</h3>
      <p className="config-section__hint">
        Not available in this version yet. It will look flights up by their real flight numbers, and
        needs your own plan for{" "}
        <ExternalLink href="https://www.flightaware.com/commercial/aeroapi/">AeroAPI</ExternalLink>, which you pay
        FlightAware for.
      </p>
    </section>
  );
}

function allowanceText(withoutKey: number | null): string {
  switch (withoutKey) {
    case null:
      return "Up to 500 lookups a day without a key; a flight you watch takes about 30 an hour.";
    case 0:
      return "On this site you need a key.";
    default:
      return `Visitors without a key share this site’s allowance: up to ${withoutKey} lookups a day each.`;
  }
}
