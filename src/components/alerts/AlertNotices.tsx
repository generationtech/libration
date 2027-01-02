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

import type { ReactElement, RefObject } from "react";
import type { AlertNotice } from "../../app/alertWatch";
import type { CanvasPlace } from "../mapPoint/MapPointReadout";
import "./AlertNotices.css";

const MOST_SHOWN = 4;

/** Moves the marks with the map, between React renders; null hides one while it is out of view. */
export function placeAlertMarks(
  element: HTMLElement,
  places: readonly (CanvasPlace | null)[],
): void {
  Array.from(element.children).forEach((mark, i) => {
    const place = places[i];
    if (!(mark instanceof HTMLElement)) return;
    mark.style.visibility = place ? "visible" : "hidden";
    if (place) {
      mark.style.left = `${place.x * 100}%`;
      mark.style.top = `${place.y * 100}%`;
    }
  });
}

/** Rings at the places of the notices, in their order. */
export function AlertMarks(props: {
  notices: readonly AlertNotice[];
  elementRef: RefObject<HTMLDivElement | null>;
}): ReactElement {
  return (
    <div ref={props.elementRef} className="alert-marks" aria-hidden>
      {props.notices.map(({ key }) => (
        <span key={key} className="alert-mark" style={UNPLACED} />
      ))}
    </div>
  );
}

const UNPLACED = { visibility: "hidden" } as const;

/** What happened, the latest first. The list is always there, so that what comes into it is read out. */
export function AlertNotices(props: {
  notices: readonly AlertNotice[];
  clock: (utcMs: number) => string;
  onShow: (notice: AlertNotice) => void;
  onClose: (key: string) => void;
}): ReactElement {
  const { notices } = props;
  const more = notices.length - MOST_SHOWN;
  return (
    <div className="alert-notices" role="status" aria-label="Alerts">
      {notices.slice(0, MOST_SHOWN).map((notice) => (
        <article key={notice.key} className="alert-notice" aria-label={notice.title}>
          <div>
            <h2 className="alert-notice__title">{notice.title}</h2>
            {notice.details.map((detail) => (
              <p key={detail} className="alert-notice__detail">
                {detail}
              </p>
            ))}
            <p className="alert-notice__foot">
              <button
                type="button"
                className="alert-notice__show"
                aria-label={`Show on the map: ${notice.title}`}
                onClick={() => props.onShow(notice)}
              >
                Show on the map
              </button>
              <span>Told at {props.clock(notice.toldMs)}</span>
            </p>
          </div>
          <button
            type="button"
            className="alert-notice__close"
            aria-label={`Close: ${notice.title}`}
            onClick={() => props.onClose(notice.key)}
          >
            <svg viewBox="0 0 12 12" aria-hidden>
              <path d="M2 2l8 8M10 2l-8 8" />
            </svg>
          </button>
        </article>
      ))}
      {more > 0 ? <p className="alert-notices__more">and {more} more</p> : null}
    </div>
  );
}
