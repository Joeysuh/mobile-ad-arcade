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
  difficultyMultiplier,
  difficultyRewardMult,
  GAME_H,
  GAME_W,
  GameComponentProps,
  GamePhase,
} from '../engine/types';

const MAX_LEVEL = 20;
const ARENA_L = 14;
const ARENA_R = GAME_W - 14;
// Keep top HUD strictly below y=38px (no collision with .game-badge-float)
const TOP_HUD_Y = 40;
const TOP_HUD_H = 36;
const ARENA_T = 84;
const ARENA_B = 648;

const CLONE_BTN = { x: 14, y: 666, w: 142, h: 48 };
const SHURIKEN_BTN = { x: 164, y: 666, w: 138, h: 48 };
const RETRY_BTN = { x: 310, y: 666, w: 96, h: 48 };

type FoeKind = 'grunt' | 'gunner' | 'turret' | 'drone' | 'shield' | 'sniper' | 'boss';
type BossPattern = 'shogun' | 'oni' | 'ronin' | 'emperor';

interface FoeSpec {
  x: number;
  y: number;
  kind: FoeKind;
  hp?: number;
  patrolDx?: number;
  bossName?: string;
  bossEmoji?: string;
  bossColor?: string;
  bossPattern?: BossPattern;
}

interface BarrelSpec {
  x: number;
  y: number;
}

interface TripwireSpec {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  switchX: number;
  switchY: number;
}

interface SlashStage {
  name: string;
  bgTop: string;
  bgBot: string;
  accent: string;
  startX: number;
  startY: number;
  foes: FoeSpec[];
  barrels?: BarrelSpec[];
  tripwires?: TripwireSpec[];
}

const STAGES: SlashStage[] = [
  // === ACT I: NEON CITY (1-5) ===
  {
    name: 'Neon Rooftop',
    bgTop: '#0F172A',
    bgBot: '#312E81',
    accent: '#22D3EE',
    startX: 210,
    startY: 585,
    barrels: [{ x: 210, y: 310 }],
    foes: [
      { x: 120, y: 375, kind: 'grunt' },
      { x: 300, y: 375, kind: 'grunt' },
      { x: 165, y: 270, kind: 'grunt' },
      { x: 255, y: 270, kind: 'grunt' },
      { x: 210, y: 165, kind: 'gunner' },
    ],
  },
  {
    name: 'Crossfire Alley',
    bgTop: '#1E1B4B',
    bgBot: '#4C1D95',
    accent: '#A855F7',
    startX: 210,
    startY: 590,
    barrels: [
      { x: 100, y: 295 },
      { x: 320, y: 295 },
    ],
    foes: [
      { x: 96, y: 205, kind: 'gunner' },
      { x: 324, y: 205, kind: 'gunner' },
      { x: 155, y: 400, kind: 'grunt' },
      { x: 265, y: 400, kind: 'grunt' },
      { x: 210, y: 145, kind: 'grunt' },
    ],
  },
  {
    name: 'Laser Gallery',
    bgTop: '#09090B',
    bgBot: '#831843',
    accent: '#F43F5E',
    startX: 210,
    startY: 590,
    tripwires: [{ x1: 24, y1: 350, x2: 260, y2: 350, switchX: 355, switchY: 350 }],
    barrels: [{ x: 210, y: 215 }],
    foes: [
      { x: 82, y: 165, kind: 'turret' },
      { x: 338, y: 165, kind: 'turret' },
      { x: 210, y: 280, kind: 'drone', patrolDx: 95 },
      { x: 135, y: 455, kind: 'gunner' },
      { x: 285, y: 455, kind: 'gunner' },
    ],
  },
  {
    name: 'Iron Vanguard',
    bgTop: '#082F49',
    bgBot: '#1E1B4B',
    accent: '#38BDF8',
    startX: 210,
    startY: 590,
    barrels: [{ x: 210, y: 390 }],
    foes: [
      { x: 210, y: 185, kind: 'shield' },
      { x: 110, y: 295, kind: 'drone', patrolDx: 75 },
      { x: 310, y: 295, kind: 'drone', patrolDx: -75 },
      { x: 88, y: 445, kind: 'turret' },
      { x: 332, y: 445, kind: 'turret' },
      { x: 210, y: 495, kind: 'grunt' },
    ],
  },
  {
    name: 'CYBER SHOGUN',
    bgTop: '#450A0A',
    bgBot: '#18181B',
    accent: '#EF4444',
    startX: 210,
    startY: 595,
    barrels: [
      { x: 75, y: 300 },
      { x: 345, y: 300 },
    ],
    foes: [
      {
        x: 210,
        y: 220,
        kind: 'boss',
        hp: 8,
        bossName: 'CYBER SHOGUN',
        bossEmoji: '👹',
        bossColor: '#DC2626',
        bossPattern: 'shogun',
      },
      { x: 88, y: 390, kind: 'gunner' },
      { x: 332, y: 390, kind: 'gunner' },
    ],
  },

  // === ACT II: CRIMSON FOUNDRY (6-10) ===
  {
    name: 'Skyline Sniper',
    bgTop: '#064E3B',
    bgBot: '#0F172A',
    accent: '#34D399',
    startX: 210,
    startY: 590,
    tripwires: [{ x1: 150, y1: 375, x2: 396, y2: 375, switchX: 64, switchY: 375 }],
    barrels: [{ x: 315, y: 215 }],
    foes: [
      { x: 92, y: 165, kind: 'sniper' },
      { x: 330, y: 165, kind: 'gunner' },
      { x: 210, y: 280, kind: 'drone', patrolDx: 110 },
      { x: 125, y: 470, kind: 'grunt' },
      { x: 210, y: 445, kind: 'shield' },
      { x: 295, y: 470, kind: 'grunt' },
    ],
  },
  {
    name: 'Bullet-Time Dojo',
    bgTop: '#3B0764',
    bgBot: '#0F172A',
    accent: '#C084FC',
    startX: 210,
    startY: 595,
    barrels: [
      { x: 120, y: 265 },
      { x: 300, y: 265 },
    ],
    foes: [
      { x: 78, y: 165, kind: 'turret' },
      { x: 342, y: 165, kind: 'turret' },
      { x: 210, y: 155, kind: 'sniper' },
      { x: 78, y: 380, kind: 'turret' },
      { x: 342, y: 380, kind: 'turret' },
      { x: 210, y: 270, kind: 'drone', patrolDx: 95 },
      { x: 210, y: 455, kind: 'gunner' },
    ],
  },
  {
    name: 'Crimson Spire',
    bgTop: '#7F1D1D',
    bgBot: '#1E1B4B',
    accent: '#FB7185',
    startX: 210,
    startY: 595,
    tripwires: [
      { x1: 24, y1: 310, x2: 185, y2: 310, switchX: 210, switchY: 310 },
      { x1: 235, y1: 310, x2: 396, y2: 310, switchX: 210, switchY: 310 },
    ],
    barrels: [{ x: 210, y: 205 }],
    foes: [
      { x: 115, y: 165, kind: 'sniper' },
      { x: 305, y: 165, kind: 'sniper' },
      { x: 210, y: 235, kind: 'drone', patrolDx: 115 },
      { x: 90, y: 400, kind: 'shield' },
      { x: 330, y: 400, kind: 'shield' },
      { x: 210, y: 470, kind: 'gunner' },
    ],
  },
  {
    name: 'Phantom Gauntlet',
    bgTop: '#1E293B',
    bgBot: '#701A75',
    accent: '#E879F9',
    startX: 210,
    startY: 595,
    tripwires: [{ x1: 24, y1: 425, x2: 396, y2: 425, switchX: 356, switchY: 485 }],
    barrels: [
      { x: 84, y: 205 },
      { x: 336, y: 205 },
      { x: 210, y: 340 },
    ],
    foes: [
      { x: 82, y: 150, kind: 'turret' },
      { x: 210, y: 145, kind: 'sniper' },
      { x: 338, y: 150, kind: 'turret' },
      { x: 210, y: 265, kind: 'drone', patrolDx: 120 },
      { x: 130, y: 355, kind: 'shield' },
      { x: 290, y: 355, kind: 'shield' },
      { x: 110, y: 495, kind: 'gunner' },
      { x: 310, y: 495, kind: 'gunner' },
    ],
  },
  {
    name: 'NEON ONI',
    bgTop: '#09090B',
    bgBot: '#9F1239',
    accent: '#F43F5E',
    startX: 210,
    startY: 600,
    tripwires: [{ x1: 24, y1: 355, x2: 200, y2: 355, switchX: 355, switchY: 355 }],
    barrels: [
      { x: 90, y: 260 },
      { x: 330, y: 260 },
    ],
    foes: [
      {
        x: 210,
        y: 210,
        kind: 'boss',
        hp: 12,
        patrolDx: 78,
        bossName: 'NEON ONI',
        bossEmoji: '👺',
        bossColor: '#E11D48',
        bossPattern: 'oni',
      },
      { x: 78, y: 170, kind: 'turret' },
      { x: 342, y: 170, kind: 'turret' },
      { x: 120, y: 465, kind: 'shield' },
      { x: 300, y: 465, kind: 'gunner' },
    ],
  },

  // === ACT III: CYBER UNDERWORLD (11-15) ===
  {
    name: 'Acid Reactor',
    bgTop: '#022C22',
    bgBot: '#14532D',
    accent: '#4ADE80',
    startX: 210,
    startY: 595,
    barrels: [
      { x: 110, y: 230 },
      { x: 210, y: 315 },
      { x: 310, y: 230 },
      { x: 210, y: 430 },
    ],
    foes: [
      { x: 90, y: 165, kind: 'sniper' },
      { x: 330, y: 165, kind: 'sniper' },
      { x: 155, y: 315, kind: 'shield' },
      { x: 265, y: 315, kind: 'shield' },
      { x: 210, y: 210, kind: 'drone', patrolDx: 120 },
      { x: 100, y: 480, kind: 'gunner' },
      { x: 320, y: 480, kind: 'gunner' },
    ],
  },
  {
    name: 'Voltage Vault',
    bgTop: '#0C4A6E',
    bgBot: '#09090B',
    accent: '#06B6D4',
    startX: 210,
    startY: 595,
    tripwires: [
      { x1: 24, y1: 250, x2: 396, y2: 250, switchX: 60, switchY: 325 },
      { x1: 24, y1: 420, x2: 396, y2: 420, switchX: 360, switchY: 495 },
    ],
    barrels: [
      { x: 210, y: 175 },
      { x: 345, y: 335 },
    ],
    foes: [
      { x: 85, y: 165, kind: 'turret' },
      { x: 335, y: 165, kind: 'turret' },
      { x: 210, y: 335, kind: 'drone', patrolDx: 110 },
      { x: 115, y: 345, kind: 'sniper' },
      { x: 120, y: 500, kind: 'shield' },
      { x: 300, y: 500, kind: 'grunt' },
    ],
  },
  {
    name: 'Amber Overpass',
    bgTop: '#451A03',
    bgBot: '#1E1B4B',
    accent: '#F59E0B',
    startX: 210,
    startY: 595,
    barrels: [
      { x: 100, y: 370 },
      { x: 320, y: 370 },
      { x: 210, y: 200 },
    ],
    foes: [
      { x: 75, y: 155, kind: 'sniper' },
      { x: 210, y: 145, kind: 'turret' },
      { x: 345, y: 155, kind: 'sniper' },
      { x: 210, y: 280, kind: 'shield' },
      { x: 120, y: 440, kind: 'gunner' },
      { x: 300, y: 440, kind: 'gunner' },
      { x: 210, y: 470, kind: 'drone', patrolDx: 105 },
    ],
  },
  {
    name: 'Mirror Corridor',
    bgTop: '#172554',
    bgBot: '#581C87',
    accent: '#818CF8',
    startX: 210,
    startY: 600,
    tripwires: [
      { x1: 210, y1: 120, x2: 210, y2: 430, switchX: 210, switchY: 490 },
    ],
    barrels: [
      { x: 105, y: 265 },
      { x: 315, y: 265 },
    ],
    foes: [
      { x: 95, y: 165, kind: 'turret' },
      { x: 325, y: 165, kind: 'turret' },
      { x: 105, y: 340, kind: 'shield' },
      { x: 315, y: 340, kind: 'shield' },
      { x: 75, y: 465, kind: 'sniper' },
      { x: 345, y: 465, kind: 'sniper' },
      { x: 145, y: 220, kind: 'grunt' },
      { x: 275, y: 220, kind: 'grunt' },
    ],
  },
  {
    name: 'VOID RONIN',
    bgTop: '#2E1065',
    bgBot: '#09090B',
    accent: '#A855F7',
    startX: 210,
    startY: 600,
    tripwires: [
      { x1: 24, y1: 350, x2: 170, y2: 350, switchX: 210, switchY: 350 },
      { x1: 250, y1: 350, x2: 396, y2: 350, switchX: 210, switchY: 350 },
    ],
    barrels: [
      { x: 78, y: 230 },
      { x: 342, y: 230 },
    ],
    foes: [
      {
        x: 210,
        y: 205,
        kind: 'boss',
        hp: 15,
        patrolDx: 105,
        bossName: 'VOID RONIN',
        bossEmoji: '⚔️',
        bossColor: '#7C3AED',
        bossPattern: 'ronin',
      },
      { x: 78, y: 155, kind: 'sniper' },
      { x: 342, y: 155, kind: 'sniper' },
      { x: 115, y: 465, kind: 'shield' },
      { x: 305, y: 465, kind: 'shield' },
    ],
  },

  // === ACT IV: OMEGA CITADEL (16-20) ===
  {
    name: 'Sniper Sanctum',
    bgTop: '#4C0519',
    bgBot: '#0F172A',
    accent: '#FB7185',
    startX: 210,
    startY: 600,
    barrels: [
      { x: 100, y: 175 },
      { x: 320, y: 175 },
      { x: 210, y: 385 },
    ],
    foes: [
      { x: 74, y: 145, kind: 'sniper' },
      { x: 210, y: 140, kind: 'sniper' },
      { x: 346, y: 145, kind: 'sniper' },
      { x: 210, y: 265, kind: 'drone', patrolDx: 125 },
      { x: 105, y: 375, kind: 'shield' },
      { x: 315, y: 375, kind: 'shield' },
      { x: 145, y: 495, kind: 'gunner' },
      { x: 275, y: 495, kind: 'gunner' },
    ],
  },
  {
    name: 'Shogun Armory',
    bgTop: '#1C1917',
    bgBot: '#7C2D12',
    accent: '#FB923C',
    startX: 210,
    startY: 600,
    tripwires: [{ x1: 24, y1: 295, x2: 396, y2: 295, switchX: 210, switchY: 220 }],
    barrels: [
      { x: 80, y: 390 },
      { x: 340, y: 390 },
      { x: 210, y: 170 },
    ],
    foes: [
      { x: 90, y: 160, kind: 'turret' },
      { x: 330, y: 160, kind: 'turret' },
      { x: 210, y: 360, kind: 'shield' },
      { x: 115, y: 445, kind: 'shield' },
      { x: 305, y: 445, kind: 'shield' },
      { x: 74, y: 235, kind: 'sniper' },
      { x: 346, y: 235, kind: 'sniper' },
      { x: 210, y: 495, kind: 'drone', patrolDx: 105 },
    ],
  },
  {
    name: 'Hypergrid Core',
    bgTop: '#083344',
    bgBot: '#3B0764',
    accent: '#22D3EE',
    startX: 210,
    startY: 600,
    tripwires: [
      { x1: 24, y1: 235, x2: 396, y2: 235, switchX: 356, switchY: 165 },
      { x1: 24, y1: 415, x2: 396, y2: 415, switchX: 64, switchY: 485 },
    ],
    barrels: [
      { x: 210, y: 325 },
      { x: 115, y: 170 },
      { x: 305, y: 170 },
    ],
    foes: [
      { x: 78, y: 155, kind: 'turret' },
      { x: 210, y: 145, kind: 'sniper' },
      { x: 342, y: 155, kind: 'turret' },
      { x: 210, y: 280, kind: 'drone', patrolDx: 128 },
      { x: 110, y: 345, kind: 'shield' },
      { x: 310, y: 345, kind: 'shield' },
      { x: 130, y: 495, kind: 'gunner' },
      { x: 290, y: 495, kind: 'gunner' },
    ],
  },
  {
    name: 'Eclipse Bridge',
    bgTop: '#0F172A',
    bgBot: '#881337',
    accent: '#F472B6',
    startX: 210,
    startY: 602,
    tripwires: [
      { x1: 24, y1: 290, x2: 185, y2: 290, switchX: 64, switchY: 365 },
      { x1: 235, y1: 290, x2: 396, y2: 290, switchX: 356, switchY: 365 },
    ],
    barrels: [
      { x: 76, y: 185 },
      { x: 344, y: 185 },
      { x: 210, y: 425 },
    ],
    foes: [
      { x: 115, y: 150, kind: 'sniper' },
      { x: 305, y: 150, kind: 'sniper' },
      { x: 210, y: 165, kind: 'turret' },
      { x: 210, y: 250, kind: 'drone', patrolDx: 125 },
      { x: 125, y: 365, kind: 'shield' },
      { x: 295, y: 365, kind: 'shield' },
      { x: 80, y: 485, kind: 'gunner' },
      { x: 210, y: 500, kind: 'turret' },
      { x: 340, y: 485, kind: 'gunner' },
    ],
  },
  {
    name: 'OMEGA EMPEROR',
    bgTop: '#09090B',
    bgBot: '#78350F',
    accent: '#FACC15',
    startX: 210,
    startY: 605,
    tripwires: [
      { x1: 24, y1: 355, x2: 175, y2: 355, switchX: 210, switchY: 355 },
      { x1: 245, y1: 355, x2: 396, y2: 355, switchX: 210, switchY: 355 },
    ],
    barrels: [
      { x: 75, y: 255 },
      { x: 345, y: 255 },
      { x: 210, y: 485 },
    ],
    foes: [
      {
        x: 210,
        y: 205,
        kind: 'boss',
        hp: 20,
        patrolDx: 92,
        bossName: 'OMEGA EMPEROR',
        bossEmoji: '👑',
        bossColor: '#F59E0B',
        bossPattern: 'emperor',
      },
      { x: 76, y: 150, kind: 'sniper' },
      { x: 344, y: 150, kind: 'sniper' },
      { x: 110, y: 455, kind: 'shield' },
      { x: 310, y: 455, kind: 'shield' },
    ],
  },
];

interface FoeEntity extends FoeSpec {
  id: number;
  baseX: number;
  hp: number;
  maxHp: number;
  r: number;
  fireCd: number;
  chargeFlash: number;
  hitFlash: number;
  alive: boolean;
  // Shielded Samurai
  shieldUp: boolean;
  shieldAngle: number;
  // Sniper / Emperor telegraph
  aimAngle: number;
  aimLocked: boolean;
  sniperLaserAlpha: number;
  sniperCd: number;
}

interface BarrelEntity extends BarrelSpec {
  id: number;
  r: number;
  alive: boolean;
  hitFlash: number;
}

interface TripwireEntity extends TripwireSpec {
  id: number;
  active: boolean;
  pulseOffset: number;
  phaseCd: number;
}

interface LaserBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  parried: boolean;
  homing: boolean;
  isSniper: boolean;
  life: number;
}

interface Shuriken {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  life: number;
}

interface SlashArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

interface SplitHalf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vRot: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
  side: 1 | -1;
}

interface SlashState {
  phase: GamePhase;
  stage: SlashStage;
  elapsed: number;
  hitstop: number;
  score: number;
  parryCount: number;
  maxChain: number;
  stylePts: number;

  // Player
  px: number;
  py: number;
  hp: number;
  maxHp: number;
  invuln: number;
  stamina: number;
  maxStamina: number;
  shurikenCd: number;
  shurikenMaxCd: number;

  // Bullet-Time Aim
  aiming: boolean;
  aimOriginX: number;
  aimOriginY: number;
  aimTargetX: number;
  aimTargetY: number;
  btFlash: number;

  foes: FoeEntity[];
  barrels: BarrelEntity[];
  tripwires: TripwireEntity[];
  bolts: LaserBolt[];
  shurikens: Shuriken[];
  slashes: SlashArc[];
  splits: SplitHalf[];
  effects: EffectsManager;
  hudAcc: number;
}

function distPtToSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function segIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): { hit: boolean; x: number; y: number } {
  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return { hit: false, x: 0, y: 0 };
  const t = ((cx - ax) * sY - (cy - ay) * sX) / denom;
  const u = ((cx - ax) * rY - (cy - ay) * rX) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { hit: true, x: ax + t * rX, y: ay + t * rY };
  }
  return { hit: false, x: 0, y: 0 };
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function hitRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function getStyleRank(pts: number): { rank: string; color: string; coinMult: number; glow: string } {
  if (pts >= 2400) return { rank: 'SSS', color: '#F472B6', coinMult: 1.8, glow: '#EC4899' };
  if (pts >= 1750) return { rank: 'S+', color: '#FDE047', coinMult: 1.6, glow: '#FACC15' };
  if (pts >= 1200) return { rank: 'S', color: '#FACC15', coinMult: 1.4, glow: '#EAB308' };
  if (pts >= 780) return { rank: 'A', color: '#38BDF8', coinMult: 1.25, glow: '#0EA5E9' };
  if (pts >= 450) return { rank: 'B', color: '#4ADE80', coinMult: 1.15, glow: '#22C55E' };
  if (pts >= 180) return { rank: 'C', color: '#FB923C', coinMult: 1.08, glow: '#F97316' };
  return { rank: 'D', color: '#94A3B8', coinMult: 1.0, glow: '#64748B' };
}

export const HeroSlash: React.FC<GameComponentProps> = ({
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
    const stage = STAGES[clampedLevel - 1];
    const diffMult = difficultyMultiplier(difficulty as Difficulty);
    const rewardMult = difficultyRewardMult(difficulty as Difficulty);
    const focusLv = loadoutRef.current?.upgrades['hl-focus'] || 0;
    const bladeLv = loadoutRef.current?.upgrades['hl-blade'] || 0;

    const maxDashDist = 242 * (1 + focusLv * 0.22);
    const slashRadius = 24 * (1 + bladeLv * 0.28);
    const maxHp = difficulty === 'nightmare' ? 2 : difficulty === 'insane' ? 3 : 4;
    const maxStamina = 3 + focusLv;
    const shurikenMaxCd = Math.max(3.2, 5.6 - focusLv * 0.55);

    const buildFoes = (): FoeEntity[] =>
      stage.foes.map((f, idx) => {
        const hp =
          f.kind === 'boss'
            ? Math.round((f.hp || 8) * Math.sqrt(diffMult))
            : f.kind === 'turret'
              ? 2
              : f.kind === 'shield'
                ? 2
                : 1;
        return {
          ...f,
          id: idx + 1,
          baseX: f.x,
          hp,
          maxHp: hp,
          r: f.kind === 'boss' ? 32 : f.kind === 'turret' ? 19 : f.kind === 'shield' ? 18 : 16,
          fireCd: f.kind === 'sniper' ? 1.85 + (idx % 2) * 0.65 : 1.05 + (idx % 3) * 0.45,
          chargeFlash: 0,
          hitFlash: 0,
          alive: true,
          shieldUp: f.kind === 'shield',
          shieldAngle: Math.PI / 2,
          aimAngle: Math.PI / 2,
          aimLocked: false,
          sniperLaserAlpha: 0,
          sniperCd: 3.4,
        };
      });

    const buildBarrels = (): BarrelEntity[] =>
      (stage.barrels || []).map((b, idx) => ({
        ...b,
        id: idx + 1,
        r: 16,
        alive: true,
        hitFlash: 0,
      }));

    const buildTripwires = (): TripwireEntity[] =>
      (stage.tripwires || []).map((t, idx) => ({
        ...t,
        id: idx + 1,
        active: true,
        pulseOffset: idx * 1.3,
        phaseCd: 0,
      }));

    const st: SlashState = {
      phase: 'playing',
      stage,
      elapsed: 0,
      hitstop: 0,
      score: 0,
      parryCount: 0,
      maxChain: 1,
      stylePts: 0,
      px: stage.startX,
      py: stage.startY,
      hp: maxHp,
      maxHp,
      invuln: 0.6,
      stamina: maxStamina,
      maxStamina,
      shurikenCd: 0,
      shurikenMaxCd,
      aiming: false,
      aimOriginX: stage.startX,
      aimOriginY: stage.startY,
      aimTargetX: stage.startX,
      aimTargetY: stage.startY - 120,
      btFlash: 0,
      foes: buildFoes(),
      barrels: buildBarrels(),
      tripwires: buildTripwires(),
      bolts: [],
      shurikens: [],
      slashes: [],
      splits: [],
      effects: new EffectsManager(),
      hudAcc: 0,
    };

    const hasBoss = stage.foes.some((f) => f.kind === 'boss');
    if (hasBoss) {
      audio.playBossHorn();
      st.effects.popup(GAME_W / 2, 165, `⚠️ BOSS: ${stage.name}`, stage.accent, 1.15);
    }

    const aliveFoes = () => st.foes.filter((f) => f.alive).length;

    const getFoeColor = (f: FoeEntity): string => {
      if (f.kind === 'boss') return f.bossColor || '#DC2626';
      if (f.kind === 'turret') return '#7C3AED';
      if (f.kind === 'drone') return '#F97316';
      if (f.kind === 'sniper') return '#0EA5E9';
      if (f.kind === 'shield') return '#10B981';
      if (f.kind === 'gunner') return '#E11D48';
      return '#FB7185';
    };

    const spawnSplitDeath = (f: FoeEntity, slashAngle: number) => {
      const col = getFoeColor(f);
      const perp = slashAngle + Math.PI / 2;
      const spd = 85 + Math.random() * 45;
      for (const side of [-1, 1] as const) {
        st.splits.push({
          x: f.x + Math.cos(perp) * side * 4,
          y: f.y + Math.sin(perp) * side * 4,
          vx: Math.cos(perp) * side * spd + (Math.random() - 0.5) * 30,
          vy: Math.sin(perp) * side * spd - 35,
          angle: slashAngle,
          vRot: side * (3.5 + Math.random() * 2.5),
          r: f.r,
          color: col,
          life: 0.48,
          maxLife: 0.48,
          side,
        });
      }
      st.effects.ring(f.x, f.y, '#FFFFFF', f.r * 0.8);
      st.effects.burst(f.x, f.y, 20, [col, '#FDE047', '#FFFFFF'], 220, 3.8, 220);
    };

    const syncHud = () => {
      const total = st.foes.length;
      const rank = getStyleRank(st.stylePts);
      onHudRef.current({
        phase: st.phase,
        level: clampedLevel,
        maxLevel: MAX_LEVEL,
        score: Math.round(st.score),
        coinsEarned: 0,
        progress: (total - aliveFoes()) / Math.max(1, total),
        headline: `⚔️ ${aliveFoes()} FOES • ❤️ ${st.hp}/${st.maxHp} • RANK ${rank.rank}`,
        badge: st.aiming ? '⏱️ BULLET-TIME 0.16×' : `STAGE ${clampedLevel}: ${stage.name}`,
      });
    };

    const triggerWinIfCleared = () => {
      if (aliveFoes() === 0 && st.phase === 'playing') {
        st.phase = 'won';
        const rank = getStyleRank(st.stylePts);
        if (rank.coinMult >= 1.4) audio.playJackpot();
        else audio.playWin();
        const baseCoins = 95 + clampedLevel * 24 + st.parryCount * 20;
        const coins = Math.round(baseCoins * rewardMult * rank.coinMult);
        st.score += st.stylePts;
        st.effects.confetti(GAME_W / 2, 180, rank.rank === 'SSS' ? 42 : 26);
        st.effects.popup(
          GAME_W / 2,
          170,
          `🏆 ${rank.rank}-RANK! +${Math.round((rank.coinMult - 1) * 100)}% COINS`,
          rank.color,
          1.15
        );
        onWinRef.current(coins, Math.round(st.score));
        syncHud();
      }
    };

    const detonateBarrel = (barrel: BarrelEntity) => {
      if (!barrel.alive) return;
      barrel.alive = false;
      const blastR = 102;
      audio.playExplosion();
      st.hitstop = Math.max(st.hitstop, 0.045);
      st.effects.addShake(15);
      st.effects.ring(barrel.x, barrel.y, '#FB923C', 28);
      st.effects.ring(barrel.x, barrel.y, '#FDE047', 16);
      st.effects.burst(barrel.x, barrel.y, 28, ['#FDE047', '#F97316', '#EF4444', '#FFFFFF'], 260, 5, 160);
      st.effects.popup(barrel.x, barrel.y - 26, '💥 BOOM!', '#FDE047', 1.25);

      // Clear enemy bolts inside blast
      for (let i = st.bolts.length - 1; i >= 0; i--) {
        const b = st.bolts[i];
        if (!b.parried && Math.hypot(b.x - barrel.x, b.y - barrel.y) <= blastR) {
          st.bolts.splice(i, 1);
        }
      }

      // Damage enemies & shatter shields
      let blastKills = 0;
      for (const f of st.foes) {
        if (!f.alive) continue;
        const d = Math.hypot(f.x - barrel.x, f.y - barrel.y);
        if (d <= blastR + f.r) {
          if (f.shieldUp) {
            f.shieldUp = false;
            st.effects.popup(f.x, f.y - 38, 'SHIELD SHATTERED!', '#38BDF8', 0.95);
            st.stylePts += 160;
          }
          const dmg = f.kind === 'boss' ? 3 : f.hp;
          f.hp -= dmg;
          f.hitFlash = 0.22;
          if (f.hp <= 0) {
            f.alive = false;
            blastKills++;
            st.score += f.kind === 'boss' ? 1400 : 280;
            st.stylePts += f.kind === 'boss' ? 700 : 220;
            spawnSplitDeath(f, Math.atan2(f.y - barrel.y, f.x - barrel.x));
          } else {
            st.effects.popup(f.x, f.y - 26, `-${dmg} 🔥`, '#FB923C', 1.05);
          }
        }
      }
      if (blastKills >= 2) {
        st.stylePts += blastKills * 180;
        st.score += blastKills * 180;
        audio.playChainCombo(blastKills + 2);
        st.effects.popup(barrel.x, barrel.y - 52, `🔥 ${blastKills}× BLAST KILL!`, '#FDE047', 1.18);
      }

      // Chain reaction on other fuel barrels
      for (const other of st.barrels) {
        if (other.alive && Math.hypot(other.x - barrel.x, other.y - barrel.y) <= blastR + other.r) {
          detonateBarrel(other);
        }
      }

      // Trigger tripwire switches inside blast
      for (const tw of st.tripwires) {
        if (tw.active && Math.hypot(tw.switchX - barrel.x, tw.switchY - barrel.y) <= blastR) {
          tw.active = false;
          st.stylePts += 140;
          st.effects.popup(tw.switchX, tw.switchY - 18, '⚡ LASER CUT!', '#4ADE80', 1.0);
        }
      }

      triggerWinIfCleared();
    };

    const addCrescentSlash = (x1: number, y1: number, x2: number, y2: number, color: string, width: number) => {
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const len = Math.hypot(x2 - x1, y2 - y1);
      const curve = Math.min(44, Math.max(14, len * 0.2)) * (Math.random() > 0.5 ? 1 : -1);
      const perp = ang + Math.PI / 2;
      st.slashes.push({
        x1,
        y1,
        x2,
        y2,
        cx: mx + Math.cos(perp) * curve,
        cy: my + Math.sin(perp) * curve,
        life: 0.34,
        maxLife: 0.34,
        color,
        width,
      });
    };

    const executeSlash = (x1: number, y1: number, x2: number, y2: number, isClone = false) => {
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      const trail = loadoutRef.current?.trailSkin || getTrailSkin();
      const slashAngle = Math.atan2(y2 - y1, x2 - x1);
      addCrescentSlash(x1, y1, x2, y2, isClone ? '#C084FC' : trail.primary, isClone ? 9 : 13);

      if (!isClone) {
        st.px = Math.max(ARENA_L + 18, Math.min(ARENA_R - 18, x2));
        st.py = Math.max(ARENA_T + 18, Math.min(ARENA_B - 18, y2));
        st.invuln = Math.max(st.invuln, 0.32);
        audio.playSlash();

        // Check phasing through active laser tripwires during i-frames
        for (const tw of st.tripwires) {
          if (!tw.active) continue;
          const cross = segIntersect(x1, y1, x2, y2, tw.x1, tw.y1, tw.x2, tw.y2);
          if (cross.hit) {
            st.stylePts += 130;
            st.score += 100;
            tw.phaseCd = 0.4;
            audio.playDash();
            st.effects.burst(cross.x, cross.y, 10, ['#22D3EE', '#FFFFFF'], 140);
            st.effects.popup(cross.x, cross.y - 20, '👻 PHASE!', '#22D3EE', 1.0);
          }
        }
      }

      // 0. Check Laser Tripwire Switch Boxes!
      for (const tw of st.tripwires) {
        if (!tw.active) continue;
        if (distPtToSeg(tw.switchX, tw.switchY, x1, y1, x2, y2) <= slashRadius + 16) {
          tw.active = false;
          st.stylePts += 190;
          st.score += 150;
          audio.playZap();
          st.effects.ring(tw.switchX, tw.switchY, '#4ADE80', 18);
          st.effects.burst(tw.switchX, tw.switchY, 16, ['#4ADE80', '#FDE047', '#FFFFFF'], 170);
          st.effects.popup(tw.switchX, tw.switchY - 22, '⚡ LASER CUT!', '#4ADE80', 1.05);
        }
      }

      // 1. Check Fuel Barrels!
      for (const b of st.barrels) {
        if (!b.alive) continue;
        if (distPtToSeg(b.x, b.y, x1, y1, x2, y2) <= b.r + slashRadius) {
          detonateBarrel(b);
        }
      }

      // 2. Check PERFECT PARRY on enemy plasma & sniper bolts!
      let parries = 0;
      for (const b of st.bolts) {
        if (b.parried) continue;
        if (distPtToSeg(b.x, b.y, x1, y1, x2, y2) <= slashRadius + 12) {
          b.parried = true;
          b.homing = true;
          b.life = 2.8;
          let nearest: FoeEntity | null = null;
          let bestD = Infinity;
          for (const f of st.foes) {
            if (!f.alive) continue;
            const d = Math.hypot(f.x - b.x, f.y - b.y);
            if (d < bestD) {
              bestD = d;
              nearest = f;
            }
          }
          const spd = b.isSniper ? 680 : 560;
          if (nearest) {
            const ang = Math.atan2(nearest.y - b.y, nearest.x - b.x);
            b.vx = Math.cos(ang) * spd;
            b.vy = Math.sin(ang) * spd;
          } else {
            b.vx = -b.vx * 2.2;
            b.vy = -b.vy * 2.2;
          }
          parries++;
          st.parryCount++;
          st.stylePts += b.isSniper ? 420 : 320;
          st.score += b.isSniper ? 480 : 350;
          st.stamina = st.maxStamina; // Full stamina refund on Perfect Parry!
          st.hitstop = Math.max(st.hitstop, 0.055);
          audio.playParry();
          st.effects.addShake(11);
          st.effects.ring(b.x, b.y, '#FDE047', 28);
          st.effects.burst(b.x, b.y, 20, ['#FDE047', '#38BDF8', '#FFFFFF'], 240);
          st.effects.popup(
            b.x,
            b.y - 26,
            b.isSniper ? '⚡ SNIPER PARRY!' : '🛡️ PERFECT PARRY!',
            '#FDE047',
            1.22
          );
        }
      }

      // 3. Check enemy cleaves along slash line!
      let kills = 0;
      const slashDmg = 1 + (bladeLv >= 2 ? 1 : 0);
      for (const f of st.foes) {
        if (!f.alive) continue;
        if (distPtToSeg(f.x, f.y, x1, y1, x2, y2) <= f.r + slashRadius) {
          // Shielded Samurai directional check!
          if (f.shieldUp && !isClone) {
            const incomingAngle = Math.atan2(y1 - f.y, x1 - f.x);
            if (angleDiff(incomingAngle, f.shieldAngle) < Math.PI * 0.44) {
              // Blocked from the front!
              f.hitFlash = 0.08;
              audio.playRicochet(1.2);
              st.effects.addShake(4);
              st.effects.ring(f.x + Math.cos(f.shieldAngle) * 16, f.y + Math.sin(f.shieldAngle) * 16, '#38BDF8', 12);
              st.effects.burst(
                f.x + Math.cos(f.shieldAngle) * 16,
                f.y + Math.sin(f.shieldAngle) * 16,
                10,
                ['#38BDF8', '#FFFFFF'],
                150
              );
              st.effects.popup(f.x, f.y - 28, '🛡️ BLOCKED! DASH BEHIND', '#38BDF8', 0.88);
              continue;
            } else {
              // Backstab shatters the shield!
              f.shieldUp = false;
              f.hp -= slashDmg + 1;
              st.stylePts += 240;
              st.effects.popup(f.x, f.y - 36, '🗡️ BACKSTAB!', '#FDE047', 1.12);
              audio.playCrit();
            }
          } else {
            f.hp -= slashDmg;
          }

          f.hitFlash = 0.16;
          st.effects.burst(f.x, f.y, 12, [skin.glow, '#F43F5E', '#FFFFFF'], 175);
          if (f.hp <= 0) {
            f.alive = false;
            kills++;
            st.score += f.kind === 'boss' ? 1400 : f.kind === 'shield' ? 320 : f.kind === 'sniper' ? 300 : 220;
            st.stylePts += f.kind === 'boss' ? 700 : f.kind === 'shield' ? 240 : 190;
            if (f.kind === 'boss') {
              st.hitstop = Math.max(st.hitstop, 0.075);
              st.effects.addShake(16);
              audio.playExplosion();
            }
            spawnSplitDeath(f, slashAngle);
          } else if (!f.shieldUp) {
            audio.playCrit();
            st.effects.popup(f.x, f.y - 26, `-${slashDmg} ⚔️`, '#FDE047', 1.0);
          }
        }
      }

      if (kills >= 2) {
        st.maxChain = Math.max(st.maxChain, kills);
        st.stylePts += kills * 210;
        st.score += kills * 200;
        st.stamina = Math.min(st.maxStamina, st.stamina + 1); // Refund dash charge on multi-kill!
        st.hitstop = Math.max(st.hitstop, 0.045);
        audio.playChainCombo(kills + 2);
        st.effects.addShake(10);
        st.effects.popup(
          (x1 + x2) / 2,
          (y1 + y2) / 2 - 24,
          `⚔️ ${kills}× MULTI-SLASH! +1 DASH`,
          '#FDE047',
          1.2
        );
      } else if (kills === 1 && parries === 0) {
        audio.playPop(true);
      }

      triggerWinIfCleared();
    };

    const triggerShurikenFan = () => {
      if (st.phase !== 'playing') return;
      if (st.shurikenCd > 0) {
        st.effects.popup(st.px, st.py - 28, `SHURIKEN ${st.shurikenCd.toFixed(1)}s`, '#94A3B8', 0.9);
        return;
      }
      st.shurikenCd = st.shurikenMaxCd;
      let target: FoeEntity | null = null;
      let bestD = Infinity;
      for (const f of st.foes) {
        if (!f.alive) continue;
        const d = Math.hypot(f.x - st.px, f.y - st.py);
        if (d < bestD) {
          bestD = d;
          target = f;
        }
      }
      const baseAng = target ? Math.atan2(target.y - st.py, target.x - st.px) : -Math.PI / 2;
      const spd = 490;
      for (let i = -2; i <= 2; i++) {
        const a = baseAng + i * 0.18;
        st.shurikens.push({
          x: st.px + Math.cos(a) * 14,
          y: st.py + Math.sin(a) * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          rot: 0,
          life: 1.6,
        });
      }
      audio.playSlash();
      audio.playDash();
      st.stylePts += 90;
      st.effects.ring(st.px, st.py, '#22D3EE', 18);
      st.effects.popup(st.px, st.py - 26, '✦ SHURIKEN FAN!', '#22D3EE', 1.05);
      syncHud();
    };

    const triggerShadowClones = () => {
      if (st.phase !== 'playing') return;
      const count = loadoutRef.current?.consumables['hl-clone'] || 0;
      if (count <= 0) {
        st.effects.popup(GAME_W / 2, 616, 'BUY SHADOW CLONES IN SHOP!', '#FB7185', 0.92);
        audio.playGateNegative();
        return;
      }
      onConsumeRef.current?.('hl-clone');
      audio.playExplosion();
      audio.playSlash();
      st.effects.addShake(14);
      const pts: Array<[number, number, number, number]> = [
        [30, 120, 390, 560],
        [390, 120, 30, 560],
        [30, 330, 390, 330],
        [210, 96, 210, 615],
        [50, 520, 370, 180],
      ];
      pts.forEach(([x1, y1, x2, y2]) => executeSlash(x1, y1, x2, y2, true));
      st.effects.popup(GAME_W / 2, GAME_H / 2 - 40, '🥷 SHADOW CLONE STORM!', '#C084FC', 1.24);
      syncHud();
    };

    const resetStage = () => {
      st.px = stage.startX;
      st.py = stage.startY;
      st.hp = maxHp;
      st.stamina = maxStamina;
      st.shurikenCd = 0;
      st.invuln = 0.6;
      st.foes = buildFoes();
      st.barrels = buildBarrels();
      st.tripwires = buildTripwires();
      st.bolts = [];
      st.shurikens = [];
      st.slashes = [];
      st.splits = [];
      st.score = 0;
      st.stylePts = 0;
      st.parryCount = 0;
      st.aiming = false;
      audio.playPinPull();
      syncHud();
    };

    const takeDamage = (msg: string, reason: string) => {
      if (st.invuln > 0 || st.phase !== 'playing') return;
      st.hp--;
      st.invuln = 0.8;
      st.stylePts = Math.max(0, st.stylePts - 280);
      st.effects.addShake(12);
      audio.playGateNegative();
      st.effects.burst(st.px, st.py, 16, ['#FB7185', '#FFFFFF'], 170);
      st.effects.popup(st.px, st.py - 28, msg, '#FB7185', 1.1);
      if (st.hp <= 0) {
        st.phase = 'lost';
        audio.playLose();
        onLoseRef.current(reason);
        syncHud();
      }
    };

    syncHud();

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      if (hitRect(pt.x, pt.y, CLONE_BTN)) {
        triggerShadowClones();
        return;
      }
      if (hitRect(pt.x, pt.y, SHURIKEN_BTN)) {
        triggerShurikenFan();
        return;
      }
      if (hitRect(pt.x, pt.y, RETRY_BTN)) {
        resetStage();
        return;
      }

      if (st.stamina < 1) {
        st.effects.popup(st.px, st.py - 28, 'RECHARGING...', '#94A3B8', 0.9);
        return;
      }

      st.aiming = true;
      st.btFlash = 1;
      st.aimOriginX = pt.x;
      st.aimOriginY = pt.y;
      const dx = pt.x - st.px;
      const dy = pt.y - st.py;
      const d = Math.hypot(dx, dy) || 1;
      const clamped = Math.min(maxDashDist, Math.max(60, d));
      st.aimTargetX = Math.max(ARENA_L + 18, Math.min(ARENA_R - 18, st.px + (dx / d) * clamped));
      st.aimTargetY = Math.max(ARENA_T + 18, Math.min(ARENA_B - 18, st.py + (dy / d) * clamped));
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      syncHud();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pausedRef.current || !st.aiming) return;
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      const dx = pt.x - st.px;
      const dy = pt.y - st.py;
      const d = Math.hypot(dx, dy) || 1;
      const clamped = Math.min(maxDashDist, Math.max(55, d));
      st.aimTargetX = Math.max(ARENA_L + 18, Math.min(ARENA_R - 18, st.px + (dx / d) * clamped));
      st.aimTargetY = Math.max(ARENA_T + 18, Math.min(ARENA_B - 18, st.py + (dy / d) * clamped));
    };

    const onPointerUp = () => {
      if (pausedRef.current || !st.aiming) return;
      st.aiming = false;
      if (st.stamina >= 1) {
        st.stamina = Math.max(0, st.stamina - 1);
        executeSlash(st.px, st.py, st.aimTargetX, st.aimTargetY, false);
      }
      syncHud();
    };

    const onPointerCancel = () => {
      st.aiming = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'q' || k === 'e') triggerShadowClones();
      else if (k === 'f') triggerShurikenFan();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('keydown', onKeyDown);

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (!pausedRef.current && st.phase === 'playing') {
        if (st.hitstop > 0) {
          st.hitstop = Math.max(0, st.hitstop - rawDt);
        } else {
          // BULLET-TIME SLOW-MO WHILE AIMING (0.16x)!
          const dt = st.aiming ? rawDt * 0.16 : rawDt;
          st.elapsed += dt;
          if (st.btFlash > 0 && !st.aiming) st.btFlash = Math.max(0, st.btFlash - rawDt * 4.5);
          if (st.invuln > 0) st.invuln = Math.max(0, st.invuln - dt);
          if (st.shurikenCd > 0) st.shurikenCd = Math.max(0, st.shurikenCd - rawDt * (st.aiming ? 0.35 : 1));
          if (st.stamina < st.maxStamina) {
            st.stamina = Math.min(st.maxStamina, st.stamina + rawDt * (st.aiming ? 0.28 : 1.08));
          }

          // Check player standing on active laser tripwire (without i-frames)
          for (const tw of st.tripwires) {
            if (!tw.active) continue;
            if (tw.phaseCd > 0) tw.phaseCd = Math.max(0, tw.phaseCd - rawDt);
            if (st.invuln <= 0 && tw.phaseCd <= 0) {
              const d = distPtToSeg(st.px, st.py, tw.x1, tw.y1, tw.x2, tw.y2);
              if (d < 14) {
                takeDamage(
                  '-1 ❤️ LASER!',
                  'Zapped by a laser tripwire! Dash THROUGH it during i-frames or slash its switch box!'
                );
              }
            }
          }

          // Update foes & gunfire
          const fireRateMult = difficulty === 'nightmare' ? 1.45 : difficulty === 'insane' ? 1.25 : 1.0;
          for (const f of st.foes) {
            if (!f.alive) continue;
            if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - rawDt);
            if (f.patrolDx) {
              f.x = f.baseX + Math.sin(st.elapsed * (f.bossPattern === 'ronin' ? 2.4 : 1.85)) * f.patrolDx;
            }

            // Shielded samurai turns toward player smoothly
            if (f.shieldUp) {
              const desired = Math.atan2(st.py - f.y, st.px - f.x);
              let diff = desired - f.shieldAngle;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              f.shieldAngle += Math.sign(diff) * Math.min(Math.abs(diff), dt * 2.1);
            }

            // Sniper telegraphing red laser sight!
            if (f.kind === 'sniper') {
              f.fireCd -= dt * fireRateMult;
              if (f.fireCd < 1.15) {
                f.sniperLaserAlpha = Math.min(1, (1.15 - f.fireCd) / 0.85);
                if (f.fireCd > 0.34) {
                  f.aimAngle = Math.atan2(st.py - f.y, st.px - f.x);
                  f.aimLocked = false;
                } else {
                  f.aimLocked = true;
                }
              } else {
                f.sniperLaserAlpha = 0;
                f.aimLocked = false;
              }
              if (f.fireCd <= 0) {
                f.fireCd = 2.65;
                f.sniperLaserAlpha = 0;
                f.aimLocked = false;
                const spd = 395 * Math.sqrt(diffMult);
                st.bolts.push({
                  x: f.x + Math.cos(f.aimAngle) * (f.r + 6),
                  y: f.y + Math.sin(f.aimAngle) * (f.r + 6),
                  vx: Math.cos(f.aimAngle) * spd,
                  vy: Math.sin(f.aimAngle) * spd,
                  parried: false,
                  homing: false,
                  isSniper: true,
                  life: 2.5,
                });
                audio.playShoot(1.45);
              }
            } else if (f.kind === 'gunner' || f.kind === 'turret' || f.kind === 'boss') {
              f.fireCd -= dt * fireRateMult;
              f.chargeFlash = f.fireCd < 0.45 ? 1 - f.fireCd / 0.45 : 0;
              if (f.fireCd <= 0) {
                const pat = f.bossPattern;
                f.fireCd =
                  f.kind === 'boss'
                    ? pat === 'emperor'
                      ? 1.18
                      : pat === 'ronin'
                        ? 1.1
                        : 1.35
                    : f.kind === 'turret'
                      ? 1.75
                      : 2.15;
                const ang = Math.atan2(st.py - f.y, st.px - f.x);
                const spd = (f.kind === 'boss' ? 245 : 210) * Math.sqrt(diffMult);
                const count =
                  f.kind === 'boss' ? (pat === 'oni' || pat === 'emperor' ? 5 : pat === 'ronin' ? 4 : 3) : 1;
                const spread = pat === 'oni' || pat === 'emperor' ? 0.2 : 0.24;
                for (let k = 0; k < count; k++) {
                  const a = ang + (k - (count - 1) / 2) * spread;
                  st.bolts.push({
                    x: f.x + Math.cos(a) * (f.r + 6),
                    y: f.y + Math.sin(a) * (f.r + 6),
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd,
                    parried: false,
                    homing: false,
                    isSniper: false,
                    life: 3.4,
                  });
                }
                audio.playShoot(f.kind === 'boss' ? 0.65 : 0.85);
              }

              // Omega Emperor bonus sniper laser!
              if (f.kind === 'boss' && f.bossPattern === 'emperor') {
                f.sniperCd -= dt * fireRateMult;
                if (f.sniperCd < 1.05) {
                  f.sniperLaserAlpha = Math.min(1, (1.05 - f.sniperCd) / 0.75);
                  if (f.sniperCd > 0.28) {
                    f.aimAngle = Math.atan2(st.py - f.y, st.px - f.x);
                    f.aimLocked = false;
                  } else {
                    f.aimLocked = true;
                  }
                } else {
                  f.sniperLaserAlpha = 0;
                  f.aimLocked = false;
                }
                if (f.sniperCd <= 0) {
                  f.sniperCd = 3.2;
                  f.sniperLaserAlpha = 0;
                  const spd = 410 * Math.sqrt(diffMult);
                  st.bolts.push({
                    x: f.x + Math.cos(f.aimAngle) * (f.r + 8),
                    y: f.y + Math.sin(f.aimAngle) * (f.r + 8),
                    vx: Math.cos(f.aimAngle) * spd,
                    vy: Math.sin(f.aimAngle) * spd,
                    parried: false,
                    homing: false,
                    isSniper: true,
                    life: 2.5,
                  });
                  audio.playShoot(1.5);
                }
              }
            }
          }

          // Update Shurikens!
          for (let i = st.shurikens.length - 1; i >= 0; i--) {
            const sh = st.shurikens[i];
            sh.life -= dt;
            sh.x += sh.vx * dt;
            sh.y += sh.vy * dt;
            sh.rot += dt * 22;

            // Hit barrels
            for (const bar of st.barrels) {
              if (bar.alive && Math.hypot(bar.x - sh.x, bar.y - sh.y) < bar.r + 10) {
                detonateBarrel(bar);
                sh.life = 0;
                break;
              }
            }
            // Hit laser switch boxes
            for (const tw of st.tripwires) {
              if (tw.active && Math.hypot(tw.switchX - sh.x, tw.switchY - sh.y) < 20) {
                tw.active = false;
                st.stylePts += 160;
                audio.playZap();
                st.effects.burst(tw.switchX, tw.switchY, 14, ['#4ADE80', '#FDE047'], 160);
                st.effects.popup(tw.switchX, tw.switchY - 18, '⚡ LASER CUT!', '#4ADE80', 1.0);
                sh.life = 0;
                break;
              }
            }
            // Hit foes
            if (sh.life > 0) {
              for (const f of st.foes) {
                if (!f.alive) continue;
                if (Math.hypot(f.x - sh.x, f.y - sh.y) < f.r + 9) {
                  if (f.shieldUp) {
                    const inc = Math.atan2(sh.y - f.y, sh.x - f.x);
                    if (angleDiff(inc, f.shieldAngle) < Math.PI * 0.44) {
                      audio.playRicochet(1.3);
                      st.effects.burst(sh.x, sh.y, 8, ['#38BDF8', '#FFFFFF'], 130);
                      sh.life = 0;
                      break;
                    }
                    f.shieldUp = false;
                  }
                  f.hp -= 1;
                  f.hitFlash = 0.14;
                  sh.life = 0;
                  st.effects.burst(f.x, f.y, 10, ['#22D3EE', '#FFFFFF'], 150);
                  if (f.hp <= 0) {
                    f.alive = false;
                    st.score += f.kind === 'boss' ? 1400 : 210;
                    st.stylePts += f.kind === 'boss' ? 700 : 170;
                    spawnSplitDeath(f, Math.atan2(sh.vy, sh.vx));
                    audio.playPop(true);
                    triggerWinIfCleared();
                  } else {
                    audio.playCrit();
                  }
                  break;
                }
              }
            }

            if (sh.life <= 0 || sh.x < ARENA_L || sh.x > ARENA_R || sh.y < ARENA_T || sh.y > ARENA_B) {
              st.shurikens.splice(i, 1);
            }
          }

          // Update plasma & sniper bolts (enemy & parried homing!)
          for (let i = st.bolts.length - 1; i >= 0; i--) {
            const b = st.bolts[i];
            b.life -= dt;

            // Homing curve for parried golden bolts!
            if (b.parried && b.homing) {
              let nearest: FoeEntity | null = null;
              let bestD = Infinity;
              for (const f of st.foes) {
                if (!f.alive) continue;
                const d = Math.hypot(f.x - b.x, f.y - b.y);
                if (d < bestD) {
                  bestD = d;
                  nearest = f;
                }
              }
              if (nearest) {
                const desired = Math.atan2(nearest.y - b.y, nearest.x - b.x);
                const spd = Math.hypot(b.vx, b.vy) || 560;
                const cur = Math.atan2(b.vy, b.vx);
                let diff = desired - cur;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                const nextAng = cur + Math.sign(diff) * Math.min(Math.abs(diff), dt * 11);
                b.vx = Math.cos(nextAng) * spd;
                b.vy = Math.sin(nextAng) * spd;
              }
            }

            b.x += b.vx * dt;
            b.y += b.vy * dt;

            // Bolts can detonate Fuel Barrels!
            for (const bar of st.barrels) {
              if (bar.alive && Math.hypot(bar.x - b.x, bar.y - b.y) < bar.r + 7) {
                b.life = 0;
                detonateBarrel(bar);
                break;
              }
            }

            if (b.life > 0 && b.parried) {
              for (const f of st.foes) {
                if (!f.alive) continue;
                if (Math.hypot(f.x - b.x, f.y - b.y) < f.r + 11) {
                  // Parried bolt shatters shields!
                  if (f.shieldUp) {
                    f.shieldUp = false;
                    st.stylePts += 200;
                    st.effects.popup(f.x, f.y - 38, '🛡️ GUARD SHATTERED!', '#38BDF8', 1.0);
                  }
                  const dmg = f.kind === 'boss' ? (b.isSniper ? 4 : 3) : f.hp;
                  f.hp -= dmg;
                  f.hitFlash = 0.2;
                  b.life = 0;
                  audio.playExplosion();
                  st.hitstop = Math.max(st.hitstop, 0.045);
                  st.effects.addShake(10);
                  st.effects.burst(f.x, f.y, 18, ['#FDE047', '#38BDF8', '#FFFFFF'], 200);
                  st.effects.popup(f.x, f.y - 24, `💥 PARRY CRIT -${dmg}!`, '#FDE047', 1.15);
                  if (f.hp <= 0) {
                    f.alive = false;
                    st.score += f.kind === 'boss' ? 1600 : 450;
                    spawnSplitDeath(f, Math.atan2(b.vy, b.vx));
                    triggerWinIfCleared();
                  }
                  break;
                }
              }
            } else if (b.life > 0 && st.invuln <= 0 && Math.hypot(b.x - st.px, b.y - st.py) < 17) {
              b.life = 0;
              takeDamage(
                b.isSniper ? '-1 ❤️ SNIPED!' : '-1 ❤️ HIT!',
                'Hit by enemy fire! Drag to enter Bullet-Time & slash through bolts to PERFECT PARRY!'
              );
            }

            if (b.life <= 0 || b.x < ARENA_L || b.x > ARENA_R || b.y < ARENA_T || b.y > ARENA_B) {
              st.bolts.splice(i, 1);
            }
          }

          for (let i = st.slashes.length - 1; i >= 0; i--) {
            st.slashes[i].life -= rawDt;
            if (st.slashes[i].life <= 0) st.slashes.splice(i, 1);
          }

          for (let i = st.splits.length - 1; i >= 0; i--) {
            const sp = st.splits[i];
            sp.life -= rawDt;
            sp.x += sp.vx * rawDt;
            sp.y += sp.vy * rawDt;
            sp.vy += 240 * rawDt;
            sp.angle += sp.vRot * rawDt;
            if (sp.life <= 0) st.splits.splice(i, 1);
          }

          st.effects.update(rawDt);
          st.hudAcc += rawDt;
          if (st.hudAcc >= 0.14) {
            st.hudAcc = 0;
            syncHud();
          }
        }
      }

      // ===== RENDER =====
      ctx.save();
      const sh = st.effects.getShakeOffset();
      ctx.translate(sh.x, sh.y);

      // Background Gradient
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, stage.bgTop);
      bg.addColorStop(1, stage.bgBot);
      ctx.fillStyle = bg;
      ctx.fillRect(-10, -10, GAME_W + 20, GAME_H + 20);

      // Subtle Cyber-Dojo Arena Grid
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
      ctx.lineWidth = 1;
      for (let gx = ARENA_L + 36; gx < ARENA_R; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, ARENA_T);
        ctx.lineTo(gx, ARENA_B);
        ctx.stroke();
      }
      for (let gy = ARENA_T + 36; gy < ARENA_B; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(ARENA_L, gy);
        ctx.lineTo(ARENA_R, gy);
        ctx.stroke();
      }
      ctx.restore();

      // Bullet-Time Chromatic Vignette & Scanlines when aiming!
      if (st.aiming || st.btFlash > 0.05) {
        const btAlpha = st.aiming ? 0.34 : st.btFlash * 0.2;
        ctx.fillStyle = `rgba(8, 47, 73, ${btAlpha})`;
        ctx.fillRect(0, 0, GAME_W, GAME_H);

        // Screen-edge chromatic split flash (Cyan left, Magenta right)
        ctx.save();
        const edgeA = st.aiming ? 0.42 : st.btFlash * 0.35;
        const leftGrad = ctx.createLinearGradient(0, 0, 42, 0);
        leftGrad.addColorStop(0, `rgba(34, 211, 238, ${edgeA})`);
        leftGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = leftGrad;
        ctx.fillRect(0, 0, 42, GAME_H);

        const rightGrad = ctx.createLinearGradient(GAME_W, 0, GAME_W - 42, 0);
        rightGrad.addColorStop(0, `rgba(244, 63, 94, ${edgeA})`);
        rightGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = rightGrad;
        ctx.fillRect(GAME_W - 42, 0, 42, GAME_H);

        // Subtle scanlines
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        for (let sy = ARENA_T; sy < ARENA_B; sy += 8) {
          ctx.fillRect(ARENA_L, sy, ARENA_R - ARENA_L, 1.5);
        }
        ctx.restore();
      }

      // Neon Dojo Arena Frame
      ctx.strokeStyle = st.aiming ? '#22D3EE' : stage.accent;
      ctx.lineWidth = st.aiming ? 3.8 : 2.4;
      ctx.shadowColor = st.aiming ? '#22D3EE' : stage.accent;
      ctx.shadowBlur = st.aiming ? 12 : 6;
      roundRectPath(ctx, ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T, 14);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Laser Tripwires & Switch Boxes
      for (const tw of st.tripwires) {
        ctx.save();
        // Faint wire to switch box
        ctx.strokeStyle = tw.active ? 'rgba(251, 191, 36, 0.35)' : 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(tw.x2, tw.y2);
        ctx.lineTo(tw.switchX, tw.switchY);
        ctx.stroke();
        ctx.setLineDash([]);

        if (tw.active) {
          const flicker = 0.65 + 0.35 * Math.sin(st.elapsed * 26 + tw.pulseOffset);
          ctx.strokeStyle = `rgba(244, 63, 94, ${flicker})`;
          ctx.shadowColor = '#F43F5E';
          ctx.shadowBlur = 12;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(tw.x1, tw.y1);
          ctx.lineTo(tw.x2, tw.y2);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.shadowBlur = 0;
        }

        // Emitter nodes
        for (const [ex, ey] of [
          [tw.x1, tw.y1],
          [tw.x2, tw.y2],
        ]) {
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = tw.active ? '#F43F5E' : '#64748B';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ex, ey, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Switch Box
        ctx.fillStyle = tw.active ? '#1E293B' : '#0F172A';
        ctx.strokeStyle = tw.active ? '#FACC15' : '#4ADE80';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(tw.switchX, tw.switchY, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawOutlinedText(
          ctx,
          tw.active ? '⚡' : '✓',
          tw.switchX,
          tw.switchY + 1,
          12,
          tw.active ? '#FDE047' : '#4ADE80',
          '#0F172A',
          2
        );
        ctx.restore();
      }

      // Explosive Fuel Barrels
      for (const bar of st.barrels) {
        if (!bar.alive) continue;
        ctx.save();
        ctx.shadowColor = '#F97316';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(bar.x, bar.y, bar.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        drawOutlinedText(ctx, '🛢️', bar.x, bar.y + 1, 16, '#FFFFFF', '#0F172A', 2);
        ctx.restore();
      }

      // Sniper Laser Sight Telegraphs (drawn beneath slash arcs & bolts)
      for (const f of st.foes) {
        if (!f.alive || f.sniperLaserAlpha <= 0.05) continue;
        ctx.save();
        const endX = f.x + Math.cos(f.aimAngle) * 760;
        const endY = f.y + Math.sin(f.aimAngle) * 760;
        const blink = f.aimLocked ? (Math.floor(st.elapsed * 30) % 2 === 0 ? 1 : 0.45) : f.sniperLaserAlpha;
        ctx.strokeStyle = f.aimLocked
          ? `rgba(255, 255, 255, ${blink})`
          : `rgba(244, 63, 94, ${0.4 + f.sniperLaserAlpha * 0.55})`;
        ctx.shadowColor = '#F43F5E';
        ctx.shadowBlur = f.aimLocked ? 14 : 6;
        ctx.lineWidth = f.aimLocked ? 3.2 : 1.8;
        if (!f.aimLocked) ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Split-Target Death Halves
      for (const sp of st.splits) {
        const a = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.angle);
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.color;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        if (sp.side === 1) {
          ctx.arc(0, 0, sp.r * 0.88, 0, Math.PI);
        } else {
          ctx.arc(0, 0, sp.r * 0.88, Math.PI, Math.PI * 2);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Dramatic Glowing Crescent Slash Arcs
      for (const sl of st.slashes) {
        const a = Math.max(0, sl.life / sl.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.lineCap = 'round';

        // Outer neon crescent glow
        ctx.strokeStyle = sl.color;
        ctx.shadowColor = sl.color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = sl.width * a * 1.15;
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.quadraticCurveTo(sl.cx, sl.cy, sl.x2, sl.y2);
        ctx.stroke();

        // Crisp white katana core
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowBlur = 4;
        ctx.lineWidth = sl.width * a * 0.42;
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.quadraticCurveTo(sl.cx, sl.cy, sl.x2, sl.y2);
        ctx.stroke();

        // Secondary ghost straight streak
        ctx.globalAlpha = a * 0.45;
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = 2.5 * a;
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Katana Dash Aim Vector (during Bullet-Time!)
      if (st.aiming) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.3)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(st.px, st.py, maxDashDist, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#22D3EE';
        ctx.shadowColor = '#22D3EE';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(st.px, st.py);
        ctx.lineTo(st.aimTargetX, st.aimTargetY);
        ctx.stroke();

        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(st.aimTargetX, st.aimTargetY, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Foes
      for (const f of st.foes) {
        if (!f.alive) continue;
        ctx.save();
        // Charging laser telegraph ring
        if (f.chargeFlash > 0.1) {
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.4 + f.chargeFlash * 0.6})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 12 * (1 - f.chargeFlash), 0, Math.PI * 2);
          ctx.stroke();
        }

        // Boss aura
        if (f.kind === 'boss') {
          ctx.strokeStyle = f.bossColor || '#DC2626';
          ctx.globalAlpha = 0.45 + 0.25 * Math.sin(st.elapsed * 7);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = f.hitFlash > 0 ? '#FFFFFF' : getFoeColor(f);
        ctx.strokeStyle = f.kind === 'boss' ? '#FDE047' : '#0F172A';
        ctx.lineWidth = f.kind === 'boss' ? 3.5 : 2.4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Directional Energy Shield Arc for Shielded Samurai!
        if (f.shieldUp) {
          ctx.save();
          ctx.strokeStyle = '#38BDF8';
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 12;
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 6, f.shieldAngle - Math.PI * 0.42, f.shieldAngle + Math.PI * 0.42);
          ctx.stroke();
          ctx.restore();
        }

        const emoji =
          f.kind === 'boss'
            ? f.bossEmoji || '👹'
            : f.kind === 'turret'
              ? '🗼'
              : f.kind === 'drone'
                ? '🛸'
                : f.kind === 'sniper'
                  ? '🎯'
                  : f.kind === 'shield'
                    ? '🛡️'
                    : f.kind === 'gunner'
                      ? '🔫'
                      : '🥷';
        drawOutlinedText(ctx, emoji, f.x, f.y + 1, f.kind === 'boss' ? 28 : 16, '#FFFFFF', '#0F172A', 2.5);

        if (f.maxHp > 1) {
          const bw = f.kind === 'boss' ? 76 : 36;
          ctx.fillStyle = 'rgba(15,23,42,0.85)';
          ctx.fillRect(f.x - bw / 2, f.y - f.r - 12, bw, 6);
          ctx.fillStyle = f.kind === 'boss' ? '#F59E0B' : '#FACC15';
          ctx.fillRect(f.x - bw / 2, f.y - f.r - 12, bw * Math.max(0, f.hp / f.maxHp), 6);
        }
        ctx.restore();
      }

      // Shurikens
      for (const sh of st.shurikens) {
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = '#22D3EE';
        ctx.shadowColor = '#22D3EE';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        for (let p = 0; p < 8; p++) {
          const rad = p % 2 === 0 ? 10 : 3.5;
          const a = (p * Math.PI) / 4;
          if (p === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Plasma & Sniper Bolts (Red = Enemy, Gold = Parried Homing!)
      for (const b of st.bolts) {
        ctx.save();
        const col = b.parried ? '#FDE047' : b.isSniper ? '#FB7185' : '#F43F5E';
        ctx.fillStyle = col;
        ctx.shadowColor = b.parried ? '#FACC15' : '#F43F5E';
        ctx.shadowBlur = b.isSniper || b.parried ? 16 : 11;
        if (b.isSniper) {
          const ang = Math.atan2(b.vy, b.vx);
          ctx.translate(b.x, b.y);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(0, 0, b.parried ? 14 : 11, b.parried ? 5.5 : 4.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.ellipse(0, 0, 6, 2, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.parried ? 8.5 : 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Ninja Hero
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      ctx.save();
      if (st.invuln > 0 && Math.floor(st.elapsed * 22) % 2 === 0) ctx.globalAlpha = 0.62;
      ctx.fillStyle = skin.body;
      ctx.strokeStyle = st.aiming ? '#22D3EE' : skin.helmetTrim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(st.px, st.py, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawOutlinedText(ctx, '⚔️', st.px, st.py + 1, 17, '#FFFFFF', '#0F172A', 2.5);
      ctx.restore();

      // Top HUD Pill (strictly below y=38px so it never overlaps .game-badge-float)
      const rank = getStyleRank(st.stylePts);
      drawGlossyPill(
        ctx,
        14,
        TOP_HUD_Y,
        GAME_W - 28,
        TOP_HUD_H,
        13,
        '#1E293B',
        '#0F172A',
        'rgba(255,255,255,0.22)'
      );
      const heartsStr = '❤️'.repeat(st.hp) + '🖤'.repeat(Math.max(0, st.maxHp - st.hp));
      const dashStr = '⚡'.repeat(Math.floor(st.stamina));
      const coinTag = rank.coinMult > 1 ? ` +${Math.round((rank.coinMult - 1) * 100)}%` : '';
      drawOutlinedText(
        ctx,
        `${heartsStr} • ${dashStr || '...'} • ${rank.rank}${coinTag}`,
        GAME_W / 2,
        TOP_HUD_Y + TOP_HUD_H / 2 + 1,
        13,
        rank.color,
        '#0F172A',
        3
      );

      // Bottom Controls: CLONES, SHURIKEN FAN [F], RESET
      const cloneCount = loadoutRef.current?.consumables['hl-clone'] || 0;
      drawGlossyPill(
        ctx,
        CLONE_BTN.x,
        CLONE_BTN.y,
        CLONE_BTN.w,
        CLONE_BTN.h,
        13,
        cloneCount > 0 ? '#A855F7' : '#334155',
        cloneCount > 0 ? '#6D28D9' : '#1E293B',
        cloneCount > 0 ? '#E9D5FF' : 'rgba(255,255,255,0.2)'
      );
      drawOutlinedText(
        ctx,
        `🥷 CLONES (${cloneCount})`,
        CLONE_BTN.x + CLONE_BTN.w / 2,
        CLONE_BTN.y + CLONE_BTN.h / 2 + 1,
        12,
        '#FFFFFF',
        '#0F172A',
        3
      );

      const shReady = st.shurikenCd <= 0;
      drawGlossyPill(
        ctx,
        SHURIKEN_BTN.x,
        SHURIKEN_BTN.y,
        SHURIKEN_BTN.w,
        SHURIKEN_BTN.h,
        13,
        shReady ? '#06B6D4' : '#334155',
        shReady ? '#0E7490' : '#1E293B',
        shReady ? '#A5F3FC' : 'rgba(255,255,255,0.2)'
      );
      drawOutlinedText(
        ctx,
        shReady ? '✦ FAN [F]' : `✦ ${st.shurikenCd.toFixed(1)}s`,
        SHURIKEN_BTN.x + SHURIKEN_BTN.w / 2,
        SHURIKEN_BTN.y + SHURIKEN_BTN.h / 2 + 1,
        12.5,
        shReady ? '#FFFFFF' : '#CBD5E1',
        '#0F172A',
        3
      );

      drawGlossyPill(ctx, RETRY_BTN.x, RETRY_BTN.y, RETRY_BTN.w, RETRY_BTN.h, 13, '#F97316', '#C2410C', '#FED7AA');
      drawOutlinedText(
        ctx,
        '🔄 RESET',
        RETRY_BTN.x + RETRY_BTN.w / 2,
        RETRY_BTN.y + RETRY_BTN.h / 2 + 1,
        12.5,
        '#FFFFFF',
        '#431407',
        3
      );

      st.effects.draw(ctx);
      ctx.restore();

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [level, difficulty, restartSignal]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    />
  );
};

export default HeroSlash;
