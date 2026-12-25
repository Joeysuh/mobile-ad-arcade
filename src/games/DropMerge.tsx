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

const MAX_LEVEL = 10;
const ARENA_LEFT = 28;
const ARENA_RIGHT = GAME_W - 28;
const ARENA_TOP = 136;
const DANGER_Y = 186;
const ARENA_BOTTOM = 648;
const DROP_Y = 112;
const GRAVITY = 880;
const SUBSTEPS = 4;

const HAMMER_BTN = { x: 14, y: 672, w: 168, h: 48 };
const SHAKE_BTN = { x: 266, y: 672, w: 140, h: 48 };

interface TierStyle {
  value: number;
  r: number;
  top: string;
  bot: string;
  text: string;
}

const TIERS: TierStyle[] = [
  { value: 2, r: 19, top: '#38BDF8', bot: '#0284C7', text: '#FFFFFF' },
  { value: 4, r: 22, top: '#4ADE80', bot: '#15803D', text: '#FFFFFF' },
  { value: 8, r: 25, top: '#FACC15', bot: '#CA8A04', text: '#1E1B4B' },
  { value: 16, r: 28, top: '#FB923C', bot: '#C2410C', text: '#FFFFFF' },
  { value: 32, r: 31, top: '#F43F5E', bot: '#BE123C', text: '#FFFFFF' },
  { value: 64, r: 34, top: '#C084FC', bot: '#7E22CE', text: '#FFFFFF' },
  { value: 128, r: 37, top: '#22D3EE', bot: '#0E7490', text: '#0F172A' },
  { value: 256, r: 40, top: '#F472B6', bot: '#9D174D', text: '#FFFFFF' },
  { value: 512, r: 43, top: '#A3E635', bot: '#3F6212', text: '#0F172A' },
  { value: 1024, r: 46, top: '#FDE047', bot: '#B45309', text: '#1E1B4B' },
  { value: 2048, r: 50, top: '#FFFFFF', bot: '#38BDF8', text: '#0F172A' },
];

function getTier(tierIdx: number): TierStyle {
  return TIERS[Math.max(0, Math.min(TIERS.length - 1, tierIdx))];
}

interface LevelDef {
  name: string;
  targetTier: number; // index into TIERS (e.g., 5 = 64, 6 = 128, ..., 10 = 2048)
  dropPool: number[]; // tier indices that can spawn
  maxDrops: number;
  iceBlocks: Array<{ x: number; y: number; tier: number }>;
  bumpers: Array<{ x: number; y: number; r: number }>;
}

const LEVELS: LevelDef[] = [
  {
    name: 'Neon Warmup',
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
    iceBlocks: [{ x: 210, y: 615, tier: 1 }],
    bumpers: [],
  },
  {
    name: 'Frost Crates',
    targetTier: 6, // 128
    dropPool: [1, 2, 3],
    maxDrops: 38,
    iceBlocks: [
      { x: 118, y: 615, tier: 1 },
      { x: 302, y: 615, tier: 1 },
    ],
    bumpers: [],
  },
  {
    name: 'Chain Reactor',
    targetTier: 7, // 256
    dropPool: [1, 2, 3, 4],
    maxDrops: 44,
    iceBlocks: [
      { x: 96, y: 615, tier: 2 },
      { x: 210, y: 615, tier: 2 },
      { x: 324, y: 615, tier: 2 },
    ],
    bumpers: [],
  },
  {
    name: 'Steel Splitter',
    targetTier: 7, // 256
    dropPool: [1, 2, 3, 4],
    maxDrops: 42,
    iceBlocks: [
      { x: 132, y: 615, tier: 2 },
      { x: 288, y: 615, tier: 2 },
    ],
    bumpers: [{ x: 210, y: 360, r: 16 }],
  },
  {
    name: 'Glacier Vault',
    targetTier: 8, // 512
    dropPool: [2, 3, 4, 5],
    maxDrops: 46,
    iceBlocks: [
      { x: 86, y: 615, tier: 2 },
      { x: 168, y: 615, tier: 3 },
      { x: 252, y: 615, tier: 3 },
      { x: 334, y: 615, tier: 2 },
    ],
    bumpers: [],
  },
  {
    name: 'Pinball Cascade',
    targetTier: 8, // 512
    dropPool: [2, 3, 4, 5],
    maxDrops: 44,
    iceBlocks: [
      { x: 130, y: 615, tier: 3 },
      { x: 290, y: 615, tier: 3 },
    ],
    bumpers: [
      { x: 132, y: 345, r: 14 },
      { x: 288, y: 345, r: 14 },
    ],
  },
  {
    name: 'Reactor Core',
    targetTier: 9, // 1024
    dropPool: [3, 4, 5, 6],
    maxDrops: 48,
    iceBlocks: [
      { x: 95, y: 612, tier: 3 },
      { x: 210, y: 612, tier: 4 },
      { x: 325, y: 612, tier: 3 },
    ],
    bumpers: [{ x: 210, y: 330, r: 14 }],
  },
  {
    name: 'Cryo Chamber',
    targetTier: 9, // 1024
    dropPool: [3, 4, 5, 6],
    maxDrops: 45,
    iceBlocks: [
      { x: 84, y: 612, tier: 3 },
      { x: 168, y: 612, tier: 4 },
      { x: 252, y: 612, tier: 4 },
      { x: 336, y: 612, tier: 3 },
    ],
    bumpers: [
      { x: 145, y: 350, r: 13 },
      { x: 275, y: 350, r: 13 },
    ],
  },
  {
    name: 'OMEGA 2048',
    targetTier: 10, // 2048
    dropPool: [4, 5, 6, 7],
    maxDrops: 52,
    iceBlocks: [
      { x: 108, y: 610, tier: 4 },
      { x: 210, y: 610, tier: 5 },
      { x: 312, y: 610, tier: 4 },
    ],
    bumpers: [
      { x: 130, y: 340, r: 13 },
      { x: 290, y: 340, r: 13 },
    ],
  },
];

interface Orb {
  id: number;
  tier: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  frozen: boolean;
  age: number;
  popScale: number;
  dead: boolean;
}

interface GameState {
  phase: GamePhase;
  levelIdx: number;
  difficulty: Difficulty;
  time: number;
  nextId: number;
  orbs: Orb[];
  aimX: number;
  currentTier: number;
  nextTier: number;
  dropCooldown: number;
  dropsLeft: number;
  maxDrops: number;
  highestTier: number;
  chainCount: number;
  chainResetTimer: number;
  fever: number;
  feverTimer: number;
  dangerTimer: number;
  dangerLimit: number;
  hammerArmed: boolean;
  shakeCooldown: number;
  score: number;
  coinsEarned: number;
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
  // Higher luckyLvl weights toward top of pool
  const weights = pool.map((_, idx) => 1 + (idx / Math.max(1, pool.length - 1)) * (luckyLvl * 0.9));
  // Usually favor lower/mid tiers slightly when luckyLvl === 0
  if (luckyLvl === 0 && weights.length >= 3) {
    weights[0] = 1.6;
    weights[1] = 1.4;
  }
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}

function createInitialState(
  levelNum: number,
  difficulty: Difficulty,
  luckyLvl: number
): GameState {
  const idx = clamp(levelNum - 1, 0, MAX_LEVEL - 1);
  const def = LEVELS[idx];
  const dropCut =
    difficulty === 'nightmare' ? 10 : difficulty === 'insane' ? 6 : difficulty === 'hard' ? 3 : 0;
  const maxDrops = Math.max(18, def.maxDrops - dropCut);
  const dangerLimit =
    difficulty === 'nightmare' ? 1.6 : difficulty === 'insane' ? 2.0 : difficulty === 'hard' ? 2.4 : 2.8;

  let nextId = 1;
  const orbs: Orb[] = def.iceBlocks.map((ib) => {
    const t = getTier(ib.tier);
    return {
      id: nextId++,
      tier: ib.tier,
      x: ib.x,
      y: ib.y,
      vx: 0,
      vy: 0,
      r: t.r,
      frozen: true,
      age: 3,
      popScale: 1,
      dead: false,
    };
  });

  // Extra ice crate on Insane / Nightmare!
  if ((difficulty === 'insane' || difficulty === 'nightmare') && orbs.length < 4) {
    const t = getTier(def.dropPool[0]);
    orbs.push({
      id: nextId++,
      tier: def.dropPool[0],
      x: GAME_W / 2,
      y: 560,
      vx: 0,
      vy: 0,
      r: t.r,
      frozen: true,
      age: 3,
      popScale: 1,
      dead: false,
    });
  }

  return {
    phase: 'playing',
    levelIdx: idx,
    difficulty,
    time: 0,
    nextId,
    orbs,
    aimX: GAME_W / 2,
    currentTier: pickDropTier(def.dropPool, luckyLvl),
    nextTier: pickDropTier(def.dropPool, luckyLvl),
    dropCooldown: 0,
    dropsLeft: maxDrops,
    maxDrops,
    highestTier: def.dropPool[0],
    chainCount: 0,
    chainResetTimer: 0,
    fever: 0,
    feverTimer: 0,
    dangerTimer: 0,
    dangerLimit,
    hammerArmed: false,
    shakeCooldown: 0,
    score: 0,
    coinsEarned: 0,
    endDelay: 0,
    pendingOutcome: null,
    outcomeSent: false,
    lastHudAt: -1,
    keys: { left: false, right: false },
  };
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
  const stateRef = useRef<GameState>(createInitialState(level, difficulty, luckyLvl));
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
    const st = createInitialState(level, difficulty, lLvl);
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
      headline: def.name,
      progress: 0,
      badge: `GOAL: ${targetVal} • ${st.dropsLeft} DROPS`,
    });
  }, [level, difficulty, restartSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let lastTs = performance.now();

    const dropCurrentOrb = (st: GameState, slam = false) => {
      if (st.phase !== 'playing' || st.dropCooldown > 0 || st.dropsLeft <= 0) return;
      const def = LEVELS[st.levelIdx];
      const t = getTier(st.currentTier);
      const x = clamp(st.aimX, ARENA_LEFT + t.r + 2, ARENA_RIGHT - t.r - 2);
      st.orbs.push({
        id: st.nextId++,
        tier: st.currentTier,
        x,
        y: DROP_Y,
        vx: slam ? 0 : (Math.random() - 0.5) * 14,
        vy: slam ? 780 : 50,
        r: t.r,
        frozen: false,
        age: 0,
        popScale: slam ? 1.35 : 1.2,
        dead: false,
      });
      st.dropsLeft -= 1;
      st.dropCooldown = slam ? 0.24 : 0.34;
      st.currentTier = st.nextTier;
      const lLvl = loadoutRef.current?.upgrades['dm-lucky-cube'] ?? 0;
      st.nextTier = pickDropTier(def.dropPool, lLvl);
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
        orb.vx += (Math.random() - 0.5) * 280;
        orb.vy -= 180 + Math.random() * 140;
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

      // If Hammer armed, tap an orb to smash it!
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

      draggingAim = true;
      const t = getTier(st.currentTier);
      st.aimX = clamp(pt.x, ARENA_LEFT + t.r + 2, ARENA_RIGHT - t.r - 2);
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
      const t = getTier(st.currentTier);
      st.aimX = clamp(pt.x, ARENA_LEFT + t.r + 2, ARENA_RIGHT - t.r - 2);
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
      st.endDelay = 0.75;
      audio.playWin();
      fxRef.current.confetti(GAME_W / 2, 260, 44);
      const goalVal = getTier(LEVELS[st.levelIdx].targetTier).value;
      fxRef.current.popup(GAME_W / 2, 240, `🎯 ${goalVal} REACHED!`, '#FDE047', 1.35);
    };

    const triggerLose = (st: GameState, reason: string) => {
      if (st.phase !== 'playing') return;
      st.phase = 'lost';
      st.pendingOutcome = { type: 'lose', reason };
      st.endDelay = 0.65;
      audio.playLose();
      fxRef.current.addShake(15);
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

      if (st.keys.left) st.aimX -= 260 * dt;
      if (st.keys.right) st.aimX += 260 * dt;
      const curT = getTier(st.currentTier);
      st.aimX = clamp(st.aimX, ARENA_LEFT + curT.r + 2, ARENA_RIGHT - curT.r - 2);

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

      const subDt = dt / SUBSTEPS;
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      const comboAmpLvl = loadoutRef.current?.upgrades['dm-combo-amp'] ?? 0;

      for (let s = 0; s < SUBSTEPS; s++) {
        // 1. Integrate orbs
        for (const o of st.orbs) {
          if (o.dead) continue;
          o.age += subDt;
          if (o.popScale > 1) o.popScale = Math.max(1, o.popScale - subDt * 3.5);
          o.vy += GRAVITY * subDt;
          o.vx *= Math.pow(0.985, subDt * 60);
          o.x += o.vx * subDt;
          o.y += o.vy * subDt;

          // Walls
          if (o.x - o.r < ARENA_LEFT) {
            o.x = ARENA_LEFT + o.r;
            o.vx = Math.abs(o.vx) * 0.25;
          } else if (o.x + o.r > ARENA_RIGHT) {
            o.x = ARENA_RIGHT - o.r;
            o.vx = -Math.abs(o.vx) * 0.25;
          }
          if (o.y + o.r > ARENA_BOTTOM) {
            o.y = ARENA_BOTTOM - o.r;
            if (o.vy > 0) o.vy *= -0.18;
            o.vx *= 0.94;
          }

          // Bumpers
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
                o.vx -= 1.4 * vn * nx;
                o.vy -= 1.4 * vn * ny;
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

            // MERGE CHECK! (Identical tier, neither frozen, below max tier)
            if (a.tier === b.tier && !a.frozen && !b.frozen && a.tier < TIERS.length - 1) {
              a.dead = true;
              b.dead = true;
              const newTier = a.tier + 1;
              const nt = getTier(newTier);
              const mx = (a.x + b.x) * 0.5;
              const my = (a.y + b.y) * 0.5;
              st.orbs.push({
                id: st.nextId++,
                tier: newTier,
                x: clamp(mx, ARENA_LEFT + nt.r, ARENA_RIGHT - nt.r),
                y: Math.min(ARENA_BOTTOM - nt.r, my),
                vx: (a.vx + b.vx) * 0.35,
                vy: Math.min(-110, (a.vy + b.vy) * 0.35 - 70),
                r: nt.r,
                frozen: false,
                age: 0.4,
                popScale: 1.42,
                dead: false,
              });

              st.chainCount += 1;
              st.chainResetTimer = 1.1;
              if (st.feverTimer <= 0) {
                st.fever = Math.min(100, st.fever + 18 + st.chainCount * 10);
                if (st.fever >= 100) {
                  st.feverTimer = 6.0;
                  audio.playLevelUp();
                  fxRef.current.popup(GAME_W / 2, 210, '🔥 HYPER FEVER! 2× SCORE & THAW!', '#FACC15', 1.2);
                }
              }
              const feverMult = st.feverTimer > 0 ? 2 : 1;
              const scoreGain = Math.round(
                nt.value * (1 + (st.chainCount - 1) * 0.5) * (1 + comboAmpLvl * 0.2) * feverMult
              );
              st.score += scoreGain;
              st.coinsEarned += Math.max(1, Math.floor(newTier * 0.6)) * feverMult;
              st.highestTier = Math.max(st.highestTier, newTier);

              // Shockwave cracks nearby Ice Crates & nudges neighbors!
              const crackRadius = (nt.r + 48 + comboAmpLvl * 26) * (st.feverTimer > 0 ? 1.65 : 1);
              for (const other of st.orbs) {
                if (other.dead) continue;
                const odx = other.x - mx;
                const ody = other.y - my;
                const od = Math.hypot(odx, ody) || 1;
                if (od < crackRadius + other.r) {
                  if (other.frozen) {
                    other.frozen = false;
                    other.popScale = 1.3;
                    fxRef.current.burst(other.x, other.y, '#BAE6FD', 12, 175, 4, 150, 'square');
                    fxRef.current.popup(other.x, other.y - 16, '❄️ THAWED!', '#7DD3FC', 0.95);
                  }
                  const push = (1 - od / (crackRadius + other.r)) * 185;
                  other.vx += (odx / od) * push;
                  other.vy += (ody / od) * push - 50;
                }
              }

              audio.playMerge(newTier);
              fxRef.current.addShake(Math.min(13, 3 + newTier * 0.9));
              const col = trailSkin.colors[newTier % trailSkin.colors.length] ?? trailSkin.primary;
              fxRef.current.ring(mx, my, col, nt.r * 0.7);
              fxRef.current.burst(mx, my, nt.top, 10 + newTier, 190, 4, 160);
              fxRef.current.burst(mx, my, col, 6, 170, 3.5, 130, 'square');
              fxRef.current.popup(
                mx,
                my - 14,
                st.chainCount >= 2 ? `${nt.value}! ${st.chainCount}× CHAIN!` : `${nt.value}!`,
                st.chainCount >= 2 ? '#FDE047' : '#FFFFFF',
                st.chainCount >= 2 ? 1.18 : 0.98
              );

              if (newTier >= def.targetTier) {
                triggerWin(st);
                return;
              }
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
            }
          }
        }
      }

      st.orbs = st.orbs.filter((o) => !o.dead);

      // Overflow Danger Line check (ignore freshly dropped orbs < 1.0s old)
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
          triggerLose(st, 'Cubes overflowed past the laser line!');
          return;
        }
      } else {
        st.dangerTimer = Math.max(0, st.dangerTimer - dt * 2.2);
      }

      // Out of drops check (wait briefly for chain reactions to finish!)
      if (st.dropsLeft <= 0 && st.dropCooldown <= 0 && st.chainResetTimer <= 0) {
        const allSettled = st.orbs.every((o) => o.age > 1.1 && Math.hypot(o.vx, o.vy) < 42);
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
        const prog = clamp(st.highestTier / Math.max(1, def.targetTier), 0, 1);
        callbacksRef.current.onHudChange({
          phase: st.phase,
          level: st.levelIdx + 1,
          maxLevel: MAX_LEVEL,
          score: st.score,
          coinsEarned: st.coinsEarned,
          headline: `${def.name} • BEST ${bestVal}/${targetVal}`,
          progress: prog,
          badge: `GOAL: ${targetVal} • ${st.dropsLeft} DROPS`,
        });
      }
    };

    const drawOrb = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      tierIdx: number,
      scale: number,
      frozen: boolean
    ) => {
      const t = getTier(tierIdx);
      const r = t.r * scale;
      ctx.save();
      ctx.translate(x, y);

      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, t.top);
      g.addColorStop(1, t.bot);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Glossy top sheen
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, -r * 0.42, r * 0.44, r * 0.22, -0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = frozen ? '#BAE6FD' : 'rgba(15,23,42,0.55)';
      ctx.lineWidth = frozen ? 3.5 : 2.5;
      ctx.stroke();

      if (frozen) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.38)';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        drawOutlinedText(ctx, '❄️', 0, -r * 0.42, Math.max(11, r * 0.4), '#E0F2FE', '#0369A1', 2);
      }

      const fontSize = t.value >= 1024 ? r * 0.56 : t.value >= 128 ? r * 0.64 : r * 0.78;
      drawOutlinedText(ctx, String(t.value), 0, frozen ? 5 : 1, Math.round(fontSize), t.text, 'rgba(15,23,42,0.75)', 3);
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

      // Sleek deep neon studio backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, '#0F172A');
      bg.addColorStop(0.55, '#1E1B4B');
      bg.addColorStop(1, '#090E1F');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, GAME_W, GAME_H);

      // Top status pill (Next Cube + Target)
      const targetStyle = getTier(def.targetTier);
      drawGlossyPill(ctx, 16, 48, 174, 38, 14, '#1E293B', '#0F172A', 'rgba(255,255,255,0.2)');
      drawOutlinedText(
        ctx,
        `🎯 GOAL: ${targetStyle.value}`,
        103,
        67,
        14,
        '#FDE047',
        '#0F172A',
        3
      );

      drawGlossyPill(ctx, 200, 48, 96, 38, 14, '#1E293B', '#0F172A', 'rgba(255,255,255,0.2)');
      drawOutlinedText(ctx, `NEXT`, 230, 67, 11, '#94A3B8', '#0F172A', 2.5);
      drawOrb(ctx, 272, 67, st.nextTier, 0.56, false);

      drawGlossyPill(ctx, 304, 48, 100, 38, 14, '#1E293B', '#0F172A', 'rgba(255,255,255,0.2)');
      drawOutlinedText(
        ctx,
        `📦 ${st.dropsLeft}`,
        354,
        67,
        14,
        st.dropsLeft <= 6 ? '#FB7185' : '#38BDF8',
        '#0F172A',
        3
      );

      // Arena Container
      ctx.fillStyle = 'rgba(9, 14, 31, 0.85)';
      roundRectPath(
        ctx,
        ARENA_LEFT,
        ARENA_TOP,
        ARENA_RIGHT - ARENA_LEFT,
        ARENA_BOTTOM - ARENA_TOP,
        16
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

      // Compact Hyper Fever Progress Bar inside top rim of arena
      const fPct = st.feverTimer > 0 ? st.feverTimer / 6.0 : st.fever / 100;
      if (fPct > 0.01) {
        const barW = ARENA_RIGHT - ARENA_LEFT - 24;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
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
          : 'rgba(248, 113, 113, 0.38)';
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

      // Aim Drop Guideline & Preview Orb
      if (st.phase === 'playing' && st.dropsLeft > 0 && !st.hammerArmed) {
        ctx.save();
        ctx.setLineDash([5, 7]);
        ctx.strokeStyle = `${trailSkin.primary}88`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(st.aimX, DROP_Y + 14);
        ctx.lineTo(st.aimX, ARENA_BOTTOM - 8);
        ctx.stroke();
        ctx.restore();

        if (st.dropCooldown <= 0) {
          drawOrb(ctx, st.aimX, DROP_Y, st.currentTier, 1, false);
        }
      }

      // Steel Bumpers
      for (const bmp of def.bumpers) {
        const bgGrad = ctx.createRadialGradient(bmp.x - 4, bmp.y - 4, 2, bmp.x, bmp.y, bmp.r);
        bgGrad.addColorStop(0, '#E2E8F0');
        bgGrad.addColorStop(1, '#475569');
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(bmp.x, bmp.y, bmp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Orbs
      for (const o of st.orbs) {
        drawOrb(ctx, o.x, o.y, o.tier, o.popScale, o.frozen);
      }

      // Hammer armed banner
      if (st.hammerArmed) {
        drawGlossyPill(ctx, 74, 146, 272, 32, 16, '#F59E0B', '#B45309', '#FEF08A');
        drawOutlinedText(ctx, '🔨 TAP ANY CUBE TO SMASH!', GAME_W / 2, 162, 13, '#FFFFFF', '#451A03', 3);
      }

      // Bottom Dock: Hammer & Board Shake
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
        st.hammerArmed ? '🔨 CANCEL' : `🔨 HAMMER (${hammers})`,
        HAMMER_BTN.x + HAMMER_BTN.w / 2,
        HAMMER_BTN.y + HAMMER_BTN.h / 2,
        13,
        '#FFFFFF',
        '#0F172A',
        3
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
