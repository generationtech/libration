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
/** Loads the bundled record of past storms when it is first needed. */

import recordUrl from "../assets/earth/tropical-storms.bin?url";
import { decodeStormRecord } from "../core/stormRecord";
import { onceLoaded } from "./bundledFile";

export const loadStormRecord = onceLoaded(recordUrl, decodeStormRecord);
