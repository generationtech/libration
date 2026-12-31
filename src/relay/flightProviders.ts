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
/** What the app says about each provider of flight data that it can ask. */

import type { FlightProviderId } from "./relayApi";

export type FlightProviderInfo = {
  readonly name: string;
  /** What its licence asks to be shown with its data. */
  readonly credit: string;
};

export const FLIGHT_PROVIDERS: Readonly<Record<FlightProviderId, FlightProviderInfo>> = {
  adsbLol: { name: "adsb.lol", credit: "Flight: adsb.lol (ODbL)" },
  openSky: { name: "OpenSky", credit: "Aircraft: The OpenSky Network, https://opensky-network.org" },
};
