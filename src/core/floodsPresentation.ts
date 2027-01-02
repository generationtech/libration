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

/** Appearance of the floods overlay, as persisted on its scene layer. */

export type FloodsPresentation = {
  /** Without those that hit fewer people. */
  severeOnly: boolean;
  showLabels: boolean;
};

export function normalizeFloodsPresentation(raw: unknown): FloodsPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return { severeOnly: o.severeOnly === true, showLabels: o.showLabels !== false };
}
