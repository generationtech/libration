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

import { useRef, useState, useSyncExternalStore, type ReactElement } from "react";
import { defaultFontAssetRegistry } from "../../typography/fontAssetRegistry";
import { userFonts, type AddedFonts, type UserFonts } from "../../userFonts/userFonts";
import { USER_FONT_SLOTS } from "../../userFonts/userFontSlots";
import { ConfigControlRow } from "./ConfigControlRow";
import { ExternalLink } from "./ExternalLink";

export function UserFontsSection({ fonts = userFonts }: { fonts?: UserFonts }): ReactElement {
  const inUse = useSyncExternalStore(fonts.subscribe, fonts.inUse);
  const fromExtras = useSyncExternalStore(fonts.subscribe, fonts.fromExtras);
  const picker = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isDropTarget, setIsDropTarget] = useState(false);

  const add = async (files: readonly File[]): Promise<void> => {
    if (files.length > 0) {
      setMessage(addedText(await fonts.add(files)));
    }
  };

  return (
    <section
      className={`config-section config-drop${isDropTarget ? " config-drop--over" : ""}`}
      aria-labelledby="config-user-fonts-heading"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDropTarget(true);
      }}
      onDragLeave={() => setIsDropTarget(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDropTarget(false);
        void add([...e.dataTransfer.files]);
      }}
    >
      <h2 id="config-user-fonts-heading" className="config-section__title">
        Original fonts
      </h2>
      <p className="config-section__hint">
        {inUse.size === USER_FONT_SLOTS.length
          ? "All three are in use."
          : `${inUse.size} of ${USER_FONT_SLOTS.length} in use. We may not pass these on, so an open font stands in for each. Download an original from its author, then add the file here just as you got it. It takes the place of its stand-in at once.`}
      </p>
      {USER_FONT_SLOTS.map(({ id, original, author, terms, source }) => (
        <div key={id} className="config-extra">
          <ConfigControlRow label={original}>
            {fromExtras.has(id) ? (
              <span>In use</span>
            ) : inUse.has(id) ? (
              <button
                type="button"
                className="config-button"
                aria-label={`Remove ${original}`}
                onClick={() =>
                  void fonts.remove(id).then(
                    () => setMessage(`${original} is removed.`),
                    () => setMessage(`The browser could not remove ${original}.`),
                  )
                }
              >
                Remove
              </button>
            ) : (
              <span>{defaultFontAssetRegistry.getById(id)?.displayName} stands in</span>
            )}
          </ConfigControlRow>
          <p className="config-section__hint">
            {fromExtras.has(id) ? "From the extras folder of this copy. " : inUse.has(id) ? "Yours is in use. " : null}By {author}. {terms}{" "}
            {source ? <ExternalLink href={source.url}>{source.label}</ExternalLink> : null}
          </p>
        </div>
      ))}
      <div className="config-button-row">
        <button type="button" className="config-button" onClick={() => picker.current?.click()}>
          Add font files
        </button>
        <input
          ref={picker}
          type="file"
          multiple
          accept=".ttf,.otf,.zip"
          aria-label="Font files"
          hidden
          onChange={(e) => {
            const chosen = [...(e.currentTarget.files ?? [])];
            // Lets the same file be chosen again.
            e.currentTarget.value = "";
            void add(chosen);
          }}
        />
      </div>
      <p className="config-section__hint" aria-live="polite">
        {message}
      </p>
      <p className="config-section__hint">
        You can also drop the files here; zip files are fine. They stay in this browser, and are not part of your
        settings or of the files you save.
      </p>
    </section>
  );
}

function addedText({ added, unknown, isKept }: AddedFonts): string {
  const names = (list: readonly string[]): string => list.join(", ");
  return [
    added.length > 0 ? `In use now: ${names(added.map(({ original }) => original))}.` : null,
    unknown.length > 0 ? `None of these fonts found in: ${names(unknown)}.` : null,
    isKept ? null : "The browser did not keep them, so add them again after a reload.",
  ]
    .filter((text) => text !== null)
    .join(" ");
}
