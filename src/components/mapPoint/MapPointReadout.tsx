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
import type { CardText } from "../../core/cardText";
import type { FlightQuery } from "../../core/flightNumber";
import type { MapPointPin, MapPointText } from "../../core/mapPoint";
import "./MapPointReadout.css";

/** Where a place is on the canvas, as fractions of its width and height. */
export type CanvasPlace = { readonly x: number; readonly y: number };

/** Moves the readout with the map, between React renders; null hides it while it is out of view. */
export function placeMapPointReadout(element: HTMLElement, place: CanvasPlace | null): void {
  element.style.visibility = place === null ? "hidden" : "visible";
  if (place !== null) {
    element.style.left = `${place.x * 100}%`;
    element.style.top = `${place.y * 100}%`;
    element.style.setProperty("--place-y", String(place.y));
    element.classList.toggle("map-point--card-left", place.x > 0.5);
  }
}

/** Marks a clicked place and says where it is, and its time by the clock and by the Sun. */
export function MapPointReadout(props: {
  text: MapPointText;
  onAddPin: (pin: MapPointPin) => void;
  onWatchFlight: (query: FlightQuery) => void;
  onClose: () => void;
  elementRef: RefObject<HTMLDivElement | null>;
}): ReactElement {
  const { aircraft, satellite, storm, volcano, earthquake, flood, fire, sea, weather, landRisks } = props.text;
  const flight = aircraft?.query;
  return (
    <div ref={props.elementRef} className="map-point" style={UNPLACED}>
      <span className="map-point__mark" aria-hidden />
      <section className="map-point__card" aria-label="Clicked place">
        <div>
          {aircraft ? <p className="map-point__city">{aircraft.name}</p> : null}
          {aircraft?.movement ? <p className="map-point__position">{aircraft.movement}</p> : null}
          {satellite ? (
            <>
              <p className="map-point__satellite">{satellite.name}</p>
              {satellite.details.map((detail) => (
                <p key={detail} className="map-point__detail">
                  {detail}
                </p>
              ))}
            </>
          ) : null}
          {storm ? (
            <>
              <p className="map-point__storm">{storm.name}</p>
              {[...(storm.strength ? [storm.strength] : []), ...storm.details].map((detail) => (
                <p key={detail} className="map-point__detail">
                  {detail}
                </p>
              ))}
            </>
          ) : null}
          {volcano ? <CardPart className="map-point__volcano" text={volcano} /> : null}
          {earthquake ? <CardPart className="map-point__earthquake" text={earthquake} /> : null}
          {flood ? <CardPart className="map-point__flood" text={flood} /> : null}
          {fire ? (
            <>
              <p className="map-point__fire">{fire.name}</p>
              <p className="map-point__detail">{fire.seen}</p>
            </>
          ) : null}
          {props.text.city ? <p className="map-point__city">{props.text.city}</p> : null}
          <p className="map-point__position">{props.text.position}</p>
          {[...weather, ...landRisks].map((line) => (
            <p key={line} className="map-point__detail">
              {line}
            </p>
          ))}
          {sea ? (
            <>
              <p className="map-point__detail">{sea.name}</p>
              {sea.details.map((detail) => (
                <p key={detail} className="map-point__detail">
                  {detail}
                </p>
              ))}
            </>
          ) : null}
          {props.text.clocks.map(({ time, zone }) => (
            <p key={zone} className="map-point__time">
              <span>{time}</span>
              <br />
              {zone}
            </p>
          ))}
          <p className="map-point__time">
            Solar time <span>{props.text.solarTime}</span>
          </p>
          {props.text.clocks.length > 0 ? (
            <a
              className="map-point__credit"
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              Time zones © OpenStreetMap
            </a>
          ) : null}
          {flight ? (
            <button
              type="button"
              className="map-point__action"
              onClick={() => props.onWatchFlight(flight)}
            >
              Watch this flight
            </button>
          ) : null}
          <button
            type="button"
            className="map-point__action"
            onClick={() => props.onAddPin(props.text.pin)}
          >
            Add pin
          </button>
        </div>
        <button
          type="button"
          className="map-point__close"
          aria-label="Close clicked place"
          onClick={props.onClose}
        >
          <svg viewBox="0 0 12 12" aria-hidden>
            <path d="M3 3l6 6M9 3l-6 6" />
          </svg>
        </button>
      </section>
    </div>
  );
}

/** What is known of a thing that is drawn there, and where to read more. */
function CardPart(props: { className: string; text: CardText }): ReactElement {
  const { name, details, links } = props.text;
  return (
    <>
      <p className={props.className}>{name}</p>
      {details.map((detail) => (
        <p key={detail} className="map-point__detail">
          {detail}
        </p>
      ))}
      {links.map(({ label, href }) => (
        <p key={href} className="map-point__detail">
          <a className="map-point__link" href={href} target="_blank" rel="noreferrer">
            {label}
          </a>
        </p>
      ))}
    </>
  );
}

const UNPLACED = { visibility: "hidden" } as const;
