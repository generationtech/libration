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
/** Counts what each visitor asks for, in memory only and never longer than the period it is for. */

/** Past this many visitors in one period the first ones are forgotten and start again. */
const MAX_VISITORS = 100_000;

export type VisitorLimit = {
  readonly limit: number;
  /** Counts one more; false when the visitor has had them all. */
  take(visitor: string): boolean;
  left(visitor: string): number;
  /** When everyone has the whole number again. */
  renewsAtMs(): number;
};

/** Periods start at multiples of their length, so a period of a day starts at midnight UTC. */
export function createVisitorLimit(limit: number, periodMs: number, now: () => number): VisitorLimit {
  const taken = new Map<string, number>();
  let period = NaN;

  function takenBy(visitor: string): number {
    const current = Math.floor(now() / periodMs);
    if (current !== period) {
      period = current;
      taken.clear();
    }
    return taken.get(visitor) ?? 0;
  }

  return {
    limit,
    take(visitor) {
      const count = takenBy(visitor);
      if (count >= limit) {
        return false;
      }
      taken.set(visitor, count + 1);
      if (taken.size > MAX_VISITORS) {
        taken.delete(taken.keys().next().value!);
      }
      return true;
    },
    left: (visitor) => limit - takenBy(visitor),
    renewsAtMs: () => (Math.floor(now() / periodMs) + 1) * periodMs,
  };
}
