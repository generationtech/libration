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

/** Keeps the grids that have been fetched, for a frame to read without waiting. */

import type { WorldGrid } from "../core/worldGrid";
import { selectNearestSnapshotMetaByValidTime } from "./dynamicSnapshotContracts";
import type { DynamicSnapshotStoreEntry } from "./dynamicSnapshotStoreTypes";
import type {
  DynamicSnapshotTemporalMeta,
  DynamicSnapshotVersionId,
  DynamicSourceId,
} from "./dynamicSnapshotTypes";

export type PreparedScalarGridView = Readonly<{
  sourceId: DynamicSourceId;
  versionId: DynamicSnapshotVersionId;
  /** The same object for as long as the version is kept. */
  grid: WorldGrid;
  validTimeMs: number;
  acquiredAtMs: number;
  origin?: "live" | "fixture";
  /** Set only by a DEV scenario, whose recorded grid would otherwise not be shown. */
  devAllowFixturePaint?: boolean;
}>;

export interface DynamicScalarGridMaterializer {
  noteStoreEntry(entry: DynamicSnapshotStoreEntry): void;
  /** The grid whose time is nearest, or null when there is none. Never fetches. */
  selectForProductInstant(
    sourceId: DynamicSourceId,
    productInstantMs: number,
  ): PreparedScalarGridView | null;
  dropVersion(sourceId: DynamicSourceId, versionId: DynamicSnapshotVersionId): void;
  clearAll(): void;
}

type Version = { readonly meta: DynamicSnapshotTemporalMeta; readonly view: PreparedScalarGridView };

export function createDynamicScalarGridMaterializer(): DynamicScalarGridMaterializer {
  const bySource = new Map<DynamicSourceId, Map<DynamicSnapshotVersionId, Version>>();
  return {
    noteStoreEntry({ record: { meta, body } }) {
      if (body.kind !== "scalarGrid") return;
      const { sourceId, versionId, validTimeMs, acquiredAtMs, origin } = meta;
      const versions = bySource.get(sourceId) ?? new Map<DynamicSnapshotVersionId, Version>();
      bySource.set(sourceId, versions);
      const view = {
        sourceId,
        versionId,
        grid: body.grid,
        validTimeMs,
        acquiredAtMs,
        ...(origin !== undefined ? { origin } : {}),
      };
      versions.set(versionId, { meta, view });
    },
    selectForProductInstant(sourceId, productInstantMs) {
      const versions = bySource.get(sourceId);
      if (versions === undefined || !Number.isFinite(productInstantMs)) return null;
      const nearest = selectNearestSnapshotMetaByValidTime(
        [...versions.values()].map(({ meta }) => meta),
        productInstantMs,
      );
      return (nearest && versions.get(nearest.versionId)?.view) ?? null;
    },
    dropVersion(sourceId, versionId) {
      bySource.get(sourceId)?.delete(versionId);
    },
    clearAll() {
      bySource.clear();
    },
  };
}
