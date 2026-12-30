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

/** Event playback controls: what the Data tab's playback buttons do and what they show. */

import { useCallback, useMemo, useRef, useState, type MutableRefObject } from "react";
import type { EventPlaybackSessionUi } from "../components/config/EventPlaybackPanel";
import type { LibrationConfigV2 } from "../config/v2/librationConfig";
import {
  eventPlaybackCanGoNext,
  eventPlaybackCanGoPrevious,
  pauseEventPlaybackSequence,
  resetEventPlaybackCurrentEvent,
  resumeEventPlaybackSequence,
  skipEventPlaybackEvent,
  startEventPlaybackSequence,
  stopEventPlaybackSequence,
} from "../core/eventPlayback/eventPlaybackSequence";
import { milkyWayViewingConditionsAt } from "../core/milkyWayViewingWindows";
import { resolveReferenceCityObserverLocation } from "../core/referenceCityObserver";
import {
  eventPlaybackLiveLoop,
  eventPlaybackNavigatorForV2,
  eventPlaybackStructuralFingerprint,
  findFirstPlaybackEvent,
  type EventPlaybackListedEvent,
} from "./eventPlaybackRuntime";
import type { EventPlaybackState, ProductClock } from "./productClock";

type EventPlaybackView = Pick<
  EventPlaybackSessionUi,
  | "phase"
  | "currentIndex"
  | "eventCount"
  | "currentTitle"
  | "currentDateLabel"
  | "extraStatusLines"
  | "emptyMessage"
>;

function extraStatusLines(
  event: EventPlaybackListedEvent | null | undefined,
  productUtcMs: number,
  observer: ReturnType<typeof resolveReferenceCityObserverLocation>,
): string[] {
  if (!event?.milkyWay) {
    return [];
  }
  const lines: string[] = [event.milkyWay.cityName];
  lines.push(`Peak GC altitude ${event.milkyWay.peakAltitudeDeg.toFixed(1)}°`);
  if (
    observer &&
    productUtcMs >= event.milkyWay.startUtcMs &&
    productUtcMs < event.milkyWay.endUtcMs
  ) {
    const instant = milkyWayViewingConditionsAt(productUtcMs, observer);
    if (instant?.qualifies) {
      lines.push("Active viewing window");
    }
  }
  return lines;
}

function playbackView(
  state: EventPlaybackState,
  productUtcMs: number,
  observer: ReturnType<typeof resolveReferenceCityObserverLocation>,
  emptyMessage: string | null,
): EventPlaybackView {
  const event = state.current;
  return {
    phase: state.phase,
    currentIndex: state.index,
    eventCount: null,
    currentTitle: event?.title ?? null,
    currentDateLabel: event?.dateLabel ?? null,
    extraStatusLines: extraStatusLines(event, productUtcMs, observer),
    emptyMessage: state.phase === "inactive" ? emptyMessage : null,
  };
}

export function useEventPlayback(
  clock: ProductClock,
  workingV2Ref: MutableRefObject<LibrationConfigV2>,
  updateConfig: (updater: (draft: LibrationConfigV2) => void) => void,
): { session: EventPlaybackSessionUi; publish: (state: EventPlaybackState) => void } {
  const emptyMessageRef = useRef<string | null>(null);
  const [view, setView] = useState(() =>
    playbackView(clock.eventPlayback, clock.productInstantMs, null, null),
  );

  /** Shows a playback state, re-rendering only when something visible changed. */
  const publish = useCallback(
    (state: EventPlaybackState) => {
      const next = playbackView(
        state,
        clock.productInstantMs,
        resolveReferenceCityObserverLocation(workingV2Ref.current.chrome.displayTime),
        emptyMessageRef.current,
      );
      setView((prev) =>
        prev.phase === next.phase &&
        prev.currentIndex === next.currentIndex &&
        prev.eventCount === next.eventCount &&
        prev.currentTitle === next.currentTitle &&
        prev.currentDateLabel === next.currentDateLabel &&
        prev.emptyMessage === next.emptyMessage &&
        prev.extraStatusLines.join("\n") === next.extraStatusLines.join("\n")
          ? prev
          : next,
      );
    },
    [clock, workingV2Ref],
  );

  const startDemoAt = useCallback(
    (iso: string) => {
      updateConfig((draft) => {
        draft.data.mode = "demo";
        draft.data.demoTime.enabled = true;
        draft.data.demoTime.startIsoUtc = iso;
      });
    },
    [updateConfig],
  );

  const handleStart = useCallback(() => {
    const current = clock.eventPlayback;
    if (current.phase === "paused") {
      clock.eventPlayback = resumeEventPlaybackSequence(current);
      clock.pendingTransport = "resume";
      publish(clock.eventPlayback);
      return;
    }
    const v2 = workingV2Ref.current;
    const first = findFirstPlaybackEvent(v2);
    const navigator = eventPlaybackNavigatorForV2(v2);
    const key = eventPlaybackStructuralFingerprint(v2);
    if (!first || !navigator) {
      emptyMessageRef.current = "No matching events";
      clock.eventPlayback = stopEventPlaybackSequence(clock.eventPlayback);
      publish(clock.eventPlayback);
      return;
    }
    emptyMessageRef.current = null;
    const started = startEventPlaybackSequence(first, eventPlaybackLiveLoop(v2), key, navigator);
    clock.eventPlayback = started.state;
    if (started.jumpToIsoUtc) {
      startDemoAt(started.jumpToIsoUtc);
    }
    clock.pendingTransport = "resume";
    publish(started.state);
  }, [clock, startDemoAt, publish, workingV2Ref]);

  const handlePause = useCallback(() => {
    clock.eventPlayback = pauseEventPlaybackSequence(clock.eventPlayback);
    clock.pendingTransport = "pause";
    publish(clock.eventPlayback);
  }, [clock, publish]);

  const handleReset = useCallback(() => {
    const result = resetEventPlaybackCurrentEvent(clock.eventPlayback);
    clock.eventPlayback = result.state;
    if (result.jumpToIsoUtc) {
      startDemoAt(result.jumpToIsoUtc);
      clock.pendingTransport = "reset";
    }
    publish(result.state);
  }, [clock, startDemoAt, publish]);

  const handleStop = useCallback(() => {
    clock.eventPlayback = stopEventPlaybackSequence(clock.eventPlayback);
    clock.pendingTransport = "pause";
    publish(clock.eventPlayback);
  }, [clock, publish]);

  const handleSkip = useCallback(
    (delta: number) => {
      const v2 = workingV2Ref.current;
      const navigator = eventPlaybackNavigatorForV2(v2);
      if (!navigator) {
        return;
      }
      const result = skipEventPlaybackEvent(clock.eventPlayback, delta, navigator);
      clock.eventPlayback = result.state;
      if (result.jumpToIsoUtc) {
        startDemoAt(result.jumpToIsoUtc);
        if (result.state.phase === "playing") {
          clock.pendingTransport = "resume";
        }
      }
      publish(result.state);
    },
    [clock, startDemoAt, publish, workingV2Ref],
  );

  const handleDeactivate = useCallback(() => {
    clock.eventPlayback = stopEventPlaybackSequence(clock.eventPlayback);
    publish(clock.eventPlayback);
  }, [clock, publish]);

  const session = useMemo<EventPlaybackSessionUi>(
    () => ({
      phase: view.phase,
      currentIndex: view.currentIndex,
      eventCount: view.eventCount,
      currentTitle: view.currentTitle,
      currentDateLabel: view.currentDateLabel,
      extraStatusLines: view.extraStatusLines,
      emptyMessage: view.emptyMessage,
      canGoPrevious: eventPlaybackCanGoPrevious(clock.eventPlayback),
      canGoNext: eventPlaybackCanGoNext(clock.eventPlayback),
      onStart: handleStart,
      onPause: handlePause,
      onReset: handleReset,
      onStop: handleStop,
      onPrevious: () => handleSkip(-1),
      onNext: () => handleSkip(1),
      onDeactivate: handleDeactivate,
    }),
    [
      clock,
      view,
      handleDeactivate,
      handlePause,
      handleReset,
      handleSkip,
      handleStart,
      handleStop,
    ],
  );

  return { session, publish };
}
