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

import type { ReactNode } from "react";
import { resolvedTopBandStyle, type DisplayChromeLayoutConfig } from "../../config/appConfig";

/** Styling that only the full top band has. With the slim band, a line says where it went. */
export function FullTopBandOnly({
  layout,
  children,
}: {
  layout: DisplayChromeLayoutConfig;
  children: ReactNode;
}) {
  if (resolvedTopBandStyle(layout) === "full") {
    return <>{children}</>;
  }
  return (
    <p className="config-section__hint" data-testid="full-top-band-only">
      The slim top band has no more settings here. Choose the full style under Top band for colors, fonts and layout.
    </p>
  );
}
