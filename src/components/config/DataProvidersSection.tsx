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
import { API_KEY_PATTERN, type FlightProviderId, type RelayStatus } from "../../relay/relayApi";
import { createRelayClient, RelayFailure, type RelayClient } from "../../relay/relayClient";
import { flightProblemText } from "../flights/flightProblemText";
import { ConfigControlRow } from "./ConfigControlRow";
import { ExternalLink } from "./ExternalLink";
import { OpenSkyAccount } from "./OpenSkyAccount";

const RELAY = createRelayClient();

export function DataProvidersSection({
  client = RELAY,
  isShown = true,
  onAccountChange,
}: {
  /** Asks the server nothing until then. */
  isShown?: boolean;
  client?: Pick<RelayClient, "status" | "setKey" | "removeKey">;
  /** After a key was saved or removed: what was refused before may be answered now. */
  onAccountChange?: () => void;
}): ReactElement {
  const [status, setStatus] = useState<RelayStatus | null>(null);
  const [entry, setEntry] = useState("");
  const [message, setMessage] = useState<{ about: FlightProviderId; text: string } | null>(null);

  const run = async (
    about: FlightProviderId,
    request: Promise<RelayStatus>,
    done: string | null,
  ): Promise<boolean> => {
    try {
      setStatus(await request);
      setMessage(done === null ? null : { about, text: done });
      return true;
    } catch (error) {
      if (!(error instanceof RelayFailure)) {
        throw error;
      }
      const clock = (utcMs: number): string => new Date(utcMs).toLocaleTimeString();
      setMessage({ about, text: flightProblemText(error.problem, clock) });
      return false;
    }
  };
  const save = async (id: FlightProviderId, key: string, done: string): Promise<boolean> => {
    setMessage(null);
    const isSaved = await run(id, client.setKey(id, key), done);
    if (isSaved) {
      onAccountChange?.();
    }
    return isSaved;
  };
  const remove = async (id: FlightProviderId, done: string): Promise<void> => {
    if (await run(id, client.removeKey(id), done)) {
      onAccountChange?.();
    }
  };
  useEffect(() => {
    if (isShown) {
      void run("adsbLol", client.status(), null);
    }
  }, [client, isShown]);

  const withoutKey = status?.lookupsWithoutKey ?? null;
  const provider = (wanted: FlightProviderId) => status?.providers.find(({ id }) => id === wanted);
  const hasKey = provider("adsbLol")?.hasKey ?? false;
  const messageAbout = (id: FlightProviderId) => (message?.about === id ? message.text : null);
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
              void save("adsbLol", key, "The key is saved in this browser.").then(
                (isSaved) => isSaved && setEntry(""),
              );
            } else {
              setMessage({ about: "adsbLol", text: "This does not look like a key." });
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
              onClick={() => void remove("adsbLol", "The key is removed.")}
            >
              Remove key
            </button>
          ) : null}
        </form>
      </ConfigControlRow>
      <p className="config-section__hint" aria-live="polite">
        {messageAbout("adsbLol")}
      </p>
      <OpenSkyAccount
        isKnown={status !== null}
        isOffered={provider("openSky") !== undefined}
        isSet={provider("openSky")?.hasKey ?? false}
        message={messageAbout("openSky")}
        onSave={(key) =>
          save(
            "openSky",
            key,
            "OpenSky accepts your account. Turn on All aircraft under Layers to see them.",
          )
        }
        onRemove={() => void remove("openSky", "The account is removed from this browser.")}
      />
      <h3 className="config-section__title config-section__title--sub">FlightAware: paid plan</h3>
      <p className="config-section__hint">
        Not available in this version yet. It will look flights up by their real flight numbers, and
        needs your own plan for{" "}
        <ExternalLink href="https://www.flightaware.com/commercial/aeroapi/">AeroAPI</ExternalLink>, which you pay
        FlightAware for.
      </p>
      <p className="config-section__hint">
        A key or an account is kept in this browser, where the app itself cannot read it. The server passes it on to
        its provider with each request and keeps no copy. It is not part of your settings or of the files
        you save.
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
