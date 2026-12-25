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
import {
  Difficulty,
  difficultyRewardMult,
  GAME_H,
  GAME_W,
  GameComponentProps,
  GamePhase,
} from '../engine/types';

const MAX_LEVEL = 10;
const GRID_N = 6;
const CELL = 52;
const LOT_W = GRID_N * CELL; // 312
const LOT_H = GRID_N * CELL; // 312
const LOT_X = (GAME_W - LOT_W) / 2; // 54
const LOT_Y = 166;

const CRANE_BTN = { x: 14, y: 672, w: 224, h: 48 };
const RESET_BTN = { x: 254, y: 672, w: 152, h: 48 };

export interface CarSpec {
  r: number;
  c: number;
  len: 2 | 3;
  orient: 'h' | 'v';
  dir: 1 | -1; // default tap direction (+1 = right/down, -1 = left/up)
  color: string;
  accent?: string;
  label?: string;
}

export interface WallSpec {
  side: 'top' | 'bottom' | 'left' | 'right';
  index: number; // 0..5
}

export interface PedestrianSpec {
  side: 'top' | 'bottom' | 'left' | 'right';
  speed: number;
  phase: number;
}

export interface ParkingLevelDef {
  name: string;
  cars: CarSpec[];
  walls: WallSpec[];
  peds: PedestrianSpec[];
}

export const PARKING_LEVELS: ParkingLevelDef[] = [
  {
    name: 'Morning Commute',
    cars: [
      { r: 0, c: 1, len: 2, orient: 'h', dir: 1, color: '#38BDF8' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 2, c: 2, len: 2, orient: 'h', dir: 1, color: '#F43F5E' },
      { r: 1, c: 4, len: 3, orient: 'v', dir: 1, color: '#4ADE80' },
      { r: 4, c: 1, len: 2, orient: 'h', dir: -1, color: '#A855F7' },
      { r: 4, c: 3, len: 2, orient: 'v', dir: 1, color: '#FB923C' },
    ],
    walls: [
      { side: 'left', index: 0 },
      { side: 'right', index: 4 },
    ],
    peds: [],
  },
  {
    name: 'Mall Crosswalk',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'h', dir: -1, color: '#38BDF8' },
      { r: 0, c: 3, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 1, len: 2, orient: 'h', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 2, c: 2, len: 3, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 2, c: 0, len: 3, orient: 'v', dir: 1, color: '#FB923C' },
      { r: 3, c: 3, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 5, c: 1, len: 2, orient: 'h', dir: -1, color: '#EC4899' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'right', index: 0 },
      { side: 'bottom', index: 5 },
    ],
    peds: [{ side: 'right', speed: 0.42, phase: 0.2 }],
  },
  {
    name: 'Downtown Gridlock',
    cars: [
      { r: 0, c: 1, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 1, len: 2, orient: 'v', dir: -1, color: '#38BDF8' },
      { r: 1, c: 2, len: 2, orient: 'h', dir: 1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 4, len: 3, orient: 'v', dir: 1, color: '#F43F5E' },
      { r: 2, c: 2, len: 2, orient: 'v', dir: 1, color: '#4ADE80' },
      { r: 3, c: 0, len: 2, orient: 'h', dir: -1, color: '#A855F7' },
      { r: 4, c: 1, len: 3, orient: 'h', dir: 1, color: '#22D3EE' },
      { r: 4, c: 5, len: 2, orient: 'v', dir: 1, color: '#EC4899' },
    ],
    walls: [
      { side: 'left', index: 0 },
      { side: 'top', index: 4 },
      { side: 'bottom', index: 2 },
    ],
    peds: [{ side: 'bottom', speed: 0.48, phase: 0.5 }],
  },
  {
    name: 'Rush Hour Squeeze',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'v', dir: -1, color: '#38BDF8' },
      { r: 0, c: 2, len: 2, orient: 'h', dir: 1, color: '#FACC15', label: 'TAXI' },
      { r: 0, c: 5, len: 3, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 1, len: 3, orient: 'h', dir: 1, color: '#4ADE80', label: 'BUS' },
      { r: 2, c: 0, len: 2, orient: 'h', dir: -1, color: '#FB923C' },
      { r: 2, c: 2, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 3, len: 3, orient: 'h', dir: 1, color: '#EC4899' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 4, c: 2, len: 2, orient: 'h', dir: 1, color: '#F59E0B' },
    ],
    walls: [
      { side: 'left', index: 1 },
      { side: 'right', index: 4 },
      { side: 'top', index: 2 },
    ],
    peds: [
      { side: 'right', speed: 0.52, phase: 0.1 },
      { side: 'top', speed: 0.44, phase: 0.6 },
    ],
  },
  {
    name: 'Airport Valet',
    cars: [
      { r: 0, c: 1, len: 2, orient: 'h', dir: -1, color: '#38BDF8' },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 0, len: 3, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 2, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: -1, color: '#4ADE80' },
      { r: 2, c: 3, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 1, len: 2, orient: 'h', dir: -1, color: '#EC4899' },
      { r: 3, c: 4, len: 2, orient: 'h', dir: 1, color: '#22D3EE' },
      { r: 4, c: 0, len: 3, orient: 'h', dir: -1, color: '#84CC16' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#FB7185' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'left', index: 3 },
      { side: 'bottom', index: 1 },
      { side: 'right', index: 2 },
    ],
    peds: [
      { side: 'top', speed: 0.54, phase: 0.2 },
      { side: 'bottom', speed: 0.5, phase: 0.7 },
    ],
  },
  {
    name: 'Stadium Exit',
    cars: [
      { r: 0, c: 0, len: 3, orient: 'h', dir: -1, color: '#38BDF8', label: 'BUS' },
      { r: 0, c: 4, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 1, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 2, len: 2, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 2, c: 2, len: 3, orient: 'h', dir: 1, color: '#FB923C' },
      { r: 2, c: 5, len: 3, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 0, len: 3, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 3, c: 1, len: 2, orient: 'h', dir: 1, color: '#EC4899' },
      { r: 4, c: 2, len: 2, orient: 'v', dir: 1, color: '#84CC16' },
      { r: 4, c: 3, len: 2, orient: 'h', dir: 1, color: '#F59E0B' },
    ],
    walls: [
      { side: 'right', index: 1 },
      { side: 'left', index: 2 },
      { side: 'top', index: 3 },
      { side: 'bottom', index: 4 },
    ],
    peds: [
      { side: 'left', speed: 0.56, phase: 0.3 },
      { side: 'right', speed: 0.56, phase: 0.8 },
    ],
  },
  {
    name: 'Metro Crossroads',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 0, c: 1, len: 2, orient: 'h', dir: 1, color: '#38BDF8' },
      { r: 0, c: 3, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 0, c: 4, len: 2, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 1, c: 1, len: 2, orient: 'v', dir: -1, color: '#A855F7' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: 1, color: '#FB923C' },
      { r: 2, c: 2, len: 2, orient: 'h', dir: 1, color: '#EC4899' },
      { r: 3, c: 0, len: 3, orient: 'h', dir: -1, color: '#22D3EE', label: 'BUS' },
      { r: 3, c: 3, len: 3, orient: 'v', dir: 1, color: '#84CC16' },
      { r: 4, c: 1, len: 2, orient: 'v', dir: 1, color: '#F59E0B' },
      { r: 4, c: 4, len: 2, orient: 'h', dir: 1, color: '#6366F1' },
    ],
    walls: [
      { side: 'top', index: 1 },
      { side: 'right', index: 2 },
      { side: 'left', index: 4 },
      { side: 'bottom', index: 0 },
    ],
    peds: [
      { side: 'top', speed: 0.58, phase: 0.1 },
      { side: 'right', speed: 0.52, phase: 0.5 },
    ],
  },
  {
    name: 'Twin Bus Pinch',
    cars: [
      { r: 0, c: 0, len: 3, orient: 'h', dir: -1, color: '#F97316', label: 'BUS' },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#38BDF8', label: 'BUS' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 2, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: -1, color: '#4ADE80' },
      { r: 2, c: 3, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 0, len: 2, orient: 'h', dir: -1, color: '#EC4899' },
      { r: 3, c: 4, len: 2, orient: 'h', dir: 1, color: '#22D3EE' },
      { r: 4, c: 1, len: 2, orient: 'v', dir: 1, color: '#84CC16' },
      { r: 4, c: 2, len: 3, orient: 'h', dir: 1, color: '#FB7185' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#F59E0B' },
    ],
    walls: [
      { side: 'left', index: 1 },
      { side: 'right', index: 1 },
      { side: 'top', index: 2 },
      { side: 'bottom', index: 4 },
      { side: 'left', index: 4 },
    ],
    peds: [
      { side: 'left', speed: 0.6, phase: 0.25 },
      { side: 'bottom', speed: 0.58, phase: 0.75 },
    ],
  },
  {
    name: 'Skyscraper Garage',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'h', dir: -1, color: '#38BDF8' },
      { r: 0, c: 2, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 3, len: 2, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 1, c: 5, len: 3, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 2, c: 1, len: 2, orient: 'h', dir: -1, color: '#EC4899' },
      { r: 2, c: 3, len: 2, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 3, c: 0, len: 2, orient: 'h', dir: -1, color: '#84CC16' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#FB7185' },
      { r: 4, c: 1, len: 3, orient: 'h', dir: 1, color: '#F59E0B' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#6366F1' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'left', index: 2 },
      { side: 'right', index: 3 },
      { side: 'bottom', index: 1 },
      { side: 'top', index: 4 },
    ],
    peds: [
      { side: 'top', speed: 0.64, phase: 0.1 },
      { side: 'right', speed: 0.6, phase: 0.5 },
      { side: 'bottom', speed: 0.58, phase: 0.8 },
    ],
  },
  {
    name: 'OMEGA RUSH HOUR',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 0, c: 1, len: 2, orient: 'h', dir: 1, color: '#38BDF8' },
      { r: 0, c: 3, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 0, c: 4, len: 2, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 1, c: 1, len: 2, orient: 'h', dir: -1, color: '#FB923C' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 2, c: 0, len: 3, orient: 'h', dir: -1, color: '#EC4899', label: 'BUS' },
      { r: 2, c: 5, len: 3, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 3, c: 1, len: 2, orient: 'v', dir: 1, color: '#84CC16' },
      { r: 3, c: 2, len: 2, orient: 'h', dir: 1, color: '#F59E0B' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#6366F1' },
      { r: 4, c: 2, len: 3, orient: 'h', dir: 1, color: '#FB7185' },
      { r: 5, c: 1, len: 3, orient: 'h', dir: -1, color: '#14B8A6' },
    ],
    walls: [
      { side: 'left', index: 1 },
      { side: 'top', index: 2 },
      { side: 'right', index: 2 },
      { side: 'bottom', index: 3 },
      { side: 'left', index: 3 },
      { side: 'right', index: 4 },
    ],
    peds: [
      { side: 'top', speed: 0.68, phase: 0.0 },
      { side: 'right', speed: 0.65, phase: 0.35 },
      { side: 'bottom', speed: 0.65, phase: 0.7 },
    ],
  },
];

interface CarEntity extends CarSpec {
  id: number;
  x: number; // pixel top-left
  y: number;
  w: number;
  h: number;
  status: 'parked' | 'exiting' | 'bouncing' | 'crane' | 'gone';
  vx: number;
  vy: number;
  exitDir: 1 | -1;
  bounceOriginX: number;
  bounceOriginY: number;
  bounceTimer: number;
  craneLift: number;
}

interface PedEntity extends PedestrianSpec {
  pos: number; // 0..1 along side
  dir: 1 | -1;
  x: number;
  y: number;
}

interface ParkingState {
  phase: GamePhase;
  levelDef: ParkingLevelDef;
  cars: CarEntity[];
  peds: PedEntity[];
  elapsed: number;
  score: number;
  hearts: number;
  maxHearts: number;
  crashes: number;
  combo: number;
  comboTimer: number;
  maxCombo: number;
  craneMode: boolean;

  // Drag/swipe tracking
  dragCarId: number | null;
  dragStartX: number;
  dragStartY: number;

  effects: EffectsManager;
  hudAcc: number;
}

function getCarBounds(spec: CarSpec) {
  const pad = 4;
  const x = LOT_X + spec.c * CELL + pad;
  const y = LOT_Y + spec.r * CELL + pad;
  const w = (spec.orient === 'h' ? spec.len * CELL : CELL) - pad * 2;
  const h = (spec.orient === 'v' ? spec.len * CELL : CELL) - pad * 2;
  return { x, y, w, h };
}

function pedCoords(side: PedEntity['side'], pos: number): { x: number; y: number } {
  const margin = 20;
  if (side === 'top') return { x: LOT_X + pos * LOT_W, y: LOT_Y - margin };
  if (side === 'bottom') return { x: LOT_X + pos * LOT_W, y: LOT_Y + LOT_H + margin };
  if (side === 'left') return { x: LOT_X - margin, y: LOT_Y + pos * LOT_H };
  return { x: LOT_X + LOT_W + margin, y: LOT_Y + pos * LOT_H };
}

function hitRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export const ParkingJam: React.FC<GameComponentProps> = ({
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
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;
  const onConsumeRef = useRef(onConsumeItem);
  onConsumeRef.current = onConsumeItem;
  const onHudRef = useRef(onHudChange);
  onHudRef.current = onHudChange;
  const onWinRef = useRef(onWin);
  onWinRef.current = onWin;
  const onLoseRef = useRef(onLose);
  onLoseRef.current = onLose;

  useEffect(() => {
    audio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupHiDpiCanvas(canvas, GAME_W, GAME_H);
    if (!ctx) return;

    const clampedLevel = Math.max(1, Math.min(MAX_LEVEL, level));
    const levelDef = PARKING_LEVELS[clampedLevel - 1];
    const rewardMult = difficultyRewardMult(difficulty as Difficulty);
    const turboLv = loadoutRef.current?.upgrades['pj-turbo'] || 0;
    const valetLv = loadoutRef.current?.upgrades['pj-par-bonus'] || 0;

    const maxHearts =
      difficulty === 'nightmare' ? 2 : difficulty === 'insane' ? 3 : difficulty === 'hard' ? 4 : 5;
    const pedSpeedMult =
      difficulty === 'nightmare' ? 1.45 : difficulty === 'insane' ? 1.25 : difficulty === 'hard' ? 1.12 : 1.0;

    const cars: CarEntity[] = levelDef.cars.map((spec, idx) => {
      const b = getCarBounds(spec);
      return {
        ...spec,
        id: idx + 1,
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        status: 'parked',
        vx: 0,
        vy: 0,
        exitDir: spec.dir,
        bounceOriginX: b.x,
        bounceOriginY: b.y,
        bounceTimer: 0,
        craneLift: 0,
      };
    });

    const peds: PedEntity[] = levelDef.peds.map((p) => {
      const c = pedCoords(p.side, p.phase);
      return {
        ...p,
        speed: p.speed * pedSpeedMult,
        pos: p.phase,
        dir: 1,
        x: c.x,
        y: c.y,
      };
    });

    const st: ParkingState = {
      phase: 'playing',
      levelDef,
      cars,
      peds,
      elapsed: 0,
      score: 0,
      hearts: maxHearts,
      maxHearts,
      crashes: 0,
      combo: 0,
      comboTimer: 0,
      maxCombo: 0,
      craneMode: false,
      dragCarId: null,
      dragStartX: 0,
      dragStartY: 0,
      effects: new EffectsManager(),
      hudAcc: 0,
    };

    const remainingCars = () => st.cars.filter((c) => c.status !== 'gone').length;

    const syncHud = () => {
      const left = remainingCars();
      const total = st.cars.length;
      onHudRef.current({
        phase: st.phase,
        level: clampedLevel,
        maxLevel: MAX_LEVEL,
        score: Math.round(st.score),
        coinsEarned: 0,
        progress: (total - left) / total,
        headline: `🚗 ${left}/${total} LEFT • ❤️ ${st.hearts}/${st.maxHearts}`,
        badge:
          st.craneMode
            ? '🏗️ TAP ANY CAR TO AIRLIFT!'
            : st.combo >= 2
              ? `🔥 CHAIN ×${st.combo} COMBO!`
              : `LVL ${clampedLevel}: ${levelDef.name}`,
      });
    };

    const checkPath = (
      car: CarEntity,
      dir: 1 | -1
    ): { clear: boolean; blockedByWall: boolean; stopDistPx: number } => {
      // Check every cell from car's front/back edge to lot boundary
      if (car.orient === 'h') {
        const startC = dir === 1 ? car.c + car.len : car.c - 1;
        let steps = 0;
        for (let c = startC; c >= 0 && c < GRID_N; c += dir) {
          const hit = st.cars.find(
            (o) =>
              o.id !== car.id &&
              o.status === 'parked' &&
              (o.orient === 'h'
                ? o.r === car.r && c >= o.c && c < o.c + o.len
                : o.c === c && car.r >= o.r && car.r < o.r + o.len)
          );
          if (hit) {
            return { clear: false, blockedByWall: false, stopDistPx: steps * CELL + 12 };
          }
          steps++;
        }
        const exitSide = dir === 1 ? 'right' : 'left';
        const hasWall = levelDef.walls.some((w) => w.side === exitSide && w.index === car.r);
        if (hasWall) {
          return { clear: false, blockedByWall: true, stopDistPx: steps * CELL + 10 };
        }
        return { clear: true, blockedByWall: false, stopDistPx: 0 };
      } else {
        const startR = dir === 1 ? car.r + car.len : car.r - 1;
        let steps = 0;
        for (let r = startR; r >= 0 && r < GRID_N; r += dir) {
          const hit = st.cars.find(
            (o) =>
              o.id !== car.id &&
              o.status === 'parked' &&
              (o.orient === 'h'
                ? o.r === r && car.c >= o.c && car.c < o.c + o.len
                : o.c === car.c && r >= o.r && r < o.r + o.len)
          );
          if (hit) {
            return { clear: false, blockedByWall: false, stopDistPx: steps * CELL + 12 };
          }
          steps++;
        }
        const exitSide = dir === 1 ? 'bottom' : 'top';
        const hasWall = levelDef.walls.some((w) => w.side === exitSide && w.index === car.c);
        if (hasWall) {
          return { clear: false, blockedByWall: true, stopDistPx: steps * CELL + 10 };
        }
        return { clear: true, blockedByWall: false, stopDistPx: 0 };
      }
    };

    const launchCar = (car: CarEntity, dir: 1 | -1) => {
      if (car.status !== 'parked' || st.phase !== 'playing') return;

      if (st.craneMode) {
        const count = loadoutRef.current?.consumables['pj-crane'] || 0;
        if (count > 0) {
          onConsumeRef.current?.('pj-crane');
          st.craneMode = false;
          car.status = 'crane';
          car.craneLift = 0.01;
          audio.playPinPull();
          st.effects.burst(car.x + car.w / 2, car.y + car.h / 2, 18, ['#FACC15', '#38BDF8', '#FFFFFF'], 150);
          st.effects.popup(car.x + car.w / 2, car.y, '🏗️ AIRLIFTED!', '#FACC15', 1.1);
          syncHud();
          return;
        }
        st.craneMode = false;
      }

      const check = checkPath(car, dir);
      const speed = 520 * (1 + turboLv * 0.3);

      if (check.clear) {
        car.status = 'exiting';
        car.exitDir = dir;
        car.vx = car.orient === 'h' ? dir * speed : 0;
        car.vy = car.orient === 'v' ? dir * speed : 0;
        st.combo = Math.min(8, st.combo + 1);
        st.maxCombo = Math.max(st.maxCombo, st.combo);
        st.comboTimer = 3.2 + turboLv * 1.5;
        st.score += 120 * st.combo;
        audio.playChainCombo(st.combo);
        st.effects.burst(
          car.x + car.w / 2,
          car.y + car.h / 2,
          10,
          [car.color, '#FDE047', '#FFFFFF'],
          120
        );
        if (st.combo >= 2) {
          st.effects.popup(car.x + car.w / 2, car.y - 8, `CHAIN ×${st.combo}!`, '#FDE047', 1.05);
        }
      } else {
        // Crash & bounce!
        car.status = 'bouncing';
        car.exitDir = dir;
        car.bounceOriginX = car.x;
        car.bounceOriginY = car.y;
        car.bounceTimer = 0.28;
        const nudge = Math.min(20, check.stopDistPx);
        car.x += car.orient === 'h' ? dir * nudge : 0;
        car.y += car.orient === 'v' ? dir * nudge : 0;
        st.crashes++;
        st.combo = 0;
        st.comboTimer = 0;
        st.hearts = Math.max(0, st.hearts - 1);
        audio.playHonk();
        st.effects.addShake(8);
        st.effects.burst(car.x + car.w / 2, car.y + car.h / 2, 12, ['#FB7185', '#FACC15'], 130);
        st.effects.popup(
          car.x + car.w / 2,
          car.y - 10,
          check.blockedByWall ? '🚧 BOLLARD!' : '💥 HONK!',
          '#FB7185',
          1.05
        );
        if (st.hearts <= 0) {
          st.phase = 'lost';
          audio.playLose();
          onLoseRef.current('Too many fender-benders! Clear outer vehicles first (swipe to reverse!).');
        }
      }
      syncHud();
    };

    const resetBoard = () => {
      st.cars.forEach((car, idx) => {
        const spec = levelDef.cars[idx];
        const b = getCarBounds(spec);
        car.x = b.x;
        car.y = b.y;
        car.status = 'parked';
        car.vx = 0;
        car.vy = 0;
        car.craneLift = 0;
      });
      st.combo = 0;
      st.comboTimer = 0;
      st.hearts = maxHearts;
      st.crashes = 0;
      st.craneMode = false;
      audio.playPinPull();
      syncHud();
    };

    syncHud();

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      if (hitRect(pt.x, pt.y, CRANE_BTN)) {
        const count = loadoutRef.current?.consumables['pj-crane'] || 0;
        if (count <= 0) {
          st.effects.popup(GAME_W / 2, 625, 'BUY SKY CRANES IN SHOP!', '#FB7185', 0.95);
          audio.playGateNegative();
          return;
        }
        st.craneMode = !st.craneMode;
        audio.playPop(true);
        syncHud();
        return;
      }

      if (hitRect(pt.x, pt.y, RESET_BTN)) {
        resetBoard();
        return;
      }

      // Check car hit
      const car = st.cars.find(
        (c) => c.status === 'parked' && pt.x >= c.x && pt.x <= c.x + c.w && pt.y >= c.y && pt.y <= c.y + c.h
      );
      if (car) {
        if (st.craneMode) {
          launchCar(car, car.dir);
          return;
        }
        st.dragCarId = car.id;
        st.dragStartX = pt.x;
        st.dragStartY = pt.y;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pausedRef.current || st.dragCarId === null) return;
      const car = st.cars.find((c) => c.id === st.dragCarId);
      st.dragCarId = null;
      if (!car || car.status !== 'parked') return;
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      const dx = pt.x - st.dragStartX;
      const dy = pt.y - st.dragStartY;

      let chosenDir: 1 | -1 = car.dir;
      if (car.orient === 'h' && Math.abs(dx) > 14) {
        chosenDir = dx > 0 ? 1 : -1;
      } else if (car.orient === 'v' && Math.abs(dy) > 14) {
        chosenDir = dy > 0 ? 1 : -1;
      }
      launchCar(car, chosenDir);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', () => {
      st.dragCarId = null;
    });

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (!pausedRef.current && st.phase === 'playing') {
        st.elapsed += dt;
        if (st.comboTimer > 0) {
          st.comboTimer -= dt;
          if (st.comboTimer <= 0) st.combo = 0;
        }

        // Update pedestrians patrolling perimeter crosswalks
        for (const p of st.peds) {
          p.pos += p.dir * p.speed * dt;
          if (p.pos >= 0.94) {
            p.pos = 0.94;
            p.dir = -1;
          } else if (p.pos <= 0.06) {
            p.pos = 0.06;
            p.dir = 1;
          }
          const c = pedCoords(p.side, p.pos);
          p.x = c.x;
          p.y = c.y;
        }

        // Update cars
        for (const car of st.cars) {
          if (car.status === 'bouncing') {
            car.bounceTimer -= dt;
            car.x += (car.bounceOriginX - car.x) * Math.min(1, dt * 16);
            car.y += (car.bounceOriginY - car.y) * Math.min(1, dt * 16);
            if (car.bounceTimer <= 0) {
              car.x = car.bounceOriginX;
              car.y = car.bounceOriginY;
              car.status = 'parked';
            }
          } else if (car.status === 'crane') {
            car.craneLift += dt * 2.2;
            car.y -= dt * 260;
            if (car.craneLift >= 1) {
              car.status = 'gone';
              st.score += 100;
            }
          } else if (car.status === 'exiting') {
            car.x += car.vx * dt;
            car.y += car.vy * dt;

            // Check pedestrian collision on perimeter road!
            for (const p of st.peds) {
              const cx = car.x + car.w / 2;
              const cy = car.y + car.h / 2;
              const hitX = Math.abs(p.x - cx) < car.w / 2 + 9;
              const hitY = Math.abs(p.y - cy) < car.h / 2 + 9;
              if (hitX && hitY) {
                // Emergency brake & bounce back!
                car.status = 'bouncing';
                car.vx = 0;
                car.vy = 0;
                const b = getCarBounds(car);
                car.bounceOriginX = b.x;
                car.bounceOriginY = b.y;
                car.bounceTimer = 0.38;
                st.crashes++;
                st.combo = 0;
                st.hearts = Math.max(0, st.hearts - 1);
                audio.playHonk();
                st.effects.addShake(9);
                st.effects.popup(p.x, p.y - 18, '🚶 WATCH OUT! -1 ❤️', '#FB7185', 1.1);
                if (st.hearts <= 0) {
                  st.phase = 'lost';
                  audio.playLose();
                  onLoseRef.current('Time your launch around crossing pedestrians!');
                }
                break;
              }
            }

            if (
              car.status === 'exiting' &&
              (car.x < -120 || car.x > GAME_W + 120 || car.y < -120 || car.y > GAME_H + 120)
            ) {
              car.status = 'gone';
              syncHud();
            }
          }
        }

        // Check victory!
        if (st.phase === 'playing' && remainingCars() === 0) {
          st.phase = 'won';
          audio.playWin();
          const perfectBonus = st.crashes === 0 ? Math.round(55 * (1 + valetLv * 0.35)) : 0;
          const comboBonus = st.maxCombo * 12;
          const coins = Math.round((85 + clampedLevel * 22 + perfectBonus + comboBonus) * rewardMult);
          st.score += perfectBonus * 10;
          if (st.crashes === 0) {
            st.effects.popup(GAME_W / 2, 130, '✨ ZERO-CRASH VALET PERFECT!', '#FDE047', 1.2);
          }
          onWinRef.current(coins, Math.round(st.score));
          syncHud();
        }

        st.effects.update(dt);
        st.hudAcc += dt;
        if (st.hudAcc >= 0.16) {
          st.hudAcc = 0;
          syncHud();
        }
      }

      // ===== RENDER =====
      ctx.save();
      const sh = st.effects.getShakeOffset();
      ctx.translate(sh.x, sh.y);

      // Urban Asphalt & Grass Perimeter
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, '#0F172A');
      bg.addColorStop(1, '#1E293B');
      ctx.fillStyle = bg;
      ctx.fillRect(-10, -10, GAME_W + 20, GAME_H + 20);

      // Outer Perimeter Highway Ring
      ctx.fillStyle = '#334155';
      roundRectPath(ctx, LOT_X - 38, LOT_Y - 38, LOT_W + 76, LOT_H + 76, 22);
      ctx.fill();

      // Dashed yellow highway lane lines
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 10]);
      roundRectPath(ctx, LOT_X - 20, LOT_Y - 20, LOT_W + 40, LOT_H + 40, 14);
      ctx.stroke();
      ctx.restore();

      // Parking Lot Slab
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      roundRectPath(ctx, LOT_X, LOT_Y, LOT_W, LOT_H, 10);
      ctx.fill();
      ctx.stroke();

      // Parking stall markings
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < GRID_N; i++) {
        ctx.beginPath();
        ctx.moveTo(LOT_X + i * CELL, LOT_Y + 4);
        ctx.lineTo(LOT_X + i * CELL, LOT_Y + LOT_H - 4);
        ctx.moveTo(LOT_X + 4, LOT_Y + i * CELL);
        ctx.lineTo(LOT_X + LOT_W - 4, LOT_Y + i * CELL);
        ctx.stroke();
      }

      // Concrete Bollard Walls
      for (const w of levelDef.walls) {
        ctx.save();
        ctx.fillStyle = '#EF4444';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        if (w.side === 'top') {
          roundRectPath(ctx, LOT_X + w.index * CELL + 4, LOT_Y - 8, CELL - 8, 10, 4);
        } else if (w.side === 'bottom') {
          roundRectPath(ctx, LOT_X + w.index * CELL + 4, LOT_Y + LOT_H - 2, CELL - 8, 10, 4);
        } else if (w.side === 'left') {
          roundRectPath(ctx, LOT_X - 8, LOT_Y + w.index * CELL + 4, 10, CELL - 8, 4);
        } else {
          roundRectPath(ctx, LOT_X + LOT_W - 2, LOT_Y + w.index * CELL + 4, 10, CELL - 8, 4);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Cars
      for (const car of st.cars) {
        if (car.status === 'gone') continue;
        ctx.save();
        if (car.status === 'crane') {
          ctx.globalAlpha = Math.max(0.15, 1 - car.craneLift * 0.85);
          // Crane cable
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(car.x + car.w / 2, 0);
          ctx.lineTo(car.x + car.w / 2, car.y + car.h / 2);
          ctx.stroke();
        }

        // Car shadow
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        roundRectPath(ctx, car.x + 2, car.y + 5, car.w, car.h, 11);
        ctx.fill();

        // Car body
        const grad = ctx.createLinearGradient(car.x, car.y, car.x, car.y + car.h);
        grad.addColorStop(0, car.color);
        grad.addColorStop(1, '#0F172A');
        ctx.fillStyle = grad;
        ctx.strokeStyle = st.craneMode ? '#FDE047' : 'rgba(255,255,255,0.65)';
        ctx.lineWidth = st.craneMode ? 3 : 2;
        roundRectPath(ctx, car.x, car.y, car.w, car.h, 11);
        ctx.fill();
        ctx.stroke();

        // Roof & windshield
        ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
        if (car.orient === 'h') {
          roundRectPath(ctx, car.x + 12, car.y + 6, car.w - 24, car.h - 12, 6);
        } else {
          roundRectPath(ctx, car.x + 6, car.y + 12, car.w - 12, car.h - 24, 6);
        }
        ctx.fill();

        // Glowing headlights on facing edge
        ctx.fillStyle = '#FEF08A';
        if (car.orient === 'h') {
          const hx = car.dir === 1 ? car.x + car.w - 5 : car.x + 1;
          ctx.fillRect(hx, car.y + 8, 4, 8);
          ctx.fillRect(hx, car.y + car.h - 16, 4, 8);
        } else {
          const hy = car.dir === 1 ? car.y + car.h - 5 : car.y + 1;
          ctx.fillRect(car.x + 8, hy, 8, 4);
          ctx.fillRect(car.x + car.w - 16, hy, 8, 4);
        }

        // Direction arrow on roof
        const arrow =
          car.orient === 'h' ? (car.dir === 1 ? '▶' : '◀') : car.dir === 1 ? '▼' : '▲';
        drawOutlinedText(
          ctx,
          car.label ? `${car.label} ${arrow}` : arrow,
          car.x + car.w / 2,
          car.y + car.h / 2 + 1,
          car.label ? 10 : 14,
          '#FFFFFF',
          '#0F172A',
          2.8
        );
        ctx.restore();
      }

      // Crossing Pedestrians
      for (const p of st.peds) {
        ctx.save();
        // Crosswalk warning glow
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawOutlinedText(ctx, '🚶', p.x, p.y + 1, 12, '#FFFFFF', '#0F172A', 2);
        ctx.restore();
      }

      // Top Status HUD Pill
      ctx.save();
      drawGlossyPill(ctx, 16, 16, GAME_W - 32, 46, 15, '#1E293B', '#0F172A', 'rgba(255,255,255,0.22)');
      const heartsStr = '❤️'.repeat(st.hearts) + '🖤'.repeat(Math.max(0, st.maxHearts - st.hearts));
      drawOutlinedText(
        ctx,
        `${heartsStr}   •   🚗 ${remainingCars()} LEFT`,
        GAME_W / 2,
        39,
        14,
        '#FFFFFF',
        '#0F172A',
        3.5
      );

      // Combo Chain Meter
      if (st.combo >= 2) {
        drawGlossyPill(ctx, 108, 72, GAME_W - 216, 30, 14, '#F59E0B', '#B45309', '#FEF08A');
        drawOutlinedText(ctx, `🔥 CHAIN ×${st.combo} COMBO!`, GAME_W / 2, 87, 13, '#FFFFFF', '#451A03', 3);
      } else {
        drawOutlinedText(
          ctx,
          'Tap to drive forward • Swipe to reverse • Avoid 🚧 & 🚶',
          GAME_W / 2,
          88,
          11,
          '#94A3B8',
          '#0F172A',
          2.5
        );
      }
      ctx.restore();

      // Bottom Controls: SKY CRANE & RESET
      const craneCount = loadoutRef.current?.consumables['pj-crane'] || 0;
      drawGlossyPill(
        ctx,
        CRANE_BTN.x,
        CRANE_BTN.y,
        CRANE_BTN.w,
        CRANE_BTN.h,
        14,
        st.craneMode ? '#FACC15' : craneCount > 0 ? '#38BDF8' : '#334155',
        st.craneMode ? '#CA8A04' : craneCount > 0 ? '#0284C7' : '#1E293B',
        st.craneMode ? '#FFFFFF' : 'rgba(255,255,255,0.3)'
      );
      drawOutlinedText(
        ctx,
        st.craneMode ? '🏗️ TAP A CAR TO LIFT!' : `🏗️ SKY CRANE (${craneCount})`,
        CRANE_BTN.x + CRANE_BTN.w / 2,
        CRANE_BTN.y + CRANE_BTN.h / 2 + 1,
        13.5,
        st.craneMode ? '#1E1B4B' : '#FFFFFF',
        st.craneMode ? '#FEF08A' : '#0F172A',
        3
      );

      drawGlossyPill(
        ctx,
        RESET_BTN.x,
        RESET_BTN.y,
        RESET_BTN.w,
        RESET_BTN.h,
        14,
        '#F97316',
        '#C2410C',
        '#FED7AA'
      );
      drawOutlinedText(
        ctx,
        '🔄 RESET LOT',
        RESET_BTN.x + RESET_BTN.w / 2,
        RESET_BTN.y + RESET_BTN.h / 2 + 1,
        13.5,
        '#FFFFFF',
        '#431407',
        3.5
      );

      st.effects.draw(ctx);
      ctx.restore();

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
    };
  }, [level, difficulty, restartSignal]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    />
  );
};

export default ParkingJam;
