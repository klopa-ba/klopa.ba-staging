import { useSyncExternalStore } from "react";
import type { SoundName } from "@/core/orders";

/** The same sounds as in the prototype: [wave, volume, length of a note in seconds, [frequency, start]…]. */
const SOUNDS: Record<SoundName, [OscillatorType, number, number, [number, number][]]> = {
  chime: ["sine", 0.16, 0.3, [[880, 0], [1174, 0.16], [1568, 0.32]]],
  bell: ["triangle", 0.3, 0.9, [[523, 0], [392, 0.35], [523, 1], [392, 1.35]]],
  knock: ["square", 0.1, 0.09, [[330, 0], [330, 0.14], [330, 0.28], [330, 0.7], [330, 0.84], [330, 0.98]]],
  marimba: ["sine", 0.28, 0.22, [[659, 0], [523, 0.13], [659, 0.26], [784, 0.39], [1046, 0.52]]],
  horn: ["sawtooth", 0.07, 0.34, [[294, 0], [440, 0.36], [294, 0.72], [440, 1.08]]],
};
const KEY = "klopa-sound", listeners = new Set<() => void>();
const isOn = () => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };
const listen = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };
/** Whether this device plays sounds. Every tablet and phone decides for itself. */
export const useSound = () => useSyncExternalStore(listen, isOn, () => false);
export function setSound(on: boolean) {
  try { if (on) localStorage.setItem(KEY, "on"); else localStorage.removeItem(KEY); } catch { /* then it stays off */ }
  for (const tell of listeners) tell();
}

let audio: AudioContext | undefined;
/** Browsers allow sound only after somebody touched the page. After a reload the first touch wakes it up again. */
export function wakeSound() {
  try { audio ??= new AudioContext(); void audio.resume(); } catch { /* sound is optional */ }
}
/** Plays a sound after `wait` seconds. `test` plays it even when sound is off. */
export function play(name: string, wait = 0, test = false) {
  if (!test && !isOn()) return;
  wakeSound();
  if (!audio) return;
  const [wave, volume, length, notes] = SOUNDS[name as SoundName] ?? SOUNDS.chime;
  for (const [frequency, at] of notes) {
    const o = audio.createOscillator(), g = audio.createGain(), from = audio.currentTime + wait + at;
    o.type = wave;
    o.frequency.value = frequency;
    g.gain.setValueAtTime(volume, from);
    g.gain.exponentialRampToValueAtTime(0.001, from + length);
    o.connect(g).connect(audio.destination);
    o.start(from);
    o.stop(from + length + 0.02);
  }
}
