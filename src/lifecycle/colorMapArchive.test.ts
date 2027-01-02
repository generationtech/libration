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

import { describe, expect, it, vi } from "vitest";
import type { SeaKind } from "../core/seaInColor";
import { encodeRgbaPng } from "./cloudsPng";
import { gibsSeaSteps } from "./gibsSeaColorMaps";
import type { ArchiveSlot } from "./productTimeArchive";
import { colorMapArchiveSource } from "./colorMapArchive";
import { createSeaMapLoader, paintSeaMap, seaMapUrl } from "./seaArchiveImages";
import {
  MAP_DAY_MS,
  type ColorMapRequest,
  type PaintMapRequest,
  type PaintedMap,
} from "./worldPicture";

const NOW = Date.UTC(2027, 0, 1, 20);
const TODAY = Date.UTC(2027, 0, 1);
const THEN = Date.UTC(2015, 10, 20, 9);
const THAT_DAY = Date.UTC(2015, 10, 20);
const { signal } = new AbortController();
const PAINTED: PaintedMap = {
  png: new Uint8Array([1]),
  grid: { kind: "seaTemperature", width: 1, height: 1, steps: Uint8Array.of(1) },
};

const planOf = (utcMs: number, speed = 1, kind: SeaKind = "seaTemperature") =>
  colorMapArchiveSource(kind).plan({ utcMs, speed }, NOW);
const slotsOf = (...args: Parameters<typeof planOf>): readonly ArchiveSlot[] => {
  const plan = planOf(...args);
  if ("none" in plan) throw new Error(plan.none);
  return plan.slots;
};
const days = (...args: Parameters<typeof planOf>) =>
  slotsOf(...args).map(({ fromMs, toMs }) => (toMs - fromMs) / MAP_DAY_MS);

describe("which maps of the sea are wanted", () => {
  it("is a quick and then a detailed one of the same day while time stands still or runs as usual", () => {
    for (const speed of [0, 1]) {
      const slots = slotsOf(THEN, speed);
      expect(slots.map(({ fromMs }) => fromMs)).toEqual([THAT_DAY, THAT_DAY]);
      expect(slots.map(({ isDetailed }) => isDetailed ?? false)).toEqual([false, true]);
      expect(new Set(slots.map(({ key }) => key)).size).toBe(2);
    }
  });

  it("is only a quick one from before there were detailed ones", () => {
    expect(days(Date.UTC(1998, 0, 1))).toEqual([1]);
    expect(days(Date.UTC(2015, 0, 1), 1, "seaTemperatureAnomaly")).toEqual([1]);
  });

  it("is fewer the faster time runs, and the next one early", () => {
    expect(days(THEN, 3_600)).toEqual([1, 1]);
    expect(days(THEN, -86_400)).toEqual([4, 4]);
    expect(days(THEN, 604_800)).toEqual([28, 28]);
  });

  it("is none outside the record, or faster than maps arrive", () => {
    expect(planOf(Date.UTC(1981, 7, 31))).toEqual({ none: "before" });
    expect(planOf(Date.UTC(2002, 7, 31), 1, "seaIce")).toEqual({ none: "before" });
    expect(planOf(NOW + MAP_DAY_MS)).toEqual({ none: "future" });
    expect(planOf(THEN, 2_592_000)).toEqual({ none: "fast" });
  });
});

describe("the map handed on", () => {
  const view = async (slot: ArchiveSlot, hasDetailed = true) => {
    const asked: ColorMapRequest[] = [];
    const revokeObjectURL = vi.fn();
    const source = colorMapArchiveSource("seaTemperature", {
      nowMs: () => NOW,
      loadMap: async (request) => {
        asked.push(request);
        return request.detailed && !hasDetailed ? null : { ...PAINTED, dayMs: THAT_DAY };
      },
      createObjectURL: () => "blob:sea",
      revokeObjectURL,
    });
    return { view: await source.load(slot, signal), asked, source, revokeObjectURL };
  };

  it("carries its day and its numbers, and its address is let go of", async () => {
    const { view: shown, source, revokeObjectURL } = await view(slotsOf(THEN)[0]!);
    expect(shown).toMatchObject({
      src: "blob:sea",
      validTimeMs: THAT_DAY,
      origin: "archive",
      colorMapGrid: PAINTED.grid,
    });
    source.discard?.(shown!);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:sea");
  });

  it("is the quick one on a day without a detailed one", async () => {
    const { view: shown, asked } = await view(slotsOf(THEN)[1]!, false);
    expect(shown).not.toBeNull();
    expect(asked.map(({ detailed }) => detailed)).toEqual([true, false]);
  });
});

describe("finding the map", () => {
  function setup(newest: string, isHeld: (dayMs: number) => boolean = () => true) {
    const asked: PaintMapRequest<SeaKind>[] = [];
    const urls: string[] = [];
    const load = createSeaMapLoader(
      async (request) => {
        asked.push(request);
        return isHeld(request.dayMs) ? PAINTED : null;
      },
      async (url) => {
        urls.push(url);
        return new Response(`<Domain>${newest}</Domain>`, { headers: { "content-type": "text/xml" } });
      },
    );
    return { load, asked, urls };
  }
  const request = (atMs: number, wallMs = NOW): ColorMapRequest<SeaKind> => ({
    kind: "seaTemperature",
    atMs,
    wallMs,
    detailed: false,
  });

  it("takes the newest for the present, and paints it once", async () => {
    const { load, asked, urls } = setup("2026-12-23/2026-12-31/P1D");
    for (let hour = 0; hour < 3; hour++) {
      const map = await load(request(NOW, NOW + hour * 3_600_000), signal);
      expect(map?.dayMs).toBe(TODAY - MAP_DAY_MS);
    }
    expect(asked).toHaveLength(1);
    expect(urls[0]).toContain("/GHRSST_L4_MUR25_Sea_Surface_Temperature/default/2km/all/2026-12-22--2027-01-01.xml");
  });

  it("takes the day itself for the past, without asking for the newest", async () => {
    const { load, urls } = setup("");
    expect((await load(request(THEN), signal))?.dayMs).toBe(THAT_DAY);
    expect(urls).toEqual([]);
  });

  it("takes the day before for a missing one, but looks no further than three days", async () => {
    const gap = setup("", (dayMs) => dayMs <= THAT_DAY - 2 * MAP_DAY_MS);
    expect((await gap.load(request(THEN), signal))?.dayMs).toBe(THAT_DAY - 2 * MAP_DAY_MS);
    const empty = setup("", () => false);
    expect(await empty.load(request(THEN), signal)).toBeNull();
    expect(empty.asked).toHaveLength(4);
  });

  it("does not look for one from before the record", async () => {
    const first = setup("", () => false);
    expect(await first.load(request(Date.UTC(1981, 8, 2)), signal)).toBeNull();
    expect(first.asked).toHaveLength(2);
  });

  it("shows none for the present when NASA lists none of late", async () => {
    expect(await setup("").load(request(NOW), signal)).toBeNull();
    expect(await setup("2026-12-20").load(request(NOW), signal)).toBeNull();
  });

  it("fails when NASA cannot be asked, so that it is tried again", async () => {
    const load = createSeaMapLoader(
      async () => null,
      async () => new Response("", { status: 503 }),
    );
    await expect(load(request(NOW), signal)).rejects.toThrow();
  });
});

describe("one map from NASA", () => {
  const day: PaintMapRequest<SeaKind> = { kind: "seaIce", dayMs: THAT_DAY, detailed: false };
  const answering = (rgba: number[]) => async () =>
    new Response(encodeRgbaPng(1, 1, Uint8Array.from(rgba)) as Uint8Array<ArrayBuffer>, {
      headers: { "content-type": "image/png" },
    });

  it("is asked for by day, at two sizes, from the record that has it", () => {
    const paramsOf = (request: PaintMapRequest<SeaKind>) => new URL(seaMapUrl(request)).searchParams;
    expect(paramsOf(day).get("TIME")).toBe("2015-11-20");
    expect(paramsOf(day).get("LAYERS")).toBe("GHRSST_L4_MUR25_Sea_Ice_Concentration");
    expect(paramsOf(day).get("WIDTH")).toBe("1440");
    const detailed = paramsOf({ ...day, detailed: true });
    expect(detailed.get("LAYERS")).toBe("GHRSST_L4_MUR_Sea_Ice_Concentration");
    expect(detailed.get("WIDTH")).toBe("3600");
    const early = paramsOf({ kind: "seaTemperature", dayMs: Date.UTC(1998, 0, 1), detailed: false });
    expect(early.get("LAYERS")).toBe("GHRSST_L4_AVHRR-OI_Sea_Surface_Temperature");
  });

  it("is painted and read", async () => {
    const color = [...gibsSeaSteps("seaIce")].find(([, step]) => step === 90)![0];
    const painted = await paintSeaMap(
      day,
      signal,
      answering([color >> 16, (color >> 8) & 255, color & 255, 255]),
    );
    expect([...painted!.grid.steps]).toEqual([91]);
  });

  it("is none when it comes empty, as on a missing day", async () => {
    expect(await paintSeaMap(day, signal, answering([0, 0, 0, 0]))).toBeNull();
  });
});
