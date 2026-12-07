import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL_COUNT, MAX_JUMP, DEFAULT_CONFIG, TIME_OPTIONS, DURATION_OPTIONS, computeLayout, createSession,
  nextInterval, nextPosition, normalizeConfig } from '../src/games/eye-movement/Celdas/engine.ts';
import { EYE_MOVEMENT_MAX_LEVEL, getIntervalMs } from '../src/games/utils/speed.ts';

function clock() {
  let time = 0, id = 0;
  const tasks = new Map();
  return {
    now: () => time,
    setTimeout: (callback, delay) => { tasks.set(++id, { at: time + delay, callback }); return id; },
    clearTimeout: key => tasks.delete(key),
    count: () => tasks.size,
    advance(ms) {
      const end = time + ms;
      while (true) {
        const next = [...tasks].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        time = next[1].at;
        tasks.delete(next[0]); next[1].callback();
      }
      time = end;
    },
  };
}
function setup(patch = {}) {
  const timer = clock();
  let finishes = 0;
  const updates = [];
  const session = createSession({ ...DEFAULT_CONFIG, ...patch }, timer, state => updates.push(state), () => finishes++, () => 0.75);
  return { timer, session, updates, finishes: () => finishes };
}

test('all fixed jumps move exactly the selected distance in both orientations, including at boundaries', () => {
  assert.equal(MAX_JUMP, 10);
  for (const orientation of ['horizontal', 'vertical']) {
    for (let index = 0; index < CELL_COUNT; index++) for (const side of [0, 1]) {
      for (let jump = 1; jump <= MAX_JUMP; jump++) for (const pick of [0, 0.99]) {
        const actual = nextPosition({ side, index }, { ...DEFAULT_CONFIG, orientation, jump }, () => pick);
        assert.equal(Math.abs(actual.index - index), jump);
        assert.equal(actual.side, 1 - side);
        assert.ok(actual.index >= 0 && actual.index < CELL_COUNT);
      }
    }
  }
  // Regression: a five-cell jump near the end used to reflect to just one cell away.
  assert.deepEqual(nextPosition({ side: 0, index: 17 }, { ...DEFAULT_CONFIG, jump: 5 }, () => 0.99), { side: 1, index: 12 });
  assert.deepEqual(nextPosition({ side: 1, index: 2 }, { ...DEFAULT_CONFIG, jump: 5 }, () => 0), { side: 0, index: 7 });
});

test('random amplitudes include both selected endpoints, allow zero and never leave the board', () => {
  for (let min = 0; min <= MAX_JUMP; min++) for (let max = min; max <= MAX_JUMP; max++) {
    for (let index = 0; index < CELL_COUNT; index++) for (const pick of [0, 0.99999]) {
      const config = { ...DEFAULT_CONFIG, jump: 'random', jumpMin: min, jumpMax: max };
      const values = [pick, 0.99];
      const actual = nextPosition({ side: 0, index }, config, () => values.shift());
      assert.equal(Math.abs(actual.index - index), pick === 0 ? min : max);
      assert.equal(actual.side, 1);
      assert.ok(actual.index >= 0 && actual.index < CELL_COUNT);
    }
  }
  assert.deepEqual(nextPosition({ side: 0, index: 10 }, { ...DEFAULT_CONFIG, jump: 'random', jumpMin: 0, jumpMax: 0 }), { side: 1, index: 10 });
});

test('configuration protects fixed zero, invalid bounds and durations, and retains equal endpoints', () => {
  const config = normalizeConfig({ ...DEFAULT_CONFIG, jump: 0, jumpMin: 4, jumpMax: 1, timeMin: 650, timeMax: 150, distance: 100, durationSeconds: 100 });
  assert.equal(config.jump, 1);
  assert.equal(config.jumpMax, 4);
  assert.equal(config.timeMax, 650);
  assert.equal(config.distance, 9);
  assert.equal(config.durationSeconds, 30);
  assert.equal(normalizeConfig({ ...DEFAULT_CONFIG, speed: 500 }).speed, EYE_MOVEMENT_MAX_LEVEL);
  assert.equal(normalizeConfig({ ...DEFAULT_CONFIG, jump: 11 }).jump, 10);
  assert.equal(normalizeConfig({ ...DEFAULT_CONFIG, jumpMin: 20, jumpMax: 30 }).jumpMin, 10);
  assert.equal(normalizeConfig({ ...DEFAULT_CONFIG, jumpMin: 20, jumpMax: 30 }).jumpMax, 10);
});

test('whole sessions preserve the selected fixed distance on every actual jump', () => {
  for (const orientation of ['horizontal', 'vertical']) for (const jump of [5, 10]) {
    const { timer, session, updates } = setup({ orientation, jump, durationSeconds: 30 });
    session.start(); timer.advance(30000);
    const playing = updates.filter(state => state.phase === 'playing');
    for (let i = 1; i < playing.length; i++) {
      assert.equal(Math.abs(playing[i].position.index - playing[i - 1].position.index), jump);
      assert.notEqual(playing[i].position.side, playing[i - 1].position.side);
    }
  }
});

test('speed levels are preserved and random timing respects inclusive bounds including 200 ms', () => {
  for (let speed = 1; speed <= EYE_MOVEMENT_MAX_LEVEL; speed++) {
    assert.equal(nextInterval({ ...DEFAULT_CONFIG, speed }), getIntervalMs(speed));
  }
  assert.deepEqual(TIME_OPTIONS, [150,175,200,225,250,275,300,325,350,400,450,500,550,600,650,700]);
  for (const min of TIME_OPTIONS) for (const max of TIME_OPTIONS.filter(value => value >= min)) {
    const config = { ...DEFAULT_CONFIG, speed: 'random', timeMin: min, timeMax: max };
    assert.equal(nextInterval(config, () => 0), min);
    assert.equal(nextInterval(config, () => 0.99999), max);
  }
});

test('both layouts fit all forty cells and the circle at every distance and viewport', () => {
  for (const [width, height] of [[280,480],[320,160],[390,650],[667,230],[1280,720]]) {
    for (const orientation of ['horizontal', 'vertical']) {
      let lastSeparation = -1;
      for (let distance = 1; distance <= 9; distance++) {
        const { cellSize, separation, circleSize } = computeLayout(width, height, { ...DEFAULT_CONFIG, orientation, distance });
        const boardWidth = orientation === 'horizontal' ? 2 * cellSize + separation : 20 * cellSize;
        const boardHeight = orientation === 'horizontal' ? 20 * cellSize : 2 * cellSize + separation;
        assert.ok(boardWidth <= width + 0.001 && boardHeight <= height + 0.001);
        assert.ok(circleSize > 0 && circleSize < cellSize);
        assert.ok(separation >= lastSeparation); lastSeparation = separation;
      }
    }
  }
});

test('all continuous durations finish exactly once without a jump at the deadline', () => {
  for (const durationSeconds of DURATION_OPTIONS) {
    const { timer, session, finishes } = setup({ durationSeconds, speed: 'random', timeMin: 200, timeMax: 200 });
    session.start(); timer.advance(durationSeconds * 1000 - 1);
    assert.equal(finishes(), 0);
    timer.advance(1);
    assert.equal(finishes(), 1);
    assert.equal(session.getSnapshot().phase, 'finished');
    assert.equal(session.getSnapshot().totalJumps, durationSeconds * 5 - 1);
    assert.equal(timer.count(), 0);
    timer.advance(10000); assert.equal(finishes(), 1);
  }
});

test('blocks count actual jumps, show the final target and rest only between blocks', () => {
  const { timer, session, finishes } = setup({ mode: 'blocks', blocks: 2, jumpsPerBlock: 2, restMs: 1500, speed: 'random', timeMin: 200, timeMax: 200 });
  session.start();
  assert.equal(session.getSnapshot().totalJumps, 0);
  timer.advance(400);
  assert.equal(session.getSnapshot().jumps, 2);
  assert.equal(session.getSnapshot().phase, 'playing');
  timer.advance(200); assert.equal(session.getSnapshot().phase, 'resting');
  timer.advance(1499); assert.equal(session.getSnapshot().block, 1);
  timer.advance(1); assert.equal(session.getSnapshot().block, 2);
  assert.equal(session.getSnapshot().jumps, 0);
  timer.advance(599); assert.equal(finishes(), 0);
  timer.advance(1); assert.equal(finishes(), 1);
  assert.equal(session.getSnapshot().totalJumps, 4);
  assert.equal(timer.count(), 0);
});

test('hidden-tab pauses preserve the next interval and the full remaining session duration', () => {
  const { timer, session, finishes } = setup({ durationSeconds: 5, speed: 'random', timeMin: 200, timeMax: 200 });
  session.start(); timer.advance(75); session.setPaused(true);
  assert.equal(session.getSnapshot().timeLeftMs, 4925);
  timer.advance(10000);
  assert.equal(session.getSnapshot().totalJumps, 0);
  session.setPaused(false); timer.advance(124);
  assert.equal(session.getSnapshot().totalJumps, 0);
  timer.advance(1); assert.equal(session.getSnapshot().totalJumps, 1);
  timer.advance(4799); assert.equal(finishes(), 0);
  timer.advance(1); assert.equal(finishes(), 1);
});

test('pause during rest retains the remaining rest and disposal cancels every pending event', () => {
  const { timer, session, updates, finishes } = setup({ mode: 'blocks', blocks: 2, jumpsPerBlock: 1, restMs: 1500, speed: 'random', timeMin: 200, timeMax: 200 });
  session.start(); timer.advance(500); session.setPaused(true);
  timer.advance(10000); assert.equal(session.getSnapshot().phase, 'resting');
  session.setPaused(false); timer.advance(1399); assert.equal(session.getSnapshot().block, 1);
  timer.advance(1); assert.equal(session.getSnapshot().block, 2);
  session.dispose(); const count = updates.length;
  timer.advance(50000);
  assert.equal(timer.count(), 0); assert.equal(updates.length, count); assert.equal(finishes(), 0);
  session.start(); assert.equal(timer.count(), 0);
});
