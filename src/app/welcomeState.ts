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

/** Whether to welcome someone: once, and never someone who has already changed a setting. */

import { WORKING_V2_LOCAL_STORAGE_KEY } from "../config/v2/workingV2Persistence";

export const WELCOMED_LOCAL_STORAGE_KEY = "libration.welcomed.v1";

/** False without storage too, since the welcome would then come back at every visit. */
export function isFirstVisit(storage: Storage | null): boolean {
  try {
    return (
      storage !== null &&
      storage.getItem(WELCOMED_LOCAL_STORAGE_KEY) === null &&
      storage.getItem(WORKING_V2_LOCAL_STORAGE_KEY) === null
    );
  } catch {
    return false;
  }
}

export function rememberWelcome(storage: Storage | null): void {
  try {
    storage?.setItem(WELCOMED_LOCAL_STORAGE_KEY, "yes");
  } catch {
    // Quota, private mode, or disabled storage
  }
}
