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
import { useState, type ReactElement } from "react";
import { apiClientOfText, keyOfApiClient } from "../../relay/relayApi";
import { ConfigControlRow } from "./ConfigControlRow";
import { ExternalLink } from "./ExternalLink";

const SITE = "https://opensky-network.org";

/** The steps to an account of one's own at OpenSky, and the place to enter it (ADR 0060). */
export function OpenSkyAccount(props: {
  /** Whether the server has said what it offers. */
  isKnown: boolean;
  isOffered: boolean;
  isSet: boolean;
  message: string | null;
  /** Tells whether OpenSky accepted it. */
  onSave: (key: string) => Promise<boolean>;
  onRemove: () => void;
}): ReactElement {
  const { isKnown, isOffered, isSet, message, onSave, onRemove } = props;
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  const [isAgreed, setIsAgreed] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isUnreadable, setIsUnreadable] = useState(false);

  const save = async (): Promise<void> => {
    const key = keyOfApiClient(id.trim(), secret.trim());
    setIsUnreadable(key === null);
    if (key === null) {
      return;
    }
    setIsAsking(true);
    const isSaved = await onSave(key);
    setIsAsking(false);
    if (isSaved) {
      setId("");
      setSecret("");
    }
  };
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">OpenSky: free account</h3>
      <p className="config-section__hint">
        Shows every aircraft in the air that OpenSky hears, all over the world. OpenSky is run by a
        non-profit association and gives its data to people with an account, for research and other
        uses that are not commercial.
      </p>
      {isKnown && !isOffered ? (
        <p className="config-section__hint">
          This site does not offer it. A copy of Libration on your own computer does.
        </p>
      ) : (
        <>
          <ol className="config-section__hint config-section__steps">
            <li>
              <ExternalLink href={SITE}>Sign up at OpenSky</ExternalLink>. It is free.
            </li>
            <li>
              On your{" "}
              <ExternalLink href={`${SITE}/my-opensky/account`}>account page</ExternalLink>, create an
              API client. It has an ID and a secret, which are not the name and password you sign in
              with.
            </li>
            <li>
              Read <ExternalLink href={`${SITE}/about/terms-of-use`}>OpenSky’s terms of use</ExternalLink>
              .
            </li>
            <li>Enter the ID and the secret here.</li>
          </ol>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <ConfigControlRow label="Client ID">
              <input
                type="text"
                className="config-input"
                aria-label="OpenSky client ID"
                placeholder={isSet ? "An account is set" : "None"}
                autoComplete="off"
                spellCheck={false}
                value={id}
                disabled={!isKnown}
                onPaste={(e) => {
                  // The file that OpenSky offers holds both.
                  const both = apiClientOfText(e.clipboardData.getData("text"));
                  if (both) {
                    e.preventDefault();
                    setId(both.id);
                    setSecret(both.secret);
                  }
                }}
                onChange={(e) => setId(e.currentTarget.value)}
              />
            </ConfigControlRow>
            <ConfigControlRow label="Client secret">
              <input
                type="password"
                className="config-input"
                aria-label="OpenSky client secret"
                autoComplete="off"
                value={secret}
                disabled={!isKnown}
                onChange={(e) => setSecret(e.currentTarget.value)}
              />
            </ConfigControlRow>
            <label className="config-section__hint config-section__agree">
              <input
                type="checkbox"
                className="config-input config-input--checkbox"
                checked={isAgreed}
                onChange={(e) => setIsAgreed(e.currentTarget.checked)}
              />
              I accept OpenSky’s terms of use, and my use is not commercial.
            </label>
            <div className="config-button-row">
              <button
                type="submit"
                className="config-button"
                disabled={!isKnown || !isAgreed || isAsking || id === "" || secret === ""}
              >
                Save account
              </button>
              {isSet ? (
                <button type="button" className="config-button" onClick={onRemove}>
                  Remove account
                </button>
              ) : null}
            </div>
          </form>
        </>
      )}
      <p className="config-section__hint" aria-live="polite">
        {isUnreadable
          ? "This does not look like a client ID and its secret."
          : isAsking
            ? "Signing in to OpenSky…"
            : message}
      </p>
    </>
  );
}
