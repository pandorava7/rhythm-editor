"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getChartTimeMs, getCurrentTick, type SnapDivision, tickToMs } from "@/lib/chartTime";
import type { Chart, EditorMode, Lane } from "@/lib/chartTypes";
import { findNearestHittableNote, getLaneForKey, isPastMissWindow, isSuccessfulHit } from "@/lib/judgment";
import { DEFAULT_CHART, loadChart, saveChart, sortNotes } from "@/lib/storage";
import { DebugPanel } from "./DebugPanel";
import { type HoldDraft, Playfield } from "./Playfield";
import { Toolbar } from "./Toolbar";

export function ChartEditor() {
  const [chart, setChart] = useState<Chart>(DEFAULT_CHART);
  const [mode, setMode] = useState<EditorMode>("editor");
  const [selectedSnap, setSelectedSnap] = useState<SnapDivision>("1/4");
  const [currentChartTimeMs, setCurrentChartTimeMs] = useState(0);
  const [editorViewTimeMs, setEditorViewTimeMs] = useState(0);
  const [audioName, setAudioName] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [pressedLanes, setPressedLanes] = useState<Set<Lane>>(() => new Set());
  const [resolvedNoteIds, setResolvedNoteIds] = useState<Set<string>>(() => new Set());
  const [activeHoldIds, setActiveHoldIds] = useState<Set<string>>(() => new Set());
  const [combo, setCombo] = useState(0);
  const [misses, setMisses] = useState(0);
  const [holdDraft, setHoldDraft] = useState<HoldDraft>(null);
  const [hasLoadedStorage, setHasLoadedStorage] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const chartRef = useRef(chart);
  const modeRef = useRef(mode);
  const currentChartTimeRef = useRef(currentChartTimeMs);
  const resolvedNoteIdsRef = useRef(resolvedNoteIds);
  const activeHoldIdsRef = useRef(activeHoldIds);

  const displayTimeMs = mode === "editor" ? editorViewTimeMs : currentChartTimeMs;
  const currentTick = useMemo(() => getCurrentTick(displayTimeMs, chart.bpm), [chart.bpm, displayTimeMs]);
  const readAudioChartTimeMs = useCallback((): number => {
    const audio = audioRef.current;
    if (!audio) {
      return currentChartTimeRef.current;
    }

    return getChartTimeMs(audio.currentTime, chartRef.current.offsetMs);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      setChart(loadChart());
      setHasLoadedStorage(true);
    });
  }, []);

  useEffect(() => {
    chartRef.current = chart;
  }, [chart]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    currentChartTimeRef.current = currentChartTimeMs;
  }, [currentChartTimeMs]);

  useEffect(() => {
    resolvedNoteIdsRef.current = resolvedNoteIds;
  }, [resolvedNoteIds]);

  useEffect(() => {
    activeHoldIdsRef.current = activeHoldIds;
  }, [activeHoldIds]);

  useEffect(() => {
    if (hasLoadedStorage) {
      saveChart(chart);
    }
  }, [chart, hasLoadedStorage]);

  useEffect(() => {
    let frame = 0;

    function tick() {
      const audio = audioRef.current;
      setCurrentChartTimeMs(readAudioChartTimeMs());
      setIsPlaying(audio ? !audio.paused : false);

      frame = window.requestAnimationFrame(tick);
    }

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [readAudioChartTimeMs]);

  useEffect(() => {
    function handleEnded() {
      setIsPlaying(false);
    }

    const audio = audioRef.current;
    audio?.addEventListener("ended", handleEnded);
    return () => audio?.removeEventListener("ended", handleEnded);
  }, [audioName]);

  const evaluateMissesAndHoldCompletions = useCallback(() => {
    if (modeRef.current !== "test") {
      return;
    }

    const currentChart = chartRef.current;
    const currentTime = readAudioChartTimeMs();
    const nextResolved = new Set(resolvedNoteIdsRef.current);
    const nextActiveHolds = new Set(activeHoldIdsRef.current);
    let comboDelta = 0;
    let missDelta = 0;
    let shouldResetCombo = false;

    for (const note of currentChart.notes) {
      if (nextResolved.has(note.id)) {
        continue;
      }

      if (nextActiveHolds.has(note.id) && note.endTick !== undefined) {
        const endMs = tickToMs(note.endTick, currentChart.bpm);
        if (currentTime >= endMs) {
          nextResolved.add(note.id);
          nextActiveHolds.delete(note.id);
          comboDelta += 1;
        }
        continue;
      }

      if (isPastMissWindow(note, currentTime, currentChart.bpm)) {
        nextResolved.add(note.id);
        nextActiveHolds.delete(note.id);
        missDelta += 1;
        shouldResetCombo = true;
      }
    }

    if (missDelta || comboDelta || nextResolved.size !== resolvedNoteIdsRef.current.size || nextActiveHolds.size !== activeHoldIdsRef.current.size) {
      setResolvedNoteIds(nextResolved);
      setActiveHoldIds(nextActiveHolds);
      if (comboDelta) {
        setCombo((value) => value + comboDelta);
      }
      if (missDelta) {
        setMisses((value) => value + missDelta);
      }
      if (shouldResetCombo) {
        setCombo(0);
      }
    }
  }, [readAudioChartTimeMs]);

  useEffect(() => {
    evaluateMissesAndHoldCompletions();
  }, [currentChartTimeMs, evaluateMissesAndHoldCompletions]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.repeat || modeRef.current !== "test") {
        return;
      }

      const lane = getLaneForKey(event.key);
      if (lane === null) {
        return;
      }

      event.preventDefault();
      setPressedLanes((value) => new Set(value).add(lane));

      const currentChart = chartRef.current;
      const currentTime = readAudioChartTimeMs();
      const note = findNearestHittableNote(currentChart.notes, lane, currentTime, currentChart.bpm, resolvedNoteIdsRef.current);

      if (!note) {
        return;
      }

      const delta = tickToMs(note.startTick, currentChart.bpm) - currentTime;
      if (!isSuccessfulHit(delta)) {
        return;
      }

      if (note.endTick !== undefined) {
        setActiveHoldIds((value) => new Set(value).add(note.id));
        return;
      }

      setResolvedNoteIds((value) => new Set(value).add(note.id));
      setCombo((value) => value + 1);
    }

    function handleKeyUp(event: KeyboardEvent) {
      if (modeRef.current !== "test") {
        return;
      }

      const lane = getLaneForKey(event.key);
      if (lane === null) {
        return;
      }

      event.preventDefault();
      setPressedLanes((value) => {
        const next = new Set(value);
        next.delete(lane);
        return next;
      });

      const currentChart = chartRef.current;
      const currentTime = readAudioChartTimeMs();
      const brokenHold = currentChart.notes.find(
        (note) =>
          note.lane === lane &&
          note.endTick !== undefined &&
          activeHoldIdsRef.current.has(note.id) &&
          currentTime < tickToMs(note.endTick, currentChart.bpm),
      );

      if (!brokenHold) {
        return;
      }

      setActiveHoldIds((value) => {
        const next = new Set(value);
        next.delete(brokenHold.id);
        return next;
      });
      setResolvedNoteIds((value) => new Set(value).add(brokenHold.id));
      setMisses((value) => value + 1);
      setCombo(0);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [readAudioChartTimeMs]);

  function handleAudioImport(file: File) {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
    }

    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.preload = "auto";
    audioRef.current?.pause();
    audioRef.current = audio;
    audioUrlRef.current = url;
    setAudioName(file.name);
    setIsPlaying(false);
    setCurrentChartTimeMs(getChartTimeMs(0, chart.offsetMs));
  }

  async function handlePlayPause() {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    if (audio.paused) {
      await audio.play();
      setIsPlaying(true);
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }

  function handleEditorClick(lane: Lane, tick: number, shiftKey: boolean) {
    if (shiftKey) {
      setHoldDraft((draft) => {
        if (!draft || draft.lane !== lane) {
          return { lane, startTick: tick };
        }

        if (tick <= draft.startTick) {
          return { lane, startTick: tick };
        }

        setChart((value) => ({
          ...value,
          notes: sortNotes([
            ...value.notes.filter((note) => !(note.lane === lane && note.startTick === draft.startTick)),
            { id: createId(), lane, startTick: draft.startTick, endTick: tick },
          ]),
        }));

        return null;
      });
      return;
    }

    setHoldDraft(null);
    setChart((value) => {
      const existing = value.notes.find((note) => note.lane === lane && note.startTick === tick);
      if (existing) {
        return {
          ...value,
          notes: value.notes.filter((note) => note.id !== existing.id),
        };
      }

      return {
        ...value,
        notes: sortNotes([...value.notes, { id: createId(), lane, startTick: tick }]),
      };
    });
  }

  function handleChartChange(nextChart: Chart) {
    setChart({
      ...nextChart,
      notes: sortNotes(nextChart.notes),
    });
  }

  function handleModeChange(nextMode: EditorMode) {
    setMode(nextMode);

    if (nextMode === "test") {
      setResolvedNoteIds(new Set());
      setActiveHoldIds(new Set());
      setCombo(0);
      setMisses(0);
      setHoldDraft(null);
    } else {
      setEditorViewTimeMs(currentChartTimeRef.current);
    }
  }

  function handleSave() {
    saveChart(chart);
  }

  function handleLoad() {
    setChart(loadChart());
    setHoldDraft(null);
  }

  function handleClear() {
    setChart({ ...chart, notes: [] });
    setResolvedNoteIds(new Set());
    setActiveHoldIds(new Set());
    setHoldDraft(null);
    setCombo(0);
    setMisses(0);
  }

  return (
    <main className="flex min-h-dvh flex-col bg-slate-950 text-slate-100">
      <Toolbar
        chart={chart}
        mode={mode}
        selectedSnap={selectedSnap}
        isPlaying={isPlaying}
        audioName={audioName}
        currentChartTimeMs={displayTimeMs}
        onAudioImport={handleAudioImport}
        onChartChange={handleChartChange}
        onPlayPause={handlePlayPause}
        onModeChange={handleModeChange}
        onSnapChange={setSelectedSnap}
        onSave={handleSave}
        onLoad={handleLoad}
        onClear={handleClear}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <Playfield
          chart={chart}
          mode={mode}
          selectedSnap={selectedSnap}
          viewTimeMs={displayTimeMs}
          pressedLanes={pressedLanes}
          resolvedNoteIds={resolvedNoteIds}
          activeHoldIds={activeHoldIds}
          holdDraft={holdDraft}
          onViewTimeChange={setEditorViewTimeMs}
          onEditorClick={handleEditorClick}
        />
        <DebugPanel
          chart={chart}
          mode={mode}
          currentTick={currentTick}
          currentChartTimeMs={displayTimeMs}
          combo={combo}
          misses={misses}
          selectedCount={holdDraft ? 1 : 0}
        />
      </div>
    </main>
  );
}

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
