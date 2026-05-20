import { tickToMs } from "./chartTime";
import type { Lane, Note } from "./chartTypes";

export const KEY_TO_LANE: Record<string, Lane> = {
  d: 0,
  f: 1,
  j: 2,
  k: 3,
};

export const JUDGMENT_WINDOWS = {
  perfectMs: 45,
  goodMs: 90,
  missMs: 150,
};

export type ResolvedJudgment = "perfect" | "good" | "miss";

export function getLaneForKey(key: string): Lane | null {
  return KEY_TO_LANE[key.toLowerCase()] ?? null;
}

export function judgeDelta(deltaMs: number): ResolvedJudgment {
  const absoluteDelta = Math.abs(deltaMs);

  if (absoluteDelta <= JUDGMENT_WINDOWS.perfectMs) {
    return "perfect";
  }

  if (absoluteDelta <= JUDGMENT_WINDOWS.goodMs) {
    return "good";
  }

  return "miss";
}

export function isSuccessfulHit(deltaMs: number): boolean {
  return Math.abs(deltaMs) <= JUDGMENT_WINDOWS.goodMs;
}

export function findNearestHittableNote(
  notes: Note[],
  lane: Lane,
  chartTimeMs: number,
  bpm: number,
  resolvedNoteIds: Set<string>,
): Note | null {
  let nearest: Note | null = null;
  let nearestDelta = Number.POSITIVE_INFINITY;

  for (const note of notes) {
    if (note.lane !== lane || resolvedNoteIds.has(note.id)) {
      continue;
    }

    const delta = tickToMs(note.startTick, bpm) - chartTimeMs;
    const absoluteDelta = Math.abs(delta);

    if (absoluteDelta <= JUDGMENT_WINDOWS.goodMs && absoluteDelta < nearestDelta) {
      nearest = note;
      nearestDelta = absoluteDelta;
    }
  }

  return nearest;
}

export function isPastMissWindow(note: Note, chartTimeMs: number, bpm: number): boolean {
  return chartTimeMs - tickToMs(note.startTick, bpm) > JUDGMENT_WINDOWS.missMs;
}

