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

/** The bundled list of volcanoes, loaded once when a layer first needs it. */

import listUrl from "../assets/earth/volcanoes.bin?url";
import { decodeVolcanoList } from "../core/volcanoList";
import { onceLoaded } from "./bundledFile";

export const loadVolcanoList = onceLoaded(listUrl, decodeVolcanoList);
