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

import type { NumberField } from "../core/numberField";
import { FLOW_KINDS, type FlowField, type FlowKind } from "../core/flow";
import type { FlowPresentation } from "../core/flowPresentation";
import type { Waves } from "../core/seaState";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

/** The wind near the ground, the jet stream, or the waves or currents of the sea. */
export interface FlowPayload {
  kind: FlowKind;
  flow: FlowField;
  /** The strongest wind of the last few hours, where it is known. For a click on the map. */
  gust: NumberField | null;
  /** Of waves alone: a picture of their height, to lie beneath the arrows, and the numbers for a click. */
  waves?: Waves & Readonly<{ src: string }>;
  /** A clock for the movement alone; null when nothing is to move. */
  motionMs: number | null;
  presentation: FlowPresentation;
  readability?: OverlayReadabilityHints;
}

export function isFlowPayload(data: unknown): data is FlowPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    "flow" in data &&
    "kind" in data &&
    (FLOW_KINDS as readonly unknown[]).includes(data.kind)
  );
}
