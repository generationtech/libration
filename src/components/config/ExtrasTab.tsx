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

import type { ReactElement } from "react";
import { DataProvidersSection } from "./DataProvidersSection";
import { UserFontsSection } from "./UserFontsSection";

/** The one place for what Libration can use but not give: it belongs to others, who offer it on their own terms. */
export function ExtrasTab({
  isShown,
  onAccountChange,
}: {
  isShown: boolean;
  onAccountChange?: () => void;
}): ReactElement {
  return (
    <div className="config-tab-stack">
      <p className="config-section__hint">
        Libration is complete without these. They belong to others, who offer them on their own terms, so you get them
        yourself and add them here.
      </p>
      <DataProvidersSection isShown={isShown} onAccountChange={onAccountChange} />
      <UserFontsSection />
    </div>
  );
}
