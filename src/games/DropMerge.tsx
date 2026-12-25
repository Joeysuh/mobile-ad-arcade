import React, { useEffect, useRef } from 'react';
import { audio } from '../engine/audio';
import {
  clientToLogical,
  drawGlossyPill,
  drawOutlinedText,
  roundRectPath,
  setupHiDpiCanvas,
} from '../engine/draw';
import { EffectsManager } from '../engine/particles';
import { getTrailSkin, getUnitSkin } from '../engine/shop';
import {
  Difficulty,
  difficultyRewardMult,
  GAME_H,
  GAME_W,
  GameComponentProps,
  GamePhase,
} from '../engine/types';

const MAX_LEVEL = 20;
const ARENA_LEFT = 24;
const ARENA_RIGHT = GAME_W - 24;
const ARENA_TOP = 138;
const DANGER_Y = 186;
const ARENA_BOTTOM = 650;
const DROP_Y = 112;
const GRAVITY = 900;
const SUBSTEPS = 5;

// Top HUD sits strictly below y = 38px (y = 44..84)
const HOLD_BTN = { x: 12, y: 44, w: 86, h: 40 };
// Bottom dock buttons
const HAMMER_BTN = { x: 14, y: 668, w: 132, h: 48 };
const ENDLESS_BTN = { x: 154, y: 668, w: 112, h: 48 };
const SHAKE_BTN = { x: 274, y: 668, w: 132, h: 48 };

type SpecialKind = 'rainbow' | 'bomb' | 'magnet';

interface TierStyle {
  value: number;
  r: number;
  top: string;
  mid: string;
  bot: string;
  glow: string;
  text: string;
  cheek: string;
  label: string;
}

const TIERS: TierStyle[] = [
  { value: 2, r: 18, top: '#7DD3FC', mid: '#38BDF8', bot: '#0284C7', glow: '#38BDF8', text: '#FFFFFF', cheek: '#F472B6', label: 'Dew' },
  { value: 4, r: 22, top: '#86EFAC', mid: '#4ADE80', bot: '#15803D', glow: '#4ADE80', text: '#FFFFFF', cheek: '#FB7185', label: 'Mint' },
  { value: 8, r: 26, top: '#FEF08A', mid: '#FACC15', bot: '#CA8A04', glow: '#FACC15', text: '#422006', cheek: '#FB7185', label: 'Yuzu' },
  { value: 16, r: 30, top: '#FDBA74', mid: '#FB923C', bot: '#C2410C', glow: '#FB923C', text: '#FFFFFF', cheek: '#FDE047', label: 'Peach' },
  { value: 32, r: 34, top: '#FDA4AF', mid: '#F43F5E', bot: '#BE123C', glow: '#F43F5E', text: '#FFFFFF', cheek: '#FECDD3', label: 'Berry' },
  { value: 64, r: 38, top: '#E9D5FF', mid: '#C084FC', bot: '#7E22CE', glow: '#C084FC', text: '#FFFFFF', cheek: '#F9A8D4', label: 'Grape' },
  { value: 128, r: 41, top: '#A5F3FC', mid: '#22D3EE', bot: '#0E7490', glow: '#22D3EE', text: '#083344', cheek: '#F472B6', label: 'Lagoon' },
  { value: 256, r: 45, top: '#FBCFE8', mid: '#F472B6', bot: '#9D174D', glow: '#F472B6', text: '#FFFFFF', cheek: '#FEF08A', label: 'Sakura' },
  { value: 512, r: 48, top: '#D9F99D', mid: '#A3E635', bot: '#3F6212', glow: '#A3E635', text: '#1A2E05', cheek: '#FB7185', label: 'Melon' },
  { value: 1024, r: 52, top: '#FEF9C3', mid: '#FDE047', bot: '#B45309', glow: '#FACC15', text: '#422006', cheek: '#FB7185', label: 'Sun' },
  { value: 2048, r: 56, top: '#FFFFFF', mid: '#7DD3FC', bot: '#1D4ED8', glow: '#38BDF8', text: '#0F172A', cheek: '#F472B6', label: 'Omega' },
];

const SPECIAL_RADIUS: Record<SpecialKind, number> = {
  rainbow: 23,
  bomb: 24,
  magnet: 24,
};

function getTier(tierIdx: number): TierStyle {
  return TIERS[Math.max(0, Math.min(TIERS.length - 1, tierIdx))];
}

function getOrbRadius(tierIdx: number, special?: SpecialKind): number {
  return special ? SPECIAL_RADIUS[special] : getTier(tierIdx).r;
}

interface ShelfDef {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness?: number;
}

interface SpinnerDef {
  x: number;
  y: number;
  halfLen: number;
  speed: number; // rad/s
  thickness?: number;
  phase?: number;
}

interface BumperDef {
  x: number;
  y: number;
  r: number;
}

interface LevelDef {
  name: string;
  targetTier: number;
  dropPool: number[];
  maxDrops: number;
  iceBlocks: Array<{ x: number; y: number; tier: number }>;
  bumpers: BumperDef[];
  shelves?: ShelfDef[];
  spinners?: SpinnerDef[];
}

const LEVELS: LevelDef[] = [
  {
    name: 'Dew Warmup',
    targetTier: 5, // 64
    dropPool: [0, 1, 2],
    maxDrops: 38,
    iceBlocks: [],
    bumpers: [],
  },
  {
    name: 'Twin Sparks',
    targetTier: 6, // 128
    dropPool: [0, 1, 2, 3],
    maxDrops: 42,
    iceBlocks: [{ x: 210, y: 616, tier: 1 }],
    bumpers: [],
  },
  {
    name: 'Frost Crates',
    targetTier: 6, // 128
    dropPool: [1, 2, 3],
    maxDrops: 40,
    iceBlocks: [
      { x: 118, y: 616, tier: 1 },
      { x: 302, y: 616, tier: 1 },
    ],
    bumpers: [],
  },
  {
    name: 'Steel Funnel',
    targetTier: 6, // 128
    dropPool: [0, 1, 2, 3],
    maxDrops: 42,
    iceBlocks: [{ x: 210, y: 616, tier: 2 }],
    bumpers: [],
    shelves: [
      { x1: 28, y1: 315, x2: 118, y2: 365 },
      { x1: 392, y1: 315, x2: 302, y2: 365 },
    ],
  },
  {
    name: 'First Spinner',
    targetTier: 6, // 128
    dropPool: [1, 2, 3],
    maxDrops: 42,
    iceBlocks: [
      { x: 128, y: 616, tier: 1 },
      { x: 292, y: 616, tier: 1 },
    ],
    bumpers: [],
    spinners: [{ x: 210, y: 360, halfLen: 50, speed: 1.25 }],
  },
  {
    name: 'Chain Reactor',
    targetTier: 7, // 256
    dropPool: [1, 2, 3, 4],
    maxDrops: 46,
    iceBlocks: [
      { x: 96, y: 614, tier: 2 },
      { x: 210, y: 614, tier: 2 },
      { x: 324, y: 614, tier: 2 },
    ],
    bumpers: [
      { x: 132, y: 345, r: 14 },
      { x: 288, y: 345, r: 14 },
    ],
  },
  {
    name: 'Glacier Vault',
    targetTier: 7, // 256
    dropPool: [2, 3, 4],
    maxDrops: 44,
    iceBlocks: [
      { x: 86, y: 614, tier: 2 },
      { x: 168, y: 614, tier: 2 },
      { x: 252, y: 614, tier: 2 },
      { x: 334, y: 614, tier: 2 },
    ],
    bumpers: [],
    shelves: [
      { x1: 28, y1: 350, x2: 102, y2: 392 },
      { x1: 392, y1: 350, x2: 318, y2: 392 },
    ],
  },
  {
    name: 'Pinball Cascade',
    targetTier: 7, // 256
    dropPool: [1, 2, 3, 4],
    maxDrops: 45,
    iceBlocks: [
      { x: 130, y: 614, tier: 3 },
      { x: 290, y: 614, tier: 3 },
    ],
    bumpers: [
      { x: 210, y: 300, r: 14 },
      { x: 118, y: 378, r: 13 },
      { x: 302, y: 378, r: 13 },
    ],
  },
  {
    name: 'Twin Turbines',
    targetTier: 7, // 256
    dropPool: [2, 3, 4],
    maxDrops: 44,
    iceBlocks: [{ x: 210, y: 614, tier: 3 }],
    bumpers: [],
    spinners: [
      { x: 122, y: 352, halfLen: 38, speed: 1.55 },
      { x: 298, y: 352, halfLen: 38, speed: -1.55, phase: Math.PI / 2 },
    ],
  },
  {
    name: 'Prism Chamber',
    targetTier: 8, // 512
    dropPool: [2, 3, 4, 5],
    maxDrops: 48,
    iceBlocks: [
      { x: 106, y: 612, tier: 2 },
      { x: 210, y: 612, tier: 3 },
      { x: 314, y: 612, tier: 2 },
    ],
    bumpers: [{ x: 210, y: 290, r: 13 }],
    spinners: [{ x: 210, y: 396, halfLen: 46, speed: -1.35 }],
  },
  {
    name: 'Funnel Fortress',
    targetTier: 8, // 512
    dropPool: [2, 3, 4, 5],
    maxDrops: 48,
    iceBlocks: [
      { x: 124, y: 612, tier: 3 },
      { x: 210, y: 612, tier: 3 },
      { x: 296, y: 612, tier: 3 },
    ],
    bumpers: [],
    shelves: [
      { x1: 26, y1: 290, x2: 112, y2: 336 },
      { x1: 394, y1: 290, x2: 308, y2: 336 },
      { x1: 158, y1: 422, x2: 262, y2: 422, thickness: 9 },
    ],
  },
  {
    name: 'Cryo Mill',
    targetTier: 8, // 512
    dropPool: [3, 4, 5],
    maxDrops: 46,
    iceBlocks: [
      { x: 84, y: 612, tier: 3 },
      { x: 168, y: 612, tier: 3 },
      { x: 252, y: 612, tier: 3 },
      { x: 336, y: 612, tier: 3 },
    ],
    bumpers: [],
    spinners: [{ x: 210, y: 345, halfLen: 58, speed: 1.4 }],
  },
  {
    name: 'Pinball Matrix',
    targetTier: 8, // 512
    dropPool: [2, 3, 4, 5],
    maxDrops: 48,
    iceBlocks: [
      { x: 138, y: 612, tier: 3 },
      { x: 282, y: 612, tier: 3 },
    ],
    bumpers: [
      { x: 110, y: 310, r: 12 },
      { x: 310, y: 310, r: 12 },
      { x: 154, y: 410, r: 12 },
      { x: 266, y: 410, r: 12 },
    ],
    spinners: [{ x: 210, y: 332, halfLen: 34, speed: -1.8 }],
  },
  {
    name: 'Cyclone Core',
    targetTier: 8, // 512
    dropPool: [3, 4, 5],
    maxDrops: 48,
    iceBlocks: [{ x: 210, y: 612, tier: 4 }],
    bumpers: [],
    spinners: [
      { x: 120, y: 315, halfLen: 34, speed: 1.65 },
      { x: 300, y: 315, halfLen: 34, speed: -1.65, phase: 1.1 },
      { x: 210, y: 418, halfLen: 44, speed: 1.4, phase: 0.6 },
    ],
  },
  {
    name: 'Glacier Citadel',
    targetTier: 9, // 1024
    dropPool: [3, 4, 5, 6],
    maxDrops: 50,
    iceBlocks: [
      { x: 86, y: 610, tier: 3 },
      { x: 168, y: 610, tier: 4 },
      { x: 252, y: 610, tier: 4 },
      { x: 334, y: 610, tier: 3 },
    ],
    bumpers: [{ x: 210, y: 312, r: 15 }],
    shelves: [
      { x1: 26, y1: 356, x2: 108, y2: 398 },
      { x1: 394, y1: 356, x2: 312, y2: 398 },
    ],
  },
  {
    name: 'Magnetic Storm',
    targetTier: 9, // 1024
    dropPool: [3, 4, 5, 6],
    maxDrops: 50,
    iceBlocks: [
      { x: 120, y: 610, tier: 4 },
      { x: 300, y: 610, tier: 4 },
    ],
    bumpers: [
      { x: 84, y: 424, r: 12 },
      { x: 336, y: 424, r: 12 },
    ],
    spinners: [
      { x: 132, y: 335, halfLen: 38, speed: 1.85 },
      { x: 288, y: 335, halfLen: 38, speed: -1.85, phase: Math.PI / 2 },
    ],
  },
  {
    name: 'Titan Funnel',
    targetTier: 9, // 1024
    dropPool: [4, 5, 6],
    maxDrops: 48,
    iceBlocks: [
      { x: 112, y: 610, tier: 4 },
      { x: 210, y: 610, tier: 4 },
      { x: 308, y: 610, tier: 4 },
    ],
    bumpers: [],
    shelves: [
      { x1: 26, y1: 280, x2: 126, y2: 334 },
      { x1: 394, y1: 280, x2: 294, y2: 334 },
      { x1: 26, y1: 422, x2: 96, y2: 454 },
      { x1: 394, y1: 422, x2: 324, y2: 454 },
    ],
  },
  {
    name: 'Clockwork Spire',
    targetTier: 9, // 1024
    dropPool: [4, 5, 6],
    maxDrops: 50,
    iceBlocks: [
      { x: 108, y: 610, tier: 3 },
      { x: 210, y: 610, tier: 5 },
      { x: 312, y: 610, tier: 3 },
    ],
    bumpers: [
      { x: 122, y: 290, r: 12 },
      { x: 298, y: 290, r: 12 },
    ],
    spinners: [
      { x: 210, y: 330, halfLen: 48, speed: -1.7 },
      { x: 210, y: 432, halfLen: 40, speed: 1.9, phase: Math.PI / 3 },
    ],
  },
  {
    name: 'Supernova Vault',
    targetTier: 10, // 2048
    dropPool: [4, 5, 6, 7],
    maxDrops: 54,
    iceBlocks: [
      { x: 88, y: 608, tier: 4 },
      { x: 170, y: 608, tier: 5 },
      { x: 250, y: 608, tier: 5 },
      { x: 332, y: 608, tier: 4 },
    ],
    bumpers: [],
    shelves: [
      { x1: 26, y1: 295, x2: 102, y2: 336 },
      { x1: 394, y1: 295, x2: 318, y2: 336 },
    ],
    spinners: [
      { x: 138, y: 386, halfLen: 36, speed: 1.65 },
      { x: 282, y: 386, halfLen: 36, speed: -1.65, phase: 0.9 },
    ],
  },
  {
    name: 'OMEGA 2048',
    targetTier: 10, // 2048
    dropPool: [4, 5, 6, 7],
    maxDrops: 56,
    iceBlocks: [
      { x: 102, y: 606, tier: 4 },
      { x: 210, y: 606, tier: 5 },
      { x: 318, y: 606, tier: 4 },
    ],
    bumpers: [
      { x: 210, y: 274, r: 13 },
      { x: 96, y: 396, r: 11 },
      { x: 324, y: 396, r: 11 },
    ],
    shelves: [
      { x1: 26, y1: 318, x2: 96, y2: 356 },
      { x1: 394, y1: 318, x2: 324, y2: 356 },
    ],
    spinners: [
      { x: 142, y: 352, halfLen: 34, speed: 1.9 },
      { x: 278, y: 352, halfLen: 34, speed: -1.9, phase: Math.PI / 2 },
    ],
  },
];

interface QueueSlot {
  tier: number;
  special?: SpecialKind;
}

interface Orb {
  id: number;
  tier: number;
  special?: SpecialKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  angVel: number;
  frozen: boolean;
  age: number;
  popScale: number;
  sx: number;
  sy: number;
  blinkSeed: number;
  happyTimer: number;
  bombArmed: boolean;
  bombFuse: number;
  magnetLife: number;
  dead: boolean;
}

interface GameState {
  phase: GamePhase;
  levelIdx: number;
  endless: boolean;
  difficulty: Difficulty;
  time: number;
  nextId: number;
  orbs: Orb[];
  aimX: number;
  currentSlot: QueueSlot;
  nextSlot: QueueSlot;
  holdSlot: QueueSlot | null;
  holdUsedThisDrop: boolean;
  dropsTaken: number;
  specialCounter: number;
  dropCooldown: number;
  dropsLeft: number;
  maxDrops: number;
  highestTier: number;
  chainCount: number;
  chainResetTimer: number;
  peakChain: number;
  fever: number;
  feverTimer: number;
  dangerTimer: number;
  dangerLimit: number;
  hammerArmed: boolean;
  shakeCooldown: number;
  score: number;
  coinsEarned: number;
  mergesCount: number;
  endDelay: number;
  pendingOutcome: { type: 'win'; coins: number; score: number } | { type: 'lose'; reason: string } | null;
  outcomeSent: boolean;
  lastHudAt: number;
  keys: { left: boolean; right: boolean };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function pickDropTier(pool: number[], luckyLvl: number): number {
  const weights = pool.map((_, idx) => 1 + (idx / Math.max(1, pool.length - 1)) * (luckyLvl * 0.9));
  if (luckyLvl === 0 && weights.length >= 3) {
    weights[0] = 1.65;
    weights[1] = 1.35;
  }
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}

function pickSpecialKind(): SpecialKind {
  const roll = Math.random();
  if (roll < 0.42) return 'rainbow';
  if (roll < 0.74) return 'bomb';
  return 'magnet';
}

function createQueueSlot(pool: number[], luckyLvl: number, forceSpecial?: SpecialKind): QueueSlot {
  if (forceSpecial) {
    return { tier: pool[0], special: forceSpecial };
  }
  return { tier: pickDropTier(pool, luckyLvl) };
}

function createInitialState(
  levelNum: number,
  difficulty: Difficulty,
  luckyLvl: number,
  endless = false
): GameState {
  const idx = clamp(levelNum - 1, 0, MAX_LEVEL - 1);
  const def = LEVELS[idx];
  const dropPool = endless ? [0, 1, 2, 3] : def.dropPool;
  const dropCut =
    difficulty === 'nightmare' ? 10 : difficulty === 'insane' ? 6 : difficulty === 'hard' ? 3 : 0;
  const maxDrops = endless ? 999 : Math.max(18, def.maxDrops - dropCut);
  const dangerLimit =
    difficulty === 'nightmare' ? 1.8 : difficulty === 'insane' ? 2.2 : difficulty === 'hard' ? 2.6 : 3.0;

  let nextId = 1;
  const orbs: Orb[] = endless
    ? []
    : def.iceBlocks.map((ib) => {
        const t = getTier(ib.tier);
        return {
          id: nextId++,
          tier: ib.tier,
          x: ib.x,
          y: ib.y,
          vx: 0,
          vy: 0,
          r: t.r,
          angle: 0,
          angVel: 0,
          frozen: true,
          age: 3,
          popScale: 1,
          sx: 1,
          sy: 1,
          blinkSeed: Math.random() * 10,
          happyTimer: 0,
          bombArmed: false,
          bombFuse: 2.0,
          magnetLife: 4.5,
          dead: false,
        };
      });

  // Extra ice crate on Insane / Nightmare in stage mode
  if (!endless && (difficulty === 'insane' || difficulty === 'nightmare') && orbs.length < 4) {
    const t = getTier(def.dropPool[0]);
    orbs.push({
      id: nextId++,
      tier: def.dropPool[0],
      x: GAME_W / 2,
      y: 558,
      vx: 0,
      vy: 0,
      r: t.r,
      angle: 0,
      angVel: 0,
      frozen: true,
      age: 3,
      popScale: 1,
      sx: 1,
      sy: 1,
      blinkSeed: Math.random() * 10,
      happyTimer: 0,
      bombArmed: false,
      bombFuse: 2.0,
      magnetLife: 4.5,
      dead: false,
    });
  }

  return {
    phase: 'playing',
    levelIdx: idx,
    endless,
    difficulty,
    time: 0,
    nextId,
    orbs,
    aimX: GAME_W / 2,
    currentSlot: createQueueSlot(dropPool, luckyLvl),
    nextSlot: createQueueSlot(dropPool, luckyLvl),
    holdSlot: null,
    holdUsedThisDrop: false,
    dropsTaken: 0,
    specialCounter: 0,
    dropCooldown: 0,
    dropsLeft: maxDrops,
    maxDrops,
    highestTier: dropPool[0],
    chainCount: 0,
    chainResetTimer: 0,
    peakChain: 0,
    fever: 0,
    feverTimer: 0,
    dangerTimer: 0,
    dangerLimit,
    hammerArmed: false,
    shakeCooldown: 0,
    score: 0,
    coinsEarned: 0,
    mergesCount: 0,
    endDelay: 0,
    pendingOutcome: null,
    outcomeSent: false,
    lastHudAt: -1,
    keys: { left: false, right: false },
  };
}

function getSpinnerEndpoints(sp: SpinnerDef, time: number) {
  const angle = (sp.phase ?? 0) + sp.speed * time;
  const cx = Math.cos(angle);
  const sy = Math.sin(angle);
  return {
    x1: sp.x - cx * sp.halfLen,
    y1: sp.y - sy * sp.halfLen,
    x2: sp.x + cx * sp.halfLen,
    y2: sp.y + sy * sp.halfLen,
    angle,
    thick: sp.thickness ?? 8,
  };
}

function resolveCapsuleCollision(
  o: Orb,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfThick: number,
  spinCenter?: { cx: number; cy: number; omega: number }
) {
  const sx = x2 - x1;
  const sy = y2 - y1;
  const segLenSq = sx * sx + sy * sy || 1;
  let t = ((o.x - x1) * sx + (o.y - y1) * sy) / segLenSq;
  t = clamp(t, 0, 1);
  const closestX = x1 + t * sx;
  const closestY = y1 + t * sy;
  const dx = o.x - closestX;
  const dy = o.y - closestY;
  const minD = o.r + halfThick;
  const dSq = dx * dx + dy * dy;
  if (dSq >= minD * minD) return false;

  const d = Math.sqrt(dSq) || 0.001;
  const nx = dx / d;
  const ny = dy / d;
  const pen = minD - d;
  o.x += nx * pen;
  o.y += ny * pen;

  let surfVx = 0;
  let surfVy = 0;
  if (spinCenter) {
    const rx = closestX - spinCenter.cx;
    const ry = closestY - spinCenter.cy;
    surfVx = -spinCenter.omega * ry;
    surfVy = spinCenter.omega * rx;
  }

  const rvx = o.vx - surfVx;
  const rvy = o.vy - surfVy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const bounce = spinCenter ? 0.55 : 0.28;
    const j = -(1 + bounce) * vn;
    o.vx += nx * j;
    o.vy += ny * j;
    if (spinCenter) {
      o.vx += surfVx * 0.24;
      o.vy += surfVy * 0.24;
    }
    // Slight roll from tangential velocity
    const tx = -ny;
    const ty = nx;
    const vt = rvx * tx + rvy * ty;
    o.angVel += (vt / Math.max(12, o.r)) * 0.14;
    if (Math.abs(vn) > 130) {
      o.sx = 1.18;
      o.sy = 0.84;
    }
  }
  return true;
}

function predictLandingY(st: GameState, def: LevelDef): number {
  const x = st.aimX;
  const r = getOrbRadius(st.currentSlot.tier, st.currentSlot.special);
  let bestY = ARENA_BOTTOM - r;

  // Orbs
  for (const o of st.orbs) {
    if (o.dead) continue;
    const dx = x - o.x;
    const sumR = r + o.r;
    if (Math.abs(dx) < sumR) {
      const hitY = o.y - Math.sqrt(sumR * sumR - dx * dx);
      if (hitY > DROP_Y && hitY < bestY) bestY = hitY;
    }
  }

  if (!st.endless) {
    // Bumpers
    for (const bmp of def.bumpers) {
      const dx = x - bmp.x;
      const sumR = r + bmp.r;
      if (Math.abs(dx) < sumR) {
        const hitY = bmp.y - Math.sqrt(sumR * sumR - dx * dx);
        if (hitY > DROP_Y && hitY < bestY) bestY = hitY;
      }
    }

    // Steel funnel shelves
    if (def.shelves) {
      for (const sh of def.shelves) {
        const minX = Math.min(sh.x1, sh.x2) - r;
        const maxX = Math.max(sh.x1, sh.x2) + r;
        if (x < minX || x > maxX) continue;
        const segX = sh.x2 - sh.x1;
        const t = Math.abs(segX) > 0.001 ? clamp((x - sh.x1) / segX, 0, 1) : 0.5;
        const sy = sh.y1 + (sh.y2 - sh.y1) * t;
        const halfT = (sh.thickness ?? 8) * 0.5 + r;
        const hitY = sy - halfT;
        if (hitY > DROP_Y && hitY < bestY) bestY = hitY;
      }
    }

    // Spinners (snapshot at current angle)
    if (def.spinners) {
      for (const sp of def.spinners) {
        const ep = getSpinnerEndpoints(sp, st.time);
        const minX = Math.min(ep.x1, ep.x2) - r;
        const maxX = Math.max(ep.x1, ep.x2) + r;
        if (x < minX || x > maxX) continue;
        const segX = ep.x2 - ep.x1;
        const t = Math.abs(segX) > 0.001 ? clamp((x - ep.x1) / segX, 0, 1) : 0.5;
        const sy = ep.y1 + (ep.y2 - ep.y1) * t;
        const hitY = sy - ep.thick * 0.5 - r;
        if (hitY > DROP_Y && hitY < bestY) bestY = hitY;
      }
    }
  }

  return Math.max(DROP_Y + r * 0.5, bestY);
}

export default function DropMerge({
  level,
  soundEnabled,
  difficulty = 'normal',
  loadout,
  paused = false,
  onConsumeItem,
  onHudChange,
  onWin,
  onLose,
  restartSignal,
}: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const luckyLvl = loadout?.upgrades['dm-lucky-cube'] ?? 0;
  const stateRef = useRef<GameState>(createInitialState(level, difficulty, luckyLvl, false));
  const fxRef = useRef<EffectsManager>(new EffectsManager());

  const callbacksRef = useRef({ onHudChange, onWin, onLose, onConsumeItem });
  callbacksRef.current = { onHudChange, onWin, onLose, onConsumeItem };

  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    audio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const lLvl = loadoutRef.current?.upgrades['dm-lucky-cube'] ?? 0;
    const prevEndless = stateRef.current.endless;
    const st = createInitialState(level, difficulty, lLvl, prevEndless);
    stateRef.current = st;
    fxRef.current.clear();
    const def = LEVELS[st.levelIdx];
    const targetVal = getTier(def.targetTier).value;
    callbacksRef.current.onHudChange({
      phase: 'playing',
      level: st.levelIdx + 1,
      maxLevel: MAX_LEVEL,
      score: 0,
      coinsEarned: 0,
      headline: st.endless ? '∞ Endless Suika' : def.name,
      progress: 0,
      badge: st.endless ? '∞ ENDLESS MODE' : `GOAL: ${targetVal} • ${st.dropsLeft} DROPS`,
    });
  }, [level, difficulty, restartSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let lastTs = performance.now();

    const detonateBomb = (st: GameState, bomb: Orb) => {
      if (bomb.dead) return;
      bomb.dead = true;
      const blastR = 128;
      let cleared = 0;
      let thawed = 0;

      for (const other of st.orbs) {
        if (other.dead || other.id === bomb.id) continue;
        const dx = other.x - bomb.x;
        const dy = other.y - bomb.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < blastR + other.r) {
          if (other.frozen) {
            other.frozen = false;
            other.popScale = 1.32;
            other.happyTimer = 0.8;
            thawed++;
            fxRef.current.burst(other.x, other.y, '#BAE6FD', 12, 190, 4, 150, 'square');
          }
          // Blast away small clutter orbs (tier 0..2, i.e., 2, 4, 8)
          if (!other.special && other.tier <= 2) {
            other.dead = true;
            cleared++;
            st.score += getTier(other.tier).value * 4;
            st.coinsEarned += 1;
            fxRef.current.burst(other.x, other.y, getTier(other.tier).mid, 10, 210, 3.8, 170);
          } else {
            const push = (1 - d / (blastR + other.r)) * 340;
            other.vx += (dx / d) * push;
            other.vy += (dy / d) * push - 110;
            other.sx = 1.24;
            other.sy = 0.78;
          }
        }
      }

      audio.playExplosion();
      fxRef.current.addShake(14);
      fxRef.current.ring(bomb.x, bomb.y, '#FB923C', blastR * 0.65);
      fxRef.current.ring(bomb.x, bomb.y, '#FDE047', blastR * 0.42);
      fxRef.current.burst(bomb.x, bomb.y, '#F97316', 24, 290, 5, 210);
      fxRef.current.burst(bomb.x, bomb.y, '#FEF08A', 12, 240, 3.5, 160, 'square');
      const label =
        cleared > 0
          ? `BOOM! -${cleared} ORBS`
          : thawed > 0
            ? `BOOM! THAWED ${thawed}!`
            : 'BOOM!';
      fxRef.current.popup(bomb.x, bomb.y - 24, label, '#FDE047', 1.22);
    };

    const swapHoldSlot = (st: GameState) => {
      if (st.phase !== 'playing' || st.holdUsedThisDrop || st.hammerArmed) return;
      const def = LEVELS[st.levelIdx];
      const dropPool = st.endless ? [0, 1, 2, 3] : def.dropPool;
      const prevCur = st.currentSlot;
      if (st.holdSlot) {
        st.currentSlot = st.holdSlot;
        st.holdSlot = prevCur;
      } else {
        st.holdSlot = prevCur;
        st.currentSlot = st.nextSlot;
        const lLvl = loadoutRef.current?.upgrades['dm-lucky-cube'] ?? 0;
        st.nextSlot = createQueueSlot(dropPool, lLvl);
      }
      st.holdUsedThisDrop = true;
      const r = getOrbRadius(st.currentSlot.tier, st.currentSlot.special);
      st.aimX = clamp(st.aimX, ARENA_LEFT + r + 2, ARENA_RIGHT - r - 2);
      audio.playPinPull();
      fxRef.current.popup(HOLD_BTN.x + HOLD_BTN.w / 2, HOLD_BTN.y + 52, 'SWAPPED!', '#38BDF8', 0.85);
    };

    const toggleEndless = () => {
      const lLvl = loadoutRef.current?.upgrades['dm-lucky-cube'] ?? 0;
      const nextEndless = !stateRef.current.endless;
      const st = createInitialState(level, difficulty, lLvl, nextEndless);
      stateRef.current = st;
      fxRef.current.clear();
      audio.playUpgrade();
      fxRef.current.popup(
        GAME_W / 2,
        240,
        nextEndless ? '∞ ENDLESS SUIKA!' : `STAGE ${st.levelIdx + 1}`,
        nextEndless ? '#C084FC' : '#38BDF8',
        1.18
      );
      const def = LEVELS[st.levelIdx];
      const targetVal = getTier(def.targetTier).value;
      callbacksRef.current.onHudChange({
        phase: 'playing',
        level: st.levelIdx + 1,
        maxLevel: MAX_LEVEL,
        score: 0,
        coinsEarned: 0,
        headline: nextEndless ? '∞ Endless Suika' : def.name,
        progress: 0,
        badge: nextEndless ? '∞ ENDLESS MODE' : `GOAL: ${targetVal} • ${st.dropsLeft} DROPS`,
      });
    };

    const grantSpecialNext = (st: GameState, kind?: SpecialKind) => {
      if (st.nextSlot.special) return;
      const chosen = kind ?? pickSpecialKind();
      st.nextSlot = { tier: st.nextSlot.tier, special: chosen };
      const title =
        chosen === 'rainbow' ? '🌈 RAINBOW NEXT!' : chosen === 'bomb' ? '💣 BOMB NEXT!' : '🧲 MAGNET NEXT!';
      fxRef.current.popup(GAME_W / 2, 198, title, '#FDE047', 1.05);
      audio.playCoin();
    };

    const dropCurrentOrb = (st: GameState, slam = false) => {
      if (st.phase !== 'playing' || st.dropCooldown > 0) return;
      if (!st.endless && st.dropsLeft <= 0) return;
      const def = LEVELS[st.levelIdx];
      const dropPool = st.endless ? [0, 1, 2, 3] : def.dropPool;
      const slot = st.currentSlot;
      const r = getOrbRadius(slot.tier, slot.special);
      const x = clamp(st.aimX, ARENA_LEFT + r + 2, ARENA_RIGHT - r - 2);
      st.orbs.push({
        id: st.nextId++,
        tier: slot.tier,
        special: slot.special,
        x,
        y: DROP_Y,
        vx: slam ? 0 : (Math.random() - 0.5) * 14,
        vy: slam ? 780 : 65,
        r,
        angle: 0,
        angVel: (Math.random() - 0.5) * 1.4,
        frozen: false,
        age: 0,
        popScale: slam ? 1.24 : 1.14,
        sx: slam ? 0.84 : 0.92,
        sy: slam ? 1.22 : 1.12,
        blinkSeed: Math.random() * 10,
        happyTimer: 0,
        bombArmed: false,
        bombFuse: 2.0,
        magnetLife: 4.5,
        dead: false,
      });

      if (!st.endless) st.dropsLeft -= 1;
      st.dropsTaken += 1;
      st.specialCounter += 1;
      st.holdUsedThisDrop = false;
      st.dropCooldown = slam ? 0.24 : 0.34;
      st.currentSlot = st.nextSlot;

      const lLvl = loadoutRef.current?.upgrades['dm-lucky-cube'] ?? 0;
      const spawnSpecial = st.specialCounter >= 10 && !st.currentSlot.special;
      if (spawnSpecial) {
        st.specialCounter = 0;
        st.nextSlot = createQueueSlot(dropPool, lLvl, pickSpecialKind());
      } else {
        st.nextSlot = createQueueSlot(dropPool, lLvl);
      }

      if (slam) {
        audio.playDash();
        fxRef.current.burst(x, DROP_Y + 12, '#38BDF8', 8, 150, 3.5, 120);
      } else {
        audio.playPop(false);
      }
    };

    const triggerShakeBoard = (st: GameState) => {
      if (st.phase !== 'playing' || st.shakeCooldown > 0) return;
      st.shakeCooldown = 7.0;
      fxRef.current.addShake(11);
      audio.playExplosion();
      fxRef.current.popup(GAME_W / 2, 240, '🌪️ BOARD SHAKE!', '#38BDF8', 1.15);
      for (const orb of st.orbs) {
        if (orb.dead) continue;
        orb.vx += (Math.random() - 0.5) * 300;
        orb.vy -= 190 + Math.random() * 150;
        orb.angVel += (Math.random() - 0.5) * 6;
        orb.sx = 1.16;
        orb.sy = 0.86;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      const st = stateRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') st.keys.left = true;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') st.keys.right = true;
      else if (e.code === 'Space' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        audio.unlock();
        dropCurrentOrb(st, true);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        audio.unlock();
        dropCurrentOrb(st, false);
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        audio.unlock();
        swapHoldSlot(st);
      } else if (e.key === 'e' || e.key === 'E') {
        audio.unlock();
        const hammers = loadoutRef.current?.consumables['dm-hammer'] ?? 0;
        if (hammers > 0) {
          st.hammerArmed = !st.hammerArmed;
          audio.playPop(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const st = stateRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') st.keys.left = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') st.keys.right = false;
    };

    let draggingAim = false;
    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      const st = stateRef.current;

      // Hold / Swap slot button
      if (
        pt.x >= HOLD_BTN.x &&
        pt.x <= HOLD_BTN.x + HOLD_BTN.w &&
        pt.y >= HOLD_BTN.y &&
        pt.y <= HOLD_BTN.y + HOLD_BTN.h
      ) {
        swapHoldSlot(st);
        return;
      }

      // Endless Mode toggle button
      if (
        pt.x >= ENDLESS_BTN.x &&
        pt.x <= ENDLESS_BTN.x + ENDLESS_BTN.w &&
        pt.y >= ENDLESS_BTN.y &&
        pt.y <= ENDLESS_BTN.y + ENDLESS_BTN.h
      ) {
        toggleEndless();
        return;
      }

      // Hammer button
      if (
        pt.x >= HAMMER_BTN.x &&
        pt.x <= HAMMER_BTN.x + HAMMER_BTN.w &&
        pt.y >= HAMMER_BTN.y &&
        pt.y <= HAMMER_BTN.y + HAMMER_BTN.h
      ) {
        const hammers = loadoutRef.current?.consumables['dm-hammer'] ?? 0;
        if (hammers <= 0) {
          audio.playGateNegative();
          fxRef.current.popup(GAME_W / 2, 560, 'BUY HAMMERS IN SHOP!', '#FACC15', 0.95);
        } else {
          st.hammerArmed = !st.hammerArmed;
          audio.playPop(true);
        }
        return;
      }

      // Shake button
      if (
        pt.x >= SHAKE_BTN.x &&
        pt.x <= SHAKE_BTN.x + SHAKE_BTN.w &&
        pt.y >= SHAKE_BTN.y &&
        pt.y <= SHAKE_BTN.y + SHAKE_BTN.h
      ) {
        triggerShakeBoard(st);
        return;
      }

      if (st.phase !== 'playing') return;

      // If Hammer armed, tap an orb to smash it
      if (st.hammerArmed) {
        let hitOrb: Orb | null = null;
        let bestD = Infinity;
        for (const o of st.orbs) {
          if (o.dead) continue;
          const d = Math.hypot(pt.x - o.x, pt.y - o.y);
          if (d <= o.r + 12 && d < bestD) {
            bestD = d;
            hitOrb = o;
          }
        }
        if (hitOrb) {
          hitOrb.dead = true;
          st.hammerArmed = false;
          callbacksRef.current.onConsumeItem?.('dm-hammer');
          audio.playExplosion();
          fxRef.current.addShake(11);
          fxRef.current.ring(hitOrb.x, hitOrb.y, '#FACC15', 22);
          fxRef.current.burst(hitOrb.x, hitOrb.y, '#FB923C', 18, 220, 4.5, 200);
          fxRef.current.popup(hitOrb.x, hitOrb.y - 18, '🔨 SMASHED!', '#FDE047', 1.15);
          return;
        }
        st.hammerArmed = false;
        audio.playPop(false);
        return;
      }

      // Tap active Bomb Orb to detonate immediately!
      for (const o of st.orbs) {
        if (o.dead || o.special !== 'bomb') continue;
        if (Math.hypot(pt.x - o.x, pt.y - o.y) <= o.r + 14) {
          detonateBomb(st, o);
          return;
        }
      }

      draggingAim = true;
      const r = getOrbRadius(st.currentSlot.tier, st.currentSlot.special);
      st.aimX = clamp(pt.x, ARENA_LEFT + r + 2, ARENA_RIGHT - r - 2);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pausedRef.current || !draggingAim) return;
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      const st = stateRef.current;
      const r = getOrbRadius(st.currentSlot.tier, st.currentSlot.special);
      st.aimX = clamp(pt.x, ARENA_LEFT + r + 2, ARENA_RIGHT - r - 2);
    };

    const onPointerUp = () => {
      if (!draggingAim) return;
      draggingAim = false;
      if (!pausedRef.current) {
        dropCurrentOrb(stateRef.current);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const triggerWin = (st: GameState) => {
      if (st.phase !== 'playing') return;
      st.phase = 'won';
      const rewardMult = difficultyRewardMult(st.difficulty);
      const baseCoins = 42 + (st.levelIdx + 1) * 14 + st.dropsLeft * 2;
      const totalCoins = Math.round((baseCoins + st.coinsEarned) * rewardMult);
      const finalScore = Math.round((st.score + 500 + st.dropsLeft * 35) * rewardMult);
      st.score = finalScore;
      st.pendingOutcome = { type: 'win', coins: totalCoins, score: finalScore };
      st.endDelay = 0.78;
      audio.playWin();
      fxRef.current.confetti(GAME_W / 2, 260, 48);
      const goalVal = getTier(LEVELS[st.levelIdx].targetTier).value;
      fxRef.current.popup(GAME_W / 2, 240, `🎯 ${goalVal} REACHED!`, '#FDE047', 1.38);
    };

    const triggerLose = (st: GameState, reason: string) => {
      if (st.phase !== 'playing') return;
      st.phase = 'lost';
      st.pendingOutcome = { type: 'lose', reason };
      st.endDelay = 0.65;
      audio.playLose();
      fxRef.current.addShake(15);
    };

    const performMerge = (
      st: GameState,
      def: LevelDef,
      a: Orb,
      b: Orb,
      newTier: number,
      isRainbow: boolean
    ): boolean => {
      a.dead = true;
      b.dead = true;
      const nt = getTier(newTier);
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      st.orbs.push({
        id: st.nextId++,
        tier: newTier,
        x: clamp(mx, ARENA_LEFT + nt.r, ARENA_RIGHT - nt.r),
        y: Math.min(ARENA_BOTTOM - nt.r, my),
        vx: (a.vx + b.vx) * 0.32,
        vy: Math.min(-125, (a.vy + b.vy) * 0.32 - 80),
        r: nt.r,
        angle: 0,
        angVel: (Math.random() - 0.5) * 2.2,
        frozen: false,
        age: 0.45,
        popScale: 1.46,
        sx: 1.28,
        sy: 0.78,
        blinkSeed: Math.random() * 10,
        happyTimer: 1.25,
        bombArmed: false,
        bombFuse: 2.0,
        magnetLife: 4.5,
        dead: false,
      });

      st.mergesCount += 1;
      st.chainCount += 1;
      st.chainResetTimer = 1.35;
      st.peakChain = Math.max(st.peakChain, st.chainCount);
      const comboMult = Math.min(8, st.chainCount);

      if (st.feverTimer <= 0) {
        st.fever = Math.min(100, st.fever + 17 + comboMult * 9);
        if (st.fever >= 100) {
          st.feverTimer = 6.5;
          audio.playJackpot();
          fxRef.current.popup(GAME_W / 2, 214, '🔥 HYPER FEVER! 2× SCORE & THAW!', '#FACC15', 1.22);
          grantSpecialNext(st, Math.random() < 0.5 ? 'rainbow' : 'bomb');
        }
      }

      if (st.chainCount === 4) {
        grantSpecialNext(st, 'magnet');
      }

      const comboAmpLvl = loadoutRef.current?.upgrades['dm-combo-amp'] ?? 0;
      const feverMult = st.feverTimer > 0 ? 2 : 1;
      const scoreGain = Math.round(
        nt.value * comboMult * (1 + comboAmpLvl * 0.2) * feverMult
      );
      st.score += scoreGain;
      st.coinsEarned += Math.max(1, Math.floor(newTier * 0.65)) * feverMult;
      st.highestTier = Math.max(st.highestTier, newTier);

      // Shockwave cracks nearby Ice Crates & nudges neighbors
      const crackRadius = (nt.r + 52 + comboAmpLvl * 26) * (st.feverTimer > 0 ? 1.65 : 1);
      for (const other of st.orbs) {
        if (other.dead) continue;
        const odx = other.x - mx;
        const ody = other.y - my;
        const od = Math.hypot(odx, ody) || 1;
        if (od < crackRadius + other.r) {
          if (other.frozen) {
            other.frozen = false;
            other.popScale = 1.32;
            other.happyTimer = 0.9;
            fxRef.current.burst(other.x, other.y, '#BAE6FD', 12, 185, 4, 150, 'square');
            fxRef.current.popup(other.x, other.y - 16, '❄️ THAWED!', '#7DD3FC', 0.95);
          }
          const push = (1 - od / (crackRadius + other.r)) * 185;
          other.vx += (odx / od) * push;
          other.vy += (ody / od) * push - 50;
          other.happyTimer = Math.max(other.happyTimer, 0.45);
        }
      }

      // Escalating harmonic chime per chain step!
      const chimeTier = Math.min(11, Math.max(1, newTier + Math.min(4, st.chainCount - 1)));
      audio.playMerge(chimeTier);
      if (st.chainCount >= 2) {
        audio.playPop(true);
      }

      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      const col = isRainbow
        ? '#FDE047'
        : trailSkin.colors[newTier % trailSkin.colors.length] ?? trailSkin.primary;
      fxRef.current.addShake(Math.min(14, 3 + newTier * 0.85 + (comboMult >= 3 ? 2 : 0)));
      fxRef.current.ring(mx, my, col, nt.r * 0.82);
      fxRef.current.burst(mx, my, nt.mid, 12 + newTier, 210, 4.2, 165);
      if (isRainbow) {
        fxRef.current.burst(mx, my, '#F472B6', 8, 220, 4, 130, 'square');
        fxRef.current.burst(mx, my, '#38BDF8', 8, 220, 4, 130, 'square');
        fxRef.current.burst(mx, my, '#4ADE80', 8, 220, 4, 130, 'square');
      } else {
        fxRef.current.burst(mx, my, col, 6, 175, 3.5, 130, 'square');
      }

      fxRef.current.popup(
        mx,
        my - 14,
        isRainbow
          ? `🌈 ${nt.value}!`
          : comboMult >= 2
            ? `${nt.value}! ×${comboMult}`
            : `${nt.value}!`,
        isRainbow ? '#F9A8D4' : comboMult >= 3 ? '#FDE047' : '#FFFFFF',
        comboMult >= 2 ? 1.2 + Math.min(0.28, comboMult * 0.04) : 1.0
      );

      if (!st.endless && newTier >= def.targetTier) {
        triggerWin(st);
        return true;
      }
      return false;
    };

    const step = (dt: number) => {
      const st = stateRef.current;
      const def = LEVELS[st.levelIdx];
      st.time += dt;
      fxRef.current.update(dt);

      if (st.dropCooldown > 0) st.dropCooldown = Math.max(0, st.dropCooldown - dt);
      if (st.shakeCooldown > 0) st.shakeCooldown = Math.max(0, st.shakeCooldown - dt);
      if (st.feverTimer > 0) {
        st.feverTimer = Math.max(0, st.feverTimer - dt);
        if (st.feverTimer === 0) st.fever = 0;
      }
      if (st.chainResetTimer > 0) {
        st.chainResetTimer = Math.max(0, st.chainResetTimer - dt);
        if (st.chainResetTimer === 0) st.chainCount = 0;
      }

      if (st.keys.left) st.aimX -= 270 * dt;
      if (st.keys.right) st.aimX += 270 * dt;
      const curR = getOrbRadius(st.currentSlot.tier, st.currentSlot.special);
      st.aimX = clamp(st.aimX, ARENA_LEFT + curR + 2, ARENA_RIGHT - curR - 2);

      if (st.pendingOutcome && !st.outcomeSent) {
        st.endDelay -= dt;
        if (st.endDelay <= 0) {
          st.outcomeSent = true;
          const out = st.pendingOutcome;
          st.pendingOutcome = null;
          if (out.type === 'win') callbacksRef.current.onWin(out.coins, out.score);
          else callbacksRef.current.onLose(out.reason);
        }
        return;
      }

      if (st.phase !== 'playing') return;

      // Special orb timers & Magnet attraction pass
      for (const o of st.orbs) {
        if (o.dead) continue;
        if (o.happyTimer > 0) o.happyTimer = Math.max(0, o.happyTimer - dt);

        if (o.special === 'bomb' && o.bombArmed) {
          o.bombFuse -= dt;
          if (o.bombFuse <= 0) {
            detonateBomb(st, o);
          }
        } else if (o.special === 'magnet') {
          o.magnetLife -= dt;
          const pullR = 175;
          // Gently pull same-tier orbs together near the magnet!
          const nearby = st.orbs.filter(
            (cand) =>
              !cand.dead &&
              !cand.special &&
              !cand.frozen &&
              cand.id !== o.id &&
              Math.hypot(cand.x - o.x, cand.y - o.y) < pullR
          );
          for (let i = 0; i < nearby.length; i++) {
            const a = nearby[i];
            for (let j = i + 1; j < nearby.length; j++) {
              const b = nearby[j];
              if (a.tier !== b.tier) continue;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const d = Math.hypot(dx, dy) || 1;
              if (d < 220) {
                const force = 320 * dt;
                a.vx += (dx / d) * force;
                a.vy += (dy / d) * force;
                b.vx -= (dx / d) * force;
                b.vy -= (dy / d) * force;
              }
            }
          }
          if (o.magnetLife <= 0) {
            o.dead = true;
            fxRef.current.ring(o.x, o.y, '#38BDF8', 42);
            fxRef.current.burst(o.x, o.y, '#38BDF8', 12, 160, 3.5, 110);
          }
        }
      }

      const subDt = dt / SUBSTEPS;

      for (let s = 0; s < SUBSTEPS; s++) {
        // 1. Integrate orbs & static/spinning obstacles
        for (const o of st.orbs) {
          if (o.dead) continue;
          o.age += subDt;
          if (o.popScale > 1) o.popScale = Math.max(1, o.popScale - subDt * 3.8);
          // Smooth spring recovery for squash & stretch
          o.sx += (1 - o.sx) * Math.min(1, subDt * 16);
          o.sy += (1 - o.sy) * Math.min(1, subDt * 16);

          o.vy += GRAVITY * subDt;
          o.vx *= Math.pow(0.986, subDt * 60);
          o.x += o.vx * subDt;
          o.y += o.vy * subDt;
          o.angle += o.angVel * subDt;
          o.angVel *= Math.pow(0.97, subDt * 60);

          // Arena walls
          if (o.x - o.r < ARENA_LEFT) {
            o.x = ARENA_LEFT + o.r;
            if (Math.abs(o.vx) > 90) {
              o.sx = 0.85;
              o.sy = 1.15;
            }
            o.vx = Math.abs(o.vx) * 0.28;
            o.angVel += o.vy * 0.002;
          } else if (o.x + o.r > ARENA_RIGHT) {
            o.x = ARENA_RIGHT - o.r;
            if (Math.abs(o.vx) > 90) {
              o.sx = 0.85;
              o.sy = 1.15;
            }
            o.vx = -Math.abs(o.vx) * 0.28;
            o.angVel -= o.vy * 0.002;
          }
          if (o.y + o.r > ARENA_BOTTOM) {
            o.y = ARENA_BOTTOM - o.r;
            if (o.vy > 140) {
              o.sx = 1.2;
              o.sy = 0.82;
              if (o.special === 'bomb' && !o.bombArmed) o.bombArmed = true;
            }
            if (o.vy > 0) o.vy *= -0.18;
            o.vx *= 0.94;
            o.angVel = o.vx / Math.max(12, o.r);
          }

          if (!st.endless) {
            // Round bumpers
            for (const bmp of def.bumpers) {
              const dx = o.x - bmp.x;
              const dy = o.y - bmp.y;
              const minD = o.r + bmp.r;
              const dSq = dx * dx + dy * dy;
              if (dSq < minD * minD) {
                const d = Math.sqrt(dSq) || 0.001;
                const nx = dx / d;
                const ny = dy / d;
                o.x += nx * (minD - d);
                o.y += ny * (minD - d);
                const vn = o.vx * nx + o.vy * ny;
                if (vn < 0) {
                  o.vx -= 1.48 * vn * nx;
                  o.vy -= 1.48 * vn * ny;
                  o.sx = 1.18;
                  o.sy = 0.84;
                  if (o.special === 'bomb' && !o.bombArmed) o.bombArmed = true;
                }
              }
            }

            // Steel funnel shelves
            if (def.shelves) {
              for (const sh of def.shelves) {
                const hit = resolveCapsuleCollision(
                  o,
                  sh.x1,
                  sh.y1,
                  sh.x2,
                  sh.y2,
                  (sh.thickness ?? 8) * 0.5
                );
                if (hit && o.special === 'bomb' && !o.bombArmed) o.bombArmed = true;
              }
            }

            // Rotating spinner bumpers
            if (def.spinners) {
              for (const sp of def.spinners) {
                const ep = getSpinnerEndpoints(sp, st.time);
                const hit = resolveCapsuleCollision(
                  o,
                  ep.x1,
                  ep.y1,
                  ep.x2,
                  ep.y2,
                  ep.thick * 0.5,
                  { cx: sp.x, cy: sp.y, omega: sp.speed }
                );
                if (hit && o.special === 'bomb' && !o.bombArmed) o.bombArmed = true;
              }
            }
          }
        }

        // 2. Orb vs Orb collision & MERGE!
        const n = st.orbs.length;
        for (let i = 0; i < n; i++) {
          const a = st.orbs[i];
          if (a.dead) continue;
          for (let j = i + 1; j < n; j++) {
            const b = st.orbs[j];
            if (b.dead) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minD = a.r + b.r;
            const dSq = dx * dx + dy * dy;
            if (dSq >= minD * minD) continue;

            // Arm bombs on first orb impact
            if (a.special === 'bomb' && !a.bombArmed) a.bombArmed = true;
            if (b.special === 'bomb' && !b.bombArmed) b.bombArmed = true;

            // RAINBOW WILD ORB: merges with ANY regular orb, upgrading it +1 tier!
            const aRainbow = a.special === 'rainbow';
            const bRainbow = b.special === 'rainbow';
            if ((aRainbow && !b.special) || (bRainbow && !a.special)) {
              const target = aRainbow ? b : a;
              const wild = aRainbow ? a : b;
              if (target.tier < TIERS.length - 1) {
                const won = performMerge(st, def, wild, target, target.tier + 1, true);
                if (won) return;
                break;
              }
            }

            // Standard identical-tier merge
            if (
              !a.special &&
              !b.special &&
              a.tier === b.tier &&
              !a.frozen &&
              !b.frozen &&
              a.tier < TIERS.length - 1
            ) {
              const won = performMerge(st, def, a, b, a.tier + 1, false);
              if (won) return;
              break;
            }

            // Physical push apart
            const d = Math.sqrt(dSq) || 0.001;
            const nx = dx / d;
            const ny = dy / d;
            const pen = minD - d;
            const ma = a.r * a.r;
            const mb = b.r * b.r;
            const inv = 1 / (ma + mb);
            a.x -= nx * pen * (mb * inv);
            a.y -= ny * pen * (mb * inv);
            b.x += nx * pen * (ma * inv);
            b.y += ny * pen * (ma * inv);

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const jImp = -(1 + 0.16) * vn * inv;
              a.vx -= jImp * mb * nx;
              a.vy -= jImp * mb * ny;
              b.vx += jImp * ma * nx;
              b.vy += jImp * ma * ny;

              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              a.angVel += vt * 0.0015;
              b.angVel -= vt * 0.0015;

              if (Math.abs(vn) > 155) {
                a.sx = 1.13;
                a.sy = 0.89;
                b.sx = 1.13;
                b.sy = 0.89;
              }
            }
          }
        }
      }

      st.orbs = st.orbs.filter((o) => !o.dead);

      // Overflow danger line check
      let anyOverflow = false;
      for (const o of st.orbs) {
        if (o.age > 1.0 && o.y - o.r < DANGER_Y) {
          anyOverflow = true;
          break;
        }
      }
      if (anyOverflow) {
        st.dangerTimer += dt;
        if (st.dangerTimer >= st.dangerLimit) {
          triggerLose(st, 'Orbs overflowed past the danger line!');
          return;
        }
      } else {
        st.dangerTimer = Math.max(0, st.dangerTimer - dt * 2.2);
      }

      // Out of drops check in Stage mode
      if (!st.endless && st.dropsLeft <= 0 && st.dropCooldown <= 0 && st.chainResetTimer <= 0) {
        const allSettled = st.orbs.every((o) => o.age > 1.15 && Math.hypot(o.vx, o.vy) < 42);
        if (allSettled) {
          const targetVal = getTier(def.targetTier).value;
          triggerLose(st, `Out of drops before reaching ${targetVal}!`);
          return;
        }
      }

      // Sync HUD
      if (st.time - st.lastHudAt > 0.1) {
        st.lastHudAt = st.time;
        const targetVal = getTier(def.targetTier).value;
        const bestVal = getTier(st.highestTier).value;
        const prog = st.endless
          ? clamp(st.highestTier / (TIERS.length - 1), 0, 1)
          : clamp(st.highestTier / Math.max(1, def.targetTier), 0, 1);
        callbacksRef.current.onHudChange({
          phase: st.phase,
          level: st.levelIdx + 1,
          maxLevel: MAX_LEVEL,
          score: st.score,
          coinsEarned: st.coinsEarned,
          headline: st.endless
            ? `∞ Endless • BEST ${bestVal}`
            : `${def.name} • BEST ${bestVal}/${targetVal}`,
          progress: prog,
          badge: st.endless
            ? `∞ • ${st.mergesCount} MERGES`
            : `GOAL: ${targetVal} • ${st.dropsLeft} DROPS`,
        });
      }
    };

    const drawCuteFace = (
      ctx: CanvasRenderingContext2D,
      r: number,
      tier: TierStyle,
      time: number,
      blinkSeed: number,
      happy: boolean,
      nervous: boolean,
      isSpecial?: SpecialKind
    ) => {
      // Eye blink cycle (~3.4s)
      const blinkCycle = (time + blinkSeed) % 3.6;
      const isBlinking = !happy && !nervous && blinkCycle > 3.44;
      const eyeY = -r * 0.14;
      const eyeX = r * 0.34;
      const eyeR = Math.max(2.2, r * 0.115);

      ctx.save();
      // Rosy cheeks
      ctx.fillStyle = isSpecial === 'bomb' ? 'rgba(248,113,113,0.4)' : `${tier.cheek}99`;
      ctx.beginPath();
      ctx.ellipse(-r * 0.44, r * 0.04, r * 0.14, r * 0.08, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.44, r * 0.04, r * 0.14, r * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();

      const inkColor = isSpecial === 'bomb' ? '#FFFFFF' : '#1E1B4B';
      ctx.strokeStyle = inkColor;
      ctx.fillStyle = inkColor;
      ctx.lineWidth = Math.max(1.6, r * 0.075);
      ctx.lineCap = 'round';

      if (happy) {
        // Cheerful ^ ^ eyes
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(dir * eyeX, eyeY + eyeR * 0.3, eyeR * 1.05, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
        // Happy open smile
        ctx.beginPath();
        ctx.arc(0, eyeY + r * 0.09, r * 0.18, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
      } else if (isBlinking) {
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(dir * eyeX - eyeR, eyeY);
          ctx.lineTo(dir * eyeX + eyeR, eyeY);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, eyeY + r * 0.11, r * 0.11, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else if (nervous) {
        // Worried wide eyes
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(dir * eyeX, eyeY, eyeR * 1.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(dir * eyeX - eyeR * 0.3, eyeY - eyeR * 0.3, eyeR * 0.38, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = inkColor;
        }
        // Wavy nervous mouth
        ctx.beginPath();
        ctx.moveTo(-r * 0.16, eyeY + r * 0.22);
        ctx.quadraticCurveTo(-r * 0.08, eyeY + r * 0.15, 0, eyeY + r * 0.22);
        ctx.quadraticCurveTo(r * 0.08, eyeY + r * 0.29, r * 0.16, eyeY + r * 0.22);
        ctx.stroke();

        // Sweat drop
        const dropOffset = ((time * 18) % 6);
        ctx.fillStyle = '#7DD3FC';
        ctx.beginPath();
        ctx.moveTo(r * 0.56, -r * 0.44 + dropOffset);
        ctx.quadraticCurveTo(r * 0.68, -r * 0.2 + dropOffset, r * 0.56, -r * 0.16 + dropOffset);
        ctx.quadraticCurveTo(r * 0.44, -r * 0.2 + dropOffset, r * 0.56, -r * 0.44 + dropOffset);
        ctx.fill();
      } else {
        // Glossy kawaii eyes
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(dir * eyeX, eyeY, eyeR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(dir * eyeX - eyeR * 0.28, eyeY - eyeR * 0.32, eyeR * 0.38, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = inkColor;
        }
        // Sweet small smile
        ctx.beginPath();
        ctx.arc(0, eyeY + r * 0.09, r * 0.13, 0.18 * Math.PI, 0.82 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawOrb = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      tierIdx: number,
      scaleX: number,
      scaleY: number,
      frozen: boolean,
      time: number,
      opts?: {
        special?: SpecialKind;
        angle?: number;
        blinkSeed?: number;
        happy?: boolean;
        nervous?: boolean;
        bombArmed?: boolean;
        bombFuse?: number;
        mini?: boolean;
      }
    ) => {
      const t = getTier(tierIdx);
      const special = opts?.special;
      const baseR = getOrbRadius(tierIdx, special);
      const r = baseR;

      ctx.save();
      ctx.translate(x, y);

      // Glowing aura rings on high-tier orbs (256+) and specials!
      if (!opts?.mini && (special || tierIdx >= 7)) {
        const pulse = 0.88 + Math.sin(time * 5 + (opts?.blinkSeed ?? 0)) * 0.12;
        const auraColor =
          special === 'rainbow'
            ? `hsl(${(time * 160) % 360}, 95%, 65%)`
            : special === 'bomb'
              ? opts?.bombArmed
                ? '#F43F5E'
                : '#FB923C'
              : special === 'magnet'
                ? '#38BDF8'
                : t.glow;

        ctx.save();
        ctx.globalAlpha = (special ? 0.42 : 0.28 + (tierIdx - 7) * 0.08) * pulse;
        ctx.strokeStyle = auraColor;
        ctx.lineWidth = tierIdx >= 9 ? 4 : 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.14 + (1 - pulse) * 0.5), 0, Math.PI * 2);
        ctx.stroke();

        // Orbiting sparkles for 1024 / 2048 / Rainbow
        if (tierIdx >= 9 || special === 'rainbow') {
          const sparkCount = tierIdx >= 10 ? 4 : 3;
          ctx.fillStyle = '#FFFFFF';
          for (let i = 0; i < sparkCount; i++) {
            const a = time * 2.2 + (i * Math.PI * 2) / sparkCount;
            const sr = r * 1.18;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * sr, Math.sin(a) * sr, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Magnet expanding pull ring when active in arena
      if (special === 'magnet' && !opts?.mini) {
        ctx.save();
        const wave = (time * 1.15) % 1;
        ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - wave) * 0.55})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r + wave * 65, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.scale(scaleX, scaleY);
      if (opts?.angle) ctx.rotate(opts.angle);

      // Orb body gradient
      if (special === 'rainbow') {
        const hue = (time * 110) % 360;
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.08, 0, 0, r);
        g.addColorStop(0, `hsl(${hue}, 100%, 88%)`);
        g.addColorStop(0.45, `hsl(${(hue + 95) % 360}, 95%, 64%)`);
        g.addColorStop(1, `hsl(${(hue + 210) % 360}, 85%, 48%)`);
        ctx.fillStyle = g;
      } else if (special === 'bomb') {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#64748B');
        g.addColorStop(0.5, '#1E293B');
        g.addColorStop(1, '#020617');
        ctx.fillStyle = g;
      } else if (special === 'magnet') {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#93C5FD');
        g.addColorStop(0.5, '#2563EB');
        g.addColorStop(1, '#1E3A8A');
        ctx.fillStyle = g;
      } else {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.34, r * 0.08, 0, 0, r);
        g.addColorStop(0, t.top);
        g.addColorStop(0.55, t.mid);
        g.addColorStop(1, t.bot);
        ctx.fillStyle = g;
      }

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner bottom rim bounce light
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
      ctx.restore();

      // Ultra-glossy glass highlight + secondary dot
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.24, -r * 0.44, r * 0.42, r * 0.2, -0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath();
      ctx.arc(r * 0.28, -r * 0.48, r * 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Outer rim stroke
      ctx.strokeStyle = frozen
        ? '#BAE6FD'
        : special === 'bomb' && opts?.bombArmed
          ? '#F43F5E'
          : special === 'rainbow'
            ? '#FFFFFF'
            : 'rgba(15,23,42,0.45)';
      ctx.lineWidth = frozen ? 3.5 : special ? 3 : 2.3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Bomb fuse spark & countdown arc
      if (special === 'bomb') {
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -r + 2);
        ctx.quadraticCurveTo(6, -r - 8, 12, -r - 6);
        ctx.stroke();
        const sparkR = 4 + Math.sin(time * 28) * 1.5;
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(12, -r - 6, sparkR, 0, Math.PI * 2);
        ctx.fill();

        if (opts?.bombArmed && !opts.mini) {
          const frac = clamp((opts.bombFuse ?? 0) / 2.0, 0, 1);
          ctx.strokeStyle = frac < 0.35 ? '#F43F5E' : '#FDE047';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.stroke();
        }
      }

      // Ice crate overlay
      if (frozen) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.36)';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        drawOutlinedText(ctx, '❄️', 0, -r * 0.45, Math.max(11, r * 0.38), '#E0F2FE', '#0369A1', 2);
      }

      // Keep face upright even if orb rolls
      if (opts?.angle) ctx.rotate(-opts.angle);

      if (!opts?.mini && !frozen) {
        drawCuteFace(
          ctx,
          r,
          t,
          time,
          opts?.blinkSeed ?? 0,
          Boolean(opts?.happy),
          Boolean(opts?.nervous),
          special
        );
      }

      // Label / number
      if (special) {
        const icon = special === 'rainbow' ? '🌈' : special === 'bomb' ? '💣' : '🧲';
        drawOutlinedText(
          ctx,
          icon,
          0,
          opts?.mini ? 1 : r * 0.34,
          Math.round(opts?.mini ? r * 0.92 : r * 0.56),
          '#FFFFFF',
          'rgba(15,23,42,0.75)',
          2.5
        );
      } else {
        const fontSize = t.value >= 1024 ? r * 0.44 : t.value >= 128 ? r * 0.5 : r * 0.6;
        const labelY = opts?.mini ? 1 : frozen ? 5 : r * 0.38;
        drawOutlinedText(
          ctx,
          String(t.value),
          0,
          labelY,
          Math.round(opts?.mini ? fontSize * 1.25 : fontSize),
          t.text,
          'rgba(15,23,42,0.68)',
          opts?.mini ? 2 : 2.8
        );
      }

      ctx.restore();
    };

    const render = () => {
      const ctx = setupHiDpiCanvas(canvas, GAME_W, GAME_H);
      if (!ctx) return;
      const st = stateRef.current;
      const def = LEVELS[st.levelIdx];
      const skin = loadoutRef.current?.unitSkin ?? getUnitSkin();
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();

      ctx.save();
      fxRef.current.applyShake(ctx);

      // Rich twilight arcade backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, '#0F172A');
      bg.addColorStop(0.55, '#1E1B4B');
      bg.addColorStop(1, '#090E1F');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, GAME_W, GAME_H);

      // Subtle starlight speckles
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      for (let i = 0; i < 20; i++) {
        const sx = (i * 73) % GAME_W;
        const sy = 40 + ((i * 97) % (GAME_H - 90));
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 2) + 0.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // === TOP HUD (Strictly below y = 38px) ===
      // 1. HOLD / SWAP Slot
      drawGlossyPill(
        ctx,
        HOLD_BTN.x,
        HOLD_BTN.y,
        HOLD_BTN.w,
        HOLD_BTN.h,
        14,
        st.holdUsedThisDrop ? '#1E293B' : '#334155',
        '#0F172A',
        st.holdUsedThisDrop ? 'rgba(148,163,184,0.22)' : '#38BDF8'
      );
      drawOutlinedText(ctx, 'HOLD', HOLD_BTN.x + 25, HOLD_BTN.y + 15, 9.5, '#94A3B8', '#0F172A', 2);
      drawOutlinedText(ctx, '[C]', HOLD_BTN.x + 25, HOLD_BTN.y + 28, 8.5, '#38BDF8', '#0F172A', 2);
      if (st.holdSlot) {
        const hR = getOrbRadius(st.holdSlot.tier, st.holdSlot.special);
        const hScale = Math.min(0.62, 13 / hR);
        drawOrb(ctx, HOLD_BTN.x + 64, HOLD_BTN.y + 20, st.holdSlot.tier, hScale, hScale, false, st.time, {
          special: st.holdSlot.special,
          mini: true,
        });
      } else {
        drawOutlinedText(ctx, '—', HOLD_BTN.x + 64, HOLD_BTN.y + 21, 13, '#475569', '#0F172A', 2);
      }

      // 2. GOAL / SCORE Pill
      const targetStyle = getTier(def.targetTier);
      drawGlossyPill(ctx, 104, 44, 132, 40, 14, '#1E293B', '#0F172A', 'rgba(255,255,255,0.22)');
      if (st.endless) {
        drawOutlinedText(ctx, `∞ ${st.score}`, 170, 64, 14, '#E879F9', '#0F172A', 3);
      } else {
        drawOutlinedText(ctx, `🎯 ${targetStyle.value}`, 170, 64, 15, '#FDE047', '#0F172A', 3);
      }

      // 3. NEXT Orb Preview Pill
      drawGlossyPill(ctx, 242, 44, 84, 40, 14, '#1E293B', '#0F172A', 'rgba(255,255,255,0.22)');
      drawOutlinedText(ctx, 'NEXT', 268, 64, 10, '#94A3B8', '#0F172A', 2.5);
      const nR = getOrbRadius(st.nextSlot.tier, st.nextSlot.special);
      const nScale = Math.min(0.62, 13 / nR);
      drawOrb(ctx, 304, 64, st.nextSlot.tier, nScale, nScale, false, st.time, {
        special: st.nextSlot.special,
        mini: true,
      });

      // 4. DROPS Counter Pill
      drawGlossyPill(ctx, 332, 44, 76, 40, 14, '#1E293B', '#0F172A', 'rgba(255,255,255,0.22)');
      drawOutlinedText(
        ctx,
        st.endless ? '∞' : `📦 ${st.dropsLeft}`,
        370,
        64,
        st.endless ? 17 : 13.5,
        st.endless ? '#C084FC' : st.dropsLeft <= 6 ? '#FB7185' : '#38BDF8',
        '#0F172A',
        3
      );

      // Arena Glass Container
      const arenaBg = ctx.createLinearGradient(0, ARENA_TOP, 0, ARENA_BOTTOM);
      arenaBg.addColorStop(0, 'rgba(15, 23, 42, 0.78)');
      arenaBg.addColorStop(1, 'rgba(9, 14, 31, 0.92)');
      ctx.fillStyle = arenaBg;
      roundRectPath(
        ctx,
        ARENA_LEFT,
        ARENA_TOP,
        ARENA_RIGHT - ARENA_LEFT,
        ARENA_BOTTOM - ARENA_TOP,
        18
      );
      ctx.fill();
      ctx.strokeStyle =
        st.dangerTimer > 0
          ? '#F43F5E'
          : st.feverTimer > 0
            ? '#FACC15'
            : skin.glow;
      ctx.lineWidth = st.feverTimer > 0 ? 4.5 : 3;
      ctx.stroke();

      // Hyper Fever Bar inside top rim
      const fPct = st.feverTimer > 0 ? st.feverTimer / 6.5 : st.fever / 100;
      if (fPct > 0.01) {
        const barW = ARENA_RIGHT - ARENA_LEFT - 24;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        roundRectPath(ctx, ARENA_LEFT + 12, ARENA_TOP + 6, barW, 8, 4);
        ctx.fill();
        const fg = ctx.createLinearGradient(ARENA_LEFT + 12, 0, ARENA_RIGHT - 12, 0);
        fg.addColorStop(0, '#F97316');
        fg.addColorStop(1, '#FDE047');
        ctx.fillStyle = fg;
        roundRectPath(ctx, ARENA_LEFT + 12, ARENA_TOP + 6, Math.max(6, barW * fPct), 8, 4);
        ctx.fill();
        if (st.feverTimer > 0) {
          drawOutlinedText(
            ctx,
            `🔥 HYPER FEVER 2× (${st.feverTimer.toFixed(1)}s)`,
            GAME_W / 2,
            ARENA_TOP + 24,
            11.5,
            '#FDE047',
            '#451A03',
            3
          );
        }
      }

      // Danger Overflow Laser Line
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle =
        st.dangerTimer > 0
          ? `rgba(244, 63, 94, ${0.65 + Math.sin(st.time * 18) * 0.35})`
          : 'rgba(248, 113, 113, 0.35)';
      ctx.lineWidth = st.dangerTimer > 0 ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(ARENA_LEFT + 6, DANGER_Y);
      ctx.lineTo(ARENA_RIGHT - 6, DANGER_Y);
      ctx.stroke();
      ctx.restore();

      if (st.dangerTimer > 0) {
        const left = Math.max(0, st.dangerLimit - st.dangerTimer);
        drawOutlinedText(
          ctx,
          `⚠️ OVERFLOW ${left.toFixed(1)}s!`,
          GAME_W / 2,
          DANGER_Y - 12,
          13,
          '#FB7185',
          '#0F172A',
          3
        );
      }

      // Dotted Aim Guideline + Exact Landing Shadow Circle!
      if (st.phase === 'playing' && (st.endless || st.dropsLeft > 0) && !st.hammerArmed) {
        const landY = predictLandingY(st, def);
        const curOrbR = getOrbRadius(st.currentSlot.tier, st.currentSlot.special);
        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = `${trailSkin.primary}99`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(st.aimX, DROP_Y + curOrbR * 0.6);
        ctx.lineTo(st.aimX, landY - curOrbR * 0.2);
        ctx.stroke();
        ctx.setLineDash([4, 4]);
        ctx.fillStyle = `${trailSkin.primary}20`;
        ctx.strokeStyle = `${trailSkin.primary}88`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(st.aimX, landY, curOrbR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (st.dropCooldown <= 0) {
          drawOrb(
            ctx,
            st.aimX,
            DROP_Y,
            st.currentSlot.tier,
            1,
            1,
            false,
            st.time,
            { special: st.currentSlot.special, blinkSeed: 0.4 }
          );
        }
      }

      // Obstacles (hidden in Endless mode for classic pure Suika flow)
      if (!st.endless) {
        // Steel Funnel Shelves
        if (def.shelves) {
          for (const sh of def.shelves) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = (sh.thickness ?? 8) + 5;
            ctx.beginPath();
            ctx.moveTo(sh.x1, sh.y1);
            ctx.lineTo(sh.x2, sh.y2);
            ctx.stroke();

            ctx.strokeStyle = '#94A3B8';
            ctx.lineWidth = sh.thickness ?? 8;
            ctx.stroke();

            ctx.strokeStyle = '#E2E8F0';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
        }

        // Rotating Spinner Bumpers
        if (def.spinners) {
          for (const sp of def.spinners) {
            const ep = getSpinnerEndpoints(sp, st.time);
            ctx.save();
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = ep.thick + 6;
            ctx.beginPath();
            ctx.moveTo(ep.x1, ep.y1);
            ctx.lineTo(ep.x2, ep.y2);
            ctx.stroke();

            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = ep.thick;
            ctx.stroke();

            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            // Center pivot hub
            ctx.fillStyle = '#E2E8F0';
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
        }

        // Round Steel Bumpers
        for (const bmp of def.bumpers) {
          const bgGrad = ctx.createRadialGradient(bmp.x - 4, bmp.y - 4, 2, bmp.x, bmp.y, bmp.r);
          bgGrad.addColorStop(0, '#F1F5F9');
          bgGrad.addColorStop(1, '#475569');
          ctx.fillStyle = bgGrad;
          ctx.beginPath();
          ctx.arc(bmp.x, bmp.y, bmp.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }

      // Draw all active orbs
      for (const o of st.orbs) {
        const nervous = o.age > 0.65 && o.y - o.r < DANGER_Y + 28;
        drawOrb(
          ctx,
          o.x,
          o.y,
          o.tier,
          o.popScale * o.sx,
          o.popScale * o.sy,
          o.frozen,
          st.time,
          {
            special: o.special,
            angle: o.angle,
            blinkSeed: o.blinkSeed,
            happy: o.happyTimer > 0,
            nervous,
            bombArmed: o.bombArmed,
            bombFuse: o.bombFuse,
          }
        );
      }

      // Live Chain Combo Badge inside Arena!
      if (st.chainCount >= 2 && st.chainResetTimer > 0) {
        const mult = Math.min(8, st.chainCount);
        const pulse = 1 + Math.sin(st.time * 18) * 0.08;
        ctx.save();
        ctx.translate(ARENA_RIGHT - 56, ARENA_TOP + 42);
        ctx.scale(pulse, pulse);
        drawOutlinedText(ctx, `×${mult}`, 0, 0, 26, '#FDE047', '#451A03', 4);
        drawOutlinedText(ctx, 'CHAIN!', 0, 18, 10, '#FFFFFF', '#0F172A', 2.5);
        ctx.restore();
      }

      // Hammer armed banner
      if (st.hammerArmed) {
        drawGlossyPill(ctx, 74, 148, 272, 32, 16, '#F59E0B', '#B45309', '#FEF08A');
        drawOutlinedText(ctx, '🔨 TAP ANY ORB TO SMASH!', GAME_W / 2, 164, 12.5, '#FFFFFF', '#451A03', 3);
      }

      // === BOTTOM DOCK: HAMMER • ENDLESS • SHAKE ===
      const hammers = loadoutRef.current?.consumables['dm-hammer'] ?? 0;
      drawGlossyPill(
        ctx,
        HAMMER_BTN.x,
        HAMMER_BTN.y,
        HAMMER_BTN.w,
        HAMMER_BTN.h,
        14,
        st.hammerArmed ? '#FACC15' : hammers > 0 ? '#EC4899' : '#334155',
        st.hammerArmed ? '#CA8A04' : hammers > 0 ? '#BE185D' : '#1E293B',
        st.hammerArmed ? '#FFFFFF' : 'rgba(255,255,255,0.28)'
      );
      drawOutlinedText(
        ctx,
        st.hammerArmed ? 'CANCEL' : `🔨 (${hammers})`,
        HAMMER_BTN.x + HAMMER_BTN.w / 2,
        HAMMER_BTN.y + HAMMER_BTN.h / 2,
        13,
        '#FFFFFF',
        '#0F172A',
        3
      );

      drawGlossyPill(
        ctx,
        ENDLESS_BTN.x,
        ENDLESS_BTN.y,
        ENDLESS_BTN.w,
        ENDLESS_BTN.h,
        14,
        st.endless ? '#A855F7' : '#334155',
        st.endless ? '#6B21A8' : '#1E293B',
        st.endless ? '#F5D0FE' : 'rgba(255,255,255,0.22)'
      );
      drawOutlinedText(
        ctx,
        st.endless ? '∞ ON' : '∞ ENDLESS',
        ENDLESS_BTN.x + ENDLESS_BTN.w / 2,
        ENDLESS_BTN.y + ENDLESS_BTN.h / 2,
        11.5,
        st.endless ? '#FFFFFF' : '#E2E8F0',
        '#0F172A',
        2.5
      );

      const shakeReady = st.shakeCooldown <= 0;
      drawGlossyPill(
        ctx,
        SHAKE_BTN.x,
        SHAKE_BTN.y,
        SHAKE_BTN.w,
        SHAKE_BTN.h,
        14,
        shakeReady ? '#38BDF8' : '#334155',
        shakeReady ? '#0284C7' : '#1E293B',
        'rgba(255,255,255,0.25)'
      );
      drawOutlinedText(
        ctx,
        shakeReady ? '🌪️ SHAKE' : `⏳ ${Math.ceil(st.shakeCooldown)}s`,
        SHAKE_BTN.x + SHAKE_BTN.w / 2,
        SHAKE_BTN.y + SHAKE_BTN.h / 2,
        13,
        shakeReady ? '#FFFFFF' : '#94A3B8',
        '#0F172A',
        3
      );

      fxRef.current.draw(ctx);
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (!pausedRef.current) {
        step(dt);
      }
      render();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    />
  );
}
