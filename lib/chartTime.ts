export const TICKS_PER_BEAT = 192;

export const SNAP_TICKS = {
  "1/2": 96,
  "1/3": 64,
  "1/4": 48,
  "1/6": 32,
  "1/8": 24,
  "1/16": 12,
  "1/32": 6,
} as const;

export type SnapDivision = keyof typeof SNAP_TICKS;

export const SNAP_OPTIONS = Object.keys(SNAP_TICKS) as SnapDivision[];

export function tickToMs(tick: number, bpm: number): number {
  const msPerBeat = 60000 / bpm;
  const msPerTick = msPerBeat / TICKS_PER_BEAT;
  return tick * msPerTick;
}

export function msToTick(ms: number, bpm: number): number {
  const msPerBeat = 60000 / bpm;
  const msPerTick = msPerBeat / TICKS_PER_BEAT;
  return ms / msPerTick;
}

export function snapTick(rawTick: number, snapTickSize: number): number {
  return Math.max(0, Math.round(rawTick / snapTickSize) * snapTickSize);
}

export function getChartTimeMs(currentAudioTimeSeconds: number, offsetMs: number): number {
  return currentAudioTimeSeconds * 1000 - offsetMs;
}

export function getCurrentTick(chartTimeMs: number, bpm: number): number {
  return Math.max(0, Math.round(msToTick(chartTimeMs, bpm)));
}

export function getSnapDivisor(snap: SnapDivision): number {
  return Number(snap.slice(2));
}

export function classifyGridTick(tick: number, selectedSnap: SnapDivision): "beat" | "subdivision" | "triplet" {
  if (tick % TICKS_PER_BEAT === 0) {
    return "beat";
  }

  if (selectedSnap === "1/3" || selectedSnap === "1/6") {
    return "triplet";
  }

  return "subdivision";
}
