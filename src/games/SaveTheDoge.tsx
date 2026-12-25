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
import { getTrailSkin, getUnitSkin, UnitSkinPalette } from '../engine/shop';
import {
  Difficulty,
  difficultyMultiplier,
  difficultyRewardMult,
  GAME_H,
  GAME_W,
  GameComponentProps,
  GamePhase,
} from '../engine/types';

const MAX_LEVEL = 10;
const GRAVITY = 560;
const SUBSTEPS = 4;
const ZAP_BTN = { x: 14, y: 676, w: 146, h: 46 };
const RETRY_BTN = { x: 298, y: 676, w: 108, h: 46 };

interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'grass' | 'stone' | 'lava' | 'spikes';
}

interface SlopeSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
}

interface Peg {
  x: number;
  y: number;
  r: number;
}

interface HiveDef {
  x: number;
  y: number;
  bees: number;
  queens?: number;
}

interface LevelDef {
  name: string;
  hint: string;
  inkBudget: number; // total pixel length allowed
  surviveTime: number;
  skyTop: string;
  skyBottom: string;
  doges: Array<{ x: number; y: number }>;
  hives: HiveDef[];
  boxes: RectBox[];
  slopes?: SlopeSeg[];
  pegs?: Peg[];
}

const LEVELS: LevelDef[] = [
  {
    name: 'Meadow Dome',
    hint: 'Draw a protective dome over Doge before the bees strike!',
    inkBudget: 440,
    surviveTime: 7.0,
    skyTop: '#0EA5E9',
    skyBottom: '#BAE6FD',
    doges: [{ x: 210, y: 515 }],
    hives: [{ x: 210, y: 155, bees: 10 }],
    boxes: [
      { x: 0, y: 550, w: 420, h: 190, kind: 'grass' },
    ],
  },
  {
    name: 'Lava Bridge',
    hint: 'Don’t let bees push Doge off the ledge into the magma!',
    inkBudget: 430,
    surviveTime: 7.5,
    skyTop: '#1E3A8A',
    skyBottom: '#60A5FA',
    doges: [{ x: 210, y: 492 }],
    hives: [{ x: 210, y: 148, bees: 12 }],
    boxes: [
      { x: 140, y: 525, w: 140, h: 28, kind: 'grass' },
      { x: 0, y: 610, w: 420, h: 130, kind: 'lava' },
    ],
  },
  {
    name: 'The Anchor Peg',
    hint: 'Hook your line around the golden peg to stop Doge sliding into lava!',
    inkBudget: 460,
    surviveTime: 7.5,
    skyTop: '#0369A1',
    skyBottom: '#7DD3FC',
    doges: [{ x: 135, y: 432 }],
    hives: [{ x: 300, y: 155, bees: 13 }],
    boxes: [
      { x: 0, y: 608, w: 420, h: 132, kind: 'lava' },
      { x: 0, y: 495, w: 115, h: 125, kind: 'stone' },
    ],
    slopes: [{ x1: 95, y1: 486, x2: 270, y2: 552, thickness: 18 }],
    pegs: [{ x: 176, y: 360, r: 12 }],
  },
  {
    name: 'Crossfire Hives',
    hint: 'Bees attack from BOTH sides — seal every gap!',
    inkBudget: 470,
    surviveTime: 8.0,
    skyTop: '#312E81',
    skyBottom: '#818CF8',
    doges: [{ x: 210, y: 515 }],
    hives: [
      { x: 78, y: 175, bees: 8 },
      { x: 342, y: 175, bees: 8 },
    ],
    boxes: [
      { x: 56, y: 550, w: 308, h: 190, kind: 'grass' },
      { x: 0, y: 600, w: 56, h: 140, kind: 'lava' },
      { x: 364, y: 600, w: 56, h: 140, kind: 'lava' },
    ],
  },
  {
    name: 'Magma Island',
    hint: 'Build a tight weighted bunker on the narrow volcano rock!',
    inkBudget: 420,
    surviveTime: 8.0,
    skyTop: '#7C2D12',
    skyBottom: '#FB923C',
    doges: [{ x: 210, y: 486 }],
    hives: [
      { x: 115, y: 150, bees: 9, queens: 1 },
      { x: 305, y: 150, bees: 9 },
    ],
    boxes: [
      { x: 156, y: 520, w: 108, h: 26, kind: 'stone' },
      { x: 0, y: 605, w: 420, h: 135, kind: 'lava' },
    ],
    pegs: [
      { x: 128, y: 465, r: 10 },
      { x: 292, y: 465, r: 10 },
    ],
  },
  {
    name: 'Double Doges!',
    hint: 'Protect BOTH Doges with one single continuous ink line!',
    inkBudget: 540,
    surviveTime: 8.0,
    skyTop: '#0F766E',
    skyBottom: '#5EEAD4',
    doges: [
      { x: 118, y: 505 },
      { x: 302, y: 505 },
    ],
    hives: [{ x: 210, y: 150, bees: 15, queens: 1 }],
    boxes: [
      { x: 42, y: 540, w: 136, h: 32, kind: 'grass' },
      { x: 242, y: 540, w: 136, h: 32, kind: 'grass' },
      { x: 0, y: 612, w: 420, h: 128, kind: 'lava' },
    ],
    pegs: [{ x: 210, y: 435, r: 11 }],
  },
  {
    name: 'Queen Bee Ambush',
    hint: 'Giant Queen Bees hit like trucks! Brace against the walls!',
    inkBudget: 450,
    surviveTime: 8.5,
    skyTop: '#4C1D95',
    skyBottom: '#EC4899',
    doges: [{ x: 210, y: 515 }],
    hives: [
      { x: 96, y: 162, bees: 7, queens: 2 },
      { x: 324, y: 162, bees: 7, queens: 2 },
    ],
    boxes: [
      { x: 0, y: 550, w: 420, h: 190, kind: 'stone' },
      { x: 0, y: 440, w: 42, h: 110, kind: 'stone' },
      { x: 378, y: 440, w: 42, h: 110, kind: 'stone' },
    ],
  },
  {
    name: 'Spike Canyon',
    hint: 'Spikes line the canyon walls — draw a safe cradle around Doge!',
    inkBudget: 440,
    surviveTime: 8.5,
    skyTop: '#1E293B',
    skyBottom: '#64748B',
    doges: [{ x: 210, y: 472 }],
    hives: [{ x: 210, y: 145, bees: 16, queens: 2 }],
    boxes: [
      { x: 154, y: 506, w: 112, h: 24, kind: 'stone' },
      { x: 0, y: 585, w: 140, h: 30, kind: 'spikes' },
      { x: 280, y: 585, w: 140, h: 30, kind: 'spikes' },
      { x: 0, y: 615, w: 420, h: 125, kind: 'lava' },
    ],
    pegs: [
      { x: 148, y: 365, r: 10 },
      { x: 272, y: 365, r: 10 },
    ],
  },
  {
    name: 'Triple Hive Storm',
    hint: '3 hives converge! Anchor on the pegs and watch your ink!',
    inkBudget: 490,
    surviveTime: 9.0,
    skyTop: '#450A0A',
    skyBottom: '#EA580C',
    doges: [{ x: 210, y: 508 }],
    hives: [
      { x: 68, y: 168, bees: 8, queens: 1 },
      { x: 210, y: 126, bees: 9, queens: 1 },
      { x: 352, y: 168, bees: 8, queens: 1 },
    ],
    boxes: [
      { x: 120, y: 542, w: 180, h: 30, kind: 'stone' },
      { x: 0, y: 610, w: 420, h: 130, kind: 'lava' },
    ],
    pegs: [
      { x: 114, y: 454, r: 11 },
      { x: 306, y: 454, r: 11 },
    ],
  },
  {
    name: 'Magma Citadel',
    hint: 'FINAL TRIAL: Two Doges, Twin Queens, Lava Pit & Tight Ink!',
    inkBudget: 560,
    surviveTime: 9.5,
    skyTop: '#09090B',
    skyBottom: '#B91C1C',
    doges: [
      { x: 114, y: 490 },
      { x: 306, y: 490 },
    ],
    hives: [
      { x: 94, y: 152, bees: 10, queens: 2 },
      { x: 326, y: 152, bees: 10, queens: 2 },
    ],
    boxes: [
      { x: 58, y: 524, w: 112, h: 24, kind: 'stone' },
      { x: 250, y: 524, w: 112, h: 24, kind: 'stone' },
      { x: 185, y: 560, w: 50, h: 24, kind: 'spikes' },
      { x: 0, y: 610, w: 420, h: 130, kind: 'lava' },
    ],
    pegs: [
      { x: 168, y: 392, r: 11 },
      { x: 252, y: 392, r: 11 },
    ],
  },
];

interface DogeEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  stung: boolean;
  burned: boolean;
  blinkTimer: number;
  sweatPhase: number;
}

interface BeeEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  isQueen: boolean;
  wingPhase: number;
  stunTimer: number;
  targetDogeIdx: number;
  orbitOffset: number;
  pushPower: number;
}

interface RigidShield {
  localPts: Array<{ x: number; y: number }>;
  cx: number;
  cy: number;
  angle: number;
  vx: number;
  vy: number;
  omega: number;
  mass: number;
  inertia: number;
  thickness: number;
  worldPts: Array<{ x: number; y: number }>;
}

interface GameState {
  phase: GamePhase;
  levelIdx: number;
  difficulty: Difficulty;
  time: number;
  surviveTimer: number;
  surviveTotal: number;
  inkBudget: number;
  inkUsed: number;
  drawing: boolean;
  drawPointerId: number | null;
  rawPts: Array<{ x: number; y: number }>;
  shield: RigidShield | null;
  doges: DogeEntity[];
  bees: BeeEntity[];
  beesSpawned: boolean;
  zapperFlash: number;
  score: number;
  endDelay: number;
  pendingOutcome: { type: 'win'; coins: number; score: number } | { type: 'lose'; reason: string } | null;
  outcomeSent: boolean;
  lastHudAt: number;
  lastBuzzAt: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function closestPointOnSeg(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return { x: x1, y: y1 };
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return { x: x1 + dx * t, y: y1 + dy * t };
}

function updateShieldWorldPts(sh: RigidShield) {
  const cos = Math.cos(sh.angle);
  const sin = Math.sin(sh.angle);
  for (let i = 0; i < sh.localPts.length; i++) {
    const lp = sh.localPts[i];
    sh.worldPts[i].x = sh.cx + lp.x * cos - lp.y * sin;
    sh.worldPts[i].y = sh.cy + lp.x * sin + lp.y * cos;
  }
}

function buildRigidShield(pts: Array<{ x: number; y: number }>): RigidShield {
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= pts.length;
  cy /= pts.length;

  const localPts = pts.map((p) => ({ x: p.x - cx, y: p.y - cy }));
  let totalLen = 0;
  for (let i = 1; i < pts.length; i++) {
    totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  const mass = Math.max(2.2, totalLen * 0.025);
  let inertia = 0;
  for (const lp of localPts) {
    inertia += (lp.x * lp.x + lp.y * lp.y) * (mass / localPts.length);
  }
  inertia = Math.max(1800, inertia);

  const sh: RigidShield = {
    localPts,
    cx,
    cy,
    angle: 0,
    vx: 0,
    vy: 0,
    omega: 0,
    mass,
    inertia,
    thickness: 7,
    worldPts: localPts.map((lp) => ({ x: cx + lp.x, y: cy + lp.y })),
  };
  return sh;
}

function createInitialState(
  levelNum: number,
  difficulty: Difficulty,
  inkBonusPct: number
): GameState {
  const idx = clamp(levelNum - 1, 0, MAX_LEVEL - 1);
  const def = LEVELS[idx];
  const diffInkScale =
    difficulty === 'nightmare' ? 0.78 : difficulty === 'insane' ? 0.86 : difficulty === 'hard' ? 0.93 : 1.0;
  const diffTimeAdd =
    difficulty === 'nightmare' ? 2.5 : difficulty === 'insane' ? 1.5 : difficulty === 'hard' ? 0.8 : 0;

  return {
    phase: 'ready',
    levelIdx: idx,
    difficulty,
    time: 0,
    surviveTimer: def.surviveTime + diffTimeAdd,
    surviveTotal: def.surviveTime + diffTimeAdd,
    inkBudget: Math.round(def.inkBudget * diffInkScale * (1 + inkBonusPct)),
    inkUsed: 0,
    drawing: false,
    drawPointerId: null,
    rawPts: [],
    shield: null,
    doges: def.doges.map((d) => ({
      x: d.x,
      y: d.y,
      vx: 0,
      vy: 0,
      r: 22,
      stung: false,
      burned: false,
      blinkTimer: 1.5 + Math.random() * 2,
      sweatPhase: Math.random() * 6,
    })),
    bees: [],
    beesSpawned: false,
    zapperFlash: 0,
    score: 0,
    endDelay: 0,
    pendingOutcome: null,
    outcomeSent: false,
    lastHudAt: -1,
    lastBuzzAt: -1,
  };
}

export default function SaveTheDoge({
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
  const inkLvl = loadout?.upgrades['sd-ink-tank'] ?? 0;
  const stateRef = useRef<GameState>(createInitialState(level, difficulty, inkLvl * 0.22));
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
    const bonus = (loadoutRef.current?.upgrades['sd-ink-tank'] ?? 0) * 0.22;
    const st = createInitialState(level, difficulty, bonus);
    stateRef.current = st;
    fxRef.current.clear();
    const def = LEVELS[st.levelIdx];
    callbacksRef.current.onHudChange({
      phase: 'ready',
      level: st.levelIdx + 1,
      maxLevel: MAX_LEVEL,
      score: 0,
      coinsEarned: 0,
      headline: def.name,
      progress: 0,
      badge: `🖊️ INK 100%`,
      message: def.hint,
    });
  }, [level, difficulty, restartSignal]);

  // Sync ink budget if Titanium Ink upgraded while ready
  useEffect(() => {
    const st = stateRef.current;
    if (st.phase === 'ready' && !st.drawing && st.rawPts.length === 0) {
      const def = LEVELS[st.levelIdx];
      const diffInkScale =
        st.difficulty === 'nightmare'
          ? 0.78
          : st.difficulty === 'insane'
            ? 0.86
            : st.difficulty === 'hard'
              ? 0.93
              : 1.0;
      st.inkBudget = Math.round(def.inkBudget * diffInkScale * (1 + inkLvl * 0.22));
    }
  }, [inkLvl]);

  const triggerZapper = () => {
    const st = stateRef.current;
    if (pausedRef.current || st.phase !== 'playing') return;
    const zappers = loadoutRef.current?.consumables['sd-bug-zapper'] ?? 0;
    if (zappers <= 0) {
      audio.playGateNegative();
      fxRef.current.popup(GAME_W / 2, 340, 'BUY ZAPPERS IN SHOP!', '#FACC15', 0.95);
      return;
    }
    callbacksRef.current.onConsumeItem?.('sd-bug-zapper');
    st.zapperFlash = 1.0;
    audio.playZap();
    audio.playExplosion();
    fxRef.current.addShake(10);
    fxRef.current.ring(GAME_W / 2, 320, '#38BDF8', 26);
    fxRef.current.popup(GAME_W / 2, 270, '⚡ SWARM ZAPPED! ⚡', '#7DD3FC', 1.28);
    for (const bee of st.bees) {
      bee.stunTimer = Math.max(bee.stunTimer, 3.2);
      const doge = st.doges[bee.targetDogeIdx] ?? st.doges[0];
      const ang = Math.atan2(bee.y - doge.y, bee.x - doge.x);
      bee.vx = Math.cos(ang) * 260;
      bee.vy = Math.sin(ang) * 260 - 90;
      fxRef.current.burst(bee.x, bee.y, '#67E8F9', 5, 130, 3, 120);
    }
  };
  const triggerZapperRef = useRef(triggerZapper);
  triggerZapperRef.current = triggerZapper;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.key === 'e' || e.key === 'E' || e.code === 'Space') {
        if (stateRef.current.phase === 'playing') {
          e.preventDefault();
          audio.unlock();
          triggerZapperRef.current();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let lastTs = performance.now();

    const releaseBees = (st: GameState) => {
      if (st.beesSpawned) return;
      st.beesSpawned = true;
      const def = LEVELS[st.levelIdx];
      const dMult = difficultyMultiplier(st.difficulty);
      const slowLvl = loadoutRef.current?.upgrades['sd-bee-slow'] ?? 0;
      const slowMult = Math.max(0.7, 1 - slowLvl * 0.12);

      for (const hive of def.hives) {
        const extraBees = st.difficulty === 'nightmare' ? 5 : st.difficulty === 'insane' ? 3 : st.difficulty === 'hard' ? 1 : 0;
        const count = hive.bees + extraBees;
        const queenCount = (hive.queens ?? 0) + (st.difficulty === 'nightmare' ? 1 : 0);

        for (let i = 0; i < count + queenCount; i++) {
          const isQueen = i < queenCount;
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.random() * 16;
          st.bees.push({
            x: hive.x + Math.cos(ang) * dist,
            y: hive.y + Math.sin(ang) * dist,
            vx: (Math.random() - 0.5) * 160,
            vy: 60 + Math.random() * 110,
            r: isQueen ? 12 : 7.5,
            isQueen,
            wingPhase: Math.random() * 12,
            stunTimer: 0,
            targetDogeIdx: i % st.doges.length,
            orbitOffset: (Math.random() - 0.5) * 0.9,
            pushPower: (isQueen ? 1.85 : 1.0) * Math.sqrt(dMult) * slowMult,
          });
        }
        fxRef.current.burst(hive.x, hive.y, '#FACC15', 14, 160, 4, 100);
      }
      audio.playBeeBuzz();
    };

    const finishDrawing = (st: GameState) => {
      st.drawing = false;
      st.drawPointerId = null;
      if (st.rawPts.length < 3 || st.inkUsed < 28) {
        st.rawPts = [];
        st.inkUsed = 0;
        return;
      }
      st.shield = buildRigidShield(st.rawPts);
      st.phase = 'playing';
      releaseBees(st);
      audio.playPinPull();
      fxRef.current.popup(GAME_W / 2, 108, 'HOLD OFF THE BEES!', '#FDE047', 1.15);
    };

    const isBlockedDrawPoint = (st: GameState, x: number, y: number): boolean => {
      if (x < 12 || x > GAME_W - 12 || y < 58 || y > 655) return true;
      for (const d of st.doges) {
        if (Math.hypot(x - d.x, y - d.y) < d.r + 9) return true;
      }
      const def = LEVELS[st.levelIdx];
      for (const b of def.boxes) {
        if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4) return true;
      }
      for (const h of def.hives) {
        if (Math.hypot(x - h.x, y - h.y) < 26) return true;
      }
      return false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      const st = stateRef.current;

      // Bottom buttons
      if (
        pt.x >= ZAP_BTN.x &&
        pt.x <= ZAP_BTN.x + ZAP_BTN.w &&
        pt.y >= ZAP_BTN.y &&
        pt.y <= ZAP_BTN.y + ZAP_BTN.h
      ) {
        triggerZapperRef.current();
        return;
      }
      if (
        pt.x >= RETRY_BTN.x &&
        pt.x <= RETRY_BTN.x + RETRY_BTN.w &&
        pt.y >= RETRY_BTN.y &&
        pt.y <= RETRY_BTN.y + RETRY_BTN.h
      ) {
        const bonus = (loadoutRef.current?.upgrades['sd-ink-tank'] ?? 0) * 0.22;
        stateRef.current = createInitialState(st.levelIdx + 1, st.difficulty, bonus);
        fxRef.current.clear();
        audio.playPop(false);
        return;
      }

      if (st.phase !== 'ready') return;
      if (isBlockedDrawPoint(st, pt.x, pt.y)) {
        audio.playGateNegative();
        return;
      }
      st.drawing = true;
      st.drawPointerId = e.pointerId;
      st.rawPts = [{ x: pt.x, y: pt.y }];
      st.inkUsed = 0;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      audio.playPop(true);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pausedRef.current) return;
      const st = stateRef.current;
      if (!st.drawing || e.pointerId !== st.drawPointerId || st.phase !== 'ready') return;
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      const last = st.rawPts[st.rawPts.length - 1];
      const dx = pt.x - last.x;
      const dy = pt.y - last.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) return;

      const steps = Math.max(1, Math.ceil(dist / 8));
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      for (let s = 1; s <= steps; s++) {
        const nx = last.x + (dx * s) / steps;
        const ny = last.y + (dy * s) / steps;
        const prev = st.rawPts[st.rawPts.length - 1];
        const segLen = Math.hypot(nx - prev.x, ny - prev.y);
        if (st.inkUsed + segLen > st.inkBudget) {
          finishDrawing(st);
          return;
        }
        if (isBlockedDrawPoint(st, nx, ny)) {
          continue;
        }
        st.rawPts.push({ x: nx, y: ny });
        st.inkUsed += segLen;
        if (st.rawPts.length % 3 === 0) {
          const col = trailSkin.colors[st.rawPts.length % trailSkin.colors.length] ?? trailSkin.primary;
          fxRef.current.burst(nx, ny, col, 1, 35, 2.5, 40);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const st = stateRef.current;
      if (st.drawing && e.pointerId === st.drawPointerId) {
        finishDrawing(st);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    const resolveCircleBox = (
      body: { x: number; y: number; vx: number; vy: number; r: number },
      box: RectBox,
      restitution = 0.15
    ): boolean => {
      const nx = clamp(body.x, box.x, box.x + box.w);
      const ny = clamp(body.y, box.y, box.y + box.h);
      const dx = body.x - nx;
      const dy = body.y - ny;
      const dSq = dx * dx + dy * dy;
      if (dSq >= body.r * body.r) return false;
      const d = Math.sqrt(dSq) || 0.001;
      const ux = dx / d;
      const uy = dy / d;
      const pen = body.r - d;
      body.x += ux * pen;
      body.y += uy * pen;
      const vn = body.vx * ux + body.vy * uy;
      if (vn < 0) {
        body.vx -= (1 + restitution) * vn * ux;
        body.vy -= (1 + restitution) * vn * uy;
        // friction
        body.vx *= 0.96;
      }
      return true;
    };

    const resolveCircleSeg = (
      body: { x: number; y: number; vx: number; vy: number; r: number },
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      halfThick: number,
      restitution = 0.2
    ): { hit: boolean; nx: number; ny: number; cx: number; cy: number } => {
      const c = closestPointOnSeg(body.x, body.y, x1, y1, x2, y2);
      const dx = body.x - c.x;
      const dy = body.y - c.y;
      const dSq = dx * dx + dy * dy;
      const minD = body.r + halfThick;
      if (dSq >= minD * minD) return { hit: false, nx: 0, ny: 0, cx: c.x, cy: c.y };
      const d = Math.sqrt(dSq) || 0.001;
      const nx = dx / d;
      const ny = dy / d;
      const pen = minD - d;
      body.x += nx * pen;
      body.y += ny * pen;
      const vn = body.vx * nx + body.vy * ny;
      if (vn < 0) {
        body.vx -= (1 + restitution) * vn * nx;
        body.vy -= (1 + restitution) * vn * ny;
      }
      return { hit: true, nx, ny, cx: c.x, cy: c.y };
    };

    const applyShieldImpulse = (
      sh: RigidShield,
      px: number,
      py: number,
      ix: number,
      iy: number
    ) => {
      sh.vx += ix / sh.mass;
      sh.vy += iy / sh.mass;
      const rx = px - sh.cx;
      const ry = py - sh.cy;
      const torque = rx * iy - ry * ix;
      sh.omega += torque / sh.inertia;
    };

    const triggerFail = (st: GameState, reason: string) => {
      if (st.phase !== 'playing') return;
      st.phase = 'lost';
      st.pendingOutcome = { type: 'lose', reason };
      st.endDelay = 0.65;
      audio.playLose();
      fxRef.current.addShake(14);
    };

    const triggerWin = (st: GameState) => {
      if (st.phase !== 'playing') return;
      st.phase = 'won';
      const inkLeftRatio = Math.max(0, 1 - st.inkUsed / Math.max(1, st.inkBudget));
      const isMinimalistSRank = inkLeftRatio >= 0.4;
      const rewardMult = difficultyRewardMult(st.difficulty);
      const baseCoins = 38 + (st.levelIdx + 1) * 14 + Math.round(inkLeftRatio * 24);
      const coins = Math.round(baseCoins * rewardMult * (isMinimalistSRank ? 1.6 : 1));
      const score = Math.round(
        (800 + (st.levelIdx + 1) * 350 + inkLeftRatio * 600 + (isMinimalistSRank ? 500 : 0)) * rewardMult
      );
      st.score = score;
      st.pendingOutcome = { type: 'win', coins, score };
      st.endDelay = 0.72;
      if (isMinimalistSRank) audio.playJackpot();
      else audio.playWin();
      fxRef.current.confetti(GAME_W * 0.5, 220, 40);
      for (const d of st.doges) {
        fxRef.current.confetti(d.x, d.y - 24, 18);
        fxRef.current.popup(
          d.x,
          d.y - 38,
          isMinimalistSRank ? '🏆 S-RANK INK! +60% 🪙' : 'GOOD BOY SAVED! 🐶',
          '#FDE047',
          1.15
        );
      }
    };

    const step = (dt: number) => {
      const st = stateRef.current;
      const def = LEVELS[st.levelIdx];
      st.time += dt;
      fxRef.current.update(dt);
      if (st.zapperFlash > 0) st.zapperFlash = Math.max(0, st.zapperFlash - dt * 2.5);

      for (const d of st.doges) {
        d.sweatPhase += dt * 7;
        d.blinkTimer -= dt;
        if (d.blinkTimer < -0.14) d.blinkTimer = 2 + Math.random() * 2.5;
      }

      if (st.pendingOutcome && !st.outcomeSent) {
        st.endDelay -= dt;
        if (st.endDelay <= 0) {
          st.outcomeSent = true;
          const out = st.pendingOutcome;
          st.pendingOutcome = null;
          if (out.type === 'win') {
            callbacksRef.current.onWin(out.coins, out.score);
          } else {
            callbacksRef.current.onLose(out.reason);
          }
        }
        return;
      }

      if (st.phase !== 'playing') return;

      st.surviveTimer = Math.max(0, st.surviveTimer - dt);
      if (st.surviveTimer <= 0) {
        triggerWin(st);
        return;
      }

      const subDt = dt / SUBSTEPS;
      const dMult = difficultyMultiplier(st.difficulty);
      const slowLvl = loadoutRef.current?.upgrades['sd-bee-slow'] ?? 0;
      const beeSpeedScale = Math.sqrt(dMult) * Math.max(0.7, 1 - slowLvl * 0.12);
      const hasWind = st.levelIdx >= 4 || st.difficulty === 'insane' || st.difficulty === 'nightmare';
      const windAccel = hasWind
        ? Math.sin(st.time * 1.9) * (95 + st.levelIdx * 12) * (st.difficulty === 'nightmare' ? 1.3 : 1)
        : 0;

      for (let s = 0; s < SUBSTEPS; s++) {
        // 1. Rigid Ink Shield Physics
        const sh = st.shield;
        if (sh) {
          sh.vy += GRAVITY * 0.72 * subDt;
          if (hasWind) sh.vx += windAccel * subDt;
          sh.vx *= Math.pow(0.92, subDt * 60);
          sh.vy *= Math.pow(0.995, subDt * 60);
          sh.omega *= Math.pow(0.88, subDt * 60);
          sh.omega = clamp(sh.omega, -5.5, 5.5);

          sh.cx += sh.vx * subDt;
          sh.cy += sh.vy * subDt;
          sh.angle += sh.omega * subDt;
          updateShieldWorldPts(sh);

          // Collide shield points with arena walls, boxes, pegs, slopes
          for (let i = 0; i < sh.worldPts.length; i++) {
            const p = sh.worldPts[i];
            const rad = sh.thickness;

            if (p.x < 10 + rad) {
              const pen = 10 + rad - p.x;
              sh.cx += pen * 0.45;
              if (sh.vx < 0) applyShieldImpulse(sh, p.x, p.y, -sh.vx * sh.mass * 0.35, 0);
            } else if (p.x > GAME_W - 10 - rad) {
              const pen = p.x - (GAME_W - 10 - rad);
              sh.cx -= pen * 0.45;
              if (sh.vx > 0) applyShieldImpulse(sh, p.x, p.y, -sh.vx * sh.mass * 0.35, 0);
            }
            if (p.y > 652 - rad) {
              const pen = p.y - (652 - rad);
              sh.cy -= pen * 0.45;
              if (sh.vy > 0) applyShieldImpulse(sh, p.x, p.y, -sh.vx * sh.mass * 0.08, -sh.vy * sh.mass * 0.42);
            }

            for (const box of def.boxes) {
              if (box.kind === 'lava') continue;
              const nx = clamp(p.x, box.x, box.x + box.w);
              const ny = clamp(p.y, box.y, box.y + box.h);
              const dx = p.x - nx;
              const dy = p.y - ny;
              const dSq = dx * dx + dy * dy;
              if (dSq < rad * rad) {
                const d = Math.sqrt(dSq) || 0.001;
                const ux = dx / d;
                const uy = dy / d;
                const pen = rad - d;
                sh.cx += ux * pen * 0.42;
                sh.cy += uy * pen * 0.42;
                const rx = p.x - sh.cx;
                const ry = p.y - sh.cy;
                const pvx = sh.vx - sh.omega * ry;
                const pvy = sh.vy + sh.omega * rx;
                const vn = pvx * ux + pvy * uy;
                if (vn < 0) {
                  const j = -vn * sh.mass * 0.32;
                  applyShieldImpulse(sh, p.x, p.y, ux * j, uy * j);
                  sh.vx *= 0.94;
                  sh.omega *= 0.92;
                }
              }
            }

            if (def.pegs) {
              for (const peg of def.pegs) {
                const dx = p.x - peg.x;
                const dy = p.y - peg.y;
                const minD = rad + peg.r;
                const dSq = dx * dx + dy * dy;
                if (dSq < minD * minD) {
                  const d = Math.sqrt(dSq) || 0.001;
                  const ux = dx / d;
                  const uy = dy / d;
                  const pen = minD - d;
                  sh.cx += ux * pen * 0.5;
                  sh.cy += uy * pen * 0.5;
                  const rx = p.x - sh.cx;
                  const ry = p.y - sh.cy;
                  const pvx = sh.vx - sh.omega * ry;
                  const pvy = sh.vy + sh.omega * rx;
                  const vn = pvx * ux + pvy * uy;
                  if (vn < 0) {
                    const j = -vn * sh.mass * 0.36;
                    applyShieldImpulse(sh, p.x, p.y, ux * j, uy * j);
                  }
                }
              }
            }

            if (def.slopes) {
              for (const sl of def.slopes) {
                const c = closestPointOnSeg(p.x, p.y, sl.x1, sl.y1, sl.x2, sl.y2);
                const dx = p.x - c.x;
                const dy = p.y - c.y;
                const minD = rad + sl.thickness * 0.5;
                const dSq = dx * dx + dy * dy;
                if (dSq < minD * minD) {
                  const d = Math.sqrt(dSq) || 0.001;
                  const ux = dx / d;
                  const uy = dy / d;
                  const pen = minD - d;
                  sh.cx += ux * pen * 0.45;
                  sh.cy += uy * pen * 0.45;
                  const rx = p.x - sh.cx;
                  const ry = p.y - sh.cy;
                  const pvx = sh.vx - sh.omega * ry;
                  const pvy = sh.vy + sh.omega * rx;
                  const vn = pvx * ux + pvy * uy;
                  if (vn < 0) {
                    const j = -vn * sh.mass * 0.34;
                    applyShieldImpulse(sh, p.x, p.y, ux * j, uy * j);
                  }
                }
              }
            }
          }
          updateShieldWorldPts(sh);
        }

        // 2. Doge Physics
        for (const doge of st.doges) {
          doge.vy += GRAVITY * subDt;
          doge.vx *= Math.pow(0.97, subDt * 60);
          doge.x += doge.vx * subDt;
          doge.y += doge.vy * subDt;

          if (doge.x < doge.r + 6) {
            doge.x = doge.r + 6;
            doge.vx = Math.abs(doge.vx) * 0.3;
          } else if (doge.x > GAME_W - doge.r - 6) {
            doge.x = GAME_W - doge.r - 6;
            doge.vx = -Math.abs(doge.vx) * 0.3;
          }

          for (const box of def.boxes) {
            if (box.kind === 'lava' || box.kind === 'spikes') {
              const nx = clamp(doge.x, box.x, box.x + box.w);
              const ny = clamp(doge.y, box.y, box.y + box.h);
              if (Math.hypot(doge.x - nx, doge.y - ny) < doge.r - 2) {
                doge.burned = true;
                fxRef.current.burst(doge.x, doge.y, '#FB923C', 20, 200, 5, 160);
                fxRef.current.popup(doge.x, doge.y - 30, box.kind === 'lava' ? 'TOO HOT! 🔥' : 'OUCH! 🌵', '#FF4D6D', 1.2);
                triggerFail(
                  st,
                  box.kind === 'lava' ? 'Doge fell into molten lava!' : 'Doge hit the canyon spikes!'
                );
                return;
              }
              continue;
            }
            resolveCircleBox(doge, box, 0.12);
          }

          if (def.slopes) {
            for (const sl of def.slopes) {
              resolveCircleSeg(doge, sl.x1, sl.y1, sl.x2, sl.y2, sl.thickness * 0.5, 0.08);
            }
          }

          if (sh) {
            for (let i = 1; i < sh.worldPts.length; i++) {
              const a = sh.worldPts[i - 1];
              const b = sh.worldPts[i];
              const res = resolveCircleSeg(doge, a.x, a.y, b.x, b.y, sh.thickness, 0.15);
              if (res.hit) {
                // Mutual push between shield & doge
                sh.cx -= res.nx * 0.45;
                sh.cy -= res.ny * 0.45;
                applyShieldImpulse(sh, res.cx, res.cy, -res.nx * 14, -res.ny * 14);
              }
            }
            updateShieldWorldPts(sh);
          }

          if (doge.y > GAME_H + 30) {
            doge.burned = true;
            triggerFail(st, 'Doge fell off the cliff!');
            return;
          }
        }

        // 3. Angry Bees Physics & Dive-Bomb AI
        for (const bee of st.bees) {
          bee.wingPhase += subDt * (bee.isQueen ? 32 : 46);
          if (bee.stunTimer > 0) {
            bee.stunTimer = Math.max(0, bee.stunTimer - subDt);
            bee.vy += 120 * subDt;
            bee.vx *= 0.985;
            bee.vy *= 0.985;
          } else {
            const target = st.doges[bee.targetDogeIdx] ?? st.doges[0];
            const dx = target.x - bee.x;
            const dy = target.y - bee.y;
            const dist = Math.hypot(dx, dy) || 1;
            const accel = (bee.isQueen ? 360 : 480) * beeSpeedScale;
            const jitter = Math.sin(st.time * 8 + bee.orbitOffset * 5) * 0.28;
            const dirX = dx / dist;
            const dirY = dy / dist;
            bee.vx += (dirX * Math.cos(jitter) - dirY * Math.sin(jitter)) * accel * subDt;
            bee.vy += (dirX * Math.sin(jitter) + dirY * Math.cos(jitter)) * accel * subDt;
            const maxSpd = (bee.isQueen ? 245 : 300) * beeSpeedScale;
            const curSpd = Math.hypot(bee.vx, bee.vy);
            if (curSpd > maxSpd) {
              bee.vx = (bee.vx / curSpd) * maxSpd;
              bee.vy = (bee.vy / curSpd) * maxSpd;
            }
          }

          bee.x += bee.vx * subDt;
          bee.y += bee.vy * subDt;

          if (bee.x < bee.r + 6) {
            bee.x = bee.r + 6;
            bee.vx = Math.abs(bee.vx) * 0.7;
          } else if (bee.x > GAME_W - bee.r - 6) {
            bee.x = GAME_W - bee.r - 6;
            bee.vx = -Math.abs(bee.vx) * 0.7;
          }
          if (bee.y < 58) {
            bee.y = 58;
            bee.vy = Math.abs(bee.vy) * 0.7;
          }

          // Bees bounce off terrain boxes
          for (const box of def.boxes) {
            if (box.kind === 'lava') {
              if (bee.y + bee.r > box.y) {
                bee.y = box.y - bee.r;
                bee.vy = -Math.abs(bee.vy) * 0.8 - 60;
              }
              continue;
            }
            resolveCircleBox(bee, box, 0.75);
          }

          // Bees slam into the drawn ink shield with real impulse!
          if (sh) {
            for (let i = 1; i < sh.worldPts.length; i++) {
              const a = sh.worldPts[i - 1];
              const b = sh.worldPts[i];
              const res = resolveCircleSeg(bee, a.x, a.y, b.x, b.y, sh.thickness, 0.88);
              if (res.hit) {
                // Bounce bee back & push shield!
                bee.vx += res.nx * 95;
                bee.vy += res.ny * 95;
                const push = 36 * bee.pushPower;
                applyShieldImpulse(sh, res.cx, res.cy, -res.nx * push, -res.ny * push);
                if (st.time - st.lastBuzzAt > 0.14) {
                  st.lastBuzzAt = st.time;
                  audio.playPop(false);
                }
                if (Math.random() < 0.22) {
                  const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
                  fxRef.current.burst(res.cx, res.cy, trailSkin.primary, 2, 95, 2.2, 80);
                }
                break;
              }
            }
          }

          // Check Sting!
          if (bee.stunTimer <= 0) {
            for (const doge of st.doges) {
              if (Math.hypot(bee.x - doge.x, bee.y - doge.y) < doge.r + bee.r - 3) {
                doge.stung = true;
                fxRef.current.burst(doge.x, doge.y, '#FACC15', 22, 210, 4.5, 160);
                fxRef.current.popup(doge.x, doge.y - 34, 'STUNG! 🐝💥', '#FF4D6D', 1.25);
                triggerFail(st, 'An angry bee stung Doge! Seal every gap!');
                return;
              }
            }
          }
        }
      }

      // Sync HUD
      if (st.time - st.lastHudAt > 0.1) {
        st.lastHudAt = st.time;
        const prog = clamp(1 - st.surviveTimer / st.surviveTotal, 0, 1);
        callbacksRef.current.onHudChange({
          phase: st.phase,
          level: st.levelIdx + 1,
          maxLevel: MAX_LEVEL,
          score: Math.round(prog * 1000),
          coinsEarned: 0,
          headline: def.name,
          progress: prog,
          badge: `🐝 HOLD ${st.surviveTimer.toFixed(1)}s`,
        });
      }
    };

    const drawDoge = (
      ctx: CanvasRenderingContext2D,
      d: DogeEntity,
      skin: UnitSkinPalette,
      phase: GamePhase,
      time: number
    ) => {
      ctx.save();
      ctx.translate(d.x, d.y);
      const bob = phase === 'won' ? -Math.abs(Math.sin(time * 12)) * 8 : 0;
      ctx.translate(0, bob);

      // Skin cape behind doge
      ctx.fillStyle = skin.cape;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.lineTo(-22, 18);
      ctx.lineTo(22, 18);
      ctx.lineTo(14, 2);
      ctx.closePath();
      ctx.fill();

      // Shiba Ears
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.moveTo(-17, -9);
      ctx.lineTo(-22, -26);
      ctx.lineTo(-5, -18);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(17, -9);
      ctx.lineTo(22, -26);
      ctx.lineTo(5, -18);
      ctx.closePath();
      ctx.fill();

      // Inner pink ears
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.moveTo(-15, -11);
      ctx.lineTo(-18, -21);
      ctx.lineTo(-8, -16);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(15, -11);
      ctx.lineTo(18, -21);
      ctx.lineTo(8, -16);
      ctx.closePath();
      ctx.fill();

      // Chubby Shiba Head
      const headGrad = ctx.createRadialGradient(-5, -6, 3, 0, 0, d.r);
      headGrad.addColorStop(0, d.stung ? '#FCA5A5' : '#FDE68A');
      headGrad.addColorStop(0.6, d.stung ? '#EF4444' : '#F59E0B');
      headGrad.addColorStop(1, d.stung ? '#991B1B' : '#B45309');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.arc(0, 0, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Cream cheeks / muzzle
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.ellipse(0, 7, 15, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hero skin bandana / headband
      ctx.fillStyle = skin.body;
      roundRectPath(ctx, -17, -18, 34, 7, 4);
      ctx.fill();
      ctx.fillStyle = skin.accent;
      ctx.beginPath();
      ctx.arc(0, -14.5, 4, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      if (d.stung || d.burned) {
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.5;
        [-7, 7].forEach((ex) => {
          ctx.beginPath();
          ctx.moveTo(ex - 4, -5);
          ctx.lineTo(ex + 4, 2);
          ctx.moveTo(ex + 4, -5);
          ctx.lineTo(ex - 4, 2);
          ctx.stroke();
        });
      } else if (d.blinkTimer < 0) {
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-11, -2);
        ctx.lineTo(-4, -2);
        ctx.moveTo(4, -2);
        ctx.lineTo(11, -2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(-7.5, -2, 3.4, 0, Math.PI * 2);
        ctx.arc(7.5, -2, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-8.5, -3.2, 1.3, 0, Math.PI * 2);
        ctx.arc(6.5, -3.2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Nose & Mouth
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(0, 4, 4.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (phase === 'won') {
        ctx.arc(0, 7, 5.5, 0.15, Math.PI - 0.15);
      } else if (d.stung || d.burned) {
        ctx.arc(0, 12, 4.5, Math.PI + 0.3, -0.3);
      } else {
        ctx.moveTo(-4, 9);
        ctx.quadraticCurveTo(0, 12, 4, 9);
      }
      ctx.stroke();

      // Nervous sweat drop during bee attack
      if (phase === 'playing') {
        const sy = -10 + Math.sin(d.sweatPhase) * 3;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(17, sy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawBee = (ctx: CanvasRenderingContext2D, bee: BeeEntity) => {
      ctx.save();
      ctx.translate(bee.x, bee.y);
      const facing = bee.vx >= 0 ? 1 : -1;
      ctx.scale(facing, 1);

      const flap = Math.sin(bee.wingPhase) * 0.45;
      // Wings
      ctx.fillStyle = bee.stunTimer > 0 ? 'rgba(125, 211, 252, 0.85)' : 'rgba(255,255,255,0.82)';
      ctx.save();
      ctx.rotate(-0.4 + flap);
      ctx.beginPath();
      ctx.ellipse(-2, -bee.r * 0.85, bee.r * 0.55, bee.r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Body
      ctx.fillStyle = bee.isQueen ? '#F97316' : '#FACC15';
      ctx.beginPath();
      ctx.ellipse(0, 0, bee.r * 1.15, bee.r * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Black stripes
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-bee.r * 0.45, -bee.r * 0.72, bee.r * 0.32, bee.r * 1.44);
      ctx.fillRect(bee.r * 0.1, -bee.r * 0.78, bee.r * 0.28, bee.r * 1.56);

      // Angry eyebrow + eye
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(bee.r * 0.62, -1, bee.r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      // Stinger
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-bee.r * 1.1, 0);
      ctx.lineTo(-bee.r * 1.65, 2);
      ctx.lineTo(-bee.r * 1.05, 4);
      ctx.closePath();
      ctx.fill();

      if (bee.isQueen) {
        drawOutlinedText(ctx, '👑', 0, -bee.r - 6, 11, '#FDE047', '#0F172A', 2);
      }
      if (bee.stunTimer > 0) {
        drawOutlinedText(ctx, '⚡', 0, -bee.r - 5, 12, '#38BDF8', '#0F172A', 2);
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

      // Sky background
      const sky = ctx.createLinearGradient(0, 0, 0, GAME_H);
      sky.addColorStop(0, def.skyTop);
      sky.addColorStop(1, def.skyBottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, GAME_W, GAME_H);

      // Soft decorative clouds
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 125 + st.time * 10) % (GAME_W + 90)) - 45;
        const cy = 92 + (i % 2) * 48;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.arc(cx + 22, cy - 6, 20, 0, Math.PI * 2);
        ctx.arc(cx + 42, cy + 2, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dynamic Wind Gust Streaks (Levels 5-10 & Insane/Nightmare)
      const hasWind = st.levelIdx >= 4 || st.difficulty === 'insane' || st.difficulty === 'nightmare';
      if (hasWind) {
        const windDir = Math.sin(st.time * 1.9);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const rawX = ((st.time * (windDir >= 0 ? 185 : -185) + i * 74) % (GAME_W + 80) + (GAME_W + 80)) % (GAME_W + 80) - 40;
          const wy = 118 + i * 56;
          ctx.beginPath();
          ctx.moveTo(rawX, wy);
          ctx.lineTo(rawX + windDir * 44, wy + 5);
          ctx.stroke();
        }
        drawOutlinedText(
          ctx,
          windDir >= 0 ? '💨 WIND →' : '← WIND 💨',
          GAME_W - 58,
          72,
          10.5,
          '#E0F2FE',
          '#0F172A',
          2.5
        );
        ctx.restore();
      }

      // Boxes (Grass, Stone, Spikes, Lava)
      for (const box of def.boxes) {
        if (box.kind === 'lava') {
          const lg = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
          lg.addColorStop(0, '#FACC15');
          lg.addColorStop(0.22, '#F97316');
          lg.addColorStop(1, '#991B1B');
          ctx.fillStyle = lg;
          ctx.fillRect(box.x, box.y, box.w, box.h);
          // Bubbling lava wave
          ctx.fillStyle = '#FEF08A';
          for (let bx = box.x + 12; bx < box.x + box.w - 12; bx += 36) {
            const by = box.y + 8 + Math.sin(st.time * 4 + bx * 0.1) * 4;
            ctx.beginPath();
            ctx.ellipse(bx, by, 10, 4, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (box.kind === 'spikes') {
          ctx.fillStyle = '#334155';
          ctx.fillRect(box.x, box.y + 12, box.w, box.h - 12);
          ctx.fillStyle = '#E2E8F0';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.6;
          for (let sx = box.x; sx < box.x + box.w - 6; sx += 16) {
            ctx.beginPath();
            ctx.moveTo(sx, box.y + 14);
            ctx.lineTo(sx + 8, box.y - 2);
            ctx.lineTo(sx + 16, box.y + 14);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = box.kind === 'grass' ? '#78350F' : '#334155';
          roundRectPath(ctx, box.x, box.y, box.w, box.h, 8);
          ctx.fill();
          ctx.fillStyle = box.kind === 'grass' ? '#22C55E' : '#64748B';
          roundRectPath(ctx, box.x, box.y, box.w, Math.min(16, box.h), 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(15,23,42,0.55)';
          ctx.lineWidth = 2.5;
          roundRectPath(ctx, box.x, box.y, box.w, box.h, 8);
          ctx.stroke();
        }
      }

      // Slopes
      if (def.slopes) {
        for (const sl of def.slopes) {
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = sl.thickness;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sl.x1, sl.y1);
          ctx.lineTo(sl.x2, sl.y2);
          ctx.stroke();
          ctx.strokeStyle = '#22C55E';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(sl.x1, sl.y1 - 4);
          ctx.lineTo(sl.x2, sl.y2 - 4);
          ctx.stroke();
        }
      }

      // Golden Anchor Pegs
      if (def.pegs) {
        for (const peg of def.pegs) {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = '#78350F';
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bee Hives
      for (const h of def.hives) {
        const wobble = st.phase === 'playing' ? Math.sin(st.time * 24) * 2.5 : Math.sin(st.time * 4) * 1.2;
        ctx.save();
        ctx.translate(h.x + wobble, h.y);
        // Branch
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(0, -18);
        ctx.stroke();
        // Layered Hive
        [
          { y: -12, rx: 16, ry: 8 },
          { y: -2, rx: 22, ry: 10 },
          { y: 9, rx: 18, ry: 9 },
          { y: 18, rx: 12, ry: 7 },
        ].forEach((ring) => {
          ctx.fillStyle = '#D97706';
          ctx.beginPath();
          ctx.ellipse(0, ring.y, ring.rx, ring.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 2;
          ctx.stroke();
        });
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(0, 6, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Doges
      for (const d of st.doges) {
        drawDoge(ctx, d, skin, st.phase, st.time);
      }

      // Drawn Ink Line (active drawing or solidified rigid shield)
      const ptsToDraw = st.shield ? st.shield.worldPts : st.rawPts;
      if (ptsToDraw.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Outer glow
        ctx.strokeStyle = trailSkin.primary;
        ctx.lineWidth = 17;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.moveTo(ptsToDraw[0].x, ptsToDraw[0].y);
        for (let i = 1; i < ptsToDraw.length; i++) ctx.lineTo(ptsToDraw[i].x, ptsToDraw[i].y);
        ctx.stroke();

        // Dark outline
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 15;
        ctx.stroke();

        // Glossy metallic core
        ctx.strokeStyle = st.shield ? skin.body : trailSkin.primary;
        ctx.lineWidth = 9.5;
        ctx.stroke();

        // Specular center highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // Bees
      for (const bee of st.bees) {
        drawBee(ctx, bee);
      }

      // Zapper Electric Flash
      if (st.zapperFlash > 0) {
        ctx.fillStyle = `rgba(56, 189, 248, ${st.zapperFlash * 0.35})`;
        ctx.fillRect(0, 0, GAME_W, GAME_H);
      }

      // Top HUD Banner: Ink Bar (ready) OR Countdown Ring (playing)
      if (st.phase === 'ready') {
        const inkPct = clamp(1 - st.inkUsed / Math.max(1, st.inkBudget), 0, 1);
        drawGlossyPill(ctx, 76, 56, 268, 34, 17, '#1E293B', '#0F172A', 'rgba(255,255,255,0.28)');
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        roundRectPath(ctx, 134, 66, 194, 14, 7);
        ctx.fill();
        ctx.fillStyle = inkPct > 0.3 ? trailSkin.primary : '#FB7185';
        roundRectPath(ctx, 134, 66, Math.max(8, 194 * inkPct), 14, 7);
        ctx.fill();
        drawOutlinedText(ctx, '🖊️ INK', 105, 73, 12, '#F8FAFC', '#0F172A', 3);

        if (!st.drawing && st.rawPts.length === 0) {
          drawOutlinedText(
            ctx,
            def.hint,
            GAME_W / 2,
            106,
            12.5,
            '#FEF08A',
            '#0F172A',
            3.5
          );
        }
      } else if (st.phase === 'playing') {
        drawGlossyPill(ctx, 140, 56, 140, 40, 20, '#F59E0B', '#B45309', '#FEF08A');
        drawOutlinedText(
          ctx,
          `⏱️ ${st.surviveTimer.toFixed(1)}s`,
          GAME_W / 2,
          76,
          20,
          '#FFFFFF',
          '#451A03',
          4
        );
      }

      // Bottom Action Dock (Zapper & Redraw)
      const zappers = loadoutRef.current?.consumables['sd-bug-zapper'] ?? 0;
      const canZap = st.phase === 'playing' && zappers > 0;
      drawGlossyPill(
        ctx,
        ZAP_BTN.x,
        ZAP_BTN.y,
        ZAP_BTN.w,
        ZAP_BTN.h,
        14,
        canZap ? '#38BDF8' : '#334155',
        canZap ? '#0284C7' : '#1E293B',
        canZap ? '#BAE6FD' : 'rgba(255,255,255,0.2)'
      );
      drawOutlinedText(
        ctx,
        `⚡ ZAPPER (${zappers})`,
        ZAP_BTN.x + ZAP_BTN.w / 2,
        ZAP_BTN.y + ZAP_BTN.h / 2,
        13,
        canZap ? '#FFFFFF' : '#94A3B8',
        '#0F172A',
        3
      );

      drawGlossyPill(
        ctx,
        RETRY_BTN.x,
        RETRY_BTN.y,
        RETRY_BTN.w,
        RETRY_BTN.h,
        14,
        '#F97316',
        '#C2410C',
        '#FED7AA'
      );
      drawOutlinedText(
        ctx,
        '🔄 REDRAW',
        RETRY_BTN.x + RETRY_BTN.w / 2,
        RETRY_BTN.y + RETRY_BTN.h / 2,
        13,
        '#FFFFFF',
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
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    />
  );
}
