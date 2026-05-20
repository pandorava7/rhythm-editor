export type Lane = 0 | 1 | 2 | 3;

export type Note = {
  id: string;
  lane: Lane;
  startTick: number;
  endTick?: number;
};

export type Chart = {
  title: string;
  bpm: number;
  offsetMs: number;
  notes: Note[];
};

export type EditorMode = "editor" | "test";

