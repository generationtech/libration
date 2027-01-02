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

/** A part of the card of a clicked place: a thing that is drawn there, what is known of it, and where to read more. */

export type CardLink = { readonly label: string; readonly href: string };

export type CardText = {
  readonly name: string;
  readonly details: readonly string[];
  readonly links: readonly CardLink[];
};
