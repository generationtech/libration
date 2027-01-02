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

/**
 * Everything in Libration that others made, and on what terms: the one list that the credits in the app, the notices
 * file of the build, and the gate all read. `register.test.ts` fails when a file, a font, or a place the app asks for
 * data is missing here. Code from npm is not listed: `tools/licensing/` finds it in the build itself.
 */

export type LicenceId =
  | "CC0-1.0"
  | "CC-BY-4.0"
  | "ODbL-1.0"
  | "ODC-By-1.0"
  | "OFL-1.1"
  | "public-domain"
  | "provider-terms";

export const LICENCES: Readonly<Record<LicenceId, { readonly name: string; readonly url?: string }>> = {
  "CC0-1.0": {
    name: "CC0 1.0, public domain",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  "CC-BY-4.0": { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
  "ODbL-1.0": { name: "ODbL 1.0", url: "https://opendatacommons.org/licenses/odbl/1-0/" },
  "ODC-By-1.0": { name: "ODC-By 1.0", url: "https://opendatacommons.org/licenses/by/1-0/" },
  "OFL-1.1": { name: "SIL Open Font License 1.1", url: "https://openfontlicense.org/" },
  "public-domain": { name: "Public domain" },
  "provider-terms": { name: "The provider’s terms" },
};

export type RegisterGroup = "maps" | "data" | "fonts" | "live";

export const REGISTER_GROUPS: readonly { readonly id: RegisterGroup; readonly title: string }[] = [
  { id: "maps", title: "Maps" },
  { id: "data", title: "Data" },
  { id: "fonts", title: "Fonts" },
  { id: "live", title: "Live sources" },
];

export type RegisterEntry = {
  readonly id: string;
  readonly group: RegisterGroup;
  readonly title: string;
  /** Who is named, in the words they ask for where they ask for any. */
  readonly credit: string;
  readonly licence: LicenceId;
  readonly source: string;
  /** What Libration did to it. Several licences ask for this to be said. */
  readonly changes?: string;
  /** Anything else a reader must know, such as what it may not be used for. */
  readonly note?: string;
  /** Files from the root of the repository; a name that ends in `/` stands for all in that folder. */
  readonly files?: readonly string[];
  /** The file with the licence as its holder gives it. */
  readonly licenceFile?: string;
  /** Origins that live data comes from. */
  readonly origins?: readonly string[];
};

const FONTS = "src/assets/fonts";

export const REGISTER: readonly RegisterEntry[] = [
  {
    id: "blue-marble",
    group: "maps",
    title: "Blue Marble: Next Generation",
    credit: "NASA Earth Observatory, Reto Stöckli",
    licence: "public-domain",
    source: "https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/",
    changes: "Resized, cut into tiles, and repaired in one corner. The map with a bright sea is recolored.",
    files: [
      "assets-source/maps/blue-marble/",
      "public/maps/detail/equirect-world-blue-marble-tb-v1/",
      "public/maps/variants/",
      "public/maps/previews/equirect-world-blue-marble-bm-v1-thumb.jpg",
      "public/maps/previews/equirect-world-blue-marble-t-v1-thumb.jpg",
      "public/maps/previews/equirect-world-blue-marble-tb-v1-thumb.jpg",
      "public/maps/world-equirectangular.jpg",
      "public/maps/previews/world-equirectangular-thumb.jpg",
    ],
  },
  {
    id: "black-marble",
    group: "maps",
    title: "Black Marble 2016, city lights",
    credit: "NASA Earth Observatory, Joshua Stevens; Suomi NPP VIIRS data from Miguel Román, NASA GSFC",
    licence: "public-domain",
    source: "https://science.nasa.gov/svs/black-marble-2016/",
    changes: "Cut into tiles.",
    files: [
      "public/maps/composition/",
      "public/maps/detail/equirect-world-night-lights-viirs-v1/",
    ],
  },
  {
    id: "political-map",
    group: "maps",
    title: "Political map",
    credit: "Made with Natural Earth",
    licence: "public-domain",
    source: "https://www.naturalearthdata.com/",
    changes: "Drawn by Libration from the boundaries and coastlines.",
    files: [
      "assets-source/maps/natural-earth/",
      "public/maps/world-equirectangular-political.jpg",
      "public/maps/previews/world-equirectangular-political-thumb.jpg",
    ],
  },
  {
    id: "geology-map",
    group: "maps",
    title: "Geologic provinces of the world",
    credit: "U.S. Geological Survey",
    licence: "public-domain",
    source: "https://commons.wikimedia.org/wiki/File:World_geologic_provinces.jpg",
    changes: "Resized.",
    files: [
      "public/maps/world-equirectangular-geology.jpg",
      "public/maps/previews/world-equirectangular-geology-thumb.jpg",
    ],
  },
  {
    id: "etopo",
    group: "maps",
    title: "ETOPO 2022 Global Relief Model",
    credit: "NOAA National Centers for Environmental Information",
    licence: "CC0-1.0",
    source: "https://doi.org/10.25921/fd45-gt74",
    changes: "Colored and shaded.",
    note: "Not for navigation.",
    files: [
      "public/maps/world-equirectangular-bathymetry.jpg",
      "public/maps/previews/world-equirectangular-bathymetry-thumb.jpg",
    ],
  },
  {
    id: "modis-land-cover",
    group: "maps",
    title: "MODIS Land Cover Type",
    credit: "M. Friedl and D. Sulla-Menashe, NASA LP DAAC. We acknowledge the use of imagery provided by services from NASA’s Global Imagery Browse Services (GIBS), part of NASA’s Earth Science Data and Information System (ESDIS)",
    licence: "public-domain",
    source: "https://nasa-gibs.github.io/gibs-api-docs/",
    changes: "Resized.",
    files: [
      "public/maps/world-equirectangular-landcover.jpg",
      "public/maps/previews/world-equirectangular-landcover-thumb.jpg",
    ],
  },
  {
    id: "koppen-geiger",
    group: "maps",
    title: "Present and future Köppen-Geiger climate classification maps at 1-km resolution",
    credit: "H. E. Beck, N. E. Zimmermann, T. R. McVicar, N. Vergopolan, A. Berg, and E. F. Wood, 2018",
    licence: "CC-BY-4.0",
    source: "https://doi.org/10.6084/m9.figshare.6396959",
    changes: "Resized and colored; the map of the present climate only.",
    files: [
      "public/maps/world-equirectangular-climate.jpg",
      "public/maps/previews/world-equirectangular-climate-thumb.jpg",
    ],
  },
  {
    id: "gpw",
    group: "maps",
    title: "Gridded Population of the World, Version 4: Population Density, Revision 11",
    credit: "Center for International Earth Science Information Network (CIESIN), Columbia University, 2018; NASA Socioeconomic Data and Applications Center (SEDAC)",
    licence: "CC-BY-4.0",
    source: "https://doi.org/10.7927/H49C6VHW",
    changes: "Resized and colored.",
    files: [
      "public/maps/world-equirectangular-population.jpg",
      "public/maps/previews/world-equirectangular-population-thumb.jpg",
    ],
  },
  {
    id: "natural-earth",
    group: "data",
    title: "Cities, country borders, and the coasts that shipping lanes keep to",
    credit: "Made with Natural Earth",
    licence: "public-domain",
    source: "https://www.naturalearthdata.com/",
    changes: "Simplified and packed. The shipping lanes are computed by Libration.",
    files: [
      "src/assets/earth/cities.bin",
      "src/assets/earth/country-borders.bin",
      "src/assets/earth/shipping-lanes.bin",
    ],
  },
  {
    id: "time-zones",
    group: "data",
    title: "Time zone boundaries",
    credit: "© OpenStreetMap contributors, by way of Timezone Boundary Builder",
    licence: "ODbL-1.0",
    source: "https://www.openstreetmap.org/copyright",
    changes: "Laid on a grid and packed. The packed files are under the same license, and are in the source code of Libration with the tools that make them.",
    files: ["src/assets/timezones/"],
    licenceFile: "src/assets/timezones/LICENSE.txt",
  },
  {
    id: "tectonic-plates",
    group: "data",
    title: "Tectonic plates",
    credit: "Hugo Ahlenius, Nordpil, and Peter Bird (“An updated digital model of plate boundaries”, 2003)",
    licence: "ODC-By-1.0",
    source: "https://github.com/fraxen/tectonicplates",
    changes: "Simplified, sorted by kind of boundary, and packed.",
    files: ["src/assets/earth/tectonic-plates.bin"],
  },
  {
    id: "ocean-currents",
    group: "data",
    title: "Drifter climatology of ocean currents",
    credit: "L. C. Laurindo, A. J. Mariano, and R. Lumpkin, 2017; NOAA Global Drifter Program",
    licence: "CC-BY-4.0",
    source: "https://doi.org/10.1016/j.dsr.2017.04.009",
    changes: "Smoothed and traced as lines, with names added.",
    files: ["src/assets/earth/ocean-currents.bin"],
  },
  {
    id: "flight-routes",
    group: "data",
    title: "Flight routes: Global Aviation emissions Inventory based on ADS-B (GAIA), origin-destination statistics",
    credit: "R. Teoh, Z. Engberg, M. Shapiro, L. Dray, and M. E. J. Stettler, 2023",
    licence: "CC-BY-4.0",
    source: "https://doi.org/10.5281/zenodo.8369564",
    changes: "Cut to 180 airports and the routes among them, and drawn as shortest ways.",
    files: ["src/assets/earth/flight-routes.bin"],
  },
  {
    id: "storm-record",
    group: "data",
    title: "Past tropical storms: International Best Track Archive for Climate Stewardship (IBTrACS), version 4r01",
    credit: "NOAA National Centers for Environmental Information. Tracks of the U.S. National Hurricane Center, Central Pacific Hurricane Center, and Joint Typhoon Warning Center. J. Gahtan, K. R. Knapp, C. J. Schreck III, H. J. Diamond, J. P. Kossin, and M. C. Kruk, 2024",
    licence: "public-domain",
    source: "https://doi.org/10.25921/82ty-9e16",
    changes: "Only the columns of U.S. agencies, from 1980 to 2025, every six hours.",
    files: ["src/assets/earth/tropical-storms.bin"],
  },
  {
    id: "volcano-list",
    group: "data",
    title: "Volcanoes of the world",
    credit: "NOAA National Centers for Environmental Information, Global Volcano Locations Database, from Volcanoes of the World by the Global Volcanism Program, Smithsonian Institution",
    licence: "CC0-1.0",
    source: "https://catalog.data.gov/dataset/global-volcano-locations-database",
    changes: "Names are put in their usual order, and last eruptions brought up to date from NASA’s EONET.",
    files: ["src/assets/earth/volcanoes.bin"],
  },
  {
    id: "our-airports",
    group: "data",
    title: "Places of airports",
    credit: "OurAirports",
    licence: "public-domain",
    source: "https://ourairports.com/data/",
    files: ["src/assets/earth/flight-routes.bin"],
  },
  {
    id: "eclipses",
    group: "data",
    title: "Five Millennium Canon of eclipses",
    credit: "Eclipse predictions courtesy of Fred Espenak, NASA/Goddard Space Flight Center, from eclipse.gsfc.nasa.gov, with Jean Meeus",
    licence: "public-domain",
    source: "https://eclipse.gsfc.nasa.gov/SEpubs/copyright.html",
    changes: "Cut to the years that Libration covers. Paths and times at a place are computed by Libration.",
    files: ["src/assets/eclipse/"],
  },
  {
    id: "jost",
    group: "fonts",
    title: "Jost*",
    credit: "The Jost Project Authors",
    licence: "OFL-1.1",
    source: "https://github.com/indestructible-type/Jost",
    files: [`${FONTS}/product/Jost-Variable.ttf`],
    licenceFile: `${FONTS}/product/Jost-OFL.txt`,
  },
  {
    id: "instrument-sans",
    group: "fonts",
    title: "Instrument Sans",
    credit: "The Instrument Sans Project Authors",
    licence: "OFL-1.1",
    source: "https://github.com/Instrument/instrument-sans",
    files: [`${FONTS}/product/InstrumentSans-Variable.ttf`],
    licenceFile: `${FONTS}/product/InstrumentSans-OFL.txt`,
  },
  {
    id: "zeroes",
    group: "fonts",
    title: "Zeroes One and Zeroes Two",
    credit: "Typodermic Fonts",
    licence: "CC0-1.0",
    source: "https://typodermicfonts.com/public-domain/",
    files: [`${FONTS}/source/ZeroesOne-Regular.otf`, `${FONTS}/source/ZeroesTwo-Regular.otf`],
  },
  {
    id: "dotmatrix",
    group: "fonts",
    title: "DotMatrix",
    credit: "The DotMatrix Project Authors",
    licence: "OFL-1.1",
    source: "https://github.com/Gissio/font_DotMatrix",
    files: [`${FONTS}/source/DotMatrix-Regular.ttf`],
    licenceFile: `${FONTS}/source/DotMatrix-OFL.txt`,
  },
  {
    id: "dseg",
    group: "fonts",
    title: "DSEG7 Modern",
    credit: "keshikan",
    licence: "OFL-1.1",
    source: "https://github.com/keshikan/DSEG",
    files: [`${FONTS}/source/DSEG7Modern-Regular.ttf`],
    licenceFile: `${FONTS}/source/DSEG7Modern-OFL.txt`,
  },
  {
    id: "wallpoet",
    group: "fonts",
    title: "Wallpoet",
    credit: "Lars Berggren",
    licence: "OFL-1.1",
    source: "https://fonts.google.com/specimen/Wallpoet",
    files: [`${FONTS}/source/Wallpoet-Regular.ttf`],
    licenceFile: `${FONTS}/source/Wallpoet-OFL.txt`,
  },
  {
    id: "bungee",
    group: "fonts",
    title: "Bungee",
    credit: "The Bungee Project Authors",
    licence: "OFL-1.1",
    source: "https://github.com/djrrb/Bungee",
    files: [`${FONTS}/source/Bungee-Regular.ttf`],
    licenceFile: `${FONTS}/source/Bungee-OFL.txt`,
  },
  {
    id: "libration-flip",
    group: "fonts",
    title: "Libration Flip",
    credit: "Made by Libration from Oswald, by The Oswald Project Authors",
    licence: "OFL-1.1",
    source: "https://github.com/googlefonts/OswaldFont",
    changes: "Letters cut out of split-flap cards.",
    files: [`${FONTS}/source/LibrationFlip-Regular.otf`],
    licenceFile: `${FONTS}/source/LibrationFlip-OFL.txt`,
  },
  {
    id: "celestrak",
    group: "live",
    title: "Orbits of the International Space Station and other satellites",
    credit: "Orbital data: CelesTrak",
    licence: "provider-terms",
    source: "https://celestrak.org/NORAD/documentation/gp-data-formats.php",
    note: "Each file is asked for at most every two hours.",
    files: ["src/dev/satellitesScenario.json"],
    origins: ["https://celestrak.org"],
  },
  {
    id: "wheretheiss",
    group: "live",
    title: "Orbit of the International Space Station, when CelesTrak does not answer",
    credit: "ISS position: wheretheiss.at",
    licence: "provider-terms",
    source: "https://wheretheiss.at/w/developer",
    origins: ["https://api.wheretheiss.at"],
  },
  {
    id: "earthquakes",
    group: "live",
    title: "Earthquakes",
    credit: "U.S. Geological Survey",
    licence: "public-domain",
    source: "https://earthquake.usgs.gov/earthquakes/feed/",
    origins: ["https://earthquake.usgs.gov"],
  },
  {
    id: "volcanoes",
    group: "live",
    title: "Volcanoes",
    credit: "Global Volcanism Program, Smithsonian Institution, by way of NASA’s Earth Observatory Natural Event Tracker (EONET)",
    licence: "provider-terms",
    source: "https://volcano.si.edu/",
    note: "For general information. The Smithsonian allows personal, educational, and other non-commercial use; ask it before any other.",
    origins: ["https://eonet.gsfc.nasa.gov"],
  },
  {
    id: "wildfires",
    group: "live",
    title: "Wildfires",
    credit: "NASA FIRMS and LANCE: active fires from VIIRS and MODIS. We acknowledge the use of imagery provided by services from NASA’s Global Imagery Browse Services (GIBS), part of NASA’s Earth Science Data and Information System (ESDIS)",
    licence: "public-domain",
    source: "https://www.earthdata.nasa.gov/data/tools/firms",
    changes: "Nearby fires are joined into one mark, and weak ones are left out.",
    note: "Satellites see heat, not its cause. Not for tactical decisions or local-scale planning.",
    files: ["src/dev/wildfiresScenario.json"],
    origins: ["https://gibs.earthdata.nasa.gov"],
  },
  {
    id: "storms",
    group: "live",
    title: "Tropical storms and floods",
    credit: "Global Disaster Alert and Coordination System (GDACS), for storms from the bulletins of the warning centers",
    licence: "provider-terms",
    source: "https://www.gdacs.org/",
    note: "Indicative only, and not to be used for decisions without confirmation. Not a warning service.",
    files: ["src/dev/tropicalStormsScenario.json", "src/dev/floodsScenario.ts"],
    origins: ["https://www.gdacs.org"],
  },
  {
    id: "air-quality",
    group: "live",
    title: "Air quality",
    credit: "Weather data by Open-Meteo.com. Contains modified Copernicus Atmosphere Monitoring Service (CAMS) information",
    licence: "CC-BY-4.0",
    source: "https://open-meteo.com/en/docs/air-quality-api",
    changes: "Rounded, and for each place the highest of the indices of the pollutants.",
    note: "The free service is for non-commercial use, up to 10,000 calls a day. Computed by models, not measured, and no health warning. Neither the European Commission nor ECMWF is responsible for any use that may be made of it.",
    files: ["src/dev/airQualityScenario.json"],
    origins: ["https://air-quality-api.open-meteo.com"],
  },
  {
    id: "storm-paths",
    group: "live",
    title: "Possible paths of tropical storms",
    credit: "Based on data and products of the European Centre for Medium-Range Weather Forecasts (ECMWF). © ECMWF",
    licence: "CC-BY-4.0",
    source: "https://www.ecmwf.int/en/forecasts/datasets/open-data",
    changes: "Drawn as lines, and added up into a likelihood.",
    note: "ECMWF does not accept any liability whatsoever for any error or omission in the data, or for any loss or damage arising from their use.",
    files: ["src/dev/tropicalStormsScenario.json", "src/lifecycle/bufrStormTracks.fixture.json"],
    origins: ["https://storage.googleapis.com"],
  },
  {
    id: "weather-forecasts",
    group: "live",
    title: "Temperature, air pressure, wind, waves, and currents of the sea",
    credit: "Based on data and products of the European Centre for Medium-Range Weather Forecasts (ECMWF). © ECMWF",
    licence: "CC-BY-4.0",
    source: "https://www.ecmwf.int/en/forecasts/datasets/open-data",
    changes: "Colored, or drawn as lines or arrows, evened out, and filled in between the times and places that the forecast has numbers for.",
    note: "ECMWF does not accept any liability whatsoever for any error or omission in the data, or for any loss or damage arising from their use.",
    files: [
      "src/dev/seaCurrentsScenario.png",
      "src/dev/wavesScenario.png",
      "src/dev/weatherScenario.png",
      "src/dev/windScenario.png",
    ],
    origins: ["https://storage.googleapis.com"],
  },
  {
    id: "past-weather",
    group: "live",
    title: "Temperature, air pressure, wind, and waves before March 2024",
    credit: "Contains modified Copernicus Climate Change Service information: ERA5 hourly data on single levels (Hersbach et al., doi:10.24381/cds.adbb2d47) and on pressure levels (doi:10.24381/cds.bd0915c6), from the copy that Google keeps (ARCO-ERA5)",
    licence: "CC-BY-4.0",
    source: "https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels",
    changes: "Colored, or drawn as lines or arrows, and evened out.",
    note: "Neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains.",
    files: [],
    origins: ["https://storage.googleapis.com"],
  },
  {
    id: "past-sea-currents",
    group: "live",
    title: "Currents of the sea before 2024",
    credit: "Contains modified Copernicus Climate Change Service (C3S) and Copernicus Marine Environment Monitoring Service (CMEMS) information: GLORYS12, from ARCO-OCEAN by OGS (doi:10.5281/zenodo.17751760)",
    licence: "CC-BY-4.0",
    source: "https://registry.opendata.aws/ogs-arco-ocean/",
    changes: "Drawn as arrows, and evened out.",
    files: [],
    origins: ["https://ogs-arco-ocean.s3.eu-south-1.amazonaws.com"],
  },
  {
    id: "gibs",
    group: "live",
    title: "Rain and snow, the sea in color, clouds in true colors, and clouds at other times",
    credit: "Rain and snow: NASA GPM IMERG. Clouds in true colors: GOES of NOAA, and VIIRS and MODIS of NASA and NOAA. Sea temperature and ice: GHRSST MUR from NASA JPL, and AVHRR-OI from NOAA. We acknowledge the use of imagery provided by services from NASA’s Global Imagery Browse Services (GIBS), part of NASA’s Earth Science Data and Information System (ESDIS)",
    licence: "public-domain",
    source: "https://nasa-gibs.github.io/gibs-api-docs/",
    changes: "Recolored, with parts made transparent.",
    files: [
      "src/dev/precipitationScenario.png",
      "src/dev/seaIceScenario.png",
      "src/dev/seaTemperatureAnomalyScenario.png",
      "src/dev/seaTemperatureScenario.png",
      "src/dev/trueColorCloudsDayScenario.webp",
      "src/dev/trueColorCloudsNightScenario.webp",
      "src/lifecycle/gibsSeaColorMaps.ts",
    ],
    origins: ["https://gibs.earthdata.nasa.gov"],
  },
  {
    id: "fire-danger",
    group: "live",
    title: "Fire danger",
    credit: "Global Wildfire Information System (GWIS), Copernicus Emergency Management Service, © European Union, from a forecast by the European Centre for Medium-Range Weather Forecasts (ECMWF)",
    licence: "CC-BY-4.0",
    source: "https://gwis.jrc.ec.europa.eu/",
    changes: "Recolored, with the lowest class made transparent.",
    note: "A forecast of the weather that fires need, not of fires. Not a warning service.",
    files: ["src/dev/fireDangerScenario.png"],
    origins: ["https://maps.effis.emergency.copernicus.eu"],
  },
  {
    id: "drought",
    group: "live",
    title: "Drought",
    credit: "Contains modified Copernicus Emergency Management Service information, from the Global Drought Observatory (GDO), © European Union",
    licence: "provider-terms",
    source: "https://drought.emergency.copernicus.eu/",
    changes: "Recolored.",
    files: ["src/dev/droughtScenario.png"],
    origins: ["https://drought.emergency.copernicus.eu"],
  },
  {
    id: "aurora",
    group: "live",
    title: "Aurora forecast",
    credit: "NOAA Space Weather Prediction Center (OVATION)",
    licence: "public-domain",
    source: "https://www.swpc.noaa.gov/products/aurora-30-minute-forecast",
    changes: "Drawn as light on the map.",
    files: ["src/dev/auroraScenario.ts"],
    origins: ["https://services.swpc.noaa.gov"],
  },
  {
    id: "clouds",
    group: "live",
    title: "Clouds, in infrared and in true colors",
    credit: "Contains modified EUMETSAT data; includes imagery from satellites of NOAA and JMA",
    licence: "CC-BY-4.0",
    source: "https://www.eumetsat.int/eumetsat-data-licensing",
    changes: "Recolored, with clear sky made transparent; in true colors, joined with the pictures of other satellites.",
    origins: ["https://view.eumetsat.int"],
  },
  {
    id: "lightning-satellite",
    group: "live",
    title: "Lightning over Europe, Africa, the Middle East, and the Atlantic",
    credit: "Contains modified EUMETSAT Meteosat data",
    licence: "CC-BY-4.0",
    source: "https://www.eumetsat.int/eumetsat-data-licensing",
    changes: "Nearby flashes are joined into one mark.",
    files: ["src/dev/lightningScenario.json"],
    origins: ["https://view.eumetsat.int"],
  },
  {
    id: "lightning-network",
    group: "live",
    title: "Lightning over the Americas, the Pacific, and East Asia",
    credit: "Lightning strike density from NOAA’s Ocean Prediction Center, through NOAA nowCOAST",
    licence: "public-domain",
    source: "https://nowcoast.noaa.gov/",
    changes: "Nearby strokes are joined into one mark.",
    note: "NOAA makes it from the data of ground networks, and calls it appropriate for public distribution.",
    files: ["src/dev/lightningScenario.json"],
    origins: ["https://nowcoast.noaa.gov"],
  },
  {
    id: "himawari",
    group: "live",
    title: "Clouds in true colors over East Asia, Australia, and the western Pacific",
    credit: "Japan Meteorological Agency website, satellite imagery of Himawari",
    licence: "provider-terms",
    source: "https://www.jma.go.jp/jma/en/copyright.html",
    changes: "Edited: joined with the pictures of other satellites, by day only.",
    note: "Public Data License 1.0 of Japan, which allows any use with this credit and is compatible with CC BY 4.0.",
    origins: ["https://www.jma.go.jp"],
  },
  {
    id: "flights",
    group: "live",
    title: "Flights",
    credit: "Contains information from adsb.lol, which is made available here under the Open Database License (ODbL)",
    licence: "ODbL-1.0",
    source: "https://www.adsb.lol/docs/open-data/api/",
    origins: ["https://api.adsb.lol"],
  },
  {
    id: "aircraft",
    group: "live",
    title: "All aircraft",
    credit:
      "The OpenSky Network, https://opensky-network.org. Matthias Schäfer, Martin Strohmeier, Vincent Lenders, Ivan Martinovic and Matthias Wilhelm. “Bringing Up OpenSky: A Large-scale ADS-B Sensor Network for Research”. IPSN 2014, pages 83–94",
    licence: "provider-terms",
    source: "https://opensky-network.org/about/terms-of-use",
    origins: ["https://opensky-network.org", "https://auth.opensky-network.org"],
  },
];

/** Files that are Libration's own, in the folders where those of others also are. */
export const OWN_FILES: readonly string[] = [
  "public/libration.svg",
  "src-tauri/icons/",
  "src/assets/composition/",
  "src/assets/earth/README.md",
  `${FONTS}/generated/`,
  "src/assets/maps/",
];

/** The code of Libration itself. Whoever serves a changed version must point `VITE_SOURCE_URL` at theirs. */
export const SOURCE_CODE_URL: string =
  import.meta.env?.VITE_SOURCE_URL ?? "https://github.com/generationtech/libration/tree/claude-era";

/** Where the build puts the full texts. */
export const NOTICES_PATH = "/THIRD_PARTY_NOTICES.txt";
