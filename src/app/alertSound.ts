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

/** The sound of an alert: two soft notes, made by the browser. */

const NOTES_HZ = [659.26, 987.77];
const NOTE_APART_S = 0.22;
const NOTE_LASTS_S = 1.4;
const LOUDNESS = 0.18;

let context: AudioContext | null = null;

/** Silent until someone has touched the page since it loaded, as browsers want it. */
export function playAlertSound(): void {
  if (typeof AudioContext === "undefined") return;
  context ??= new AudioContext();
  const audio = context;
  // What is scheduled while it is suspended would all come at once with the next click.
  void audio.resume().catch(() => undefined);
  if (audio.state === "running") {
    playNotes(audio);
  } else {
    const askedMs = Date.now();
    audio.addEventListener(
      "statechange",
      () => {
        if (audio.state === "running" && Date.now() - askedMs < 1000) playNotes(audio);
      },
      { once: true },
    );
  }
}

function playNotes(audio: AudioContext): void {
  NOTES_HZ.forEach((hz, i) => {
    const startS = audio.currentTime + 0.02 + i * NOTE_APART_S;
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.type = "sine";
    note.frequency.value = hz;
    volume.gain.setValueAtTime(0, startS);
    volume.gain.linearRampToValueAtTime(LOUDNESS, startS + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, startS + NOTE_LASTS_S);
    note.connect(volume).connect(audio.destination);
    note.start(startS);
    note.stop(startS + NOTE_LASTS_S);
  });
}
