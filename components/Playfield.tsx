"use client";

import type { MouseEvent } from "react";
import { classifyGridTick, SNAP_TICKS, TICKS_PER_BEAT, tickToMs, type SnapDivision } from "@/lib/chartTime";
import type { Chart, EditorMode, Lane, Note } from "@/lib/chartTypes";

const LANES: Lane[] = [0, 1, 2, 3];
const LANE_LABELS = ["D", "F", "J", "K"];
const PLAYFIELD_HEIGHT = 720;
const JUDGE_LINE_Y = 610;
const SCROLL_SPEED_PX_PER_MS = 0.42;
const NOTE_HEIGHT = 16;

export type HoldDraft = {
  lane: Lane;
  startTick: number;
} | null;

type PlayfieldProps = {
  chart: Chart;
  mode: EditorMode;
  selectedSnap: SnapDivision;
  currentChartTimeMs: number;
  pressedLanes: Set<Lane>;
  resolvedNoteIds: Set<string>;
  activeHoldIds: Set<string>;
  holdDraft: HoldDraft;
  onEditorClick: (lane: Lane, tick: number, shiftKey: boolean) => void;
};

export function Playfield({
  chart,
  mode,
  selectedSnap,
  currentChartTimeMs,
  pressedLanes,
  resolvedNoteIds,
  activeHoldIds,
  holdDraft,
  onEditorClick,
}: PlayfieldProps) {
  const gridLines = getGridLines(chart.bpm, selectedSnap, currentChartTimeMs);
  const visibleNotes = chart.notes.filter((note) => !resolvedNoteIds.has(note.id));

  function handleLaneClick(lane: Lane, event: MouseEvent<HTMLButtonElement>) {
    if (mode !== "editor") {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const y = event.clientY - rect.top;
    const timeUntilHitMs = (JUDGE_LINE_Y - y) / SCROLL_SPEED_PX_PER_MS;
    const targetMs = currentChartTimeMs + timeUntilHitMs;
    const rawTick = targetMs <= 0 ? 0 : targetMsToTick(targetMs, chart.bpm);
    const snappedTick = Math.round(rawTick / SNAP_TICKS[selectedSnap]) * SNAP_TICKS[selectedSnap];
    onEditorClick(lane, Math.max(0, snappedTick), event.shiftKey);
  }

  return (
    <section className="flex min-h-0 flex-1 items-center justify-center bg-slate-950 p-4">
      <div
        className="relative h-[720px] w-full max-w-3xl overflow-hidden rounded border border-slate-700 bg-slate-950 shadow-2xl shadow-black/30"
        style={{ height: PLAYFIELD_HEIGHT }}
      >
        {gridLines.map((line) => (
          <div
            key={`${line.tick}-${line.y}`}
            className={`pointer-events-none absolute left-0 right-0 ${gridClassName(line.kind)}`}
            style={{ top: line.y }}
          />
        ))}

        <div className="pointer-events-none absolute left-0 right-0 z-20 h-0.5 bg-rose-400 shadow-[0_0_18px_rgba(251,113,133,0.75)]" style={{ top: JUDGE_LINE_Y }} />

        <div className="relative z-10 grid h-full grid-cols-4">
          {LANES.map((lane) => (
            <button
              key={lane}
              type="button"
              onClick={(event) => handleLaneClick(lane, event)}
              className={`relative border-r border-slate-800 text-left outline-none last:border-r-0 ${
                pressedLanes.has(lane) ? "bg-cyan-400/15" : "bg-slate-900/35 hover:bg-slate-800/40"
              } ${mode === "editor" ? "cursor-crosshair" : "cursor-default"}`}
            >
              <span className="absolute bottom-5 left-1/2 z-30 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded border border-slate-600 bg-slate-950/85 font-mono text-lg font-bold text-slate-100">
                {LANE_LABELS[lane]}
              </span>
              {visibleNotes
                .filter((note) => note.lane === lane)
                .map((note) => (
                  <NoteBlock
                    key={note.id}
                    note={note}
                    bpm={chart.bpm}
                    currentChartTimeMs={currentChartTimeMs}
                    active={activeHoldIds.has(note.id)}
                  />
                ))}
              {holdDraft?.lane === lane ? <DraftMarker bpm={chart.bpm} currentChartTimeMs={currentChartTimeMs} tick={holdDraft.startTick} /> : null}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function NoteBlock({ note, bpm, currentChartTimeMs, active }: { note: Note; bpm: number; currentChartTimeMs: number; active: boolean }) {
  const startMs = tickToMs(note.startTick, bpm);
  const y = JUDGE_LINE_Y - (startMs - currentChartTimeMs) * SCROLL_SPEED_PX_PER_MS;
  const isHold = note.endTick !== undefined;

  if (!isHold) {
    return (
      <span
        className="pointer-events-none absolute left-2 right-2 z-20 h-4 rounded bg-cyan-300 shadow-[0_0_14px_rgba(103,232,249,0.5)]"
        style={{ top: y - NOTE_HEIGHT / 2 }}
      />
    );
  }

  const endMs = tickToMs(note.endTick as number, bpm);
  const endY = JUDGE_LINE_Y - (endMs - currentChartTimeMs) * SCROLL_SPEED_PX_PER_MS;
  const consumedTop = active ? Math.min(JUDGE_LINE_Y, endY) : y;
  const bodyTop = Math.min(consumedTop, endY);
  const bodyHeight = Math.max(NOTE_HEIGHT, Math.abs(endY - consumedTop));

  return (
    <span className="pointer-events-none absolute left-2 right-2 z-20" style={{ top: bodyTop, height: bodyHeight }}>
      <span className="absolute inset-x-2 top-0 bottom-0 rounded-sm bg-emerald-400/45" />
      <span className="absolute left-0 right-0 h-4 -translate-y-1/2 rounded bg-emerald-300 shadow-[0_0_14px_rgba(110,231,183,0.55)]" style={{ top: y - bodyTop }} />
      <span className="absolute left-0 right-0 h-4 -translate-y-1/2 rounded bg-emerald-200" style={{ top: endY - bodyTop }} />
    </span>
  );
}

function DraftMarker({ tick, bpm, currentChartTimeMs }: { tick: number; bpm: number; currentChartTimeMs: number }) {
  const y = JUDGE_LINE_Y - (tickToMs(tick, bpm) - currentChartTimeMs) * SCROLL_SPEED_PX_PER_MS;
  return <span className="pointer-events-none absolute left-1 right-1 z-30 h-5 rounded border-2 border-amber-300 bg-amber-300/20" style={{ top: y - 10 }} />;
}

function getGridLines(bpm: number, selectedSnap: SnapDivision, currentChartTimeMs: number) {
  const snap = SNAP_TICKS[selectedSnap];
  const startTick = Math.max(0, targetMsToTick(currentChartTimeMs - JUDGE_LINE_Y / SCROLL_SPEED_PX_PER_MS, bpm) - TICKS_PER_BEAT);
  const endTick = targetMsToTick(currentChartTimeMs + (PLAYFIELD_HEIGHT - JUDGE_LINE_Y) / SCROLL_SPEED_PX_PER_MS, bpm) + TICKS_PER_BEAT * 4;
  const firstTick = Math.max(0, Math.floor(startTick / snap) * snap);
  const lines: Array<{ tick: number; y: number; kind: ReturnType<typeof classifyGridTick> }> = [];

  for (let tick = firstTick; tick <= endTick; tick += snap) {
    const noteMs = tickToMs(tick, bpm);
    const y = JUDGE_LINE_Y - (noteMs - currentChartTimeMs) * SCROLL_SPEED_PX_PER_MS;

    if (y >= -4 && y <= PLAYFIELD_HEIGHT + 4) {
      lines.push({ tick, y, kind: classifyGridTick(tick) });
    }
  }

  return lines;
}

function targetMsToTick(ms: number, bpm: number) {
  return (ms / (60000 / bpm)) * TICKS_PER_BEAT;
}

function gridClassName(kind: ReturnType<typeof classifyGridTick>) {
  switch (kind) {
    case "beat":
      return "h-px bg-slate-100/55";
    case "half":
      return "h-px bg-slate-300/35";
    case "quarter":
      return "h-px bg-slate-400/22";
    case "triplet":
      return "h-px bg-amber-300/30";
    case "fine":
      return "h-px bg-slate-500/12";
  }
}
