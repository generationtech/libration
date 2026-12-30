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

/**
 * Finding a setting by a word. The index is read from the rendered panel rather than kept by hand,
 * so a new setting can be found without being listed anywhere.
 */

import { CHROME_TOPIC_IDS, labelForChromeTopic, type ChromeTopicId } from "./chromeTopicTypes";
import { CONFIG_TAB_DEFS, type ConfigTabId } from "./configTabs";
import { DATA_TOPIC_IDS, labelForDataTopic, type DataTopicId } from "./dataTopicTypes";
import { LAYERS_TOPIC_IDS, labelForLayersTopic, type LayersTopicId } from "./layersTopicTypes";

/** One thing the panel can show: a tab, or one topic of a tab that has topics. */
export type SettingsView =
  | { readonly tab: "layers"; readonly topic: LayersTopicId; readonly path: readonly string[] }
  | { readonly tab: "chrome"; readonly topic: ChromeTopicId; readonly path: readonly string[] }
  | { readonly tab: "data"; readonly topic: DataTopicId; readonly path: readonly string[] }
  | {
      readonly tab: Exclude<ConfigTabId, "layers" | "chrome" | "data">;
      readonly topic?: undefined;
      readonly path: readonly string[];
    };

export const SETTINGS_VIEWS: readonly SettingsView[] = CONFIG_TAB_DEFS.flatMap(
  ({ id, label }): readonly SettingsView[] => {
    switch (id) {
      case "layers":
        return LAYERS_TOPIC_IDS.map((topic) => ({
          tab: id,
          topic,
          path: [label, labelForLayersTopic(topic)],
        }));
      case "chrome":
        return CHROME_TOPIC_IDS.map((topic) => ({
          tab: id,
          topic,
          path: [label, labelForChromeTopic(topic)],
        }));
      case "data":
        return DATA_TOPIC_IDS.map((topic) => ({
          tab: id,
          topic,
          path: [label, labelForDataTopic(topic)],
        }));
      default:
        return [{ tab: id, path: [label] }];
    }
  },
);

export type SettingsEntry = {
  readonly view: SettingsView;
  readonly label: string;
  /** Where it is, from the tab inward. */
  readonly path: readonly string[];
  /** Everything else it can be found by: its choices, tooltips, and the text under it. */
  readonly phrases: readonly string[];
};

export type SettingsMatch = {
  readonly entry: SettingsEntry;
  /** The choice that was matched, when neither the label nor the path explains the result. */
  readonly because: string | null;
};

const HEADINGS = "h2, h3, h4, legend";
const ROWS = [
  ".config-control-row",
  ".config-choice",
  ".config-preset",
  ".config-base-map-style__pres-row",
  ".config-demo-start-fields__label",
].join(", ");
const ROW_LABELS =
  ".config-control-row__label, .config-preset__name, .config-base-map-style__pres-label";
const HINTS = ".config-section__hint";

const textOf = (element: Element | null | undefined) =>
  (element?.textContent ?? "").replace(/\s+/g, " ").trim();

function labelOfRow(row: Element): string {
  return textOf(row.querySelector(ROW_LABELS) ?? row);
}

function phrasesOfRow(row: Element): string[] {
  return [
    ...Array.from(row.querySelectorAll("option, .config-preset__detail"), textOf),
    ...Array.from(row.querySelectorAll("[title]"), (el) => el.getAttribute("title") ?? ""),
    ...Array.from(row.querySelectorAll("[aria-label]"), (el) => el.getAttribute("aria-label") ?? ""),
  ].filter((phrase) => phrase !== "");
}

const keyOf = ({ path, label }: Pick<SettingsEntry, "path" | "label">) =>
  [...path, label].join("\n");

/** What `root`, showing `view`, holds, in the order shown. */
function collect(root: Element, view: SettingsView): { entry: SettingsEntry; element: Element }[] {
  const found = new Map<string, { entry: SettingsEntry & { phrases: string[] }; element: Element }>();
  let section: string[] = [];
  let latest: string[] = [];
  const add = (element: Element, path: readonly string[], label: string, phrases: string[]) => {
    const key = keyOf({ path, label });
    const known = found.get(key);
    if (known) {
      known.entry.phrases.push(...phrases);
      latest = known.entry.phrases;
    } else {
      found.set(key, { entry: { view, path, label, phrases }, element });
      latest = phrases;
    }
  };

  add(root, view.path.slice(0, -1), view.path[view.path.length - 1]!, []);
  for (const element of root.querySelectorAll(`${HEADINGS}, ${ROWS}, ${HINTS}`)) {
    if (element.closest(".config-topic-nav")) {
      continue;
    }
    if (element.matches(HINTS)) {
      latest.push(textOf(element));
      continue;
    }
    if (element.matches(ROWS)) {
      const label = labelOfRow(element);
      if (label !== "") {
        add(element, [...view.path, ...section], label, phrasesOfRow(element));
      }
      continue;
    }
    const label = textOf(element);
    if (element.tagName === "H2") {
      section = [];
      // Under a topic, and where it repeats the tab, the heading says nothing the path does not.
      if (view.topic !== undefined || label === view.path[0]) {
        continue;
      }
      add(element, view.path, label, []);
      section = [label];
    } else {
      const above = view.topic === undefined ? section.slice(0, 1) : [];
      if (label === view.path[view.path.length - 1]) {
        section = above;
        continue;
      }
      add(element, [...view.path, ...above], label, []);
      section = [...above, label];
    }
  }
  return [...found.values()];
}

export function readSettingsEntries(root: Element, view: SettingsView): SettingsEntry[] {
  return collect(root, view).map(({ entry }) => entry);
}

/** The element for `entry` in a panel that shows its view; null when it is no longer there. */
export function findSettingsElement(root: Element, entry: SettingsEntry): Element | null {
  const key = keyOf(entry);
  return collect(root, entry.view).find((item) => keyOf(item.entry) === key)?.element ?? null;
}

function plain(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Whether a word of `text` starts with `word`. */
function hasWord(text: string, word: string): boolean {
  return ` ${plain(text).replace(/[^\p{L}\p{N}]+/gu, " ")}`.includes(` ${word}`);
}

/** Entries that have every word of `query`, those with it in their own name first. */
export function searchSettings(
  entries: readonly SettingsEntry[],
  query: string,
): readonly SettingsMatch[] {
  const words = plain(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== "");
  if (words.length === 0) {
    return [];
  }
  const found: (SettingsMatch & { cost: number; order: number })[] = [];
  entries.forEach((entry, order) => {
    const { label, path, phrases } = entry;
    let cost = plain(label).startsWith(words.join(" ")) ? -1 : 0;
    let because: string | null = null;
    for (const word of words) {
      if (hasWord(label, word)) {
        continue;
      }
      if (path.some((part) => hasWord(part, word))) {
        cost += 1;
        continue;
      }
      const phrase = phrases.find((text) => hasWord(text, word));
      if (phrase === undefined) {
        return;
      }
      because ??= phrase;
      cost += 10;
    }
    found.push({ entry, because, cost, order });
  });
  return found.sort((a, b) => a.cost - b.cost || a.order - b.order);
}
