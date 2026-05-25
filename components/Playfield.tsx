"use client";

import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { classifyGridTick, snapTick, SNAP_TICKS, TICKS_PER_BEAT, tickToMs, type SnapDivision } from "@/lib/chartTime";
import type { Chart, EditorMode, Lane, Note } from "@/lib/chartTypes";

const LANES: Lane[] = [0, 1, 2, 3];
const LANE_LABELS = ["D", "F", "J", "K"];
const SCROLL_SPEED_PX_PER_MS = 0.42;
const NOTE_HEIGHT = 16;
const DEFAULT_DIMENSIONS = { width: 420, height: 760 };

export type HoldDraft = {
  lane: Lane;
  startTick: number;
} | null;

type PlayfieldProps = {
  chart: Chart;
  mode: EditorMode;
  selectedSnap: SnapDivision;
  viewTimeMs: number;
  pressedLanes: Set<Lane>;
  resolvedNoteIds: Set<string>;
  activeHoldIds: Set<string>;
  holdDraft: HoldDraft;
  onViewTimeChange: (timeMs: number) => void;
  onEditorClick: (lane: Lane, tick: number, shiftKey: boolean) => void;
};

export function Playfield({
  chart,
  mode,
  selectedSnap,
  viewTimeMs,
  pressedLanes,
  resolvedNoteIds,
  activeHoldIds,
  holdDraft,
  onViewTimeChange,
  onEditorClick,
}: PlayfieldProps) {
  const playfieldRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    lane: Lane;
    startY: number;
    lastY: number;
    startViewTimeMs: number;
    dragged: boolean;
    shiftKey: boolean;
  } | null>(null);
  const [dimensions, setDimensions] = useState(DEFAULT_DIMENSIONS);
  const judgeLineY = dimensions.height * 0.84;
  const gridLines = getGridLines(chart.bpm, selectedSnap, viewTimeMs, dimensions.height, judgeLineY);
  const visibleNotes = chart.notes.filter((note) => !resolvedNoteIds.has(note.id));

  useEffect(() => {
    const element = playfieldRef.current;
    if (!element) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setDimensions({
        width: Math.max(280, width),
        height: Math.max(420, height),
      });
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function handlePointerDown(lane: Lane, event: PointerEvent<HTMLButtonElement>) {
    if (mode !== "editor") {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      lane,
      startY: event.clientY,
      lastY: event.clientY,
      startViewTimeMs: viewTimeMs,
      dragged: false,
      shiftKey: event.shiftKey,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (mode !== "editor" || !dragRef.current || dragRef.current.pointerId !== event.pointerId) {
      return;
    }

    const deltaY = event.clientY - dragRef.current.startY;
    if (Math.abs(deltaY) > 3) {
      dragRef.current.dragged = true;
    }

    if (dragRef.current.dragged) {
      onViewTimeChange(Math.max(0, dragRef.current.startViewTimeMs + deltaY / SCROLL_SPEED_PX_PER_MS));
    }
  }

  function handlePointerUp(lane: Lane, event: PointerEvent<HTMLButtonElement>) {
    if (mode !== "editor" || !dragRef.current || dragRef.current.pointerId !== event.pointerId) {
      return;
    }

    const drag = dragRef.current;
    dragRef.current = null;

    if (drag.dragged) {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const y = event.clientY - rect.top;
    const timeUntilHitMs = (judgeLineY - y) / SCROLL_SPEED_PX_PER_MS;
    const targetMs = viewTimeMs + timeUntilHitMs;
    const rawTick = targetMs <= 0 ? 0 : targetMsToTick(targetMs, chart.bpm);
    const snappedTick = snapTick(rawTick, SNAP_TICKS[selectedSnap]);
    onEditorClick(lane, snappedTick, drag.shiftKey || event.shiftKey);
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    if (mode !== "editor") {
      return;
    }

    event.preventDefault();
    onViewTimeChange(Math.max(0, viewTimeMs + event.deltaY / SCROLL_SPEED_PX_PER_MS));
  }

  return (
    <section className="flex min-h-0 flex-1 items-start justify-center bg-slate-950 p-3 lg:p-4">
      <div
        ref={playfieldRef}
        onWheel={handleWheel}
        className="relative h-[calc(100dvh-92px)] min-h-[520px] w-full max-w-[34rem] overflow-hidden rounded border border-slate-700 bg-slate-950 shadow-2xl shadow-black/30 lg:w-[34vw]"
      >
        {gridLines.map((line) => (
          <div
            key={`${line.tick}-${line.y}`}
            className={`pointer-events-none absolute left-0 right-0 ${gridClassName(line.kind)}`}
            style={{ top: line.y }}
          />
        ))}

        <div className="pointer-events-none absolute left-0 right-0 z-20 h-0.5 bg-rose-400 shadow-[0_0_18px_rgba(251,113,133,0.75)]" style={{ top: judgeLineY }} />

        <div className="relative z-10 grid h-full grid-cols-4">
          {LANES.map((lane) => (
            <button
              key={lane}
              type="button"
              onPointerDown={(event) => handlePointerDown(lane, event)}
              onPointerMove={handlePointerMove}
              onPointerUp={(event) => handlePointerUp(lane, event)}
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
                    viewTimeMs={viewTimeMs}
                    judgeLineY={judgeLineY}
                    active={activeHoldIds.has(note.id)}
                  />
                ))}
              {holdDraft?.lane === lane ? <DraftMarker bpm={chart.bpm} viewTimeMs={viewTimeMs} judgeLineY={judgeLineY} tick={holdDraft.startTick} /> : null}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function NoteBlock({
  note,
  bpm,
  viewTimeMs,
  judgeLineY,
  active,
}: {
  note: Note;
  bpm: number;
  viewTimeMs: number;
  judgeLineY: number;
  active: boolean;
}) {
  const startMs = tickToMs(note.startTick, bpm);
  const y = judgeLineY - (startMs - viewTimeMs) * SCROLL_SPEED_PX_PER_MS;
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
  const endY = judgeLineY - (endMs - viewTimeMs) * SCROLL_SPEED_PX_PER_MS;
  const consumedTop = active ? Math.min(judgeLineY, endY) : y;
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

function DraftMarker({ tick, bpm, viewTimeMs, judgeLineY }: { tick: number; bpm: number; viewTimeMs: number; judgeLineY: number }) {
  const y = judgeLineY - (tickToMs(tick, bpm) - viewTimeMs) * SCROLL_SPEED_PX_PER_MS;
  return <span className="pointer-events-none absolute left-1 right-1 z-30 h-5 rounded border-2 border-amber-300 bg-amber-300/20" style={{ top: y - 10 }} />;
}

function getGridLines(bpm: number, selectedSnap: SnapDivision, viewTimeMs: number, playfieldHeight: number, judgeLineY: number) {
  const snap = SNAP_TICKS[selectedSnap];
  const startTick = Math.max(0, targetMsToTick(viewTimeMs - judgeLineY / SCROLL_SPEED_PX_PER_MS, bpm) - TICKS_PER_BEAT);
  const endTick = targetMsToTick(viewTimeMs + (playfieldHeight - judgeLineY) / SCROLL_SPEED_PX_PER_MS, bpm) + TICKS_PER_BEAT * 4;
  const firstTick = Math.max(0, Math.floor(startTick / snap) * snap);
  const lines: Array<{ tick: number; y: number; kind: ReturnType<typeof classifyGridTick> }> = [];

  for (let tick = firstTick; tick <= endTick; tick += snap) {
    const noteMs = tickToMs(tick, bpm);
    const y = judgeLineY - (noteMs - viewTimeMs) * SCROLL_SPEED_PX_PER_MS;

    if (y >= -4 && y <= playfieldHeight + 4) {
      lines.push({ tick, y, kind: classifyGridTick(tick, selectedSnap) });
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
      return "h-px bg-white/70";
    case "subdivision":
      return "h-px bg-cyan-300/30";
    case "triplet":
      return "h-px bg-amber-300/35";
  }
}
