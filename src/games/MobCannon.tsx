import React, { useEffect, useRef } from 'react';
import { audio } from '../engine/audio';
import {
  clientToLogical,
  drawCapsuleUnit,
  drawGlossyPill,
  drawOutlinedText,
  roundRectPath,
  setupHiDpiCanvas,
} from '../engine/draw';
import { EffectsManager } from '../engine/particles';
import { getTrailSkin, getUnitSkin, TrailSkinPalette } from '../engine/shop';
import {
  Difficulty,
  difficultyMultiplier,
  difficultyRewardMult,
  GAME_H,
  GAME_W,
  GameComponentProps,
  GamePhase,
} from '../engine/types';

// --- Arena & Layout Constants ---
const ARENA_LEFT = 22;
const ARENA_RIGHT = GAME_W - 22;
const ARENA_TOP = 54;
const DANGER_Y = 602;
const BREACH_Y = 615;
const CANNON_Y = 636;
const CANNON_MIN_X = ARENA_LEFT + 30;
const CANNON_MAX_X = ARENA_RIGHT - 30;

const DOCK_Y = 678;
const DOCK_H = 44;
const HEARTS_RECT = { x: 14, y: DOCK_Y, w: 96, h: DOCK_H };
const GIANT_BTN_RECT = { x: 116, y: DOCK_Y, w: 192, h: DOCK_H };
const AUTO_BTN_RECT = { x: 314, y: DOCK_Y, w: 92, h: DOCK_H };
const SURGE_BTN_RECT = { x: 302, y: 552, w: 96, h: 36 };

const MAX_BLUE_MOBS = 220;
const MAX_RED_MOBS = 140;
const MAX_LEVEL = 6;

const GRID_CELL = 28;
const GRID_COLS = Math.ceil(GAME_W / GRID_CELL);
const GRID_ROWS = Math.ceil(GAME_H / GRID_CELL);
const GRID_SIZE = GRID_COLS * GRID_ROWS;

function pickTrailColor(trail: TrailSkinPalette, idx: number): string {
  const cols = trail.colors;
  if (!cols || cols.length === 0) return trail.primary || '#38BDF8';
  return cols[((idx % cols.length) + cols.length) % cols.length];
}

// --- Types ---
type GateOp = 'mul' | 'add' | 'sub' | 'div';

interface Gate {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  op: GateOp;
  value: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: number;
  flash: number;
  scaleBump: number;
  popupCooldown: number;
  addCooldown: number;
  subCooldown: number;
  divToggle: boolean;
  shimmerPhase: number;
}

interface Obstacle {
  x: number; // center x
  y: number; // center y
  w: number;
  h: number;
  kind: 'stone' | 'wood';
}

interface Fortress {
  id: number;
  x: number; // center x
  y: number; // center y
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  armored: boolean;
  citadel: boolean;
  hitFlash: number;
  shake: number;
  spawnTimer: number;
  spawnInterval: number;
  waveSize: number;
  bruteEvery: number; // 0 = no brutes
  giantEvery: number; // 0 = no red giant juggernauts
  mortarTimer: number;
  mortarInterval: number; // 0 = no mortar strikes
  waveCount: number;
  portalGlow: number;
  destroyed: boolean;
}

interface MortarStrike {
  id: number;
  originX: number;
  originY: number;
  targetX: number;
  targetY: number;
  radius: number;
  timer: number; // counts down from 1.1 -> 0
  maxTimer: number;
  exploded: boolean;
  blastFlash: number; // brief post-explosion fade
}

interface FlankSpawner {
  x: number;
  y: number;
  w: number;
  h: number;
  spawnTimer: number;
  spawnInterval: number;
  waveSize: number;
  portalGlow: number;
  destroyed: boolean;
}

interface BlueMob {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  fortressDmg: number;
  isGiant: boolean;
  isSuper: boolean;
  bobPhase: number;
  passedGateIds: Set<number>;
  hitFlash: number;
  spawnScale: number;
}

interface RedMob {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  isBrute: boolean;
  isGiant: boolean;
  bobPhase: number;
  hitFlash: number;
}

interface LevelConfig {
  name: string;
  fortresses: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    hp: number;
    armored?: boolean;
    citadel?: boolean;
    spawnInterval: number;
    waveSize: number;
    bruteEvery: number;
    giantEvery: number;
    mortarInterval: number;
    initialDelay: number;
  }>;
  flankSpawners: Array<{
    x: number;
    y: number;
    spawnInterval: number;
    waveSize: number;
    initialDelay: number;
  }>;
  gates: Array<{
    y: number;
    w: number;
    op: GateOp;
    value: number;
    speed: number;
    startRatio: number;
    dir: number;
  }>;
  obstacles: Obstacle[];
  redSpeed: number;
}

interface GameState {
  phase: GamePhase;
  level: number;
  difficulty: Difficulty;
  diffMult: number;
  rewardMult: number;
  levelName: string;
  time: number;
  score: number;
  coinsEarned: number;
  totalInitialHp: number;

  // Cannon & player controls
  cannonX: number;
  cannonTargetX: number;
  cannonTilt: number;
  cannonRecoil: number;
  muzzleFlash: number;
  fireCooldown: number;
  autoFire: boolean;
  pointerDown: boolean;
  pointerId: number | null;
  pointerHeldTime: number;
  giantReadyWhenPressed: boolean;

  // Shield & Giant Ultimate
  shieldHp: number;
  shieldMaxHp: number;
  shieldInvuln: number;
  shieldShake: number;
  breachFlash: number;
  giantCharge: number; // 0..100
  giantReadyPulse: number;

  // Entities
  nextEntityId: number;
  trailColorIdx: number;
  fortresses: Fortress[];
  flankSpawners: FlankSpawner[];
  gates: Gate[];
  obstacles: Obstacle[];
  mortars: MortarStrike[];
  blueMobs: BlueMob[];
  redMobs: RedMob[];
  redSpeed: number;

  // Audio throttling & end flow
  lastGateSoundAt: number;
  lastNegGateSoundAt: number;
  lastClashSoundAt: number;
  lastFortressSoundAt: number;
  endDelayTimer: number;
  callbackFired: boolean;
  loseReason: string;
  lastHudSyncAt: number;

  // Input keys
  keys: {
    left: boolean;
    right: boolean;
    space: boolean;
  };

  // Pooled spatial grid buckets for 60fps zero-GC collision & separation
  redGrid: number[][];
  blueGrid: number[][];
}

// --- 5 Handcrafted Escalating Levels ---
const LEVEL_CONFIGS: LevelConfig[] = [
  // Level 1: Single Fortress (HP 60), moving +3 & ×2 gates + gentle -3 red blocker & occasional Red Giant!
  {
    name: 'GATE RUSH',
    fortresses: [
      {
        x: GAME_W / 2,
        y: 128,
        w: 138,
        h: 76,
        hp: 60,
        spawnInterval: 2.65,
        waveSize: 4,
        bruteEvery: 3,
        giantEvery: 4,
        mortarInterval: 0,
        initialDelay: 1.2,
      },
    ],
    flankSpawners: [],
    gates: [
      { y: 472, w: 108, op: 'add', value: 3, speed: 82, startRatio: 0.22, dir: 1 },
      { y: 382, w: 76, op: 'sub', value: 3, speed: 92, startRatio: 0.78, dir: -1 },
      { y: 286, w: 104, op: 'mul', value: 2, speed: 98, startRatio: 0.55, dir: 1 },
    ],
    obstacles: [],
    redSpeed: 76,
  },
  // Level 2: Single Fortress (HP 110), stacked ×2 & ×3 + moving -4 Red Hazard Gate + Fortress Mortars!
  {
    name: 'DOUBLE STACK',
    fortresses: [
      {
        x: GAME_W / 2,
        y: 128,
        w: 146,
        h: 78,
        hp: 110,
        spawnInterval: 2.35,
        waveSize: 5,
        bruteEvery: 2,
        giantEvery: 3,
        mortarInterval: 5.5,
        initialDelay: 1.1,
      },
    ],
    flankSpawners: [],
    gates: [
      { y: 484, w: 102, op: 'mul', value: 2, speed: 110, startRatio: 0.2, dir: 1 },
      { y: 392, w: 82, op: 'sub', value: 4, speed: 118, startRatio: 0.82, dir: -1 },
      { y: 288, w: 96, op: 'mul', value: 3, speed: 122, startRatio: 0.55, dir: -1 },
    ],
    obstacles: [
      { x: 52, y: 340, w: 40, h: 24, kind: 'wood' },
      { x: GAME_W - 52, y: 340, w: 40, h: 24, kind: 'wood' },
    ],
    redSpeed: 82,
  },
  // Level 3: Twin Mini-Fortresses (HP 75 each) + center stone pillar + ÷2 hazard gate + Mortars!
  {
    name: 'TWIN TOWERS',
    fortresses: [
      {
        x: 122,
        y: 128,
        w: 114,
        h: 74,
        hp: 75,
        spawnInterval: 2.9,
        waveSize: 4,
        bruteEvery: 2,
        giantEvery: 4,
        mortarInterval: 6.4,
        initialDelay: 1.0,
      },
      {
        x: GAME_W - 122,
        y: 128,
        w: 114,
        h: 74,
        hp: 75,
        spawnInterval: 2.9,
        waveSize: 4,
        bruteEvery: 2,
        giantEvery: 4,
        mortarInterval: 6.4,
        initialDelay: 2.3,
      },
    ],
    flankSpawners: [],
    gates: [
      { y: 492, w: 100, op: 'mul', value: 2, speed: 116, startRatio: 0.28, dir: 1 },
      { y: 318, w: 82, op: 'div', value: 2, speed: 124, startRatio: 0.78, dir: -1 },
      { y: 246, w: 96, op: 'mul', value: 3, speed: 130, startRatio: 0.35, dir: 1 },
    ],
    obstacles: [{ x: GAME_W / 2, y: 398, w: 44, h: 78, kind: 'stone' }],
    redSpeed: 84,
  },
  // Level 4: Armored Fortress (HP 190) + red brutes & giants + fast ×4 gate + -5 & ÷2 hazard gates + Mortars!
  {
    name: 'BRUTE BREACH',
    fortresses: [
      {
        x: GAME_W / 2,
        y: 126,
        w: 158,
        h: 80,
        hp: 190,
        armored: true,
        spawnInterval: 2.2,
        waveSize: 6,
        bruteEvery: 2,
        giantEvery: 3,
        mortarInterval: 4.7,
        initialDelay: 1.0,
      },
    ],
    flankSpawners: [],
    gates: [
      { y: 496, w: 96, op: 'add', value: 4, speed: 118, startRatio: 0.22, dir: 1 },
      { y: 422, w: 84, op: 'sub', value: 5, speed: 128, startRatio: 0.78, dir: -1 },
      { y: 312, w: 80, op: 'div', value: 2, speed: 136, startRatio: 0.3, dir: 1 },
      { y: 248, w: 88, op: 'mul', value: 4, speed: 154, startRatio: 0.75, dir: -1 },
    ],
    obstacles: [
      { x: 76, y: 368, w: 92, h: 26, kind: 'stone' },
      { x: GAME_W - 76, y: 368, w: 92, h: 26, kind: 'stone' },
    ],
    redSpeed: 88,
  },
  // Level 5: Grand Citadel (HP 280) + dual flanking spawners + triple-tier ×2/×2/×3 + -5 & ÷2 hazard gates + Mortars!
  {
    name: 'GRAND CITADEL',
    fortresses: [
      {
        x: GAME_W / 2,
        y: 126,
        w: 168,
        h: 82,
        hp: 280,
        armored: true,
        citadel: true,
        spawnInterval: 2.25,
        waveSize: 6,
        bruteEvery: 2,
        giantEvery: 2,
        mortarInterval: 4.1,
        initialDelay: 1.0,
      },
    ],
    flankSpawners: [
      { x: 64, y: 146, spawnInterval: 3.9, waveSize: 3, initialDelay: 1.8 },
      { x: GAME_W - 64, y: 146, spawnInterval: 3.9, waveSize: 3, initialDelay: 3.5 },
    ],
    gates: [
      { y: 508, w: 94, op: 'mul', value: 2, speed: 116, startRatio: 0.2, dir: 1 },
      { y: 444, w: 82, op: 'sub', value: 5, speed: 132, startRatio: 0.82, dir: -1 },
      { y: 374, w: 90, op: 'mul', value: 2, speed: 136, startRatio: 0.35, dir: 1 },
      { y: 310, w: 80, op: 'div', value: 2, speed: 144, startRatio: 0.75, dir: -1 },
      { y: 248, w: 86, op: 'mul', value: 3, speed: 154, startRatio: 0.48, dir: 1 },
    ],
    obstacles: [
      { x: 96, y: 410, w: 40, h: 20, kind: 'wood' },
      { x: GAME_W - 96, y: 410, w: 40, h: 20, kind: 'wood' },
    ],
    redSpeed: 90,
  },
  // Level 6: CRIMSON DOOMSPIRE (Triple Fortress — Center Armored Citadel + 2 Side Towers + 5 gates + rapid mortars!)
  {
    name: 'CRIMSON DOOMSPIRE',
    fortresses: [
      {
        x: 84,
        y: 136,
        w: 94,
        h: 66,
        hp: 110,
        armored: true,
        spawnInterval: 2.9,
        waveSize: 4,
        bruteEvery: 2,
        giantEvery: 4,
        mortarInterval: 5.4,
        initialDelay: 1.0,
      },
      {
        x: GAME_W / 2,
        y: 116,
        w: 136,
        h: 78,
        hp: 260,
        armored: true,
        citadel: true,
        spawnInterval: 2.15,
        waveSize: 6,
        bruteEvery: 2,
        giantEvery: 2,
        mortarInterval: 3.6,
        initialDelay: 1.5,
      },
      {
        x: GAME_W - 84,
        y: 136,
        w: 94,
        h: 66,
        hp: 110,
        armored: true,
        spawnInterval: 2.9,
        waveSize: 4,
        bruteEvery: 2,
        giantEvery: 4,
        mortarInterval: 5.4,
        initialDelay: 2.2,
      },
    ],
    flankSpawners: [],
    gates: [
      { y: 506, w: 92, op: 'mul', value: 2, speed: 128, startRatio: 0.25, dir: 1 },
      { y: 440, w: 86, op: 'sub', value: 6, speed: 142, startRatio: 0.78, dir: -1 },
      { y: 372, w: 88, op: 'mul', value: 3, speed: 146, startRatio: 0.35, dir: 1 },
      { y: 306, w: 84, op: 'div', value: 2, speed: 156, startRatio: 0.75, dir: -1 },
      { y: 244, w: 84, op: 'mul', value: 4, speed: 168, startRatio: 0.5, dir: 1 },
    ],
    obstacles: [
      { x: GAME_W / 2, y: 406, w: 50, h: 24, kind: 'stone' },
    ],
    redSpeed: 96,
  },
];

function createEmptyGrid(): number[][] {
  const g: number[][] = new Array(GRID_SIZE);
  for (let i = 0; i < GRID_SIZE; i++) g[i] = [];
  return g;
}

function clearGrid(grid: number[][]) {
  for (let i = 0; i < grid.length; i++) {
    grid[i].length = 0;
  }
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function pointInRect(
  px: number,
  py: number,
  rect: { x: number; y: number; w: number; h: number }
): boolean {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

function createInitialState(
  levelNum: number,
  prevAutoFire = false,
  difficulty?: Difficulty,
  hasTwinBarrel = false
): GameState {
  const clampedLevel = clamp(levelNum, 1, MAX_LEVEL);
  const cfg = LEVEL_CONFIGS[clampedLevel - 1];
  const diff: Difficulty = difficulty ?? 'normal';
  const diffMult = difficultyMultiplier(diff);
  const rewardMult = difficultyRewardMult(diff);
  const wavePaceDiv = 1 + (diffMult - 1) * 0.42;
  const waveSizeMult = 1 + (diffMult - 1) * 0.35;
  const mortarPaceDiv = 1 + (diffMult - 1) * 0.38;

  const fortresses: Fortress[] = cfg.fortresses.map((f, idx) => {
    const scaledHp = Math.round(f.hp * diffMult);
    const scaledInterval = Math.max(1.25, f.spawnInterval / wavePaceDiv);
    const scaledWave = Math.max(2, Math.round(f.waveSize * waveSizeMult));
    const scaledBruteEvery =
      f.bruteEvery > 0 ? Math.max(1, diffMult >= 1.55 ? f.bruteEvery - 1 : f.bruteEvery) : 0;
    const scaledGiantEvery =
      f.giantEvery > 0
        ? Math.max(2, diffMult >= 1.55 ? f.giantEvery - 1 : diffMult >= 1.25 ? Math.max(2, f.giantEvery - 1) : f.giantEvery)
        : 0;
    const scaledMortar = f.mortarInterval > 0 ? Math.max(2.6, f.mortarInterval / mortarPaceDiv) : 0;
    return {
      id: idx + 1,
      x: f.x,
      y: f.y,
      w: f.w,
      h: f.h,
      hp: scaledHp,
      maxHp: scaledHp,
      armored: Boolean(f.armored),
      citadel: Boolean(f.citadel),
      hitFlash: 0,
      shake: 0,
      spawnTimer: f.initialDelay,
      spawnInterval: scaledInterval,
      waveSize: scaledWave,
      bruteEvery: scaledBruteEvery,
      giantEvery: scaledGiantEvery,
      mortarTimer: scaledMortar > 0 ? Math.max(2.2, scaledMortar * 0.72 + idx * 1.6) : 0,
      mortarInterval: scaledMortar,
      waveCount: 0,
      portalGlow: 0,
      destroyed: false,
    };
  });

  const flankSpawners: FlankSpawner[] = cfg.flankSpawners.map((s) => ({
    x: s.x,
    y: s.y,
    w: 58,
    h: 46,
    spawnTimer: s.initialDelay,
    spawnInterval: Math.max(2.1, s.spawnInterval / wavePaceDiv),
    waveSize: Math.max(2, Math.round(s.waveSize * waveSizeMult)),
    portalGlow: 0,
    destroyed: false,
  }));

  const gates: Gate[] = cfg.gates.map((g, idx) => {
    const minX = ARENA_LEFT + g.w / 2 + 8;
    const maxX = ARENA_RIGHT - g.w / 2 - 8;
    return {
      id: idx + 1,
      x: minX + (maxX - minX) * g.startRatio,
      y: g.y,
      w: g.w,
      h: 32,
      op: g.op,
      value: g.value,
      minX,
      maxX,
      speed: g.speed * (1 + (diffMult - 1) * 0.14),
      dir: g.dir,
      flash: 0,
      scaleBump: 0,
      popupCooldown: 0,
      addCooldown: 0,
      subCooldown: 0,
      divToggle: false,
      shimmerPhase: idx * 1.7,
    };
  });

  const totalInitialHp = fortresses.reduce((acc, f) => acc + f.maxHp, 0);

  return {
    phase: 'ready',
    level: clampedLevel,
    difficulty: diff,
    diffMult,
    rewardMult,
    levelName: cfg.name,
    time: 0,
    score: 0,
    coinsEarned: 0,
    totalInitialHp,

    cannonX: GAME_W / 2,
    cannonTargetX: GAME_W / 2,
    cannonTilt: 0,
    cannonRecoil: 0,
    muzzleFlash: 0,
    fireCooldown: 0,
    autoFire: prevAutoFire,
    pointerDown: false,
    pointerId: null,
    pointerHeldTime: 0,
    giantReadyWhenPressed: false,

    shieldHp: hasTwinBarrel ? 4 : 3,
    shieldMaxHp: hasTwinBarrel ? 4 : 3,
    shieldInvuln: 0,
    shieldShake: 0,
    breachFlash: 0,
    giantCharge: 0,
    giantReadyPulse: 0,

    nextEntityId: 1,
    trailColorIdx: 0,
    fortresses,
    flankSpawners,
    gates,
    obstacles: cfg.obstacles.map((o) => ({ ...o })),
    mortars: [],
    blueMobs: [],
    redMobs: [],
    redSpeed: cfg.redSpeed * (1 + (diffMult - 1) * 0.14),

    lastGateSoundAt: -1,
    lastNegGateSoundAt: -1,
    lastClashSoundAt: -1,
    lastFortressSoundAt: -1,
    endDelayTimer: 0,
    callbackFired: false,
    loseReason: '',
    lastHudSyncAt: -1,

    keys: {
      left: false,
      right: false,
      space: false,
    },

    redGrid: createEmptyGrid(),
    blueGrid: createEmptyGrid(),
  };
}

export default function MobCannon(props: GameComponentProps) {
  const {
    level,
    soundEnabled,
    difficulty,
    loadout,
    paused = false,
    onConsumeItem,
    onHudChange,
    onWin,
    onLose,
    restartSignal,
  } = props;

  const hasTwinBarrel = (loadout?.upgrades['mc-twin-barrel'] ?? 0) >= 1;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef<EffectsManager>(new EffectsManager());
  const stateRef = useRef<GameState>(createInitialState(level, false, difficulty, hasTwinBarrel));

  // Keep latest callbacks & loadout in refs so RAF loop never restarts unnecessarily
  const callbacksRef = useRef({ onHudChange, onWin, onLose, onConsumeItem });
  callbacksRef.current = { onHudChange, onWin, onLose, onConsumeItem };

  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Sync sound setting
  useEffect(() => {
    audio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // Reset level on level, difficulty, or restartSignal change
  useEffect(() => {
    const prevAuto = stateRef.current.autoFire;
    const twinNow = (loadoutRef.current?.upgrades['mc-twin-barrel'] ?? 0) >= 1;
    stateRef.current = createInitialState(level, prevAuto, difficulty, twinNow);
    fxRef.current.clear();
    const st = stateRef.current;
    callbacksRef.current.onHudChange({
      phase: 'ready',
      level: st.level,
      maxLevel: MAX_LEVEL,
      score: 0,
      coinsEarned: 0,
      progress: 0,
      headline: st.levelName,
      badge: `LVL ${st.level} • ${st.levelName}`,
    });
  }, [level, difficulty, restartSignal]);

  // Keep shield hearts synced during ready phase if Twin-Barrel upgrade is purchased
  useEffect(() => {
    const st = stateRef.current;
    const targetMax = hasTwinBarrel ? 4 : 3;
    if (st.phase === 'ready' && st.shieldMaxHp !== targetMax) {
      st.shieldMaxHp = targetMax;
      st.shieldHp = targetMax;
    }
  }, [hasTwinBarrel]);

  // Main game loop & keyboard listeners
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fx = fxRef.current;

    const pushHud = (st: GameState, force = false) => {
      if (!force && st.time - st.lastHudSyncAt < 0.095) return;
      st.lastHudSyncAt = st.time;
      const remainingHp = st.fortresses.reduce((sum, f) => sum + f.hp, 0);
      const progress =
        st.totalInitialHp > 0 ? clamp(1 - remainingHp / st.totalInitialHp, 0, 1) : 1;
      const blueCount = st.blueMobs.length;
      const badge =
        st.phase === 'ready'
          ? `LVL ${st.level} • ${st.levelName}`
          : st.giantCharge >= 100
            ? `⚡ GIANT READY! • SWARM ${blueCount}`
            : `SWARM ${blueCount} • SCORE ${st.score.toLocaleString()}`;

      callbacksRef.current.onHudChange({
        phase: st.phase,
        level: st.level,
        maxLevel: MAX_LEVEL,
        score: st.score,
        coinsEarned: st.coinsEarned,
        progress,
        headline: st.levelName,
        badge,
      });
    };

    const startPlayingIfReady = (st: GameState) => {
      if (st.phase === 'ready') {
        st.phase = 'playing';
        pushHud(st, true);
      }
    };

    const spawnBlueMob = (
      st: GameState,
      x: number,
      y: number,
      vx: number,
      isGiant: boolean,
      inheritedGates?: Set<number>
    ) => {
      const clampedX = clamp(x, ARENA_LEFT + (isGiant ? 20 : 10), ARENA_RIGHT - (isGiant ? 20 : 10));

      // Enforce performance cap smoothly by upgrading existing mobs into Super Mobs
      if (!isGiant && st.blueMobs.length >= MAX_BLUE_MOBS) {
        // Find a nearby non-giant mob under hp 5 to supercharge so zero value is lost
        let bestIdx = -1;
        let bestDistSq = 120 * 120;
        for (let i = st.blueMobs.length - 1; i >= 0; i--) {
          const m = st.blueMobs[i];
          if (!m.isGiant && m.hp < 5) {
            const dx = m.x - clampedX;
            const dy = m.y - y;
            const dSq = dx * dx + dy * dy;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestIdx = i;
            }
          }
        }
        if (bestIdx >= 0) {
          const m = st.blueMobs[bestIdx];
          m.hp += 1;
          m.maxHp = Math.max(m.maxHp, m.hp);
          m.fortressDmg = m.hp;
          m.isSuper = true;
          m.radius = Math.min(11.2, 7.5 + (m.hp - 1) * 0.9);
          m.hitFlash = 0.6;
        }
        return;
      }

      const mob: BlueMob = {
        id: st.nextEntityId++,
        x: clampedX,
        y,
        vx,
        vy: isGiant ? -142 : -184,
        radius: isGiant ? 18 : 7.5,
        hp: isGiant ? 12 : 1,
        maxHp: isGiant ? 12 : 1,
        fortressDmg: isGiant ? 10 : 1,
        isGiant,
        isSuper: false,
        bobPhase: Math.random() * Math.PI * 2,
        passedGateIds: inheritedGates ? new Set<number>(inheritedGates) : new Set<number>(),
        hitFlash: 0,
        spawnScale: 0.35,
      };
      st.blueMobs.push(mob);
    };

    const fireNormalMob = (st: GameState) => {
      const twin = (loadoutRef.current?.upgrades['mc-twin-barrel'] ?? 0) >= 1;
      const giantChargeLvl = loadoutRef.current?.upgrades['mc-giant-charge'] ?? 0;
      const chargeMult = 1 + giantChargeLvl * 0.35;
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      const muzzleY = CANNON_Y - 30;

      if (twin) {
        const jitterL = (Math.random() - 0.5) * 18 - 4;
        const jitterR = (Math.random() - 0.5) * 18 + 4;
        spawnBlueMob(st, st.cannonX - 9, muzzleY, jitterL, false);
        spawnBlueMob(st, st.cannonX + 9, muzzleY, jitterR, false);
        st.cannonRecoil = 1.08;
        st.muzzleFlash = 1.1;
        st.giantCharge = Math.min(100, st.giantCharge + 4.4 * chargeMult);
        audio.playShoot(1.02 + Math.random() * 0.16);
        const sparkL = pickTrailColor(trailSkin, st.trailColorIdx++);
        const sparkR = pickTrailColor(trailSkin, st.trailColorIdx++);
        fx.burst(st.cannonX - 9, muzzleY - 2, sparkL, 3, 85, 2.5, 45);
        fx.burst(st.cannonX + 9, muzzleY - 2, sparkR, 3, 85, 2.5, 45);
      } else {
        const jitterVx = (Math.random() - 0.5) * 26;
        spawnBlueMob(st, st.cannonX + (Math.random() - 0.5) * 6, muzzleY, jitterVx, false);
        st.cannonRecoil = 1;
        st.muzzleFlash = 1;
        st.giantCharge = Math.min(100, st.giantCharge + 3.6 * chargeMult);
        audio.playShoot(0.95 + Math.random() * 0.16);
        const sparkCol = pickTrailColor(trailSkin, st.trailColorIdx++);
        fx.burst(st.cannonX, muzzleY - 2, sparkCol, 4, 82, 2.6, 45);
      }
    };

    const launchGiantChampion = (st: GameState): boolean => {
      if (st.phase === 'won' || st.phase === 'lost') return false;
      if (st.giantCharge < 100) return false;
      startPlayingIfReady(st);
      st.giantCharge = 0;
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      const muzzleY = CANNON_Y - 34;
      spawnBlueMob(st, st.cannonX, muzzleY, 0, true);
      const isSwarmFrenzy = st.blueMobs.length >= 18;
      if (isSwarmFrenzy) {
        // OVERCHARGED SWARM FRENZY ESCORT!
        for (let e = -2; e <= 2; e++) {
          if (e === 0) continue;
          spawnBlueMob(st, st.cannonX + e * 11, muzzleY + 6, e * 24, false);
        }
        st.score += 220;
        audio.playCrit();
      }
      st.cannonRecoil = 1.65;
      st.muzzleFlash = 1.6;
      fx.addShake(isSwarmFrenzy ? 11 : 8);
      fx.ring(st.cannonX, muzzleY, trailSkin.primary, 16);
      fx.ring(st.cannonX, muzzleY, '#FACC15', 12);
      for (let c = 0; c < trailSkin.colors.length; c++) {
        fx.burst(
          st.cannonX,
          muzzleY,
          trailSkin.colors[c],
          Math.max(4, Math.round(18 / trailSkin.colors.length)),
          225,
          4.5,
          180
        );
      }
      fx.popup(
        st.cannonX,
        muzzleY - 20,
        isSwarmFrenzy ? '🔥 FRENZY GIANT +4!' : '⚡ GIANT!',
        '#FDE047',
        1.35,
        '#78350F'
      );
      audio.playExplosion();
      audio.playGatePositive();
      pushHud(st, true);
      return true;
    };

    const spawnRedWave = (
      st: GameState,
      originX: number,
      originY: number,
      count: number,
      includeBrute: boolean,
      includeGiant = false
    ) => {
      if (st.redMobs.length >= MAX_RED_MOBS) return;
      const available = MAX_RED_MOBS - st.redMobs.length;
      const toSpawn = Math.min(count, available);
      for (let i = 0; i < toSpawn; i++) {
        const isGiant = includeGiant && i === 0;
        const isBrute = !isGiant && includeBrute && (includeGiant ? i === 1 : i === 0);
        const spread = (i - (toSpawn - 1) / 2) * 16 + (Math.random() - 0.5) * 8;
        const rx = clamp(originX + spread, ARENA_LEFT + (isGiant ? 22 : 14), ARENA_RIGHT - (isGiant ? 22 : 14));
        const ry = originY + (Math.random() - 0.5) * 10;
        const spd = isGiant
          ? st.redSpeed * 0.54
          : isBrute
            ? st.redSpeed * 0.68
            : st.redSpeed * (0.92 + Math.random() * 0.16);
        const hp = isGiant
          ? Math.round((13 + st.level * 2.5) * st.diffMult)
          : isBrute
            ? Math.round(5 * (1 + (st.diffMult - 1) * 0.45))
            : 1;
        st.redMobs.push({
          id: st.nextEntityId++,
          x: rx,
          y: ry,
          vx: (Math.random() - 0.5) * 18,
          vy: spd,
          radius: isGiant ? 19 : isBrute ? 13 : 7.5,
          hp,
          maxHp: hp,
          speed: spd,
          isBrute,
          isGiant,
          bobPhase: Math.random() * Math.PI * 2,
          hitFlash: 0,
        });
      }
      if (includeGiant) {
        fx.addShake(6);
        fx.ring(originX, originY + 8, '#E11D48', 22);
        fx.burst(originX, originY + 8, '#FF4D6D', 16, 170, 4.5, 160);
        fx.popup(clamp(originX, 75, GAME_W - 75), originY + 20, '👹 RED GIANT!', '#FDA4AF', 1.2, '#4C0519');
        audio.playBossHorn();
      } else {
        fx.burst(originX, originY, '#FB7185', includeBrute ? 10 : 5, 90, 3, 120);
      }
    };

    const fireMortarStrike = (st: GameState, f: Fortress) => {
      // Pick target near active blue mob cluster or midfield lane ahead of cannon
      let targetX = clamp(st.cannonX + (Math.random() - 0.5) * 90, ARENA_LEFT + 54, ARENA_RIGHT - 54);
      let targetY = 300 + Math.random() * 200;

      const candidates = st.blueMobs.filter((m) => m.y > 215 && m.y < 535);
      if (candidates.length >= 4) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        targetX = clamp(pick.x + (Math.random() - 0.5) * 28, ARENA_LEFT + 54, ARENA_RIGHT - 54);
        targetY = clamp(pick.y - 52, 225, 520);
      }

      const blastRadius = 46 + Math.min(8, (st.level - 2) * 2);
      st.mortars.push({
        id: st.nextEntityId++,
        originX: f.x,
        originY: f.y - f.h * 0.25,
        targetX,
        targetY,
        radius: blastRadius,
        timer: 1.1,
        maxTimer: 1.1,
        exploded: false,
        blastFlash: 0,
      });
      f.shake = Math.max(f.shake, 5);
      fx.burst(f.x, f.y - f.h * 0.3, '#FB923C', 8, 120, 3.2, 160);
      audio.playShoot(0.45);
    };

    const resolveObstacleCircle = (
      entity: { x: number; y: number; vx: number; vy: number; radius: number },
      obs: Obstacle,
      movingUp: boolean,
      dt: number
    ) => {
      const halfW = obs.w / 2;
      const halfH = obs.h / 2;
      const nearestX = clamp(entity.x, obs.x - halfW, obs.x + halfW);
      const nearestY = clamp(entity.y, obs.y - halfH, obs.y + halfH);
      const dx = entity.x - nearestX;
      const dy = entity.y - nearestY;
      const distSq = dx * dx + dy * dy;
      const r = entity.radius;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.001) {
          const overlap = r - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          entity.x += nx * overlap;
          entity.y += ny * overlap;
        } else {
          // Inside box: push horizontally toward closer edge
          entity.x += entity.x < obs.x ? -r : r;
        }
        // Smart slide steer around flat horizontal faces so mobs never stall
        const steerDir = entity.x < obs.x ? -1 : 1;
        entity.vx += steerDir * (movingUp ? 520 : 340) * dt;
      } else {
        // Gentle lookahead avoidance right in front of the obstacle
        const aheadY = movingUp ? entity.y - r - 18 : entity.y + r + 18;
        if (
          Math.abs(entity.x - obs.x) < halfW + r * 0.85 &&
          aheadY >= obs.y - halfH &&
          aheadY <= obs.y + halfH
        ) {
          const steerDir = entity.x < obs.x ? -1 : 1;
          entity.vx += steerDir * 240 * dt;
        }
      }
    };

    const handleGatePass = (st: GameState, mob: BlueMob, gate: Gate) => {
      mob.passedGateIds.add(gate.id);
      gate.flash = 1;
      gate.scaleBump = 0.24;

      // Red Negative Hazard Gates (-3, -4, -5, ÷2) zap & delete blue mobs!
      if (gate.op === 'sub' || gate.op === 'div') {
        let zapped = false;
        if (gate.op === 'div') {
          if (mob.isGiant) {
            mob.hp = Math.max(1, Math.floor(mob.hp / gate.value));
            mob.fortressDmg = Math.max(1, Math.floor(mob.fortressDmg / gate.value));
            mob.hitFlash = 1;
            zapped = true;
          } else {
            gate.divToggle = !gate.divToggle;
            if (gate.divToggle) {
              mob.hp = 0;
              zapped = true;
            }
          }
        } else {
          // 'sub' gate (-3 / -4 / -5)
          zapped = true;
          if (mob.isGiant) {
            mob.hp = Math.max(0, mob.hp - gate.value);
            mob.fortressDmg = Math.max(1, mob.fortressDmg - Math.min(gate.value, mob.fortressDmg - 1));
            mob.hitFlash = 1;
          } else {
            mob.hp = 0;
            // Arc red zap lightning to nearby blue mobs on brief cooldown so -4 visibly melts clusters!
            if (gate.subCooldown <= 0) {
              gate.subCooldown = 0.24;
              let extra = gate.value - 1;
              for (let k = st.blueMobs.length - 1; k >= 0 && extra > 0; k--) {
                const other = st.blueMobs[k];
                if (other.id === mob.id || other.hp <= 0 || other.isGiant) continue;
                const d = Math.hypot(other.x - mob.x, other.y - mob.y);
                if (d < 52) {
                  other.hp = 0;
                  other.passedGateIds.add(gate.id);
                  fx.burst(other.x, other.y, '#FF4D6D', 5, 130, 3, 180);
                  extra--;
                }
              }
            }
          }
        }

        if (zapped) {
          fx.burst(mob.x, gate.y, '#FF4D6D', 8, 165, 3.4, 180);
          fx.ring(mob.x, gate.y, '#F43F5E', 10);
          if (gate.popupCooldown <= 0) {
            gate.popupCooldown = 0.22;
            const label = gate.op === 'div' ? `÷${gate.value}!` : `-${gate.value}!`;
            fx.popup(
              clamp(mob.x, ARENA_LEFT + 34, ARENA_RIGHT - 34),
              gate.y - 16,
              label,
              '#FF4D6D',
              1.1,
              '#4C0519'
            );
          }
          if (st.time - st.lastNegGateSoundAt > 0.14) {
            st.lastNegGateSoundAt = st.time;
            audio.playGateNegative();
          }
        }
        return;
      }

      let spawnCount = 0;
      let spawnGiants = false;

      if (gate.op === 'mul') {
        spawnCount = gate.value - 1;
        spawnGiants = mob.isGiant;
      } else {
        // 'add' gate: fires juicy bonus clusters with brief cooldown so it stays punchy & balanced
        if (gate.addCooldown <= 0) {
          spawnCount = gate.value;
          gate.addCooldown = 0.22;
          spawnGiants = false;
        }
      }

      if (spawnCount > 0) {
        for (let i = 0; i < spawnCount; i++) {
          const spreadFactor = spawnCount === 1 ? (Math.random() < 0.5 ? -1 : 1) : i - (spawnCount - 1) / 2;
          const offsetX = spreadFactor * (spawnGiants ? 24 : 11) + (Math.random() - 0.5) * 4;
          const offsetY = (Math.random() - 0.5) * 6;
          const fanVx = spreadFactor * (spawnGiants ? 42 : 55) + (Math.random() - 0.5) * 20;
          spawnBlueMob(
            st,
            mob.x + offsetX,
            mob.y + offsetY,
            fanVx,
            spawnGiants,
            mob.passedGateIds
          );
        }

        // Visual & audio celebration (throttled for silky readability)
        if (gate.popupCooldown <= 0) {
          gate.popupCooldown = 0.19;
          const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
          const burstA = pickTrailColor(trailSkin, st.trailColorIdx++);
          const burstB = pickTrailColor(trailSkin, st.trailColorIdx++);
          const label = gate.op === 'mul' ? `×${gate.value}!` : `+${gate.value}!`;
          fx.popup(
            clamp(mob.x, ARENA_LEFT + 34, ARENA_RIGHT - 34),
            gate.y - 16,
            spawnGiants ? `⚡ ${label}` : label,
            spawnGiants ? '#FDE047' : burstA,
            spawnGiants ? 1.35 : 1.05,
            '#0C4A6E'
          );
          fx.burst(mob.x, gate.y, burstA, spawnGiants ? 10 : 5, 150, 3.4, 120);
          fx.burst(mob.x, gate.y, burstB, spawnGiants ? 8 : 4, 130, 3.0, 120, 'square');
          if (spawnGiants) {
            fx.ring(mob.x, gate.y, burstA, 16);
          }
        }

        if (st.time - st.lastGateSoundAt > 0.12) {
          st.lastGateSoundAt = st.time;
          if (spawnGiants) {
            audio.playGatePositive();
          } else {
            audio.playPop(true);
          }
        }
      }
    };

    const triggerVictory = (st: GameState) => {
      if (st.phase === 'won' || st.phase === 'lost') return;
      st.phase = 'won';
      st.endDelayTimer = 0.85;
      st.coinsEarned += Math.round(30 * st.level * st.rewardMult);
      st.score += 500 * st.level;
      st.mortars.length = 0;

      // Explode all flanking spawners & remaining red mobs in celebration!
      for (const sp of st.flankSpawners) {
        if (!sp.destroyed) {
          sp.destroyed = true;
          fx.burst(sp.x, sp.y, '#FB923C', 18, 220, 4.5, 280, 'square');
          fx.ring(sp.x, sp.y, '#FACC15', 16);
        }
      }
      for (const r of st.redMobs) {
        fx.burst(r.x, r.y, '#FB7185', 4, 120, 3, 180);
      }
      st.redMobs.length = 0;

      fx.addShake(16);
      fx.confetti(GAME_W * 0.25, 160, 24);
      fx.confetti(GAME_W * 0.5, 120, 32);
      fx.confetti(GAME_W * 0.75, 160, 24);
      fx.popup(GAME_W / 2, 230, 'FORTRESS CRUSHED!', '#FDE047', 1.4, '#0F172A');
      audio.playExplosion();
      audio.playWin();
      pushHud(st, true);
    };

    const triggerDefeat = (st: GameState, reason: string) => {
      if (st.phase === 'won' || st.phase === 'lost') return;
      st.phase = 'lost';
      st.loseReason = reason;
      st.endDelayTimer = 0.48;
      fx.addShake(16);
      fx.burst(st.cannonX, CANNON_Y, '#FF4D6D', 26, 260, 5, 240);
      fx.popup(GAME_W / 2, 360, 'CANNON BREACHED!', '#FF4D6D', 1.35, '#0F172A');
      audio.playLose();
      pushHud(st, true);
    };

    const update = (dt: number) => {
      const st = stateRef.current;
      st.time += dt;
      fx.update(dt);

      // Decay visual timers
      st.cannonRecoil = Math.max(0, st.cannonRecoil - dt * 6.5);
      st.muzzleFlash = Math.max(0, st.muzzleFlash - dt * 11);
      st.shieldInvuln = Math.max(0, st.shieldInvuln - dt);
      st.shieldShake = Math.max(0, st.shieldShake - dt * 3);
      st.breachFlash = Math.max(0, st.breachFlash - dt * 2.8);
      if (st.giantCharge >= 100) {
        st.giantReadyPulse += dt * 7;
      } else {
        st.giantReadyPulse = 0;
      }

      // Keyboard cannon movement
      const keyMoveSpeed = 340;
      if (st.phase === 'ready' || st.phase === 'playing') {
        if (st.keys.left) {
          st.cannonTargetX = clamp(st.cannonTargetX - keyMoveSpeed * dt, CANNON_MIN_X, CANNON_MAX_X);
          startPlayingIfReady(st);
        }
        if (st.keys.right) {
          st.cannonTargetX = clamp(st.cannonTargetX + keyMoveSpeed * dt, CANNON_MIN_X, CANNON_MAX_X);
          startPlayingIfReady(st);
        }
        if (st.keys.space) {
          startPlayingIfReady(st);
        }
      }

      // Smooth cannon slide & tilt
      const prevCannonX = st.cannonX;
      st.cannonX += (st.cannonTargetX - st.cannonX) * Math.min(1, dt * 20);
      const cannonVel = (st.cannonX - prevCannonX) / Math.max(0.001, dt);
      const desiredTilt = clamp(cannonVel * 0.00055, -0.22, 0.22);
      st.cannonTilt += (desiredTilt - st.cannonTilt) * Math.min(1, dt * 14);

      // Handle end celebration / defeat callback delay
      if (st.phase === 'won' || st.phase === 'lost') {
        if (st.endDelayTimer > 0) {
          st.endDelayTimer -= dt;
          if (st.endDelayTimer <= 0 && !st.callbackFired) {
            st.callbackFired = true;
            if (st.phase === 'won') {
              callbacksRef.current.onWin(st.coinsEarned, st.score);
            } else {
              callbacksRef.current.onLose(st.loseReason || 'The red swarm breached your cannon!');
            }
          }
        }
        // Keep gates & fortress flashes decaying smoothly during outro
        for (const g of st.gates) {
          g.flash = Math.max(0, g.flash - dt * 4);
          g.scaleBump = Math.max(0, g.scaleBump - dt * 1.8);
          g.shimmerPhase += dt * 3;
        }
        for (const f of st.fortresses) {
          f.hitFlash = Math.max(0, f.hitFlash - dt * 5);
          f.shake = Math.max(0, f.shake - dt * 28);
        }
        return;
      }

      // Move gates even in 'ready' so the battlefield feels alive right away!
      for (const g of st.gates) {
        g.x += g.dir * g.speed * dt;
        if (g.x <= g.minX) {
          g.x = g.minX;
          g.dir = 1;
        } else if (g.x >= g.maxX) {
          g.x = g.maxX;
          g.dir = -1;
        }
        g.flash = Math.max(0, g.flash - dt * 4.5);
        g.scaleBump = Math.max(0, g.scaleBump - dt * 2.2);
        g.popupCooldown = Math.max(0, g.popupCooldown - dt);
        g.addCooldown = Math.max(0, g.addCooldown - dt);
        g.subCooldown = Math.max(0, g.subCooldown - dt);
        g.shimmerPhase += dt * 3.4;
      }

      if (st.phase !== 'playing') {
        return;
      }

      // Pointer hold duration tracking
      if (st.pointerDown) {
        st.pointerHeldTime += dt;
      }

      // Cannon firing
      st.fireCooldown = Math.max(0, st.fireCooldown - dt);
      const isFiring = st.pointerDown || st.autoFire || st.keys.space;
      if (isFiring && st.fireCooldown <= 0) {
        const twin = (loadoutRef.current?.upgrades['mc-twin-barrel'] ?? 0) >= 1;
        fireNormalMob(st);
        st.fireCooldown = twin ? 0.195 : 0.145; // Twin fires 2 parallel streams (~10.2 mobs/s) vs ~6.9/s single
      }

      // Update Fortresses & spawn Red waves
      const aliveFortresses = st.fortresses.filter((f) => !f.destroyed);
      for (const f of st.fortresses) {
        f.hitFlash = Math.max(0, f.hitFlash - dt * 5.5);
        f.shake = Math.max(0, f.shake - dt * 34);
        f.portalGlow = Math.max(0, f.portalGlow - dt * 2.5);
        if (f.destroyed) continue;

        f.spawnTimer -= dt;
        if (f.spawnTimer <= 0.45) {
          f.portalGlow = Math.max(f.portalGlow, 1 - f.spawnTimer / 0.45);
        }
        if (f.spawnTimer <= 0) {
          f.waveCount += 1;
          const includeGiant = f.giantEvery > 0 && f.waveCount % f.giantEvery === 0;
          const includeBrute = f.bruteEvery > 0 && f.waveCount % f.bruteEvery === 0;
          spawnRedWave(st, f.x, f.y + f.h / 2 + 8, f.waveSize, includeBrute, includeGiant);
          f.portalGlow = 1;
          // Gentle pressure ramp over time
          const tempoFactor = Math.max(0.72, 1 - f.waveCount * 0.022);
          f.spawnTimer = f.spawnInterval * tempoFactor;
        }

        // Telegraphed Fortress Mortar Strikes (Levels 2–5)
        if (f.mortarInterval > 0) {
          f.mortarTimer -= dt;
          if (f.mortarTimer <= 0) {
            fireMortarStrike(st, f);
            f.mortarTimer = f.mortarInterval;
          }
        }
      }

      // Update Active Fortress Mortar Strikes
      for (let i = st.mortars.length - 1; i >= 0; i--) {
        const ms = st.mortars[i];
        if (!ms.exploded) {
          ms.timer -= dt;
          if (ms.timer <= 0) {
            ms.exploded = true;
            ms.blastFlash = 0.34;
            fx.addShake(9);
            fx.ring(ms.targetX, ms.targetY, '#F97316', ms.radius * 0.65);
            fx.burst(ms.targetX, ms.targetY, '#EF4444', 20, 230, 4.8, 220);
            fx.burst(ms.targetX, ms.targetY, '#FDE047', 12, 180, 3.6, 180);
            audio.playExplosion();

            let wiped = 0;
            for (const bm of st.blueMobs) {
              if (bm.hp <= 0) continue;
              const dist = Math.hypot(bm.x - ms.targetX, bm.y - ms.targetY);
              if (dist <= ms.radius + bm.radius * 0.7) {
                if (bm.isGiant) {
                  bm.hp = Math.max(0, bm.hp - 6);
                  bm.hitFlash = 1;
                } else {
                  bm.hp = 0;
                }
                wiped += 1;
              }
            }
            if (wiped > 0) {
              fx.popup(
                clamp(ms.targetX, 64, GAME_W - 64),
                ms.targetY - 18,
                `💥 -${wiped} MOBS!`,
                '#FB923C',
                1.08,
                '#450A0A'
              );
            }
          }
        } else {
          ms.blastFlash -= dt;
          if (ms.blastFlash <= 0) {
            st.mortars.splice(i, 1);
          }
        }
      }

      // Flanking Spawners (Level 5)
      for (const sp of st.flankSpawners) {
        sp.portalGlow = Math.max(0, sp.portalGlow - dt * 2.5);
        if (sp.destroyed) continue;
        sp.spawnTimer -= dt;
        if (sp.spawnTimer <= 0.4) {
          sp.portalGlow = Math.max(sp.portalGlow, 1 - sp.spawnTimer / 0.4);
        }
        if (sp.spawnTimer <= 0) {
          spawnRedWave(st, sp.x, sp.y + sp.h / 2 + 6, sp.waveSize, false);
          sp.portalGlow = 1;
          sp.spawnTimer = sp.spawnInterval;
        }
      }

      // --- Update Blue Mobs ---
      for (let i = st.blueMobs.length - 1; i >= 0; i--) {
        const m = st.blueMobs[i];
        const prevY = m.y;
        m.bobPhase += dt * (m.isGiant ? 9 : 15);
        m.hitFlash = Math.max(0, m.hitFlash - dt * 6);
        m.spawnScale = Math.min(1, m.spawnScale + dt * 5.5);

        // Steer toward nearest alive fortress once entering upper battlefield
        const baseSpeed = m.isGiant ? 138 : 182;
        if (aliveFortresses.length > 0 && m.y < 275) {
          let targetF = aliveFortresses[0];
          let bestDist = Math.abs(m.x - targetF.x);
          for (let k = 1; k < aliveFortresses.length; k++) {
            const d = Math.abs(m.x - aliveFortresses[k].x);
            if (d < bestDist) {
              bestDist = d;
              targetF = aliveFortresses[k];
            }
          }
          const dx = targetF.x - m.x;
          const steerStrength = m.y < 200 ? 4.4 : 2.1;
          m.vx += clamp(dx * steerStrength, -190, 190) * dt;
        }

        // Dampen lateral velocity smoothly
        m.vx *= Math.pow(0.08, dt);
        m.vy = -baseSpeed;
        m.x += m.vx * dt;
        m.y += m.vy * dt;

        // Trail FX sparkles for Giant Champions
        if (m.isGiant && Math.random() < dt * 16) {
          const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
          const sparkleCol = pickTrailColor(trailSkin, st.trailColorIdx++);
          fx.burst(m.x + (Math.random() - 0.5) * 14, m.y + 10, sparkleCol, 1, 38, 2.9, 40);
        }

        // Arena wall bounce
        if (m.x - m.radius < ARENA_LEFT) {
          m.x = ARENA_LEFT + m.radius;
          m.vx = Math.abs(m.vx) * 0.5 + 24;
        } else if (m.x + m.radius > ARENA_RIGHT) {
          m.x = ARENA_RIGHT - m.radius;
          m.vx = -Math.abs(m.vx) * 0.5 - 24;
        }

        // Obstacle deflection
        for (const obs of st.obstacles) {
          resolveObstacleCircle(m, obs, true, dt);
        }

        // Multiplier / Hazard Gate checks (each mob triggers each gate AT MOST ONCE!)
        for (const gate of st.gates) {
          if (m.hp <= 0) break;
          if (m.passedGateIds.has(gate.id)) continue;
          const crossedCenter = prevY >= gate.y - 4 && m.y <= gate.y + 10;
          const insideSlab = Math.abs(m.y - gate.y) <= gate.h * 0.45 + m.radius * 0.6;
          if (
            (crossedCenter || insideSlab) &&
            m.x >= gate.x - gate.w / 2 - 4 &&
            m.x <= gate.x + gate.w / 2 + 4
          ) {
            handleGatePass(st, m, gate);
          }
        }

        if (m.hp <= 0) {
          st.blueMobs.splice(i, 1);
          continue;
        }

        // Fortress collision check
        let hitFortress = false;
        for (const f of st.fortresses) {
          if (f.destroyed) continue;
          if (
            m.y - m.radius <= f.y + f.h / 2 + 2 &&
            m.x >= f.x - f.w / 2 - m.radius * 0.5 &&
            m.x <= f.x + f.w / 2 + m.radius * 0.5
          ) {
            hitFortress = true;
            const dmg = Math.max(1, m.fortressDmg);
            f.hp = Math.max(0, f.hp - dmg);
            f.hitFlash = 1;
            f.shake = Math.min(12, Math.max(f.shake, m.isGiant ? 11 : 4.5));

            const coinGain = Math.max(1, Math.round((m.isGiant ? dmg + 5 : dmg) * st.rewardMult));
            st.coinsEarned += coinGain;
            st.score += dmg * 15;

            const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
            const fwColA = pickTrailColor(trailSkin, st.trailColorIdx++);
            const fwColB = pickTrailColor(trailSkin, st.trailColorIdx++);

            if (m.isGiant) {
              for (let c = 0; c < trailSkin.colors.length; c++) {
                fx.burst(
                  m.x,
                  f.y + f.h / 2,
                  trailSkin.colors[c],
                  Math.max(4, Math.round(22 / trailSkin.colors.length)),
                  240,
                  4.6,
                  220,
                  c % 2 === 0 ? 'square' : 'circle'
                );
              }
              fx.ring(m.x, f.y + f.h / 2, fwColA, 18);
              fx.ring(m.x, f.y + f.h / 2, '#FDE047', 12);
              fx.addShake(9);
              fx.popup(m.x, f.y + f.h / 2 - 14, `-${dmg} 💥`, '#FDE047', 1.35, '#78350F');
              audio.playExplosion();
            } else {
              fx.burst(m.x, f.y + f.h / 2, fwColA, 5, 150, 3.2, 220);
              fx.burst(m.x, f.y + f.h / 2, fwColB, 3, 125, 2.8, 210, 'square');
              if (Math.random() < 0.45 || f.hp === 0) {
                fx.popup(
                  m.x + (Math.random() - 0.5) * 14,
                  f.y + f.h / 2 - 10,
                  `-${dmg}`,
                  fwColA,
                  0.88,
                  '#0C4A6E'
                );
              }
              if (st.time - st.lastFortressSoundAt > 0.065) {
                st.lastFortressSoundAt = st.time;
                audio.playPop(true);
              }
            }

            if (f.hp <= 0 && !f.destroyed) {
              f.destroyed = true;
              st.coinsEarned += Math.round(18 * st.rewardMult);
              st.score += 200;
              fx.addShake(14);
              fx.ring(f.x, f.y, trailSkin.primary, 26);
              fx.ring(f.x, f.y, '#FB923C', 18);
              for (let c = 0; c < trailSkin.colors.length; c++) {
                fx.burst(f.x, f.y, trailSkin.colors[c], 7, 265, 5.2, 310, 'square');
              }
              fx.burst(f.x, f.y, '#94A3B8', 14, 210, 5, 340, 'square');
              fx.popup(f.x, f.y - 12, 'TOWER DOWN!', '#FDE047', 1.25, '#0F172A');
              audio.playExplosion();
            }
            break;
          }
        }

        if (hitFortress || m.y < ARENA_TOP - 20) {
          st.blueMobs.splice(i, 1);
        }
      }

      // Check victory right after fortress hits
      if (st.fortresses.every((f) => f.destroyed)) {
        triggerVictory(st);
        return;
      }

        // --- Update Red Mobs ---
      for (let i = st.redMobs.length - 1; i >= 0; i--) {
        const r = st.redMobs[i];
        r.bobPhase += dt * (r.isGiant ? 5.8 : r.isBrute ? 7.5 : 13);
        r.hitFlash = Math.max(0, r.hitFlash - dt * 6);

        // Gently track cannon X when approaching the lower half so action stays tense
        if (r.y > 420) {
          const dx = st.cannonX - r.x;
          r.vx += clamp(dx * 0.75, -55, 55) * dt;
        }
        r.vx *= Math.pow(0.14, dt);
        r.vy = r.speed;
        r.x += r.vx * dt;
        r.y += r.vy * dt;

        // Arena bounds
        if (r.x - r.radius < ARENA_LEFT) {
          r.x = ARENA_LEFT + r.radius;
          r.vx = Math.abs(r.vx) * 0.5 + 16;
        } else if (r.x + r.radius > ARENA_RIGHT) {
          r.x = ARENA_RIGHT - r.radius;
          r.vx = -Math.abs(r.vx) * 0.5 - 16;
        }

        // Obstacle deflection
        for (const obs of st.obstacles) {
          resolveObstacleCircle(r, obs, false, dt);
        }

        // Breach check at player's danger line!
        if (r.y >= BREACH_Y) {
          const breachX = r.x;
          const wasGiant = r.isGiant;
          st.redMobs.splice(i, 1);

          if (st.shieldInvuln <= 0) {
            const dmgHearts = wasGiant && st.difficulty !== 'normal' ? 2 : 1;
            st.shieldHp = Math.max(0, st.shieldHp - dmgHearts);
            st.shieldInvuln = 0.75;
            st.shieldShake = 1;
            st.breachFlash = 1;
            fx.addShake(wasGiant ? 15 : 12);
            fx.ring(breachX, DANGER_Y, '#FF4D6D', wasGiant ? 26 : 18);
            fx.burst(breachX, DANGER_Y, '#FF4D6D', wasGiant ? 24 : 18, 220, 4, 240);
            fx.popup(
              clamp(breachX, 70, GAME_W - 70),
              DANGER_Y - 26,
              st.shieldHp > 0 ? (wasGiant ? 'GIANT HIT!' : 'SHIELD HIT!') : 'BREACH!',
              '#FF4D6D',
              1.25,
              '#0F172A'
            );
            audio.playGateNegative();
            audio.playExplosion();

            // Protective shockwave clears / knocks back red mobs right on the danger line
            for (let k = st.redMobs.length - 1; k >= 0; k--) {
              const other = st.redMobs[k];
              if (other.y > DANGER_Y - 75) {
                const dist = Math.hypot(other.x - breachX, other.y - DANGER_Y);
                if (dist < 105) {
                  other.y -= 55;
                  other.vx += (other.x < breachX ? -1 : 1) * 90;
                }
              }
            }

            if (st.shieldHp <= 0) {
              triggerDefeat(st, 'The red swarm breached your cannon!');
              return;
            }
          }
        }
      }

      // --- Populate Spatial Grids for 60fps Clashes & Crowd Separation ---
      clearGrid(st.redGrid);
      clearGrid(st.blueGrid);

      for (let i = 0; i < st.redMobs.length; i++) {
        const r = st.redMobs[i];
        const cx = clamp(Math.floor(r.x / GRID_CELL), 0, GRID_COLS - 1);
        const cy = clamp(Math.floor(r.y / GRID_CELL), 0, GRID_ROWS - 1);
        st.redGrid[cy * GRID_COLS + cx].push(i);
      }

      for (let i = 0; i < st.blueMobs.length; i++) {
        const b = st.blueMobs[i];
        const cx = clamp(Math.floor(b.x / GRID_CELL), 0, GRID_COLS - 1);
        const cy = clamp(Math.floor(b.y / GRID_CELL), 0, GRID_ROWS - 1);
        st.blueGrid[cy * GRID_COLS + cx].push(i);
      }

      // --- Soft Same-Team Separation (juicy flowing army feel) ---
      for (let i = 0; i < st.blueMobs.length; i++) {
        const a = st.blueMobs[i];
        const cx = clamp(Math.floor(a.x / GRID_CELL), 0, GRID_COLS - 1);
        const cy = clamp(Math.floor(a.y / GRID_CELL), 0, GRID_ROWS - 1);
        for (let ny = Math.max(0, cy - 1); ny <= Math.min(GRID_ROWS - 1, cy + 1); ny++) {
          for (let nx = Math.max(0, cx - 1); nx <= Math.min(GRID_COLS - 1, cx + 1); nx++) {
            const bucket = st.blueGrid[ny * GRID_COLS + nx];
            for (let k = 0; k < bucket.length; k++) {
              const j = bucket[k];
              if (j <= i) continue;
              const b = st.blueMobs[j];
              const dx = a.x - b.x;
              const dy = a.y - b.y;
              const minD = (a.radius + b.radius) * 0.88;
              const dSq = dx * dx + dy * dy;
              if (dSq < minD * minD && dSq > 0.0001) {
                const dist = Math.sqrt(dSq);
                const push = (minD - dist) * 0.35;
                const px = (dx / dist) * push;
                a.x += px;
                b.x -= px;
              }
            }
          }
        }
      }

      for (let i = 0; i < st.redMobs.length; i++) {
        const a = st.redMobs[i];
        const cx = clamp(Math.floor(a.x / GRID_CELL), 0, GRID_COLS - 1);
        const cy = clamp(Math.floor(a.y / GRID_CELL), 0, GRID_ROWS - 1);
        for (let ny = Math.max(0, cy - 1); ny <= Math.min(GRID_ROWS - 1, cy + 1); ny++) {
          for (let nx = Math.max(0, cx - 1); nx <= Math.min(GRID_COLS - 1, cx + 1); nx++) {
            const bucket = st.redGrid[ny * GRID_COLS + nx];
            for (let k = 0; k < bucket.length; k++) {
              const j = bucket[k];
              if (j <= i) continue;
              const b = st.redMobs[j];
              const dx = a.x - b.x;
              const dy = a.y - b.y;
              const minD = (a.radius + b.radius) * 0.9;
              const dSq = dx * dx + dy * dy;
              if (dSq < minD * minD && dSq > 0.0001) {
                const dist = Math.sqrt(dSq);
                const push = (minD - dist) * 0.32;
                const px = (dx / dist) * push;
                a.x += px;
                b.x -= px;
              }
            }
          }
        }
      }

      // --- Blue vs Red Real-Time Crowd Clash ---
      for (let i = 0; i < st.blueMobs.length; i++) {
        const b = st.blueMobs[i];
        if (b.hp <= 0) continue;
        const cx = clamp(Math.floor(b.x / GRID_CELL), 0, GRID_COLS - 1);
        const cy = clamp(Math.floor(b.y / GRID_CELL), 0, GRID_ROWS - 1);

        for (let ny = Math.max(0, cy - 1); ny <= Math.min(GRID_ROWS - 1, cy + 1); ny++) {
          for (let nx = Math.max(0, cx - 1); nx <= Math.min(GRID_COLS - 1, cx + 1); nx++) {
            const bucket = st.redGrid[ny * GRID_COLS + nx];
            for (let k = 0; k < bucket.length; k++) {
              const rIdx = bucket[k];
              const r = st.redMobs[rIdx];
              if (r.hp <= 0) continue;
              const dx = b.x - r.x;
              const dy = b.y - r.y;
              const hitDist = b.radius + r.radius + 1;
              if (dx * dx + dy * dy <= hitDist * hitDist) {
                const dmg = Math.min(b.hp, r.hp);
                b.hp -= dmg;
                r.hp -= dmg;
                b.hitFlash = 1;
                r.hitFlash = 1;

                // Crisp clash sparks & knockback
                const mx = (b.x + r.x) * 0.5;
                const my = (b.y + r.y) * 0.5;
                fx.burst(mx, my, '#FFFFFF', b.isGiant ? 6 : 3, 130, 2.5, 160);

                if (b.hp > 0) {
                  // Survivor knockback (Giants barely flinch!)
                  b.y += b.isGiant ? 2 : 7;
                  b.vx += (dx >= 0 ? 1 : -1) * (b.isGiant ? 18 : 42);
                } else {
                  const unitSkin = loadoutRef.current?.unitSkin ?? getUnitSkin();
                  fx.burst(b.x, b.y, b.isGiant ? unitSkin.accent : unitSkin.body, b.isGiant ? 12 : 5, 130, 3, 180);
                }

                if (r.hp > 0) {
                  r.y -= r.isGiant ? 2.2 : 9;
                  r.vx += (dx < 0 ? 1 : -1) * (r.isGiant ? 16 : 55);
                } else {
                  const giantChargeLvl = loadoutRef.current?.upgrades['mc-giant-charge'] ?? 0;
                  const chargeMult = 1 + giantChargeLvl * 0.35;
                  st.score += r.isGiant ? 90 : r.isBrute ? 30 : 5;
                  st.giantCharge = Math.min(100, st.giantCharge + (r.isGiant ? 11 : r.isBrute ? 4.5 : 1.2) * chargeMult);
                  fx.burst(
                    r.x,
                    r.y,
                    r.isGiant ? '#E11D48' : r.isBrute ? '#F43F5E' : '#FB7185',
                    r.isGiant ? 20 : r.isBrute ? 12 : 5,
                    r.isGiant ? 220 : r.isBrute ? 180 : 120,
                    r.isGiant ? 5 : r.isBrute ? 4 : 2.8,
                    200
                  );
                  if (r.isGiant) {
                    fx.addShake(7);
                    fx.ring(r.x, r.y, '#FB7185', 20);
                    fx.popup(r.x, r.y - 14, 'GIANT SLAIN! +90', '#FDE047', 1.15, '#4C0519');
                    audio.playExplosion();
                  } else if (r.isBrute) {
                    fx.popup(r.x, r.y - 10, '+30', '#FDA4AF', 1.05, '#4C0519');
                  }
                }

                if (st.time - st.lastClashSoundAt > 0.06) {
                  st.lastClashSoundAt = st.time;
                  audio.playPop(false);
                }

                if (b.hp <= 0) break;
              }
            }
            if (b.hp <= 0) break;
          }
          if (b.hp <= 0) break;
        }
      }

      // Sweep dead mobs
      for (let i = st.blueMobs.length - 1; i >= 0; i--) {
        if (st.blueMobs[i].hp <= 0) st.blueMobs.splice(i, 1);
      }
      for (let i = st.redMobs.length - 1; i >= 0; i--) {
        if (st.redMobs[i].hp <= 0) st.redMobs.splice(i, 1);
      }

      pushHud(st, false);
    };

    // --- Rendering ---
    const drawHeart = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      size: number,
      filled: boolean
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      const s = size * 0.5;
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 1.3, s * 0.1, -s * 1.15, -s * 1.05, 0, -s * 0.38);
      ctx.bezierCurveTo(s * 1.15, -s * 1.05, s * 1.3, s * 0.1, 0, s * 0.85);
      ctx.closePath();

      if (filled) {
        const g = ctx.createLinearGradient(0, -s, 0, s);
        g.addColorStop(0, '#FF6B8B');
        g.addColorStop(1, '#E11D48');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = '#FFF1F2';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Gloss dot
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(-s * 0.38, -s * 0.32, s * 0.22, s * 0.13, -0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawArena = (ctx: CanvasRenderingContext2D, st: GameState) => {
      // Outer fortress frame background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bgGrad.addColorStop(0, '#0F172A');
      bgGrad.addColorStop(0.14, '#1E293B');
      bgGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, GAME_W, GAME_H);

      // Vibrant sunlit courtyard turf
      const turfGrad = ctx.createLinearGradient(0, ARENA_TOP, 0, DANGER_Y + 48);
      turfGrad.addColorStop(0, '#1C7C54');
      turfGrad.addColorStop(0.2, '#22A06B');
      turfGrad.addColorStop(0.85, '#1D9460');
      turfGrad.addColorStop(1, '#166544');
      ctx.fillStyle = turfGrad;
      roundRectPath(ctx, ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, DANGER_Y - ARENA_TOP + 54, 16);
      ctx.fill();

      // Clip to arena for mowed turf stripes & courtyard detailing
      ctx.save();
      roundRectPath(ctx, ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, DANGER_Y - ARENA_TOP + 54, 16);
      ctx.clip();

      // Alternating horizontal grass stripes
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      for (let y = 160; y < DANGER_Y; y += 52) {
        ctx.fillRect(ARENA_LEFT, y, ARENA_RIGHT - ARENA_LEFT, 26);
      }

      // Stone castle plaza behind fortresses
      const plazaGrad = ctx.createLinearGradient(0, ARENA_TOP, 0, 190);
      plazaGrad.addColorStop(0, '#334155');
      plazaGrad.addColorStop(1, '#475569');
      ctx.fillStyle = plazaGrad;
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, 190 - ARENA_TOP);

      // Subtle stone brick lines on plaza
      ctx.strokeStyle = 'rgba(15,23,42,0.22)';
      ctx.lineWidth = 1.5;
      for (let y = ARENA_TOP + 22; y < 188; y += 22) {
        ctx.beginPath();
        ctx.moveTo(ARENA_LEFT, y);
        ctx.lineTo(ARENA_RIGHT, y);
        ctx.stroke();
      }
      // Plaza bottom border curb
      ctx.fillStyle = '#64748B';
      ctx.fillRect(ARENA_LEFT, 184, ARENA_RIGHT - ARENA_LEFT, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(ARENA_LEFT, 190, ARENA_RIGHT - ARENA_LEFT, 5);

      // Subtle lane guide lines down the turf
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      ctx.moveTo(GAME_W / 2, 185);
      ctx.lineTo(GAME_W / 2, DANGER_Y - 10);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cannon deck zone below danger line
      const deckGrad = ctx.createLinearGradient(0, DANGER_Y, 0, DANGER_Y + 62);
      deckGrad.addColorStop(0, '#1E293B');
      deckGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = deckGrad;
      ctx.fillRect(ARENA_LEFT, DANGER_Y, ARENA_RIGHT - ARENA_LEFT, 64);

      // Subtle red proximity alarm glow when red mobs get close
      let closestRedY = 0;
      for (const r of st.redMobs) {
        if (r.y > closestRedY) closestRedY = r.y;
      }
      if (closestRedY > 470) {
        const intensity = clamp((closestRedY - 470) / (DANGER_Y - 470), 0, 1);
        const pulse = 0.55 + 0.45 * Math.sin(st.time * 12);
        const warnGrad = ctx.createLinearGradient(0, DANGER_Y - 90, 0, DANGER_Y);
        warnGrad.addColorStop(0, 'rgba(255, 77, 109, 0)');
        warnGrad.addColorStop(1, `rgba(255, 77, 109, ${0.36 * intensity * pulse})`);
        ctx.fillStyle = warnGrad;
        ctx.fillRect(ARENA_LEFT, DANGER_Y - 90, ARENA_RIGHT - ARENA_LEFT, 90);
      }

      // Red Danger Line
      ctx.strokeStyle = '#FF4D6D';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(ARENA_LEFT, DANGER_Y);
      ctx.lineTo(ARENA_RIGHT, DANGER_Y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();

      // Side stone arena walls (3D bevel borders)
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      roundRectPath(ctx, ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, DANGER_Y - ARENA_TOP + 54, 16);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5;
      roundRectPath(
        ctx,
        ARENA_LEFT + 2,
        ARENA_TOP + 2,
        ARENA_RIGHT - ARENA_LEFT - 4,
        DANGER_Y - ARENA_TOP + 50,
        14
      );
      ctx.stroke();
    };

    const drawFlankSpawners = (ctx: CanvasRenderingContext2D, st: GameState) => {
      for (const sp of st.flankSpawners) {
        const left = sp.x - sp.w / 2;
        const top = sp.y - sp.h / 2;
        if (sp.destroyed) {
          ctx.fillStyle = 'rgba(15,23,42,0.65)';
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y + 8, 24, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.save();
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        roundRectPath(ctx, left, top + 6, sp.w, sp.h, 8);
        ctx.fill();

        // Red barracks body
        const grad = ctx.createLinearGradient(left, top, left, top + sp.h);
        grad.addColorStop(0, '#E11D48');
        grad.addColorStop(1, '#881337');
        ctx.fillStyle = grad;
        roundRectPath(ctx, left, top, sp.w, sp.h, 8);
        ctx.fill();
        ctx.strokeStyle = '#FDA4AF';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Arched spawn portal
        ctx.fillStyle = sp.portalGlow > 0.1 ? `rgba(251, 146, 60, ${0.4 + sp.portalGlow * 0.6})` : '#1E1B4B';
        ctx.beginPath();
        ctx.arc(sp.x, top + sp.h - 4, 12, Math.PI, 0);
        ctx.lineTo(sp.x + 12, top + sp.h);
        ctx.lineTo(sp.x - 12, top + sp.h);
        ctx.closePath();
        ctx.fill();

        drawOutlinedText(ctx, '⚔', sp.x, top + 14, 14, '#FDE047', '#4C0519', 3);
        ctx.restore();
      }
    };

    const drawFortresses = (ctx: CanvasRenderingContext2D, st: GameState) => {
      for (const f of st.fortresses) {
        const sx = f.shake > 0.2 ? (Math.random() - 0.5) * f.shake : 0;
        const sy = f.shake > 0.2 ? (Math.random() - 0.5) * f.shake * 0.6 : 0;
        const fxCenter = f.x + sx;
        const fyCenter = f.y + sy;
        const left = fxCenter - f.w / 2;
        const top = fyCenter - f.h / 2;

        if (f.destroyed) {
          // Smoking rubble crater
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          ctx.beginPath();
          ctx.ellipse(f.x, f.y + 12, f.w * 0.44, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#475569';
          for (let r = -2; r <= 2; r++) {
            ctx.beginPath();
            ctx.roundRect(f.x + r * 18 - 8, f.y + 6 + (r % 2) * 5, 16, 10, 3);
            ctx.fill();
          }
          drawOutlinedText(ctx, 'CRUSHED', f.x, f.y + 10, 14, '#94A3B8', '#0F172A', 3);
          ctx.restore();
          continue;
        }

        ctx.save();
        // Ground drop shadow
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        roundRectPath(ctx, left - 2, top + 8, f.w + 4, f.h, 12);
        ctx.fill();

        // Main keep body
        const bodyGrad = ctx.createLinearGradient(left, top, left, top + f.h);
        if (f.citadel) {
          bodyGrad.addColorStop(0, '#DC2626');
          bodyGrad.addColorStop(0.55, '#991B1B');
          bodyGrad.addColorStop(1, '#450A0A');
        } else if (f.armored) {
          bodyGrad.addColorStop(0, '#E11D48');
          bodyGrad.addColorStop(0.6, '#9F1239');
          bodyGrad.addColorStop(1, '#4C0519');
        } else {
          bodyGrad.addColorStop(0, '#F43F5E');
          bodyGrad.addColorStop(0.6, '#BE123C');
          bodyGrad.addColorStop(1, '#881337');
        }
        ctx.fillStyle = bodyGrad;
        roundRectPath(ctx, left, top + 10, f.w, f.h - 10, 10);
        ctx.fill();

        // Side turrets
        const turretW = 24;
        const turretH = f.h + 2;
        ctx.fillStyle = f.armored ? '#64748B' : '#9F1239';
        roundRectPath(ctx, left - 6, top + 4, turretW, turretH - 4, 6);
        ctx.fill();
        roundRectPath(ctx, left + f.w - turretW + 6, top + 4, turretW, turretH - 4, 6);
        ctx.fill();

        // Battlement crenellations along top
        const merlonCount = Math.max(4, Math.floor(f.w / 24));
        const merlonW = 14;
        const step = (f.w - merlonW) / (merlonCount - 1);
        ctx.fillStyle = f.citadel ? '#F59E0B' : f.armored ? '#94A3B8' : '#FB7185';
        for (let m = 0; m < merlonCount; m++) {
          const mx = left + m * step;
          roundRectPath(ctx, mx, top + 1, merlonW, 13, 3);
          ctx.fill();
        }

        // Top gloss rim & trim
        ctx.strokeStyle = f.citadel ? '#FACC15' : f.armored ? '#CBD5E1' : '#FDA4AF';
        ctx.lineWidth = f.citadel ? 3 : 2;
        roundRectPath(ctx, left, top + 10, f.w, f.h - 10, 10);
        ctx.stroke();

        // Arched spawn portcullis gate at bottom center
        const gateW = 30;
        const gateH = 22;
        const gateX = fxCenter - gateW / 2;
        const gateY = top + f.h - gateH;
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(fxCenter, gateY + 10, gateW / 2, Math.PI, 0);
        ctx.lineTo(gateX + gateW, top + f.h);
        ctx.lineTo(gateX, top + f.h);
        ctx.closePath();
        ctx.fill();

        // Portal glow right before spawning red wave
        if (f.portalGlow > 0.05) {
          ctx.fillStyle = `rgba(251, 146, 60, ${f.portalGlow * 0.78})`;
          ctx.beginPath();
          ctx.arc(fxCenter, gateY + 12, gateW * 0.42, Math.PI, 0);
          ctx.lineTo(fxCenter + gateW * 0.42, top + f.h);
          ctx.lineTo(fxCenter - gateW * 0.42, top + f.h);
          ctx.closePath();
          ctx.fill();
        }

        // Waving red pennant flag on left turret (tucked cleanly beneath the HP bar)
        const wave = Math.sin(st.time * 7 + f.id) * 2.5;
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(left + 6, top + 4);
        ctx.lineTo(left + 6, top - 9);
        ctx.stroke();
        ctx.fillStyle = f.citadel ? '#FACC15' : '#FF4D6D';
        ctx.beginPath();
        ctx.moveTo(left + 6, top - 9);
        ctx.lineTo(left + 21, top - 5.5 + wave);
        ctx.lineTo(left + 6, top - 1);
        ctx.closePath();
        ctx.fill();

        // Hit flash overlay
        if (f.hitFlash > 0.02) {
          ctx.fillStyle = `rgba(255, 255, 255, ${f.hitFlash * 0.55})`;
          roundRectPath(ctx, left, top + 10, f.w, f.h - 10, 10);
          ctx.fill();
        }

        // Glowing HP Bar sitting cleanly ABOVE battlements & pennants with zero overlap
        const barW = f.w - 8;
        const barH = 12;
        const barX = fxCenter - barW / 2;
        const barY = top - 25;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        roundRectPath(ctx, barX, barY, barW, barH, 6);
        ctx.fill();

        const hpRatio = clamp(f.hp / f.maxHp, 0, 1);
        if (hpRatio > 0) {
          const hpGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
          hpGrad.addColorStop(0, '#FF4D6D');
          hpGrad.addColorStop(1, '#F59E0B');
          ctx.fillStyle = hpGrad;
          roundRectPath(ctx, barX + 1.5, barY + 1.5, Math.max(6, (barW - 3) * hpRatio), barH - 3, 4.5);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1.4;
        roundRectPath(ctx, barX, barY, barW, barH, 6);
        ctx.stroke();

        // Huge bold HP number on keep face
        drawOutlinedText(
          ctx,
          String(f.hp),
          fxCenter,
          top + f.h * 0.46,
          f.citadel ? 30 : 26,
          '#FFFFFF',
          '#450A0A',
          5
        );

        ctx.restore();
      }
    };

    const drawObstacles = (ctx: CanvasRenderingContext2D, st: GameState) => {
      for (const obs of st.obstacles) {
        const left = obs.x - obs.w / 2;
        const top = obs.y - obs.h / 2;
        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        roundRectPath(ctx, left + 2, top + 6, obs.w, obs.h, 8);
        ctx.fill();

        if (obs.kind === 'stone') {
          const g = ctx.createLinearGradient(left, top, left, top + obs.h);
          g.addColorStop(0, '#94A3B8');
          g.addColorStop(0.5, '#64748B');
          g.addColorStop(1, '#334155');
          ctx.fillStyle = g;
          roundRectPath(ctx, left, top, obs.w, obs.h, 8);
          ctx.fill();

          // Top stone highlight
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          roundRectPath(ctx, left + 3, top + 3, obs.w - 6, Math.min(12, obs.h * 0.3), 5);
          ctx.fill();

          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.5;
          roundRectPath(ctx, left, top, obs.w, obs.h, 8);
          ctx.stroke();
        } else {
          // Wooden barricade with iron rivets
          const g = ctx.createLinearGradient(left, top, left, top + obs.h);
          g.addColorStop(0, '#D97706');
          g.addColorStop(0.55, '#B45309');
          g.addColorStop(1, '#78350F');
          ctx.fillStyle = g;
          roundRectPath(ctx, left, top, obs.w, obs.h, 6);
          ctx.fill();

          // Wood grain line
          ctx.strokeStyle = 'rgba(69, 26, 3, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(left + 4, obs.y);
          ctx.lineTo(left + obs.w - 4, obs.y);
          ctx.stroke();

          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 2;
          roundRectPath(ctx, left, top, obs.w, obs.h, 6);
          ctx.stroke();

          // Corner iron rivets
          ctx.fillStyle = '#CBD5E1';
          ctx.beginPath();
          ctx.arc(left + 7, obs.y, 2.5, 0, Math.PI * 2);
          ctx.arc(left + obs.w - 7, obs.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    const drawGates = (ctx: CanvasRenderingContext2D, st: GameState) => {
      for (const gate of st.gates) {
        const isNeg = gate.op === 'sub' || gate.op === 'div';
        ctx.save();

        // Subtle horizontal sliding rail track behind gate
        ctx.strokeStyle = isNeg ? 'rgba(127, 29, 29, 0.35)' : 'rgba(15, 23, 42, 0.25)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ARENA_LEFT + 14, gate.y);
        ctx.lineTo(ARENA_RIGHT - 14, gate.y);
        ctx.stroke();

        // Scale bounce around gate center
        const scale = 1 + gate.scaleBump;
        ctx.translate(gate.x, gate.y);
        ctx.scale(scale, scale);

        const halfW = gate.w / 2;
        const halfH = gate.h / 2;

        // Glow aura
        ctx.shadowColor = isNeg ? '#F43F5E' : gate.op === 'mul' ? '#38BDF8' : '#2DD4BF';
        ctx.shadowBlur = 12 + gate.flash * 14;

        // Translucent energy barrier fill
        const fieldGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
        if (isNeg) {
          fieldGrad.addColorStop(0, 'rgba(244, 63, 94, 0.92)');
          fieldGrad.addColorStop(1, 'rgba(159, 18, 57, 0.90)');
        } else if (gate.op === 'mul') {
          fieldGrad.addColorStop(0, 'rgba(56, 189, 248, 0.88)');
          fieldGrad.addColorStop(1, 'rgba(2, 132, 199, 0.86)');
        } else {
          fieldGrad.addColorStop(0, 'rgba(45, 212, 191, 0.88)');
          fieldGrad.addColorStop(1, 'rgba(13, 148, 136, 0.86)');
        }
        ctx.fillStyle = fieldGrad;
        roundRectPath(ctx, -halfW, -halfH, gate.w, gate.h, 10);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Diagonal animated shimmer sweep (or red hazard warning stripes) clipped to gate
        ctx.save();
        roundRectPath(ctx, -halfW, -halfH, gate.w, gate.h, 10);
        ctx.clip();
        if (isNeg) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
          const shift = (st.time * 28) % 24;
          for (let sx = -halfW - 24 + shift; sx < halfW + 24; sx += 24) {
            ctx.beginPath();
            ctx.moveTo(sx, -halfH);
            ctx.lineTo(sx + 10, -halfH);
            ctx.lineTo(sx - 2, halfH);
            ctx.lineTo(sx - 12, halfH);
            ctx.closePath();
            ctx.fill();
          }
        } else {
          const sweepX = ((gate.shimmerPhase * 42) % (gate.w + 60)) - halfW - 30;
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.moveTo(sweepX, -halfH);
          ctx.lineTo(sweepX + 18, -halfH);
          ctx.lineTo(sweepX + 4, halfH);
          ctx.lineTo(sweepX - 14, halfH);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Flash on mob pass
        if (gate.flash > 0.02) {
          ctx.fillStyle = isNeg
            ? `rgba(254, 202, 202, ${gate.flash * 0.78})`
            : `rgba(224, 242, 254, ${gate.flash * 0.72})`;
          roundRectPath(ctx, -halfW, -halfH, gate.w, gate.h, 10);
          ctx.fill();
        }

        // Top gloss bar & glowing border
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        roundRectPath(ctx, -halfW + 6, -halfH + 3, gate.w - 12, 7, 4);
        ctx.fill();

        ctx.strokeStyle = isNeg ? '#FECDD3' : '#E0F2FE';
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, -halfW, -halfH, gate.w, gate.h, 10);
        ctx.stroke();

        // Metallic end pylons
        for (const side of [-1, 1]) {
          const px = side * halfW;
          ctx.fillStyle = isNeg ? '#450A0A' : '#E2E8F0';
          ctx.beginPath();
          ctx.roundRect(px - 6, -halfH - 3, 12, gate.h + 6, 5);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = isNeg ? '#FF4D6D' : gate.op === 'mul' ? '#38BDF8' : '#2DD4BF';
          ctx.beginPath();
          ctx.arc(px, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bold gate label
        const label =
          gate.op === 'mul'
            ? `×${gate.value}`
            : gate.op === 'add'
              ? `+${gate.value}`
              : gate.op === 'div'
                ? `÷${gate.value}`
                : `-${gate.value}`;
        drawOutlinedText(ctx, label, 0, 1, 22, '#FFFFFF', isNeg ? '#4C0519' : '#0C4A6E', 5);

        ctx.restore();
      }
    };

    const drawMortarTargets = (ctx: CanvasRenderingContext2D, st: GameState) => {
      for (const ms of st.mortars) {
        ctx.save();
        if (!ms.exploded) {
          const pct = clamp(1 - ms.timer / ms.maxTimer, 0, 1);
          const pulse = 0.5 + 0.5 * Math.sin(st.time * 22 + ms.id);

          // Red pulsing danger blast zone on turf
          ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + pct * 0.22 + pulse * 0.08})`;
          ctx.beginPath();
          ctx.arc(ms.targetX, ms.targetY, ms.radius, 0, Math.PI * 2);
          ctx.fill();

          // Expanding inner impact ring filling to the edge over 1.1s
          ctx.fillStyle = `rgba(249, 115, 22, ${0.22 + pct * 0.34})`;
          ctx.beginPath();
          ctx.arc(ms.targetX, ms.targetY, Math.max(4, ms.radius * pct), 0, Math.PI * 2);
          ctx.fill();

          // Dashed red warning perimeter
          ctx.strokeStyle = `rgba(254, 202, 202, ${0.6 + pulse * 0.35})`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.arc(ms.targetX, ms.targetY, ms.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Center crosshair
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ms.targetX - 8, ms.targetY);
          ctx.lineTo(ms.targetX + 8, ms.targetY);
          ctx.moveTo(ms.targetX, ms.targetY - 8);
          ctx.lineTo(ms.targetX, ms.targetY + 8);
          ctx.stroke();

          drawOutlinedText(
            ctx,
            '💥',
            ms.targetX,
            ms.targetY - ms.radius - 10,
            13,
            '#FEF08A',
            '#7F1D1D',
            3
          );
        } else {
          // Fiery detonation flash ring
          const alpha = clamp(ms.blastFlash / 0.34, 0, 1);
          const blastGrad = ctx.createRadialGradient(
            ms.targetX,
            ms.targetY,
            4,
            ms.targetX,
            ms.targetY,
            ms.radius * 1.18
          );
          blastGrad.addColorStop(0, `rgba(254, 249, 195, ${alpha * 0.9})`);
          blastGrad.addColorStop(0.5, `rgba(249, 115, 22, ${alpha * 0.72})`);
          blastGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = blastGrad;
          ctx.beginPath();
          ctx.arc(ms.targetX, ms.targetY, ms.radius * 1.18, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    const drawMortarShells = (ctx: CanvasRenderingContext2D, st: GameState) => {
      for (const ms of st.mortars) {
        if (ms.exploded) continue;
        const pct = clamp(1 - ms.timer / ms.maxTimer, 0, 1);
        const sx = ms.originX + (ms.targetX - ms.originX) * pct;
        const arcHeight = Math.sin(pct * Math.PI) * 115;
        const sy = ms.originY + (ms.targetY - ms.originY) * pct - arcHeight;
        const shellScale = 0.8 + Math.sin(pct * Math.PI) * 0.55;

        ctx.save();
        // Fiery comet tail
        ctx.fillStyle = 'rgba(251, 146, 60, 0.72)';
        ctx.beginPath();
        ctx.arc(sx, sy - 4, 8 * shellScale, 0, Math.PI * 2);
        ctx.fill();

        // Dark iron mortar shell with glowing core
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(sx, sy, 7 * shellScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(sx - 1.5, sy - 1.5, 2.5 * shellScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const drawMobs = (ctx: CanvasRenderingContext2D, st: GameState) => {
      // Draw regular Red Mobs & Brutes first, then Red Giant Juggernauts, then Blue Mobs & Blue Giants!
      for (const r of st.redMobs) {
        if (r.isGiant) continue;
        const bodyColor = r.hitFlash > 0.2 ? '#FFFFFF' : r.isBrute ? '#F43F5E' : '#FB7185';
        const darkColor = r.isBrute ? '#881337' : '#BE123C';
        drawCapsuleUnit(ctx, r.x, r.y, r.radius, bodyColor, darkColor, r.bobPhase, r.isBrute);

        if (r.isBrute) {
          // Mini HP bar above Red Brute
          const bw = 24;
          const bx = r.x - bw / 2;
          const by = r.y - r.radius - 13;
          ctx.fillStyle = 'rgba(15,23,42,0.8)';
          ctx.fillRect(bx, by, bw, 4);
          ctx.fillStyle = '#FB7185';
          ctx.fillRect(bx + 1, by + 1, (bw - 2) * clamp(r.hp / r.maxHp, 0, 1), 2);
        }
      }

      // Towering Enemy Red Giant Juggernauts!
      for (const r of st.redMobs) {
        if (!r.isGiant) continue;
        const pulse = 0.5 + 0.5 * Math.sin(st.time * 9 + r.id);
        ctx.save();
        // Menacing crimson juggernaut aura
        ctx.strokeStyle = `rgba(225, 29, 72, ${0.48 + pulse * 0.42})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius + 5 + pulse * 2, 0, Math.PI * 2);
        ctx.stroke();

        // Dark spiked shoulder armor
        ctx.fillStyle = r.hitFlash > 0.2 ? '#FFFFFF' : '#4C0519';
        roundRectPath(ctx, r.x - r.radius * 1.05, r.y - r.radius * 0.45, r.radius * 2.1, r.radius * 0.78, 6);
        ctx.fill();
        ctx.restore();

        drawCapsuleUnit(
          ctx,
          r.x,
          r.y,
          r.radius,
          r.hitFlash > 0.2 ? '#FFFFFF' : '#E11D48',
          '#450A0A',
          r.bobPhase,
          true
        );

        // Glowing angry yellow eyes
        const eyeY = r.y - r.radius * 0.7 + Math.sin(r.bobPhase) * (r.radius * 0.14);
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(r.x - 4.5, eyeY, 2.6, 0, Math.PI * 2);
        ctx.arc(r.x + 4.5, eyeY, 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Crisp HP bar + numeric HP above Red Giant
        const bw = 38;
        const bx = r.x - bw / 2;
        const by = r.y - r.radius - 19;
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        roundRectPath(ctx, bx, by, bw, 6, 3);
        ctx.fill();
        ctx.fillStyle = '#FF4D6D';
        roundRectPath(ctx, bx + 1, by + 1, (bw - 2) * clamp(r.hp / r.maxHp, 0, 1), 4, 2);
        ctx.fill();
        drawOutlinedText(ctx, `${Math.ceil(r.hp)}`, r.x, by - 7, 11, '#FECDD3', '#450A0A', 3);
      }

      // Non-giant Player Mobs tinted with Universal Unit Skin
      const unitSkin = loadoutRef.current?.unitSkin ?? getUnitSkin();
      for (const b of st.blueMobs) {
        if (b.isGiant) continue;
        const rad = b.radius * b.spawnScale;
        const bob = Math.sin(b.bobPhase) * (rad * 0.14);
        if (b.isSuper) {
          // Glowing skin halo for Super Mobs merged over cap
          ctx.save();
          ctx.globalAlpha = 0.78;
          ctx.strokeStyle = unitSkin.glow;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(b.x, b.y, rad + 2.6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        const bodyColor = b.hitFlash > 0.25 ? '#FFFFFF' : b.isSuper ? unitSkin.glow : unitSkin.body;
        const darkColor = unitSkin.dark;
        drawCapsuleUnit(ctx, b.x, b.y, rad, bodyColor, darkColor, b.bobPhase, false);

        // Crisp Universal Skin helmet crest / accent visor
        ctx.fillStyle = b.hitFlash > 0.25 ? '#FFFFFF' : unitSkin.accent;
        ctx.fillRect(b.x - rad * 0.34, b.y - rad * 0.8 + bob, rad * 0.68, Math.max(1.8, rad * 0.22));
      }

      // Giant Champions drawn last so they command the battlefield with Universal Unit Skin accents!
      for (const b of st.blueMobs) {
        if (!b.isGiant) continue;
        const rad = b.radius * b.spawnScale;
        const bob = Math.sin(b.bobPhase) * (rad * 0.14);
        ctx.save();
        // Pulsing champion aura tinted with Unit Skin glow + accent
        const aura = 0.5 + 0.5 * Math.sin(st.time * 10 + b.id);
        ctx.globalAlpha = 0.48 + aura * 0.42;
        ctx.strokeStyle = unitSkin.glow;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, rad + 5.5 + aura * 2.2, 0, Math.PI * 2);
        ctx.stroke();

        // Armored shoulder pauldrons in Unit Skin dark & body trim
        ctx.globalAlpha = 1;
        ctx.fillStyle = b.hitFlash > 0.25 ? '#FFFFFF' : unitSkin.dark;
        roundRectPath(ctx, b.x - rad * 1.02, b.y - rad * 0.38 + bob, rad * 2.04, rad * 0.68, 6);
        ctx.fill();
        ctx.strokeStyle = unitSkin.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        drawCapsuleUnit(
          ctx,
          b.x,
          b.y,
          rad,
          b.hitFlash > 0.25 ? '#FFFFFF' : '#FDE047',
          '#D97706',
          b.bobPhase,
          true
        );

        // Giant Champion visor & crest in Unit Skin body/accent
        ctx.save();
        ctx.fillStyle = unitSkin.body;
        roundRectPath(ctx, b.x - rad * 0.44, b.y - rad * 0.82 + bob, rad * 0.88, rad * 0.24, 3);
        ctx.fill();
        ctx.fillStyle = unitSkin.accent;
        ctx.beginPath();
        ctx.arc(b.x, b.y - rad * 1.24 + bob, rad * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Mini champion HP bar tinted with Unit Skin accent
        const bw = 32;
        const bx = b.x - bw / 2;
        const by = b.y - rad - 16;
        ctx.fillStyle = 'rgba(15,23,42,0.82)';
        roundRectPath(ctx, bx, by, bw, 5, 2);
        ctx.fill();
        ctx.fillStyle = unitSkin.accent;
        roundRectPath(ctx, bx + 1, by + 1, (bw - 2) * clamp(b.hp / b.maxHp, 0, 1), 3, 1.5);
        ctx.fill();
      }
    };

    const drawCannon = (ctx: CanvasRenderingContext2D, st: GameState) => {
      const unitSkin = loadoutRef.current?.unitSkin ?? getUnitSkin();
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      const twin = (loadoutRef.current?.upgrades['mc-twin-barrel'] ?? 0) >= 1;

      ctx.save();

      // Gleaming metallic rail at CANNON_Y + 4
      const railY = CANNON_Y + 4;
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, ARENA_LEFT + 8, railY - 6, ARENA_RIGHT - ARENA_LEFT - 16, 12, 6);
      ctx.fill();

      const railGrad = ctx.createLinearGradient(0, railY - 5, 0, railY + 5);
      railGrad.addColorStop(0, '#94A3B8');
      railGrad.addColorStop(0.5, '#E2E8F0');
      railGrad.addColorStop(1, '#475569');
      ctx.fillStyle = railGrad;
      roundRectPath(ctx, ARENA_LEFT + 12, railY - 3.5, ARENA_RIGHT - ARENA_LEFT - 24, 7, 3.5);
      ctx.fill();

      // Glowing rail energy line tinted with Unit Skin glow
      ctx.fillStyle = st.giantCharge >= 100 ? '#FACC15' : unitSkin.glow;
      ctx.fillRect(ARENA_LEFT + 22, railY - 1, ARENA_RIGHT - ARENA_LEFT - 44, 2);

      // Cannon carriage
      ctx.translate(st.cannonX, CANNON_Y);
      ctx.rotate(st.cannonTilt);
      const recoilY = st.cannonRecoil * 7;

      // Shield invulnerability glow halo if just hit
      if (st.shieldInvuln > 0) {
        const blink = Math.sin(st.time * 28) > 0 ? 0.72 : 0.22;
        ctx.save();
        ctx.globalAlpha = blink;
        ctx.strokeStyle = unitSkin.glow;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Giant-ready golden + skin aura around cannon
      const giantReady = st.giantCharge >= 100;
      if (giantReady) {
        const pulse = 0.5 + 0.5 * Math.sin(st.giantReadyPulse);
        ctx.fillStyle = `rgba(250, 204, 21, ${0.18 + pulse * 0.22})`;
        ctx.beginPath();
        ctx.arc(0, -4, 34 + pulse * 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Muzzle flash(es) tinted with Trail FX
      if (st.muzzleFlash > 0.05) {
        const mf = st.muzzleFlash;
        const flashCol = giantReady ? '#FDE047' : pickTrailColor(trailSkin, st.trailColorIdx);
        ctx.save();
        ctx.globalAlpha = Math.min(1, mf * 0.88);
        ctx.fillStyle = flashCol;
        if (twin) {
          ctx.beginPath();
          ctx.arc(-9, -36 + recoilY, 9.5 * mf + 3, 0, Math.PI * 2);
          ctx.arc(9, -36 + recoilY, 9.5 * mf + 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, -34 + recoilY, 12 * mf + 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Cannon Barrel(s)
      if (twin) {
        // TWO gleaming parallel chrome barrels (Twin-Barrel Cannon upgrade!)
        // Stabilizer crossbar connecting barrels
        ctx.fillStyle = unitSkin.dark;
        roundRectPath(ctx, -14, -22 + recoilY, 28, 7, 3);
        ctx.fill();
        ctx.strokeStyle = unitSkin.accent;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        for (const offsetX of [-9, 9]) {
          const chromeGrad = ctx.createLinearGradient(offsetX - 6, 0, offsetX + 6, 0);
          if (giantReady) {
            chromeGrad.addColorStop(0, '#B45309');
            chromeGrad.addColorStop(0.45, '#FEF08A');
            chromeGrad.addColorStop(1, '#D97706');
          } else {
            chromeGrad.addColorStop(0, '#475569');
            chromeGrad.addColorStop(0.35, '#F8FAFC');
            chromeGrad.addColorStop(0.68, '#CBD5E1');
            chromeGrad.addColorStop(1, '#334155');
          }
          ctx.fillStyle = chromeGrad;
          roundRectPath(ctx, offsetX - 6, -36 + recoilY, 12, 34, 4);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Unit Skin collar band on each chrome barrel
          ctx.fillStyle = unitSkin.body;
          ctx.fillRect(offsetX - 5, -18 + recoilY, 10, 5);

          // Twin muzzle crown rings
          ctx.fillStyle = giantReady ? '#FACC15' : unitSkin.accent;
          roundRectPath(ctx, offsetX - 7.5, -39 + recoilY, 15, 7, 3);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
      } else {
        // Single Mega-Cannon Barrel tinted with Universal Unit Skin (or gold-charged)
        const barrelGrad = ctx.createLinearGradient(-14, 0, 14, 0);
        if (giantReady) {
          barrelGrad.addColorStop(0, '#D97706');
          barrelGrad.addColorStop(0.45, '#FEF08A');
          barrelGrad.addColorStop(1, '#B45309');
        } else {
          barrelGrad.addColorStop(0, unitSkin.dark);
          barrelGrad.addColorStop(0.45, unitSkin.glow);
          barrelGrad.addColorStop(0.7, unitSkin.body);
          barrelGrad.addColorStop(1, unitSkin.dark);
        }
        ctx.fillStyle = barrelGrad;
        roundRectPath(ctx, -13, -34 + recoilY, 26, 32, 7);
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Muzzle ring
        ctx.fillStyle = giantReady ? '#FACC15' : unitSkin.accent;
        roundRectPath(ctx, -16, -37 + recoilY, 32, 9, 4);
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Turret Dome Base (Mega-Cannon Hull) in Universal Unit Skin
      const baseGrad = ctx.createLinearGradient(-24, -10, 24, 20);
      baseGrad.addColorStop(0, unitSkin.body);
      baseGrad.addColorStop(0.6, unitSkin.dark);
      baseGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = baseGrad;
      roundRectPath(ctx, -24, -8, 48, 28, 12);
      ctx.fill();
      ctx.strokeStyle = unitSkin.glow;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Accent wing trims on hull
      ctx.fillStyle = unitSkin.accent;
      roundRectPath(ctx, -21, 1, 7, 10, 3);
      ctx.fill();
      roundRectPath(ctx, 14, 1, 7, 10, 3);
      ctx.fill();

      // Central power core gem
      ctx.save();
      ctx.shadowColor = giantReady ? '#FDE047' : unitSkin.glow;
      ctx.shadowBlur = 10;
      ctx.fillStyle = giantReady ? '#FDE047' : unitSkin.accent;
      ctx.beginPath();
      ctx.arc(0, 6, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 6, 7.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();

      // Subtle golden floating prompt above cannon when Giant is ready
      if (st.giantCharge >= 100 && st.phase === 'playing') {
        const bob = Math.sin(st.time * 8) * 3;
        drawOutlinedText(
          ctx,
          '⚡ RELEASE OR TAP!',
          clamp(st.cannonX, 92, GAME_W - 92),
          CANNON_Y - 52 + bob,
          12,
          '#FDE047',
          '#78350F',
          3.5
        );
      }
    };

    const drawBottomDock = (ctx: CanvasRenderingContext2D, st: GameState) => {
      // Dock background plate
      ctx.fillStyle = '#0B1220';
      ctx.fillRect(0, 666, GAME_W, GAME_H - 666);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, 666, GAME_W, 1.5);

      // 1. Cannon Shield Hearts Pill (3 hearts base, 4 hearts with Twin-Barrel upgrade!)
      ctx.save();
      const shOffset = st.shieldShake > 0 ? Math.sin(st.time * 55) * 4 * st.shieldShake : 0;
      ctx.translate(shOffset, 0);
      drawGlossyPill(
        ctx,
        HEARTS_RECT.x,
        HEARTS_RECT.y,
        HEARTS_RECT.w,
        HEARTS_RECT.h,
        14,
        st.shieldHp === 1 ? '#7F1D1D' : '#1E293B',
        st.shieldHp === 1 ? '#450A0A' : '#0F172A',
        st.shieldHp === 1 ? '#FB7185' : 'rgba(148,163,184,0.35)'
      );
      const heartSize = st.shieldMaxHp >= 4 ? 17 : 20;
      const heartSpacing = st.shieldMaxHp >= 4 ? 21 : 27;
      const heartStartX =
        HEARTS_RECT.x + HEARTS_RECT.w / 2 - ((st.shieldMaxHp - 1) * heartSpacing) / 2;
      for (let i = 0; i < st.shieldMaxHp; i++) {
        const hx = heartStartX + i * heartSpacing;
        const hy = HEARTS_RECT.y + HEARTS_RECT.h / 2 + 1;
        drawHeart(ctx, hx, hy, heartSize, i < st.shieldHp);
      }
      ctx.restore();

      // 2. GIANT CHAMPION Charge Bar / Launch Button
      const giantReady = st.giantCharge >= 100;
      ctx.save();
      if (giantReady) {
        const pulse = 1 + Math.sin(st.giantReadyPulse) * 0.035;
        const cx = GIANT_BTN_RECT.x + GIANT_BTN_RECT.w / 2;
        const cy = GIANT_BTN_RECT.y + GIANT_BTN_RECT.h / 2;
        ctx.translate(cx, cy);
        ctx.scale(pulse, pulse);
        ctx.translate(-cx, -cy);

        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 16;
        drawGlossyPill(
          ctx,
          GIANT_BTN_RECT.x,
          GIANT_BTN_RECT.y,
          GIANT_BTN_RECT.w,
          GIANT_BTN_RECT.h,
          14,
          '#FDE047',
          '#D97706',
          '#FEF9C3'
        );
        ctx.shadowBlur = 0;
        drawOutlinedText(
          ctx,
          '⚡ GIANT READY!',
          GIANT_BTN_RECT.x + GIANT_BTN_RECT.w / 2,
          GIANT_BTN_RECT.y + GIANT_BTN_RECT.h / 2 + 1,
          16,
          '#FFFFFF',
          '#78350F',
          4
        );
      } else {
        // Charging track
        drawGlossyPill(
          ctx,
          GIANT_BTN_RECT.x,
          GIANT_BTN_RECT.y,
          GIANT_BTN_RECT.w,
          GIANT_BTN_RECT.h,
          14,
          '#1E293B',
          '#0F172A',
          'rgba(250, 204, 21, 0.35)'
        );
        const pct = clamp(st.giantCharge / 100, 0, 1);
        if (pct > 0.01) {
          const fillW = Math.max(12, (GIANT_BTN_RECT.w - 8) * pct);
          const fillGrad = ctx.createLinearGradient(
            GIANT_BTN_RECT.x,
            GIANT_BTN_RECT.y,
            GIANT_BTN_RECT.x + fillW,
            GIANT_BTN_RECT.y + GIANT_BTN_RECT.h
          );
          fillGrad.addColorStop(0, '#FACC15');
          fillGrad.addColorStop(1, '#EA580C');
          ctx.fillStyle = fillGrad;
          roundRectPath(
            ctx,
            GIANT_BTN_RECT.x + 4,
            GIANT_BTN_RECT.y + 4,
            fillW,
            GIANT_BTN_RECT.h - 8,
            10
          );
          ctx.fill();
        }
        drawOutlinedText(
          ctx,
          `⚡ GIANT ${Math.floor(st.giantCharge)}%`,
          GIANT_BTN_RECT.x + GIANT_BTN_RECT.w / 2,
          GIANT_BTN_RECT.y + GIANT_BTN_RECT.h / 2 + 1,
          14,
          '#FEF3C7',
          '#0F172A',
          3.5
        );
      }
      ctx.restore();

      // 3. AUTO-FIRE Toggle Pill
      drawGlossyPill(
        ctx,
        AUTO_BTN_RECT.x,
        AUTO_BTN_RECT.y,
        AUTO_BTN_RECT.w,
        AUTO_BTN_RECT.h,
        14,
        st.autoFire ? '#4ADE80' : '#334155',
        st.autoFire ? '#16A34A' : '#1E293B',
        st.autoFire ? '#DCFCE7' : 'rgba(148,163,184,0.4)'
      );
      drawOutlinedText(
        ctx,
        st.autoFire ? 'AUTO ON' : 'AUTO',
        AUTO_BTN_RECT.x + AUTO_BTN_RECT.w / 2,
        AUTO_BTN_RECT.y + AUTO_BTN_RECT.h / 2 + 1,
        13,
        '#FFFFFF',
        st.autoFire ? '#14532D' : '#0F172A',
        3.5
      );
    };

    const drawReadyOverlay = (ctx: CanvasRenderingContext2D, st: GameState) => {
      if (st.phase !== 'ready') return;
      const bob = Math.sin(st.time * 4.5) * 4;
      const slideX = Math.sin(st.time * 3.2) * 56;

      ctx.save();
      const pillW = 286;
      const pillH = 54;
      const px = (GAME_W - pillW) / 2;
      const py = 516 + bob;
      drawGlossyPill(ctx, px, py, pillW, pillH, 22, '#38BDF8', '#0284C7', '#E0F2FE');
      drawOutlinedText(ctx, 'HOLD & DRAG TO FIRE!', GAME_W / 2, py + pillH / 2, 20, '#FFFFFF', '#0C4A6E', 4.5);

      // Animated left-right drag cue arrow below pill
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(GAME_W / 2 - 64, py + pillH + 18);
      ctx.lineTo(GAME_W / 2 + 64, py + pillH + 18);
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(GAME_W / 2 + slideX, py + pillH + 18, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    };

    const render = () => {
      const ctx = setupHiDpiCanvas(canvas, GAME_W, GAME_H);
      if (!ctx) return;
      const st = stateRef.current;

      ctx.save();
      fx.applyShake(ctx);

      drawArena(ctx, st);
      drawMortarTargets(ctx, st);
      drawFlankSpawners(ctx, st);
      drawFortresses(ctx, st);
      drawObstacles(ctx, st);
      drawGates(ctx, st);
      drawMobs(ctx, st);
      drawMortarShells(ctx, st);
      drawCannon(ctx, st);
      fx.draw(ctx);

      ctx.restore();

      // Red screen-edge breach flash
      if (st.breachFlash > 0.02) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 77, 109, ${st.breachFlash * 0.34})`;
        ctx.fillRect(0, 0, GAME_W, GAME_H);
        ctx.restore();
      }

      drawBottomDock(ctx, st);

      // Orbital Swarm Surge Consumable Pill (visible when playing and owned or ready)
      const surgesLeft = loadoutRef.current?.consumables['mc-swarm-surge'] ?? 0;
      if (st.phase === 'playing' && surgesLeft > 0) {
        drawGlossyPill(
          ctx,
          SURGE_BTN_RECT.x,
          SURGE_BTN_RECT.y,
          SURGE_BTN_RECT.w,
          SURGE_BTN_RECT.h,
          12,
          '#06B6D4',
          '#0E7490',
          '#A5F3FC'
        );
        drawOutlinedText(
          ctx,
          `🌊 SURGE (${surgesLeft})`,
          SURGE_BTN_RECT.x + SURGE_BTN_RECT.w / 2,
          SURGE_BTN_RECT.y + SURGE_BTN_RECT.h / 2,
          11,
          '#FFFFFF',
          '#083344',
          2.6
        );
      }

      drawReadyOverlay(ctx, st);
    };

    const launchSwarmSurge = (st: GameState) => {
      if (st.phase !== 'playing') return;
      const surgesLeft = loadoutRef.current?.consumables['mc-swarm-surge'] ?? 0;
      if (surgesLeft <= 0) {
        audio.playGateNegative();
        fx.popup(GAME_W / 2, 480, 'BUY SURGE IN SHOP!', '#FACC15', 0.95);
        return;
      }
      callbacksRef.current.onConsumeItem?.('mc-swarm-surge');
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      // Spawn 2 Giant Champions + 14 rapid blue mobs across the cannon lane!
      spawnBlueMob(st, st.cannonX - 24, CANNON_Y - 38, -28, true);
      spawnBlueMob(st, st.cannonX + 24, CANNON_Y - 38, 28, true);
      for (let i = 0; i < 14; i++) {
        const offset = (i - 6.5) * 14;
        spawnBlueMob(st, st.cannonX + offset, CANNON_Y - 26 - (i % 3) * 10, offset * 0.4, false);
      }
      fx.addShake(11);
      fx.ring(st.cannonX, CANNON_Y - 30, '#22D3EE', 24);
      fx.burst(st.cannonX, CANNON_Y - 30, trailSkin.primary, 20, 230, 4.5, 160);
      fx.popup(GAME_W / 2, 440, '🌊 SWARM SURGE! 🌊', '#67E8F9', 1.35, '#083344');
      audio.playExplosion();
      audio.playUpgrade();
      pushHud(st, true);
    };

    // Keyboard controls
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      const st = stateRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        audio.unlock();
        st.keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        audio.unlock();
        st.keys.right = true;
      } else if (e.key === ' ') {
        e.preventDefault();
        audio.unlock();
        if (st.autoFire && st.giantCharge >= 100) {
          launchGiantChampion(st);
        } else {
          st.keys.space = true;
        }
      } else if (e.key === 'Shift' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp' || e.key === 'Enter') {
        audio.unlock();
        launchGiantChampion(st);
      } else if (e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E') {
        audio.unlock();
        launchSwarmSurge(st);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const st = stateRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        st.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        st.keys.right = false;
      } else if (e.key === ' ') {
        st.keys.space = false;
      }
    };

    // Expose giant launch helper on canvas dataset via ref? Even cleaner: keep pointer handlers wired to same stateRef!
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!pausedRef.current) {
        update(dt);
      }
      render();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // --- Unified Mouse & Touch Pointer Controls ---
  const triggerGiantFromPointer = (st: GameState) => {
    if (st.phase === 'won' || st.phase === 'lost') return;
    if (st.giantCharge < 100) return;
    if (st.phase === 'ready') st.phase = 'playing';
    st.giantCharge = 0;
    const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
    const muzzleY = CANNON_Y - 34;
    st.blueMobs.push({
      id: st.nextEntityId++,
      x: clamp(st.cannonX, ARENA_LEFT + 20, ARENA_RIGHT - 20),
      y: muzzleY,
      vx: 0,
      vy: -142,
      radius: 18,
      hp: 12,
      maxHp: 12,
      fortressDmg: 10,
      isGiant: true,
      isSuper: false,
      bobPhase: Math.random() * Math.PI * 2,
      passedGateIds: new Set<number>(),
      hitFlash: 0,
      spawnScale: 0.35,
    });
    st.cannonRecoil = 1.65;
    st.muzzleFlash = 1.6;
    fxRef.current.addShake(8);
    fxRef.current.ring(st.cannonX, muzzleY, trailSkin.primary, 16);
    fxRef.current.ring(st.cannonX, muzzleY, '#FACC15', 12);
    for (let c = 0; c < trailSkin.colors.length; c++) {
      fxRef.current.burst(
        st.cannonX,
        muzzleY,
        trailSkin.colors[c],
        Math.max(4, Math.round(18 / trailSkin.colors.length)),
        225,
        4.5,
        180
      );
    }
    fxRef.current.popup(st.cannonX, muzzleY - 20, '⚡ GIANT!', '#FDE047', 1.35, '#78350F');
    audio.playExplosion();
    audio.playGatePositive();
  };

  const triggerSurgeFromPointer = (st: GameState) => {
    const surgesLeft = loadoutRef.current?.consumables['mc-swarm-surge'] ?? 0;
    if (st.phase !== 'playing' || surgesLeft <= 0) return;
    callbacksRef.current.onConsumeItem?.('mc-swarm-surge');
    const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
    [-24, 24].forEach((dx) => {
      st.blueMobs.push({
        id: st.nextEntityId++,
        x: clamp(st.cannonX + dx, ARENA_LEFT + 20, ARENA_RIGHT - 20),
        y: CANNON_Y - 38,
        vx: dx,
        vy: -142,
        radius: 18,
        hp: 12,
        maxHp: 12,
        fortressDmg: 10,
        isGiant: true,
        isSuper: false,
        bobPhase: Math.random() * Math.PI * 2,
        passedGateIds: new Set<number>(),
        hitFlash: 0,
        spawnScale: 0.35,
      });
    });
    for (let i = 0; i < 14; i++) {
      const offset = (i - 6.5) * 14;
      st.blueMobs.push({
        id: st.nextEntityId++,
        x: clamp(st.cannonX + offset, ARENA_LEFT + 12, ARENA_RIGHT - 12),
        y: CANNON_Y - 26 - (i % 3) * 10,
        vx: offset * 0.4,
        vy: -184,
        radius: 7.5,
        hp: 1,
        maxHp: 1,
        fortressDmg: 1,
        isGiant: false,
        isSuper: false,
        bobPhase: Math.random() * Math.PI * 2,
        passedGateIds: new Set<number>(),
        hitFlash: 0,
        spawnScale: 0.35,
      });
    }
    fxRef.current.addShake(11);
    fxRef.current.ring(st.cannonX, CANNON_Y - 30, '#22D3EE', 24);
    fxRef.current.burst(st.cannonX, CANNON_Y - 30, trailSkin.primary, 20, 230, 4.5, 160);
    fxRef.current.popup(GAME_W / 2, 440, '🌊 SWARM SURGE! 🌊', '#67E8F9', 1.35, '#083344');
    audio.playExplosion();
    audio.playUpgrade();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pausedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    audio.unlock();
    const pos = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
    const st = stateRef.current;
    if (st.phase === 'won' || st.phase === 'lost') return;

    // 0. Check SURGE consumable button
    if (
      st.phase === 'playing' &&
      (loadoutRef.current?.consumables['mc-swarm-surge'] ?? 0) > 0 &&
      pointInRect(pos.x, pos.y, SURGE_BTN_RECT)
    ) {
      triggerSurgeFromPointer(st);
      return;
    }

    // 1. Check AUTO-FIRE pill
    if (pointInRect(pos.x, pos.y, AUTO_BTN_RECT)) {
      st.autoFire = !st.autoFire;
      audio.playPop(st.autoFire);
      if (st.autoFire && st.phase === 'ready') {
        st.phase = 'playing';
      }
      return;
    }

    // 2. Check GIANT CHAMPION button
    if (pointInRect(pos.x, pos.y, GIANT_BTN_RECT)) {
      if (st.giantCharge >= 100) {
        triggerGiantFromPointer(st);
      } else {
        audio.playPop(false);
      }
      return;
    }

    // 3. Otherwise engage cannon drag & fire anywhere on the battlefield
    canvas.setPointerCapture(e.pointerId);
    st.pointerDown = true;
    st.pointerId = e.pointerId;
    st.pointerHeldTime = 0;
    st.giantReadyWhenPressed = st.giantCharge >= 100;
    st.cannonTargetX = clamp(pos.x, CANNON_MIN_X, CANNON_MAX_X);
    if (st.phase === 'ready') {
      st.phase = 'playing';
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const st = stateRef.current;
    if (st.phase === 'won' || st.phase === 'lost') return;

    if (st.pointerDown && st.pointerId === e.pointerId) {
      const pos = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      st.cannonTargetX = clamp(pos.x, CANNON_MIN_X, CANNON_MAX_X);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const st = stateRef.current;
    if (st.pointerId !== e.pointerId) return;

    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    // Iconic Mob Control one-thumb feel: releasing after charging to 100% launches the Giant Champion!
    const shouldReleaseGiant =
      st.phase === 'playing' &&
      st.giantCharge >= 100 &&
      (st.pointerHeldTime > 0.22 || st.giantReadyWhenPressed);

    st.pointerDown = false;
    st.pointerId = null;
    st.pointerHeldTime = 0;
    st.giantReadyWhenPressed = false;

    if (shouldReleaseGiant) {
      triggerGiantFromPointer(st);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        touchAction: 'none',
        cursor: 'ew-resize',
      }}
    />
  );
}
