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

import type { KeyboardEvent, ReactElement } from "react";
import type { SettingsEntry, SettingsMatch } from "./settingsSearch";

export const SETTINGS_SEARCH_DOM_ID = "libration-settings-search";

const RESULTS_SHOWN = 40;
/** Longer text is an explanation, which does not fit on a result. */
const LONGEST_REASON = 48;

export function SettingsSearchField(props: {
  value: string;
  onFocus: () => void;
  onChange: (value: string) => void;
}): ReactElement {
  const { value, onFocus, onChange } = props;
  return (
    <div className="config-search">
      <input
        id={SETTINGS_SEARCH_DOM_ID}
        className="config-input"
        type="search"
        placeholder="Search settings"
        aria-label="Search settings"
        aria-keyshortcuts="/"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onFocus={onFocus}
        onChange={(e) => onChange(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value !== "") {
            // The first press clears the search; the next one closes the panel.
            e.preventDefault();
            e.stopPropagation();
            onChange("");
          }
        }}
      />
    </div>
  );
}

/** Moves between the results, and from the first one back to the field. */
function moveInResults(e: KeyboardEvent<HTMLDivElement>): void {
  const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
  if (step === 0) {
    return;
  }
  const stops = [
    document.getElementById(SETTINGS_SEARCH_DOM_ID),
    ...e.currentTarget.querySelectorAll<HTMLElement>(".config-result"),
  ];
  const next = stops[stops.findIndex((stop) => stop === document.activeElement) + step];
  if (next) {
    e.preventDefault();
    next.focus();
  }
}

export function SettingsSearch(props: {
  query: string;
  matches: readonly SettingsMatch[];
  onFocus: () => void;
  onQuery: (query: string) => void;
  onChoose: (entry: SettingsEntry) => void;
}): ReactElement {
  const { query, matches, onFocus, onQuery, onChoose } = props;
  const isSearching = query.trim() !== "";
  return (
    <div
      role="search"
      className={isSearching ? "config-search-area config-search-area--open" : "config-search-area"}
      onKeyDown={moveInResults}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (matches[0]) {
            onChoose(matches[0].entry);
          }
        }}
      >
        <SettingsSearchField value={query} onFocus={onFocus} onChange={onQuery} />
      </form>
      {isSearching ? (
        <>
          <p className="config-visually-hidden" role="status">
            {matches.length === 1 ? "1 setting found" : `${matches.length} settings found`}
          </p>
          {matches.length === 0 ? (
            <p className="config-results__none">No setting has “{query.trim()}”.</p>
          ) : (
            <ul className="config-results">
              {matches.slice(0, RESULTS_SHOWN).map(({ entry, because }) => (
                <li key={[...entry.path, entry.label].join("\n")}>
                  <button type="button" className="config-result" onClick={() => onChoose(entry)}>
                    <span className="config-result__label">{entry.label}</span>
                    <span className="config-result__path">
                      {entry.path.length > 0 ? entry.path.join(" › ") : "Tab"}
                      {because !== null && because.length <= LONGEST_REASON ? ` · ${because}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
