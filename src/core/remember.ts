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
/** Works something out again only when what it is worked out from is no longer the same. Keeps the last result. */
export function remember<A extends readonly unknown[], T>(work: (...args: A) => T): (...args: A) => T {
  let kept: { readonly args: A; readonly result: T } | null = null;
  return (...args) => {
    if (kept === null || args.some((arg, i) => !Object.is(arg, kept!.args[i]))) {
      kept = { args, result: work(...args) };
    }
    return kept.result;
  };
}
