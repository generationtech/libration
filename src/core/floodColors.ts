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

/** The color of a flood's mark, on the map and in the key. Its size says the same. */

import type { FloodAlert } from "./floods";

export const FLOOD_COLORS: Readonly<Record<FloodAlert, string>> = {
  green: "#6fd0ff",
  orange: "#ffb13d",
  red: "#ff5a4f",
};
