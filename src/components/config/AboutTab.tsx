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
import {
  LICENCES,
  NOTICES_PATH,
  REGISTER,
  REGISTER_GROUPS,
  SOURCE_CODE_URL,
  type RegisterEntry,
} from "../../licensing/register";
import { ExternalLink } from "./ExternalLink";

export function AboutTab(): ReactElement {
  return (
    <div className="config-tab-stack">
      <section className="config-section" aria-labelledby="config-about-heading">
        <h2 id="config-about-heading" className="config-section__title">
          Libration
        </h2>
        <p className="config-section__hint">
          Copyright © 2026 Ken McDonald. Free software: you may use, study, share, and change it under the GNU Affero
          General Public License, version 3. It comes without any warranty.
        </p>
        <ul className="config-links">
          <li>
            <ExternalLink href={SOURCE_CODE_URL}>Source code</ExternalLink>
          </li>
          <li>
            <ExternalLink href="/LICENSE.txt">License of Libration</ExternalLink>
          </li>
          <li>
            <ExternalLink href={NOTICES_PATH}>All notices and license texts</ExternalLink>
          </li>
        </ul>
      </section>
      <section className="config-section" aria-labelledby="config-credits-heading">
        <h2 id="config-credits-heading" className="config-section__title">
          Made with the work of others
        </h2>
        <p className="config-section__hint">
          Each part keeps its own license. Those who made them do not endorse Libration.
        </p>
        {REGISTER_GROUPS.map(({ id, title }) => (
          <section key={id} aria-labelledby={`config-credits-${id}`}>
            <h3 id={`config-credits-${id}`} className="config-section__title config-section__title--sub">
              {title}
            </h3>
            <ul className="config-credits">
              {REGISTER.filter(({ group }) => group === id).map((entry) => (
                <Credit key={entry.id} entry={entry} />
              ))}
            </ul>
          </section>
        ))}
      </section>
    </div>
  );
}

function Credit({ entry }: { entry: RegisterEntry }): ReactElement {
  const licence = LICENCES[entry.licence];
  return (
    <li>
      <ExternalLink href={entry.source}>{entry.title}</ExternalLink>
      <p className="config-section__hint">
        {entry.credit}.{" "}
        {licence.url === undefined ? licence.name : <ExternalLink href={licence.url}>{licence.name}</ExternalLink>}.
        {entry.changes === undefined ? null : ` ${entry.changes}`}
        {entry.note === undefined ? null : ` ${entry.note}`}
      </p>
    </li>
  );
}
