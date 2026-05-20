import type { Chart, Lane, Note } from "./chartTypes";

export const STORAGE_KEY = "rhythm-chart-mvp";

export const DEFAULT_CHART: Chart = {
  title: "Untitled Chart",
  bpm: 120,
  offsetMs: 0,
  notes: [],
};

function isLane(value: unknown): value is Lane {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

function normalizeNote(value: unknown): Note | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const note = value as Partial<Note>;
  if (
    typeof note.id !== "string" ||
    !isLane(note.lane) ||
    typeof note.startTick !== "number" ||
    !Number.isFinite(note.startTick)
  ) {
    return null;
  }

  const normalized: Note = {
    id: note.id,
    lane: note.lane,
    startTick: Math.max(0, Math.round(note.startTick)),
  };

  if (typeof note.endTick === "number" && Number.isFinite(note.endTick) && note.endTick > normalized.startTick) {
    normalized.endTick = Math.round(note.endTick);
  }

  return normalized;
}

export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => a.startTick - b.startTick || a.lane - b.lane);
}

export function normalizeChart(value: unknown): Chart {
  if (!value || typeof value !== "object") {
    return DEFAULT_CHART;
  }

  const chart = value as Partial<Chart>;
  const notes = Array.isArray(chart.notes)
    ? chart.notes.map(normalizeNote).filter((note): note is Note => note !== null)
    : [];

  return {
    title: typeof chart.title === "string" && chart.title.trim() ? chart.title : DEFAULT_CHART.title,
    bpm: typeof chart.bpm === "number" && Number.isFinite(chart.bpm) ? Math.max(1, chart.bpm) : DEFAULT_CHART.bpm,
    offsetMs:
      typeof chart.offsetMs === "number" && Number.isFinite(chart.offsetMs) ? Math.round(chart.offsetMs) : DEFAULT_CHART.offsetMs,
    notes: sortNotes(notes),
  };
}

export function loadChart(): Chart {
  if (typeof window === "undefined") {
    return DEFAULT_CHART;
  }

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    return DEFAULT_CHART;
  }

  try {
    return normalizeChart(JSON.parse(stored));
  } catch {
    return DEFAULT_CHART;
  }
}

export function saveChart(chart: Chart): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeChart(chart)));
}

