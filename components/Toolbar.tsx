"use client";

import type { ChangeEvent } from "react";
import { SNAP_OPTIONS, type SnapDivision } from "@/lib/chartTime";
import type { Chart, EditorMode } from "@/lib/chartTypes";

type ToolbarProps = {
  chart: Chart;
  mode: EditorMode;
  selectedSnap: SnapDivision;
  isPlaying: boolean;
  audioName: string | null;
  currentChartTimeMs: number;
  onAudioImport: (file: File) => void;
  onChartChange: (chart: Chart) => void;
  onPlayPause: () => void;
  onModeChange: (mode: EditorMode) => void;
  onSnapChange: (snap: SnapDivision) => void;
  onSave: () => void;
  onLoad: () => void;
  onClear: () => void;
};

export function Toolbar({
  chart,
  mode,
  selectedSnap,
  isPlaying,
  audioName,
  currentChartTimeMs,
  onAudioImport,
  onChartChange,
  onPlayPause,
  onModeChange,
  onSnapChange,
  onSave,
  onLoad,
  onClear,
}: ToolbarProps) {
  function updateChart(patch: Partial<Chart>) {
    onChartChange({ ...chart, ...patch });
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      onAudioImport(file);
    }
  }

  return (
    <header className="border-b border-slate-800 bg-slate-950/95 px-4 py-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-medium uppercase tracking-wide text-slate-400">
          Audio
          <input
            type="file"
            accept="audio/*"
            onChange={handleFileChange}
            className="w-48 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm normal-case text-slate-100 file:mr-2 file:rounded file:border-0 file:bg-cyan-500 file:px-2 file:py-1 file:text-xs file:font-semibold file:text-slate-950"
          />
        </label>

        <button
          type="button"
          onClick={onPlayPause}
          className="h-9 rounded border border-cyan-400 bg-cyan-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
        >
          {isPlaying ? "Pause" : "Play"}
        </button>

        <label className="grid gap-1 text-xs font-medium uppercase tracking-wide text-slate-400">
          Title
          <input
            value={chart.title}
            onChange={(event) => updateChart({ title: event.target.value })}
            className="h-9 w-40 rounded border border-slate-700 bg-slate-900 px-2 text-sm normal-case text-slate-100"
          />
        </label>

        <label className="grid gap-1 text-xs font-medium uppercase tracking-wide text-slate-400">
          BPM
          <input
            type="number"
            min={1}
            step={0.01}
            value={chart.bpm}
            onChange={(event) => updateChart({ bpm: Math.max(1, Number(event.target.value) || 1) })}
            className="h-9 w-24 rounded border border-slate-700 bg-slate-900 px-2 text-sm normal-case text-slate-100"
          />
        </label>

        <label className="grid gap-1 text-xs font-medium uppercase tracking-wide text-slate-400">
          Offset ms
          <input
            type="number"
            step={1}
            value={chart.offsetMs}
            onChange={(event) => updateChart({ offsetMs: Number(event.target.value) || 0 })}
            className="h-9 w-28 rounded border border-slate-700 bg-slate-900 px-2 text-sm normal-case text-slate-100"
          />
        </label>

        <label className="grid gap-1 text-xs font-medium uppercase tracking-wide text-slate-400">
          Snap
          <select
            value={selectedSnap}
            onChange={(event) => onSnapChange(event.target.value as SnapDivision)}
            className="h-9 rounded border border-slate-700 bg-slate-900 px-2 text-sm normal-case text-slate-100"
          >
            {SNAP_OPTIONS.map((snap) => (
              <option key={snap} value={snap}>
                {snap}
              </option>
            ))}
          </select>
        </label>

        <div className="flex h-9 rounded border border-slate-700 bg-slate-900 p-0.5">
          {(["editor", "test"] as const).map((nextMode) => (
            <button
              key={nextMode}
              type="button"
              onClick={() => onModeChange(nextMode)}
              className={`rounded px-3 text-sm font-semibold capitalize transition ${
                mode === nextMode ? "bg-emerald-400 text-slate-950" : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {nextMode}
            </button>
          ))}
        </div>

        <button type="button" onClick={onSave} className="h-9 rounded border border-slate-700 px-3 text-sm text-slate-100 hover:bg-slate-800">
          Save
        </button>
        <button type="button" onClick={onLoad} className="h-9 rounded border border-slate-700 px-3 text-sm text-slate-100 hover:bg-slate-800">
          Load
        </button>
        <button type="button" onClick={onClear} className="h-9 rounded border border-rose-800 px-3 text-sm text-rose-200 hover:bg-rose-950">
          Clear
        </button>

        <div className="ml-auto min-w-0 text-right text-xs text-slate-400">
          <div className="font-mono text-sm text-slate-100">{formatTime(currentChartTimeMs)}</div>
          <div className="max-w-52 truncate">{audioName ?? "No audio imported"}</div>
        </div>
      </div>
    </header>
  );
}

function formatTime(ms: number): string {
  const clampedMs = Math.max(0, ms);
  const minutes = Math.floor(clampedMs / 60000);
  const seconds = Math.floor((clampedMs % 60000) / 1000);
  const millis = Math.floor(clampedMs % 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}.${millis.toString().padStart(3, "0")}`;
}

