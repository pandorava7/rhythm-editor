下面这份可以直接交给 Codex：

````md
# 4K Web Rhythm Game Chart Editor MVP Plan

## Goal

Build a browser-based MVP demo for a 4K falling-note rhythm game chart editor.

The MVP must support:

- Desktop 4K gameplay using `D F J K`
- Basic chart editing
- BPM and offset control
- Tap notes and hold notes
- Local persistence
- Test play mode with hit/miss/combo logic

Do not overbuild visuals. Prioritize timing accuracy, chart data structure, editor usability, and gameplay correctness.

---

## Core Concept

This is a 4K vertical falling rhythm game.

There are 4 lanes:

```ts
0 = D
1 = F
2 = J
3 = K
````

Notes fall from the top toward a fixed judgment line near the bottom.

The editor allows placing notes on beat grid lines based on BPM and snap division.

---

## Technical Priority

The most important rule:

Do not store notes by screen position.

Store notes by musical time using ticks.

Use screen position only as a derived rendering result.

---

## Data Model

Use a tick-based chart system.

```ts
const TICKS_PER_BEAT = 192;
```

Snap mapping:

```ts
const SNAP_TICKS = {
  "1/2": 384,
  "1/3": 64,
  "1/4": 192,
  "1/6": 32,
  "1/8": 96,
  "1/16": 48,
  "1/32": 24,
};
```

Chart structure:

```ts
type Note = {
  id: string;
  lane: 0 | 1 | 2 | 3;
  startTick: number;
  endTick?: number; // undefined = tap note, defined = hold note
};

type Chart = {
  title: string;
  bpm: number;
  offsetMs: number;
  notes: Note[];
};
```

Use local storage first. If audio file persistence is needed later, move to IndexedDB.

For this MVP, it is acceptable that the user imports the audio file again after refresh, while chart data remains saved.

---

## Time Conversion

Implement helper functions:

```ts
function tickToMs(tick: number, bpm: number): number
function msToTick(ms: number, bpm: number): number
function snapTick(rawTick: number, snapTickSize: number): number
```

Formula:

```ts
msPerBeat = 60000 / bpm
msPerTick = msPerBeat / TICKS_PER_BEAT
```

Chart time:

```ts
chartTimeMs = audio.currentTime * 1000 - offsetMs;
```

Use `audio.currentTime` as the main playback clock.

Do not use `setInterval`, `Date.now`, or animation frame time as the source of music timing.

---

## Editor Mode

Create an editor view with:

* 4 vertical lanes
* clear lane dividers
* beat grid lines
* selectable snap division:

  * 1/2
  * 1/3
  * 1/4
  * 1/6
  * 1/8
  * 1/16
  * 1/32
* BPM input
* offset input in ms
* play / pause button
* current time display
* save/load chart from localStorage
* clear chart button

Clicking a lane on a grid line places a tap note.

Recommended controls:

* Left click: place/delete tap note
* Shift + click and drag: create hold note
* Clicking existing note: select or delete
* Drag hold note tail: adjust hold duration

For MVP, if drag behavior is too much, implement:

* Shift + click first point = hold start
* Shift + click second point = hold end

---

## Grid Line Rendering

Grid lines must show visual hierarchy.

Do not make all dense subdivisions the same color.

Recommended hierarchy:

* Full beat line: strongest
* 1/2 line: medium strong
* 1/4 line: normal
* 1/8 and below: faint
* Triplet lines, such as 1/3 and 1/6: different hue/tone from binary subdivisions

When snap is 1/8, the area between two beats should show subdivisions clearly, but the middle line should be visually identifiable.

Grid line style should be determined by tick position:

```ts
if (tick % 192 === 0) full beat
else if (tick % 96 === 0) half beat
else if (tick % 48 === 0) quarter subdivision
else if (tick % 24 === 0) fine subdivision
else if (tick % 64 === 0 || tick % 32 === 0) triplet subdivision
```

---

## Gameplay Test Mode

Implement a separate test play mode.

In test mode:

* Notes fall from top to judgment line
* The judgment line is fixed near the bottom
* Notes move at constant visual speed
* `D F J K` trigger lanes 0–3
* Lane lights up when key is held
* Combo increases on successful hit
* Miss resets combo or increments miss count
* Notes disappear after successful hit
* Notes that pass beyond miss window become miss

Important:

Ignore repeated keydown events:

```ts
if (event.repeat) return;
```

---

## Note Rendering

Tap note:

* CSS rounded rectangle
* lane-colored or neutral style
* disappears on hit

Hold note:

* body: vertical rectangle
* head: visible start block
* tail: visible end block
* when holding successfully, visually truncate the consumed part of the hold note

Do not use external art assets for MVP.

Use CSS-generated notes first. Asset replacement can be added later.

---

## Judgment Logic

Initial judgment windows:

```ts
perfect: ±45ms
good: ±90ms
miss: >150ms
```

MVP can treat both perfect and good as successful hits.

Tap note logic:

* On keydown, find the nearest unhit tap note in that lane
* Compare current chart time with note start time
* If within hit window, mark hit and remove note visually
* If the note passes miss threshold without being hit, mark miss

Hold note logic:

MVP version:

* Hold head must be hit first
* If head is missed, the whole hold note is missed
* If head is hit, enter holding state
* If key is released before hold end, mark hold broken/missed
* If key is still held at end time, mark hold complete
* Visual body should shrink/truncate while being held

Do not implement advanced “miss head but catch middle” logic in MVP unless the core system is already stable.

---

## Scroll / Position Formula

Use time difference to calculate note position.

Example:

```ts
const timeUntilHitMs = noteTimeMs - chartTimeMs;
const y = judgeLineY - timeUntilHitMs * scrollSpeedPxPerMs;
```

Notes should appear from the top before reaching the judgment line.

The fall speed should be adjustable later, but MVP can use a fixed speed.

---

## Local Persistence

Save chart to localStorage:

```ts
localStorage.setItem("rhythm-chart-mvp", JSON.stringify(chart));
```

Load on app start if data exists.

Autosave after note changes, BPM changes, offset changes.

The stored data must include:

* BPM
* offsetMs
* notes
* title

Audio file does not need to persist in MVP.

---

## Suggested UI Layout

Top toolbar:

* Import audio
* Play / Pause
* Current time
* BPM input
* Offset input
* Snap selector
* Mode switch: Editor / Test
* Save / Load / Clear

Main area:

* 4-lane editor or test playfield
* fixed judgment line
* grid lines
* notes

Side/debug panel:

* note count
* combo
* miss count
* current tick
* current chart time

---

## Implementation Steps

### Step 1: Project setup

Create the core editor page/component.

Add state for:

* chart
* audio element
* playback state
* current chart time
* selected snap
* mode

### Step 2: Audio import and playback

Allow user to import an audio file.

Use `<audio>` or `Audio` object.

Use `audio.currentTime` as the source of playback time.

Add play and pause controls.

### Step 3: Tick/time system

Implement:

* `tickToMs`
* `msToTick`
* `snapTick`
* `getCurrentChartTimeMs`
* `getCurrentTick`

Verify BPM and offset affect chart time correctly.

### Step 4: Grid rendering

Render vertical 4-lane area.

Render beat and subdivision lines based on current BPM, current scroll position, and selected snap.

Use visual hierarchy for different subdivision types.

### Step 5: Tap note placement

Clicking a lane places a tap note at the snapped tick.

Clicking an existing note deletes it.

Save notes in chart state.

Autosave to localStorage.

### Step 6: Hold note placement

Implement simple hold creation.

Preferred MVP method:

* Shift + click start
* Shift + click end
* Create note with `startTick` and `endTick`

Validate:

* `endTick > startTick`
* same lane
* no negative duration

### Step 7: Test mode rendering

Render notes falling toward the judgment line.

Use current chart time and note time to calculate y position.

Render tap and hold notes.

### Step 8: Key input and judgment

Map keys:

```ts
D -> lane 0
F -> lane 1
J -> lane 2
K -> lane 3
```

Implement keydown and keyup listeners.

Handle:

* tap hit
* tap miss
* hold head hit
* hold release fail
* hold completion
* combo increment
* miss count

### Step 9: Visual feedback

Add:

* lane press highlight
* hit feedback
* miss feedback
* combo display
* hold truncation visual

### Step 10: Basic polish

Ensure:

* refresh does not lose chart data
* BPM changes do not destroy notes
* offset changes affect playback alignment
* editor and test mode do not conflict
* no duplicated keydown from key repeat
* no severe rendering lag with a few hundred notes

---

## Acceptance Criteria

The MVP is complete when:

1. User can import an audio file.
2. User can set BPM manually.
3. User can set offset in milliseconds.
4. User can switch snap divisions.
5. User can place tap notes on 4 lanes.
6. User can place hold notes.
7. Notes are stored by tick, not y-position.
8. Refreshing the page preserves chart data.
9. Test mode plays the chart with falling notes.
10. DFJK input can hit tap notes.
11. Hold notes require press and hold.
12. Miss logic works when notes pass the judgment line.
13. Combo increases on successful hits.
14. Lane separation and judgment line are visually clear.
15. Beat grid has hierarchical colors/opacity.

---

## Non-goals for MVP

Do not implement these yet:

* Mobile touch controls
* Online account system
* Cloud saving
* Chart sharing
* Auto BPM detection
* Waveform display
* Advanced timing points / BPM changes
* Scroll velocity changes
* Complex long note recovery logic
* Skins/assets system
* Multiplayer
* Ranking/score upload
* Full Malody/Osu-style import/export

---

## Important Engineering Notes

Keep timing logic centralized.

Avoid spreading BPM, offset, tick conversion, and judgment calculations across many components.

Recommended files:

```txt
/lib/chartTime.ts
/lib/judgment.ts
/lib/storage.ts
/components/ChartEditor.tsx
/components/Playfield.tsx
/components/Toolbar.tsx
/components/Lane.tsx
```

Use deterministic calculations wherever possible.

The core goal is not visual beauty. The core goal is accurate chart editing and stable rhythm-game timing.

```

补充：Codex 比较适合这种“先计划、再改代码、运行测试/构建、修复”的循环型任务；OpenAI 官方也建议让 Codex 在任务中经历 plan → edit → run tools → observe → repair 的流程。:contentReference[oaicite:0]{index=0}
::contentReference[oaicite:1]{index=1}
```
