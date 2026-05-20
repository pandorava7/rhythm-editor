"use client";

import type { Chart, EditorMode } from "@/lib/chartTypes";

type DebugPanelProps = {
  chart: Chart;
  mode: EditorMode;
  currentTick: number;
  currentChartTimeMs: number;
  combo: number;
  misses: number;
  selectedCount: number;
};

export function DebugPanel({ chart, mode, currentTick, currentChartTimeMs, combo, misses, selectedCount }: DebugPanelProps) {
  const holdCount = chart.notes.filter((note) => note.endTick !== undefined).length;

  return (
    <aside className="w-full border-t border-slate-800 bg-slate-950 p-4 lg:w-72 lg:border-l lg:border-t-0">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Status</h2>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm lg:grid-cols-1">
        <DebugItem label="Mode" value={mode} />
        <DebugItem label="Notes" value={chart.notes.length.toString()} />
        <DebugItem label="Holds" value={holdCount.toString()} />
        <DebugItem label="Combo" value={combo.toString()} />
        <DebugItem label="Misses" value={misses.toString()} />
        <DebugItem label="Current tick" value={currentTick.toString()} />
        <DebugItem label="Chart time" value={`${Math.round(currentChartTimeMs)} ms`} />
        <DebugItem label="Pending hold" value={selectedCount ? "start set" : "none"} />
      </dl>
    </aside>
  );
}

function DebugItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-slate-800 bg-slate-900/70 p-3">
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 font-mono text-base text-slate-100">{value}</dd>
    </div>
  );
}

