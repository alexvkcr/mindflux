import { EYE_MOVEMENT_MAX_LEVEL, getIntervalMs } from "../../utils/speed.ts";

export const CELL_COUNT = 20;
// Every cell must have room for the entire jump in at least one direction.
export const MAX_JUMP = Math.floor(CELL_COUNT / 2);
export const TIME_OPTIONS = [150, 175, 200, 225, 250, 275, 300, 325, 350, 400, 450, 500, 550, 600, 650, 700] as const;
export const DURATION_OPTIONS = [5, 10, 15, 20, 25, 30] as const;
export const REST_OPTIONS = [1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000] as const;

export interface Config {
  orientation: "horizontal" | "vertical";
  distance: number;
  jump: number | "random";
  jumpMin: number;
  jumpMax: number;
  speed: number | "random";
  timeMin: number;
  timeMax: number;
  mode: "continuous" | "blocks";
  durationSeconds: number;
  jumpsPerBlock: number;
  restMs: number;
  blocks: number;
}

export const DEFAULT_CONFIG: Config = {
  orientation: "horizontal", distance: 3, jump: 1, jumpMin: 0, jumpMax: MAX_JUMP,
  speed: 3, timeMin: 150, timeMax: 700, mode: "continuous", durationSeconds: 30,
  jumpsPerBlock: 3, restMs: 2000, blocks: 5,
};

const bounded = (value: number, min: number, max: number, fallback: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
const option = (value: number, options: readonly number[], fallback: number) => options.includes(value) ? value : fallback;

export function normalizeConfig(config: Config): Config {
  const jumpMin = bounded(config.jumpMin, 0, MAX_JUMP, 0);
  const timeMin = option(config.timeMin, TIME_OPTIONS, 150);
  return {
    orientation: config.orientation === "vertical" ? "vertical" : "horizontal",
    distance: bounded(config.distance, 1, 9, 3),
    jump: config.jump === "random" ? "random" : bounded(config.jump, 1, MAX_JUMP, 1),
    jumpMin, jumpMax: Math.max(jumpMin, bounded(config.jumpMax, 0, MAX_JUMP, MAX_JUMP)),
    speed: config.speed === "random" ? "random" : bounded(config.speed, 1, EYE_MOVEMENT_MAX_LEVEL, 3),
    timeMin, timeMax: Math.max(timeMin, option(config.timeMax, TIME_OPTIONS, 700)),
    mode: config.mode === "blocks" ? "blocks" : "continuous",
    durationSeconds: option(config.durationSeconds, DURATION_OPTIONS, 30),
    jumpsPerBlock: bounded(config.jumpsPerBlock, 1, 6, 3),
    restMs: option(config.restMs, REST_OPTIONS, 2000),
    blocks: bounded(config.blocks, 1, 20, 5),
  };
}

export interface Position { side: 0 | 1; index: number }
export const randomInteger = (min: number, max: number, random: () => number) =>
  min + Math.min(max - min, Math.max(0, Math.floor(random() * (max - min + 1))));

export function nextPosition(position: Position, config: Config, random: () => number = Math.random): Position {
  const steps = config.jump === "random" ? randomInteger(config.jumpMin, config.jumpMax, random) : config.jump;
  const direction = random() < 0.5 ? -1 : 1;
  const candidate = position.index + steps * direction;
  // Reverse the whole jump before a boundary, rather than reflecting leftover
  // steps, which could turn a fixed five-cell jump into a one-cell movement.
  const index = candidate >= 0 && candidate < CELL_COUNT ? candidate : position.index - steps * direction;
  return { side: position.side === 0 ? 1 : 0, index };
}

export function nextInterval(config: Config, random: () => number = Math.random): number {
  return config.speed === "random" ? randomInteger(config.timeMin, config.timeMax, random) : getIntervalMs(config.speed);
}

export interface Layout {
  cellSize: number;
  separation: number;
  circleSize: number;
}

export function computeLayout(width: number, height: number, config: Config): Layout {
  const horizontal = config.orientation === "horizontal";
  const along = Math.max(0, horizontal ? height : width);
  const across = Math.max(0, horizontal ? width : height);
  const cellSize = Math.max(0, Math.min(42, along / CELL_COUNT, across / 2));
  const free = Math.max(0, across - 2 * cellSize);
  const ratio = (config.distance - 1) / 8;
  const separation = free * (0.12 + ratio * 0.88);
  return { cellSize, separation, circleSize: Math.min(24, Math.max(0, cellSize - 6)) };
}

export interface Snapshot {
  phase: "idle" | "playing" | "resting" | "finished";
  paused: boolean;
  position: Position;
  block: number;
  jumps: number;
  totalJumps: number;
  timeLeftMs: number;
}

export interface Clock {
  now: () => number;
  setTimeout: (callback: () => void, delay: number) => number;
  clearTimeout: (id: number) => void;
}

// One pending event owns the next jump, exposure end or rest end. Pausing keeps
// both its remaining delay and the continuous session's remaining duration.
export function createSession(rawConfig: Config, clock: Clock, onChange: (snapshot: Snapshot) => void,
  onFinished: () => void, random: () => number = Math.random) {
  const config = normalizeConfig(rawConfig);
  let state: Snapshot = { phase: "idle", paused: false, position: { side: 0, index: 0 },
    block: 1, jumps: 0, totalJumps: 0, timeLeftMs: config.durationSeconds * 1000 };
  let timer: number | undefined;
  let pending: (() => void) | null = null;
  let due = 0;
  let remaining = 0;
  let mark = 0;
  let disposed = false;
  const active = () => state.phase === "playing" || state.phase === "resting";
  const getSnapshot = (): Snapshot => ({ ...state, position: { ...state.position },
    timeLeftMs: config.mode === "continuous" && active() && !state.paused
      ? Math.max(0, state.timeLeftMs - (clock.now() - mark)) : state.timeLeftMs });
  const emit = () => { if (!disposed) onChange(getSnapshot()); };
  const clearTimer = () => { if (timer !== undefined) clock.clearTimeout(timer); timer = undefined; };
  const consumeTime = () => {
    if (config.mode === "continuous" && active() && !state.paused) {
      state.timeLeftMs = Math.max(0, state.timeLeftMs - (clock.now() - mark));
    }
    mark = clock.now();
  };
  const arm = () => {
    clearTimer();
    due = clock.now() + remaining;
    timer = clock.setTimeout(() => {
      timer = undefined;
      if (disposed || state.paused || !active()) return;
      consumeTime();
      const task = pending;
      pending = null;
      task?.();
    }, remaining);
  };
  const schedule = (task: () => void, delay: number) => {
    pending = task;
    remaining = delay;
    arm();
  };
  const finish = () => {
    clearTimer(); pending = null;
    state = { ...state, phase: "finished", paused: false };
    emit();
    onFinished();
  };
  const queueJump = () => {
    const delay = nextInterval(config, random);
    schedule(() => {
      if (config.mode === "continuous" && state.timeLeftMs <= 0) { finish(); return; }
      state = { ...state, position: nextPosition(state.position, config, random),
        jumps: state.jumps + 1, totalJumps: state.totalJumps + 1 };
      emit();
      if (config.mode === "blocks" && state.jumps >= config.jumpsPerBlock) {
        // Give the final target its full exposure before resting or finishing.
        schedule(() => {
          if (state.block >= config.blocks) { finish(); return; }
          state = { ...state, phase: "resting" };
          emit();
          schedule(() => {
            state = { ...state, phase: "playing", block: state.block + 1, jumps: 0 };
            emit(); queueJump();
          }, config.restMs);
        }, nextInterval(config, random));
      } else queueJump();
    }, config.mode === "continuous" ? Math.min(delay, state.timeLeftMs) : delay);
  };

  return {
    getSnapshot,
    start() {
      if (disposed || state.phase !== "idle") return;
      mark = clock.now();
      state = { ...state, phase: "playing", position: { side: 0, index: randomInteger(0, CELL_COUNT - 1, random) } };
      emit(); queueJump();
    },
    setPaused(paused: boolean) {
      if (disposed || !active() || state.paused === paused) return;
      if (paused) {
        consumeTime(); remaining = Math.max(0, due - clock.now()); clearTimer();
        state = { ...state, paused: true };
      } else {
        state = { ...state, paused: false }; mark = clock.now();
        if (pending) arm();
      }
      emit();
    },
    dispose() { disposed = true; clearTimer(); pending = null; },
  };
}
