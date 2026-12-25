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
const ARENA_L = 18;
const ARENA_R = GAME_W - 18;
// Strictly below y=38px app header bar: HUD pill sits at y=40..76, arena starts at y=84
const ARENA_T = 84;
const ARENA_B = 644;

const HOMING_BTN = { x: 14, y: 672, w: 224, h: 48 };
const RETRY_BTN = { x: 254, y: 672, w: 152, h: 48 };

interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: 'steel' | 'crate' | 'glass';
}

interface MovingWallDef {
  x: number;
  y: number;
  w: number;
  h: number;
  moveDx?: number;
  moveDy?: number;
  speed?: number;
  phase?: number;
}

interface MirrorSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface PortalPair {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  r?: number;
}

interface CoinDef {
  x: number;
  y: number;
}

interface TargetDef {
  x: number;
  y: number;
  shieldDir?: 'left' | 'right'; // front titanium shield deflects bullets!
  patrolDx?: number;
  patrolSpeed?: number;
  isHostage?: boolean;
  hp?: number; // 2 = Armored Boss Target (helmet pops off on hit 1!)
  isBoss?: boolean;
}

interface TntDef {
  x: number;
  y: number;
}

interface WeightDef {
  anchorX: number;
  anchorY: number;
  weightY: number;
}

interface SniperLevel {
  name: string;
  hint: string;
  heroX: number;
  heroY: number;
  bullets: number;
  walls: WallRect[];
  movingWalls?: MovingWallDef[];
  mirrors?: MirrorSeg[];
  portals?: PortalPair[];
  coins?: CoinDef[];
  targets: TargetDef[];
  tnts?: TntDef[];
  weights?: WeightDef[];
}

const PORTAL_COLORS = [
  { a: '#38BDF8', aGlow: '#0EA5E9', b: '#FB923C', bGlow: '#F97316' }, // Blue <-> Orange
  { a: '#2DD4BF', aGlow: '#14B8A6', b: '#E879F9', bGlow: '#D946EF' }, // Teal <-> Magenta
];

const LEVELS: SniperLevel[] = [
  // ===== STAGES 1–10: CLASSIC CAMPAIGN (ENHANCED WITH COINS) =====
  {
    name: 'Bank Shot 101',
    hint: 'Bounce your steel round off the ceiling over the concrete wall!',
    heroX: 64,
    heroY: 560,
    bullets: 4,
    walls: [{ x: 184, y: 310, w: 34, h: 334, kind: 'steel' }],
    coins: [
      { x: 198, y: 120 },
      { x: 328, y: 430 },
    ],
    targets: [
      { x: 300, y: 560 },
      { x: 356, y: 560 },
    ],
  },
  {
    name: 'TNT Domino',
    hint: 'Bank into the Red TNT Barrel to clear all 3 guards in ONE shot!',
    heroX: 68,
    heroY: 575,
    bullets: 4,
    walls: [
      { x: 140, y: 360, w: 150, h: 28, kind: 'steel' },
      { x: 140, y: 495, w: 28, h: 149, kind: 'steel' },
    ],
    coins: [
      { x: 215, y: 440 },
      { x: 348, y: 320 },
    ],
    targets: [
      { x: 250, y: 585 },
      { x: 340, y: 585 },
      { x: 300, y: 475 },
    ],
    tnts: [{ x: 294, y: 552 }],
  },
  {
    name: 'Riot Shield Backstab',
    hint: 'Shields block front shots! Ricochet off the right wall behind them!',
    heroX: 64,
    heroY: 565,
    bullets: 4,
    walls: [{ x: 150, y: 440, w: 210, h: 26, kind: 'steel' }],
    coins: [
      { x: 376, y: 525 },
      { x: 376, y: 330 },
    ],
    targets: [
      { x: 245, y: 565, shieldDir: 'left' },
      { x: 295, y: 370, shieldDir: 'left' },
    ],
  },
  {
    name: 'Chandelier Drop',
    hint: 'Shoot the yellow rope to drop the heavy iron weight onto the brute!',
    heroX: 66,
    heroY: 575,
    bullets: 4,
    walls: [
      { x: 175, y: 390, w: 28, h: 254, kind: 'steel' },
      { x: 175, y: 390, w: 120, h: 24, kind: 'steel' },
    ],
    coins: [
      { x: 190, y: 225 },
      { x: 318, y: 455 },
    ],
    targets: [
      { x: 318, y: 585, shieldDir: 'left' },
      { x: 260, y: 325 },
    ],
    weights: [{ anchorX: 318, anchorY: 165, weightY: 250 }],
  },
  {
    name: 'VIP Hostage Rescue',
    hint: 'DO NOT hit the green VIP hostage! Bank off the ceiling to snipe behind!',
    heroX: 66,
    heroY: 570,
    bullets: 4,
    walls: [{ x: 24, y: 395, w: 165, h: 26, kind: 'steel' }],
    coins: [
      { x: 270, y: 185 },
      { x: 345, y: 465 },
    ],
    targets: [
      { x: 185, y: 570, isHostage: true },
      { x: 310, y: 570 },
      { x: 345, y: 340 },
    ],
  },
  {
    name: 'Twin 45° Mirrors',
    hint: 'Use the angled cyan deflectors for a surgical multi-bounce trick shot!',
    heroX: 66,
    heroY: 585,
    bullets: 4,
    walls: [
      { x: 132, y: 245, w: 28, h: 399, kind: 'steel' },
      { x: 255, y: ARENA_T, w: 28, h: 362, kind: 'steel' },
    ],
    mirrors: [
      { x1: 28, y1: 185, x2: 112, y2: 100 },
      { x1: 310, y1: 590, x2: 392, y2: 505 },
    ],
    coins: [
      { x: 204, y: 260 },
      { x: 342, y: 420 },
    ],
    targets: [
      { x: 204, y: 560 },
      { x: 342, y: 230 },
    ],
    tnts: [{ x: 342, y: 315 }],
  },
  {
    name: 'Catwalk Patrol',
    hint: 'Time your ricochet shot to intercept the moving guards!',
    heroX: 64,
    heroY: 585,
    bullets: 5,
    walls: [
      { x: 115, y: 420, w: 235, h: 24, kind: 'steel' },
      { x: 85, y: 260, w: 235, h: 24, kind: 'steel' },
    ],
    coins: [
      { x: 235, y: 335 },
      { x: 345, y: 180 },
    ],
    targets: [
      { x: 235, y: 382, patrolDx: 72, patrolSpeed: 1.5 },
      { x: 205, y: 222, patrolDx: 76, patrolSpeed: 1.9 },
      { x: 345, y: 585, shieldDir: 'left' },
    ],
  },
  {
    name: 'Double Shield Vault',
    hint: 'Use TNT + Chandelier + back-wall ricochets to crack the armored vault!',
    heroX: 66,
    heroY: 585,
    bullets: 5,
    walls: [
      { x: 155, y: 330, w: 26, h: 314, kind: 'steel' },
      { x: 155, y: 330, w: 120, h: 24, kind: 'steel' },
    ],
    mirrors: [{ x1: 310, y1: 105, x2: 392, y2: 185 }],
    coins: [
      { x: 306, y: 430 },
      { x: 230, y: 155 },
    ],
    targets: [
      { x: 268, y: 585, shieldDir: 'left' },
      { x: 344, y: 585, shieldDir: 'right' },
      { x: 230, y: 280 },
    ],
    tnts: [{ x: 306, y: 545 }],
    weights: [{ anchorX: 230, anchorY: 112, weightY: 185 }],
  },
  {
    name: 'Laser Labyrinth',
    hint: 'Thread around the VIP Hostage with angled mirror bank-shots!',
    heroX: 62,
    heroY: 590,
    bullets: 5,
    walls: [
      { x: 138, y: 410, w: 26, h: 234, kind: 'steel' },
      { x: 252, y: 245, w: 26, h: 265, kind: 'steel' },
    ],
    mirrors: [
      { x1: 28, y1: 225, x2: 112, y2: 140 },
      { x1: 302, y1: 130, x2: 390, y2: 218 },
    ],
    coins: [
      { x: 196, y: 320 },
      { x: 335, y: 260 },
    ],
    targets: [
      { x: 196, y: 585, isHostage: true },
      { x: 196, y: 455 },
      { x: 335, y: 585, shieldDir: 'left' },
      { x: 335, y: 350, patrolDx: 32, patrolSpeed: 1.8 },
    ],
    tnts: [{ x: 335, y: 505 }],
  },
  {
    name: 'OMEGA CITADEL',
    hint: 'Master every trick: mirrors, TNT chains, hanging weight & hostage safety!',
    heroX: 60,
    heroY: 590,
    bullets: 6,
    walls: [
      { x: 132, y: 375, w: 24, h: 269, kind: 'steel' },
      { x: 246, y: 230, w: 24, h: 255, kind: 'steel' },
      { x: 132, y: 375, w: 138, h: 22, kind: 'steel' },
    ],
    mirrors: [
      { x1: 24, y1: 185, x2: 108, y2: 102 },
      { x1: 308, y1: 105, x2: 392, y2: 188 },
    ],
    coins: [
      { x: 200, y: 265 },
      { x: 334, y: 310 },
      { x: 144, y: 210 },
    ],
    targets: [
      { x: 200, y: 590, isHostage: true },
      { x: 200, y: 330 },
      { x: 334, y: 590, shieldDir: 'left' },
      { x: 334, y: 410, patrolDx: 36, patrolSpeed: 2.1 },
      { x: 200, y: 180, patrolDx: 42, patrolSpeed: 1.7 },
    ],
    tnts: [{ x: 334, y: 520 }],
    weights: [{ anchorX: 200, anchorY: 100, weightY: 138 }],
  },

  // ===== STAGES 11–20: NEW MR BULLET SPY PUZZLE CAMPAIGN =====
  {
    name: 'Glasshouse Breach',
    hint: 'Bullets SHATTER cyan glass walls without losing speed or bounce!',
    heroX: 64,
    heroY: 565,
    bullets: 4,
    walls: [
      { x: 188, y: ARENA_T, w: 24, h: 190, kind: 'steel' },
      { x: 188, y: 274, w: 14, h: 175, kind: 'glass' },
      { x: 188, y: 449, w: 14, h: 195, kind: 'glass' },
    ],
    coins: [
      { x: 232, y: 565 },
      { x: 256, y: 360 },
    ],
    targets: [
      { x: 272, y: 565 },
      { x: 356, y: 565 },
      { x: 318, y: 485 },
      { x: 318, y: 360 },
    ],
    tnts: [{ x: 318, y: 565 }],
  },
  {
    name: 'Portal Entry 101',
    hint: 'Shoot into the BLUE portal to teleport out the ORANGE portal inside the vault!',
    heroX: 64,
    heroY: 575,
    bullets: 4,
    walls: [{ x: 208, y: ARENA_T, w: 26, h: 560, kind: 'steel' }],
    portals: [{ x1: 112, y1: 215, x2: 320, y2: 205, r: 24 }],
    coins: [
      { x: 96, y: 380 },
      { x: 320, y: 355 },
    ],
    targets: [
      { x: 274, y: 565 },
      { x: 360, y: 565 },
      { x: 320, y: 465 },
    ],
    tnts: [{ x: 320, y: 540 }],
  },
  {
    name: 'Moving Iron Curtain',
    hint: 'Time your shot cleanly past the sliding steel shields!',
    heroX: 64,
    heroY: 575,
    bullets: 5,
    walls: [{ x: 218, y: 368, w: 184, h: 24, kind: 'steel' }],
    movingWalls: [
      { x: 182, y: 488, w: 22, h: 112, moveDy: 56, speed: 1.8 },
      { x: 260, y: 268, w: 88, h: 20, moveDx: 52, speed: 1.6 },
    ],
    coins: [
      { x: 288, y: 438 },
      { x: 310, y: 158 },
    ],
    targets: [
      { x: 322, y: 565 },
      { x: 358, y: 512 },
      { x: 310, y: 212 },
    ],
    tnts: [{ x: 294, y: 542 }],
  },
  {
    name: 'Armor Piercer',
    hint: 'Armored Bosses take 2 hits (helmet pops off!) — or 1-shot via Iron Weight!',
    heroX: 66,
    heroY: 575,
    bullets: 5,
    walls: [
      { x: 175, y: 420, w: 26, h: 224, kind: 'steel' },
      { x: 175, y: 420, w: 88, h: 22, kind: 'steel' },
      { x: 175, y: 290, w: 14, h: 130, kind: 'glass' },
    ],
    coins: [
      { x: 228, y: 315 },
      { x: 325, y: 335 },
    ],
    targets: [
      { x: 325, y: 568, hp: 2, isBoss: true },
      { x: 262, y: 568 },
      { x: 225, y: 375 },
    ],
    weights: [{ anchorX: 325, anchorY: 110, weightY: 178 }],
  },
  {
    name: 'Portal Glass Express',
    hint: 'Shatter the glass, warp through the portal & strike behind the shields!',
    heroX: 64,
    heroY: 580,
    bullets: 5,
    walls: [
      { x: 224, y: ARENA_T, w: 24, h: 560, kind: 'steel' },
      { x: 132, y: 405, w: 14, h: 185, kind: 'glass' },
    ],
    portals: [{ x1: 178, y1: 495, x2: 360, y2: 215, r: 23 }],
    mirrors: [{ x1: 256, y1: 165, x2: 325, y2: 96 }],
    coins: [
      { x: 140, y: 495 },
      { x: 325, y: 310 },
    ],
    targets: [
      { x: 292, y: 565, shieldDir: 'right' },
      { x: 356, y: 565, shieldDir: 'left' },
      { x: 325, y: 402, hp: 2, isBoss: true },
    ],
    tnts: [{ x: 325, y: 540 }],
  },
  {
    name: 'VIP Mirror Chamber',
    hint: 'Shatter the glass & use 45° mirrors while keeping the green VIP safe!',
    heroX: 64,
    heroY: 585,
    bullets: 5,
    walls: [
      { x: 135, y: 380, w: 24, h: 264, kind: 'steel' },
      { x: 260, y: ARENA_T, w: 24, h: 340, kind: 'steel' },
      { x: 135, y: 250, w: 14, h: 130, kind: 'glass' },
    ],
    mirrors: [
      { x1: 26, y1: 185, x2: 112, y2: 100 },
      { x1: 310, y1: 585, x2: 392, y2: 500 },
    ],
    coins: [
      { x: 142, y: 310 },
      { x: 342, y: 205 },
    ],
    targets: [
      { x: 202, y: 585, isHostage: true },
      { x: 202, y: 455 },
      { x: 342, y: 310, patrolDx: 28, patrolSpeed: 1.7 },
      { x: 342, y: 445, shieldDir: 'left' },
    ],
  },
  {
    name: 'Twin Portal Pinball',
    hint: 'Chain BLUE↔ORANGE and TEAL↔MAGENTA portals to crack the sealed vaults!',
    heroX: 64,
    heroY: 585,
    bullets: 5,
    walls: [
      { x: 148, y: ARENA_T, w: 24, h: 375, kind: 'steel' },
      { x: 274, y: 248, w: 24, h: 396, kind: 'steel' },
    ],
    portals: [
      { x1: 86, y1: 205, x2: 224, y2: 540, r: 22 },
      { x1: 224, y1: 195, x2: 350, y2: 200, r: 22 },
    ],
    coins: [
      { x: 86, y: 365 },
      { x: 224, y: 295 },
      { x: 350, y: 325 },
    ],
    targets: [
      { x: 224, y: 382 },
      { x: 350, y: 575, shieldDir: 'left' },
      { x: 350, y: 432, hp: 2, isBoss: true },
    ],
    tnts: [{ x: 350, y: 505 }],
  },
  {
    name: 'Armored Gauntlet',
    hint: 'Crack TWO 2-HP Armored Bosses past the moving steel shield!',
    heroX: 60,
    heroY: 585,
    bullets: 6,
    walls: [
      { x: 265, y: 420, w: 14, h: 224, kind: 'glass' },
      { x: 245, y: 278, w: 157, h: 22, kind: 'steel' },
    ],
    movingWalls: [{ x: 185, y: 390, w: 22, h: 118, moveDy: 82, speed: 1.9 }],
    coins: [
      { x: 225, y: 335 },
      { x: 300, y: 525 },
      { x: 292, y: 195 },
    ],
    targets: [
      { x: 330, y: 570, hp: 2, isBoss: true },
      { x: 330, y: 228, hp: 2, isBoss: true },
      { x: 230, y: 570 },
    ],
    tnts: [{ x: 330, y: 495 }],
    weights: [{ anchorX: 330, anchorY: 100, weightY: 146 }],
  },
  {
    name: 'Phantom Sniper',
    hint: 'Combine portals, glass, moving shield & mirrors — protect the VIP!',
    heroX: 62,
    heroY: 585,
    bullets: 6,
    walls: [
      { x: 140, y: 370, w: 24, h: 274, kind: 'steel' },
      { x: 252, y: ARENA_T, w: 24, h: 295, kind: 'steel' },
      { x: 195, y: 435, w: 14, h: 100, kind: 'glass' },
    ],
    movingWalls: [{ x: 284, y: 410, w: 88, h: 18, moveDx: 24, speed: 2.0 }],
    mirrors: [{ x1: 26, y1: 200, x2: 112, y2: 114 }],
    portals: [{ x1: 206, y1: 195, x2: 348, y2: 195, r: 22 }],
    coins: [
      { x: 144, y: 230 },
      { x: 278, y: 285 },
      { x: 340, y: 458 },
    ],
    targets: [
      { x: 198, y: 585, isHostage: true },
      { x: 206, y: 315 },
      { x: 340, y: 580, hp: 2, isBoss: true },
      { x: 340, y: 340, patrolDx: 30, patrolSpeed: 1.8 },
    ],
    tnts: [{ x: 340, y: 505 }],
  },
  {
    name: 'ZERO-HOUR FINALE',
    hint: 'Grand Finale! Master portals, glass, moving steel, TNT, weight & Armored Boss!',
    heroX: 58,
    heroY: 590,
    bullets: 7,
    walls: [
      { x: 132, y: 395, w: 24, h: 249, kind: 'steel' },
      { x: 246, y: 230, w: 24, h: 250, kind: 'steel' },
      { x: 132, y: 395, w: 138, h: 22, kind: 'steel' },
      { x: 132, y: 230, w: 14, h: 165, kind: 'glass' },
      { x: 246, y: 480, w: 14, h: 164, kind: 'glass' },
    ],
    movingWalls: [{ x: 284, y: 365, w: 88, h: 18, moveDx: 24, speed: 2.0 }],
    mirrors: [
      { x1: 24, y1: 180, x2: 108, y2: 96 },
      { x1: 308, y1: 104, x2: 392, y2: 188 },
    ],
    portals: [{ x1: 84, y1: 305, x2: 342, y2: 245, r: 22 }],
    coins: [
      { x: 196, y: 268 },
      { x: 334, y: 315 },
      { x: 256, y: 540 },
    ],
    targets: [
      { x: 196, y: 590, isHostage: true },
      { x: 196, y: 340 },
      { x: 334, y: 585, hp: 2, isBoss: true, shieldDir: 'left' },
      { x: 334, y: 440, patrolDx: 32, patrolSpeed: 2.1 },
      { x: 196, y: 185, patrolDx: 38, patrolSpeed: 1.8 },
    ],
    tnts: [{ x: 334, y: 525 }],
    weights: [{ anchorX: 196, anchorY: 100, weightY: 138 }],
  },
];

interface TargetEntity extends TargetDef {
  id: number;
  baseX: number;
  alive: boolean;
  r: number;
  hp: number;
  maxHp: number;
  helmetPopped: boolean;
  hitFlash: number;
}

interface GlassWallEntity {
  x: number;
  y: number;
  w: number;
  h: number;
  broken: boolean;
}

interface MovingWallEntity {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  moveDx: number;
  moveDy: number;
  speed: number;
  phase: number;
}

interface CoinEntity {
  x: number;
  y: number;
  collected: boolean;
}

interface TntEntity {
  x: number;
  y: number;
  exploded: boolean;
}

interface WeightEntity {
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  vy: number;
  cut: boolean;
  settled: boolean;
}

interface GlassShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface TrailPt {
  x: number;
  y: number;
  gap?: boolean;
}

interface BulletEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  maxBounces: number;
  homing: boolean;
  killsThisShot: number;
  portalCooldown: number;
  trail: TrailPt[];
  alive: boolean;
}

interface SniperState {
  phase: GamePhase;
  levelDef: SniperLevel;
  elapsed: number;
  hitstop: number;
  slowMoTimer: number;
  score: number;
  bonusCoins: number;
  bulletsLeft: number;
  shotsFired: number;
  homingArmed: boolean;
  aiming: boolean;
  aimAngle: number;
  targets: TargetEntity[];
  glassWalls: GlassWallEntity[];
  movingWalls: MovingWallEntity[];
  coins: CoinEntity[];
  tnts: TntEntity[];
  weights: WeightEntity[];
  shards: GlassShard[];
  bullet: BulletEntity | null;
  effects: EffectsManager;
  hudAcc: number;
  endDelay: number;
}

interface Seg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  nx: number;
  ny: number;
}

function addRectSegments(segs: Seg[], x: number, y: number, w: number, h: number) {
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    segs.push({ x1, y1, x2, y2, nx: -dy / len, ny: dx / len });
  };
  add(x, y, x + w, y);
  add(x + w, y, x + w, y + h);
  add(x + w, y + h, x, y + h);
  add(x, y + h, x, y);
}

function buildStaticSegments(walls: WallRect[], mirrors?: MirrorSeg[]): Seg[] {
  const segs: Seg[] = [];
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    segs.push({ x1, y1, x2, y2, nx: -dy / len, ny: dx / len });
  };
  // Arena outer walls
  add(ARENA_L, ARENA_T, ARENA_R, ARENA_T);
  add(ARENA_R, ARENA_T, ARENA_R, ARENA_B);
  add(ARENA_R, ARENA_B, ARENA_L, ARENA_B);
  add(ARENA_L, ARENA_B, ARENA_L, ARENA_T);

  for (const w of walls) {
    if (w.kind === 'glass') continue; // Glass shatters instead of reflecting!
    addRectSegments(segs, w.x, w.y, w.w, w.h);
  }
  if (mirrors) {
    for (const m of mirrors) {
      add(m.x1, m.y1, m.x2, m.y2);
    }
  }
  return segs;
}

function buildFrameSegments(staticSegs: Seg[], movingWalls: MovingWallEntity[]): Seg[] {
  if (movingWalls.length === 0) return staticSegs;
  const segs = staticSegs.slice();
  for (const mw of movingWalls) {
    addRectSegments(segs, mw.x, mw.y, mw.w, mw.h);
  }
  return segs;
}

function raycastSegments(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  segs: Seg[]
): { t: number; x: number; y: number; nx: number; ny: number } | null {
  let bestT = Infinity;
  let bestSeg: Seg | null = null;
  for (const s of segs) {
    const sx = s.x2 - s.x1;
    const sy = s.y2 - s.y1;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-6) continue;
    const qpx = s.x1 - ox;
    const qpy = s.y1 - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;
    if (t > 1.5 && t < bestT && u >= 0 && u <= 1) {
      bestT = t;
      bestSeg = s;
    }
  }
  if (!bestSeg) return null;
  let nx = bestSeg.nx;
  let ny = bestSeg.ny;
  if (nx * dx + ny * dy > 0) {
    nx = -nx;
    ny = -ny;
  }
  return { t: bestT, x: ox + dx * bestT, y: oy + dy * bestT, nx, ny };
}

function raycastCircleT(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  r: number,
  maxT: number
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-b - sq) / 2;
  const t2 = (-b + sq) / 2;
  if (t1 > 2 && t1 < maxT) return t1;
  if (t2 > 2 && t2 < maxT) return t2;
  return null;
}

function raycastPortals(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  portals: PortalPair[] | undefined,
  maxT: number
): { t: number; entryX: number; entryY: number; exitX: number; exitY: number; r: number; color: string } | null {
  if (!portals || portals.length === 0) return null;
  let bestT = maxT;
  let hit: { t: number; entryX: number; entryY: number; exitX: number; exitY: number; r: number; color: string } | null = null;
  portals.forEach((p, idx) => {
    const r = p.r || 22;
    const pal = PORTAL_COLORS[idx % PORTAL_COLORS.length];
    const tA = raycastCircleT(ox, oy, dx, dy, p.x1, p.y1, r - 3, bestT);
    if (tA !== null && tA < bestT) {
      bestT = tA;
      hit = {
        t: tA,
        entryX: ox + dx * tA,
        entryY: oy + dy * tA,
        exitX: p.x2,
        exitY: p.y2,
        r,
        color: pal.a,
      };
    }
    const tB = raycastCircleT(ox, oy, dx, dy, p.x2, p.y2, r - 3, bestT);
    if (tB !== null && tB < bestT) {
      bestT = tB;
      hit = {
        t: tB,
        entryX: ox + dx * tB,
        entryY: oy + dy * tB,
        exitX: p.x1,
        exitY: p.y1,
        r,
        color: pal.b,
      };
    }
  });
  return hit;
}

function distPtToSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function rectContains(x: number, y: number, r: { x: number; y: number; w: number; h: number }, pad = 0): boolean {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

function computeStarRating(shotsFired: number, startBullets: number, bulletsLeft: number): number {
  if (shotsFired <= 1 || bulletsLeft >= Math.max(2, startBullets - 1)) return 3;
  if (bulletsLeft >= 1) return 2;
  return 1;
}

export const RicochetSniper: React.FC<GameComponentProps> = ({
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
    const levelDef = LEVELS[clampedLevel - 1];
    const rewardMult = difficultyRewardMult(difficulty as Difficulty);
    const opticLv = loadoutRef.current?.upgrades['rs-optic'] || 0;
    const ricochetLv = loadoutRef.current?.upgrades['rs-ricochet'] || 0;

    const bulletPenalty = difficulty === 'nightmare' ? 1 : 0;
    const startBullets = Math.max(2, levelDef.bullets - bulletPenalty + opticLv);
    const maxBounces = 6 + ricochetLv * 2;
    const previewBounces =
      difficulty === 'nightmare'
        ? 0
        : difficulty === 'insane'
          ? 1 + opticLv
          : difficulty === 'hard'
            ? 2 + opticLv
            : 3 + opticLv;

    const staticSegs = buildStaticSegments(levelDef.walls, levelDef.mirrors);

    const makeTargets = (): TargetEntity[] =>
      levelDef.targets.map((t, i) => {
        const maxHp = t.hp || 1;
        return {
          ...t,
          id: i + 1,
          baseX: t.x,
          alive: true,
          r: t.isBoss ? 21 : 17,
          hp: maxHp,
          maxHp,
          helmetPopped: false,
          hitFlash: 0,
        };
      });

    const makeGlassWalls = (): GlassWallEntity[] =>
      levelDef.walls
        .filter((w) => w.kind === 'glass')
        .map((w) => ({ x: w.x, y: w.y, w: w.w, h: w.h, broken: false }));

    const makeMovingWalls = (): MovingWallEntity[] =>
      (levelDef.movingWalls || []).map((mw) => ({
        baseX: mw.x,
        baseY: mw.y,
        x: mw.x,
        y: mw.y,
        w: mw.w,
        h: mw.h,
        moveDx: mw.moveDx || 0,
        moveDy: mw.moveDy || 0,
        speed: mw.speed || 1.7,
        phase: mw.phase || 0,
      }));

    const st: SniperState = {
      phase: 'playing',
      levelDef,
      elapsed: 0,
      hitstop: 0,
      slowMoTimer: 0,
      score: 0,
      bonusCoins: 0,
      bulletsLeft: startBullets,
      shotsFired: 0,
      homingArmed: false,
      aiming: false,
      aimAngle: -0.55,
      targets: makeTargets(),
      glassWalls: makeGlassWalls(),
      movingWalls: makeMovingWalls(),
      coins: (levelDef.coins || []).map((c) => ({ x: c.x, y: c.y, collected: false })),
      tnts: (levelDef.tnts || []).map((t) => ({ ...t, exploded: false })),
      weights: (levelDef.weights || []).map((w) => ({
        anchorX: w.anchorX,
        anchorY: w.anchorY,
        x: w.anchorX,
        y: w.weightY,
        vy: 0,
        cut: false,
        settled: false,
      })),
      shards: [],
      bullet: null,
      effects: new EffectsManager(),
      hudAcc: 0,
      endDelay: 0,
    };

    const aliveEnemies = () => st.targets.filter((t) => t.alive && !t.isHostage).length;
    const totalEnemies = st.targets.filter((t) => !t.isHostage).length;
    const coinsCollected = () => st.coins.filter((c) => c.collected).length;

    const triggerFinalKillSlowMo = (x: number, y: number) => {
      if (st.slowMoTimer <= 0 && aliveEnemies() === 0) {
        st.slowMoTimer = 0.62;
        st.effects.addShake(11);
        st.effects.ring(x, y, '#FACC15', 34);
        st.effects.burst(x, y, 24, ['#FACC15', '#FB7185', '#FFFFFF', '#38BDF8'], 230);
        st.effects.popup(GAME_W / 2, ARENA_T + 88, '⚡ FINAL KILL! SLOW-MO', '#FDE047', 1.25);
      }
    };

    const spawnGlassShatter = (x: number, y: number, vx: number, vy: number, color = '#67E8F9') => {
      const spd = Math.hypot(vx, vy) || 300;
      const nx = vx / spd;
      const ny = vy / spd;
      for (let i = 0; i < 14; i++) {
        const ang = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.4;
        const pspd = 120 + Math.random() * 240;
        st.shards.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 28,
          vx: Math.cos(ang) * pspd,
          vy: Math.sin(ang) * pspd - 60,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 16,
          size: 4 + Math.random() * 7,
          life: 0.65 + Math.random() * 0.4,
          maxLife: 1.05,
          color: i % 3 === 0 ? '#FFFFFF' : color,
        });
      }
    };

    const spawnHelmetPop = (x: number, y: number) => {
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI * 0.8 + Math.random() * Math.PI * 0.6;
        const pspd = 140 + Math.random() * 190;
        st.shards.push({
          x,
          y: y - 10,
          vx: Math.cos(ang) * pspd,
          vy: Math.sin(ang) * pspd - 90,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 18,
          size: 6 + Math.random() * 5,
          life: 0.75 + Math.random() * 0.3,
          maxLife: 1.05,
          color: i % 2 === 0 ? '#FACC15' : '#CBD5E1',
        });
      }
    };

    const collectCoin = (c: CoinEntity) => {
      if (c.collected) return;
      c.collected = true;
      st.score += 150;
      st.bonusCoins += 15;
      audio.playCoin();
      st.effects.burst(c.x, c.y, 10, ['#FACC15', '#FEF08A', '#FFFFFF'], 140);
      st.effects.popup(c.x, c.y - 18, '+15 🪙', '#FDE047', 0.95);
    };

    const syncHud = () => {
      const stars = computeStarRating(st.shotsFired, startBullets, st.bulletsLeft);
      onHudRef.current({
        phase: st.phase,
        level: clampedLevel,
        maxLevel: MAX_LEVEL,
        score: Math.round(st.score),
        coinsEarned: st.bonusCoins,
        progress: (totalEnemies - aliveEnemies()) / Math.max(1, totalEnemies),
        headline: `🎯 ${aliveEnemies()} LEFT • 🔫 ${st.bulletsLeft} • ${'★'.repeat(stars)}`,
        badge: st.homingArmed
          ? '🚀 SMART HOMING ARMED!'
          : `LVL ${clampedLevel}/${MAX_LEVEL}: ${levelDef.name}`,
      });
    };

    const explodeTnt = (tnt: TntEntity) => {
      if (tnt.exploded) return;
      tnt.exploded = true;
      const blastR = 116 + ricochetLv * 24;
      audio.playExplosion();
      st.effects.addShake(14);
      st.effects.ring(tnt.x, tnt.y, '#F97316', 28);
      st.effects.burst(tnt.x, tnt.y, 28, ['#F97316', '#FACC15', '#EF4444', '#FFFFFF'], 250);
      st.effects.popup(tnt.x, tnt.y - 24, '💥 BOOM!', '#FACC15', 1.25);

      // Shatter nearby glass walls
      for (const gw of st.glassWalls) {
        if (!gw.broken) {
          const cx = gw.x + gw.w / 2;
          const cy = gw.y + gw.h / 2;
          if (Math.hypot(cx - tnt.x, cy - tnt.y) <= blastR + 40) {
            gw.broken = true;
            spawnGlassShatter(cx, cy, (cx - tnt.x) * 3, (cy - tnt.y) * 3);
          }
        }
      }

      // Collect nearby coins
      for (const c of st.coins) {
        if (!c.collected && Math.hypot(c.x - tnt.x, c.y - tnt.y) <= blastR) {
          collectCoin(c);
        }
      }

      for (const tg of st.targets) {
        if (!tg.alive) continue;
        if (Math.hypot(tg.x - tnt.x, tg.y - tnt.y) <= blastR) {
          tg.hp = 0;
          tg.alive = false;
          if (tg.isHostage) {
            st.phase = 'lost';
            audio.playLose();
            onLoseRef.current('TNT blast hit the VIP Hostage! Keep hostages clear of explosions!');
            return;
          }
          st.score += tg.isBoss ? 520 : 320;
          st.effects.burst(tg.x, tg.y, 16, ['#FB7185', '#FDE047'], 165);
          if (tg.isBoss) {
            spawnHelmetPop(tg.x, tg.y);
            st.effects.popup(tg.x, tg.y - 26, '💥 BOSS BLASTED!', '#FDE047', 1.15);
          }
          triggerFinalKillSlowMo(tg.x, tg.y);
        }
      }

      // Chain detonate nearby TNT
      for (const other of st.tnts) {
        if (!other.exploded && Math.hypot(other.x - tnt.x, other.y - tnt.y) <= blastR) {
          explodeTnt(other);
        }
      }
    };

    const fireShot = () => {
      if (st.phase !== 'playing' || st.bullet || st.bulletsLeft <= 0) return;
      let homing = false;
      if (st.homingArmed) {
        const count = loadoutRef.current?.consumables['rs-homing'] || 0;
        if (count > 0) {
          onConsumeRef.current?.('rs-homing');
          homing = true;
        }
        st.homingArmed = false;
      }
      st.bulletsLeft--;
      st.shotsFired++;
      const spd = homing ? 540 : 790;
      const mx = levelDef.heroX + Math.cos(st.aimAngle) * 24;
      const my = levelDef.heroY - 8 + Math.sin(st.aimAngle) * 24;
      st.bullet = {
        x: mx,
        y: my,
        vx: Math.cos(st.aimAngle) * spd,
        vy: Math.sin(st.aimAngle) * spd,
        bounces: 0,
        maxBounces,
        homing,
        killsThisShot: 0,
        portalCooldown: 0,
        trail: [{ x: mx, y: my }],
        alive: true,
      };
      audio.playShoot(homing ? 1.35 : 0.92);
      st.effects.burst(mx, my, 8, ['#FACC15', '#FFFFFF'], 120);
      syncHud();
    };

    const resetLevelLocal = () => {
      st.bulletsLeft = startBullets;
      st.shotsFired = 0;
      st.bullet = null;
      st.homingArmed = false;
      st.score = 0;
      st.bonusCoins = 0;
      st.slowMoTimer = 0;
      st.hitstop = 0;
      st.endDelay = 0;
      st.shards = [];
      st.targets = makeTargets();
      st.glassWalls = makeGlassWalls();
      st.movingWalls = makeMovingWalls();
      st.coins.forEach((c) => (c.collected = false));
      st.tnts.forEach((t) => (t.exploded = false));
      st.weights.forEach((w, i) => {
        w.cut = false;
        w.settled = false;
        w.vy = 0;
        w.y = (levelDef.weights || [])[i].weightY;
      });
      audio.playPinPull();
      syncHud();
    };

    syncHud();

    const hitRect = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) =>
      x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

    const updateAim = (px: number, py: number) => {
      st.aimAngle = Math.atan2(py - (levelDef.heroY - 8), px - levelDef.heroX);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      if (hitRect(pt.x, pt.y, HOMING_BTN)) {
        const count = loadoutRef.current?.consumables['rs-homing'] || 0;
        if (count <= 0) {
          st.effects.popup(GAME_W / 2, 620, 'BUY HOMING ROUNDS IN SHOP!', '#FB7185', 0.95);
          audio.playGateNegative();
        } else {
          st.homingArmed = !st.homingArmed;
          audio.playPop(true);
          syncHud();
        }
        return;
      }

      if (hitRect(pt.x, pt.y, RETRY_BTN)) {
        resetLevelLocal();
        return;
      }

      if (st.bullet) return;
      st.aiming = true;
      updateAim(pt.x, pt.y);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pausedRef.current || !st.aiming) return;
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      updateAim(pt.x, pt.y);
    };

    const onPointerUp = () => {
      if (pausedRef.current || !st.aiming) return;
      st.aiming = false;
      fireShot();
    };

    const onPointerCancel = () => {
      st.aiming = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (!pausedRef.current && st.phase === 'playing') {
        // Hit-kill slow-mo counts down in real wall time
        if (st.slowMoTimer > 0) {
          st.slowMoTimer = Math.max(0, st.slowMoTimer - rawDt);
        }

        if (st.hitstop > 0) {
          st.hitstop = Math.max(0, st.hitstop - rawDt);
        } else {
          const dt = st.slowMoTimer > 0 ? rawDt * 0.28 : rawDt;
          st.elapsed += dt;

          // Update moving steel platforms / patrol shields
          for (const mw of st.movingWalls) {
            const wave = Math.sin(st.elapsed * mw.speed + mw.phase);
            mw.x = mw.baseX + wave * mw.moveDx;
            mw.y = mw.baseY + wave * mw.moveDy;
          }

          const frameSegs = buildFrameSegments(staticSegs, st.movingWalls);

          // Update patrol targets & hit flash
          for (const tg of st.targets) {
            if (tg.hitFlash > 0) tg.hitFlash = Math.max(0, tg.hitFlash - rawDt);
            if (!tg.alive || !tg.patrolDx) continue;
            tg.x = tg.baseX + Math.sin(st.elapsed * (tg.patrolSpeed || 1.6)) * tg.patrolDx;
          }

          // Update glass & helmet shards
          for (let i = st.shards.length - 1; i >= 0; i--) {
            const sh = st.shards[i];
            sh.vy += 580 * dt;
            sh.x += sh.vx * dt;
            sh.y += sh.vy * dt;
            sh.rot += sh.vrot * dt;
            sh.life -= dt;
            if (sh.life <= 0) st.shards.splice(i, 1);
          }

          // Update falling chandelier iron weights
          for (const w of st.weights) {
            if (w.cut && !w.settled) {
              w.vy += 980 * dt;
              w.y += w.vy * dt;
              for (const tg of st.targets) {
                if (!tg.alive) continue;
                if (Math.hypot(tg.x - w.x, tg.y - w.y) < 36) {
                  tg.hp = 0;
                  tg.alive = false;
                  if (tg.isHostage) {
                    st.phase = 'lost';
                    audio.playLose();
                    onLoseRef.current('Iron weight crushed the VIP Hostage!');
                    return;
                  }
                  st.score += tg.isBoss ? 650 : 450;
                  st.hitstop = 0.055;
                  audio.playExplosion();
                  st.effects.addShake(11);
                  st.effects.burst(tg.x, tg.y, 18, ['#FACC15', '#FB7185', '#FFFFFF'], 170);
                  if (tg.isBoss) spawnHelmetPop(tg.x, tg.y);
                  st.effects.popup(
                    tg.x,
                    tg.y - 24,
                    tg.isBoss ? '💥 BOSS CRUSHED!' : '💥 CRUSHED!',
                    '#FDE047',
                    1.18
                  );
                  triggerFinalKillSlowMo(tg.x, tg.y);
                }
              }
              if (w.y >= ARENA_B - 20) {
                w.y = ARENA_B - 20;
                w.settled = true;
                audio.playExplosion();
                st.effects.addShake(7);
              }
            }
          }

          // Sub-stepped bullet movement & ricochet physics
          if (st.bullet && st.bullet.alive) {
            const b = st.bullet;
            const substeps = 6;
            const subDt = dt / substeps;
            if (b.portalCooldown > 0) b.portalCooldown = Math.max(0, b.portalCooldown - dt);

            for (let s = 0; s < substeps && b.alive; s++) {
              // Homing curve toward nearest alive enemy!
              if (b.homing) {
                let best: TargetEntity | null = null;
                let bestD = Infinity;
                for (const tg of st.targets) {
                  if (!tg.alive || tg.isHostage) continue;
                  const d = Math.hypot(tg.x - b.x, tg.y - b.y);
                  if (d < bestD) {
                    bestD = d;
                    best = tg;
                  }
                }
                if (best) {
                  const desiredAng = Math.atan2(best.y - b.y, best.x - b.x);
                  const curAng = Math.atan2(b.vy, b.vx);
                  let diff = desiredAng - curAng;
                  while (diff > Math.PI) diff -= Math.PI * 2;
                  while (diff < -Math.PI) diff += Math.PI * 2;
                  const nextAng = curAng + Math.max(-9 * subDt, Math.min(9 * subDt, diff));
                  const spd = Math.hypot(b.vx, b.vy);
                  b.vx = Math.cos(nextAng) * spd;
                  b.vy = Math.sin(nextAng) * spd;
                }
              }

              const nx = b.x + b.vx * subDt;
              const ny = b.y + b.vy * subDt;
              const stepLen = Math.hypot(nx - b.x, ny - b.y);
              if (stepLen > 0.01) {
                const dx = (nx - b.x) / stepLen;
                const dy = (ny - b.y) / stepLen;
                const hit = raycastSegments(b.x, b.y, dx, dy, frameSegs);
                if (hit && hit.t <= stepLen + 2) {
                  b.x = hit.x + hit.nx * 2.5;
                  b.y = hit.y + hit.ny * 2.5;
                  const dot = b.vx * hit.nx + b.vy * hit.ny;
                  b.vx -= 2 * dot * hit.nx;
                  b.vy -= 2 * dot * hit.ny;
                  b.bounces++;
                  audio.playRicochet(b.bounces);
                  st.effects.burst(hit.x, hit.y, 7, ['#38BDF8', '#FEF08A', '#FFFFFF'], 130);
                  if (b.bounces > b.maxBounces) {
                    b.alive = false;
                  }
                } else {
                  b.x = nx;
                  b.y = ny;
                }
              }

              // Check Paired Teleporter Portals (preserve exact velocity angle & speed!)
              if (levelDef.portals && b.portalCooldown <= 0) {
                for (let pi = 0; pi < levelDef.portals.length; pi++) {
                  const p = levelDef.portals[pi];
                  const r = p.r || 22;
                  const pal = PORTAL_COLORS[pi % PORTAL_COLORS.length];
                  const spd = Math.hypot(b.vx, b.vy) || 1;
                  const vdx = b.vx / spd;
                  const vdy = b.vy / spd;
                  const d1 = Math.hypot(b.x - p.x1, b.y - p.y1);
                  const d2 = Math.hypot(b.x - p.x2, b.y - p.y2);
                  if (d1 < r + 2) {
                    st.effects.ring(p.x1, p.y1, pal.a, 18);
                    st.effects.burst(p.x1, p.y1, 10, [pal.a, '#FFFFFF'], 130);
                    b.x = p.x2 + vdx * (r + 5);
                    b.y = p.y2 + vdy * (r + 5);
                    b.portalCooldown = 0.14;
                    b.trail.push({ x: b.x, y: b.y, gap: true });
                    st.effects.ring(p.x2, p.y2, pal.b, 20);
                    st.effects.burst(p.x2, p.y2, 10, [pal.b, '#FFFFFF'], 130);
                    audio.playPinPull();
                    break;
                  } else if (d2 < r + 2) {
                    st.effects.ring(p.x2, p.y2, pal.b, 18);
                    st.effects.burst(p.x2, p.y2, 10, [pal.b, '#FFFFFF'], 130);
                    b.x = p.x1 + vdx * (r + 5);
                    b.y = p.y1 + vdy * (r + 5);
                    b.portalCooldown = 0.14;
                    b.trail.push({ x: b.x, y: b.y, gap: true });
                    st.effects.ring(p.x1, p.y1, pal.a, 20);
                    st.effects.burst(p.x1, p.y1, 10, [pal.a, '#FFFFFF'], 130);
                    audio.playPinPull();
                    break;
                  }
                }
              }

              // Check Breakable Glass Walls (shatter & keep going without losing bounce!)
              for (const gw of st.glassWalls) {
                if (!gw.broken && rectContains(b.x, b.y, gw, 5)) {
                  gw.broken = true;
                  st.score += 60;
                  spawnGlassShatter(b.x, b.y, b.vx * 0.45, b.vy * 0.45);
                  audio.playRicochet(3);
                  audio.playPop(true);
                  st.effects.addShake(3);
                  st.effects.popup(b.x, b.y - 16, '💎 SHATTER!', '#67E8F9', 0.85);
                }
              }

              // Check Golden Bonus Coins
              for (const c of st.coins) {
                if (!c.collected && Math.hypot(b.x - c.x, b.y - c.y) < 19) {
                  collectCoin(c);
                }
              }

              // Check rope cuts on hanging weights
              for (const w of st.weights) {
                if (!w.cut && distPtToSeg(b.x, b.y, w.anchorX, w.anchorY, w.x, w.y - 16) < 12) {
                  w.cut = true;
                  audio.playSlash();
                  st.effects.burst(b.x, b.y, 10, ['#FACC15', '#FFFFFF'], 120);
                  st.effects.popup(w.x, w.anchorY + 28, '✂️ ROPE SNIPED!', '#FDE047', 1.0);
                }
              }

              // Check TNT hit
              for (const tnt of st.tnts) {
                if (!tnt.exploded && Math.hypot(b.x - tnt.x, b.y - tnt.y) < 22) {
                  explodeTnt(tnt);
                  b.alive = false;
                  break;
                }
              }

              // Check target / shield / armored boss / hostage hits
              for (const tg of st.targets) {
                if (!tg.alive) continue;
                const dist = Math.hypot(b.x - tg.x, b.y - tg.y);
                if (dist < tg.r + 7) {
                  // Check front riot shield deflection!
                  const hitFromLeft = b.vx > 0 && b.x < tg.x - 2;
                  const hitFromRight = b.vx < 0 && b.x > tg.x + 2;
                  if (
                    !b.homing &&
                    ((tg.shieldDir === 'left' && hitFromLeft) ||
                      (tg.shieldDir === 'right' && hitFromRight))
                  ) {
                    b.vx = -b.vx;
                    b.bounces++;
                    audio.playRicochet(b.bounces + 1);
                    st.effects.burst(b.x, b.y, 10, ['#94A3B8', '#38BDF8', '#FFFFFF'], 160);
                    st.effects.popup(tg.x, tg.y - 26, '🛡️ BLOCKED! BANK BEHIND!', '#94A3B8', 0.92);
                    if (b.bounces > b.maxBounces) b.alive = false;
                    continue;
                  }

                  if (tg.isHostage) {
                    tg.alive = false;
                    b.alive = false;
                    st.phase = 'lost';
                    audio.playLose();
                    st.effects.addShake(12);
                    onLoseRef.current('You shot the VIP Hostage! Ricochet around them!');
                    return;
                  }

                  // Armored 2-HP Boss: Hit 1 cracks & pops helmet off and deflects bullet!
                  if (tg.hp > 1) {
                    tg.hp -= 1;
                    tg.helmetPopped = true;
                    tg.hitFlash = 0.25;
                    st.score += 220;
                    st.hitstop = 0.055;
                    // Push bullet outside and bounce back cleanly
                    const nx = (b.x - tg.x) / (dist || 1);
                    const ny = (b.y - tg.y) / (dist || 1);
                    b.x = tg.x + nx * (tg.r + 10);
                    b.y = tg.y + ny * (tg.r + 10);
                    const dot = b.vx * nx + b.vy * ny;
                    if (dot < 0) {
                      b.vx -= 2 * dot * nx;
                      b.vy -= 2 * dot * ny;
                    } else {
                      b.vx = -b.vx;
                      b.vy = -b.vy;
                    }
                    b.bounces++;
                    audio.playRicochet(4);
                    spawnHelmetPop(tg.x, tg.y);
                    st.effects.addShake(7);
                    st.effects.burst(tg.x, tg.y - 8, 16, ['#FACC15', '#CBD5E1', '#FFFFFF'], 190);
                    st.effects.popup(tg.x, tg.y - 30, '🛡️ ARMOR CRACKED!', '#FDE047', 1.05);
                    if (b.bounces > b.maxBounces) b.alive = false;
                    continue;
                  }

                  tg.hp = 0;
                  tg.alive = false;
                  b.killsThisShot++;
                  const bankMult = b.bounces >= 3 ? 4 : b.bounces >= 1 ? 2 : 1;
                  st.score += (tg.isBoss ? 500 : 250) * bankMult * b.killsThisShot;
                  st.hitstop = 0.045;
                  if (b.bounces >= 1) audio.playCrit();
                  else audio.playPop(true);
                  st.effects.burst(tg.x, tg.y, 16, ['#FB7185', '#FACC15', '#FFFFFF'], 170);
                  const lbl = tg.isBoss
                    ? b.bounces >= 1
                      ? `👑 BOSS BANK ×${bankMult}!`
                      : `👑 BOSS DOWN!`
                    : b.bounces >= 3
                      ? `🔥 TRIPLE BANK ×4!`
                      : b.bounces >= 1
                        ? `⚡ BANK SHOT ×2!`
                        : `💥 ELIMINATED!`;
                  st.effects.popup(tg.x, tg.y - 24, lbl, b.bounces >= 1 || tg.isBoss ? '#FDE047' : '#FFFFFF', 1.1);
                  triggerFinalKillSlowMo(tg.x, tg.y);
                }
              }
            }
            b.trail.push({ x: b.x, y: b.y });
            if (b.trail.length > 28) b.trail.shift();
            if (!b.alive) {
              st.bullet = null;
              syncHud();
            }
          }

          // Check Win / Out-of-bullets Lose (wait until slow-mo finishes & weights settle)
          const anyWeightFalling = st.weights.some((w) => w.cut && !w.settled);
          if (aliveEnemies() === 0 && !anyWeightFalling && st.slowMoTimer <= 0) {
            st.endDelay += rawDt;
            if (st.endDelay >= 0.32) {
              st.phase = 'won';
              const isOneShot = st.shotsFired === 1;
              if (isOneShot) audio.playJackpot();
              else audio.playWin();
              const baseCoins = 85 + clampedLevel * 24 + st.bulletsLeft * 14 + st.bonusCoins;
              const coins = Math.round(baseCoins * rewardMult * (isOneShot ? 1.8 : 1));
              const stars = computeStarRating(st.shotsFired, startBullets, st.bulletsLeft);
              st.score += st.bulletsLeft * 200 + (isOneShot ? 800 : 0);
              if (isOneShot) {
                st.effects.popup(GAME_W / 2, 165, '🏆 1-SHOT GRANDMASTER! +80% 🪙', '#FDE047', 1.2);
              } else if (stars === 3) {
                st.effects.popup(GAME_W / 2, 165, '★★★ PERFECT SPY CLEAR!', '#FDE047', 1.15);
              }
              onWinRef.current(coins, Math.round(st.score));
              syncHud();
            }
          } else if (
            !st.bullet &&
            !anyWeightFalling &&
            st.bulletsLeft <= 0 &&
            aliveEnemies() > 0 &&
            st.slowMoTimer <= 0
          ) {
            st.endDelay += rawDt;
            if (st.endDelay >= 0.55) {
              st.phase = 'lost';
              audio.playLose();
              onLoseRef.current(`Out of ammo with ${aliveEnemies()} target(s) left! Try bank-shots, portals & TNT!`);
              syncHud();
            }
          } else {
            st.endDelay = 0;
          }

          st.effects.update(dt);
          st.hudAcc += rawDt;
          if (st.hudAcc >= 0.16) {
            st.hudAcc = 0;
            syncHud();
          }
        }
      }

      // ===== RENDER =====
      const frameSegs = buildFrameSegments(staticSegs, st.movingWalls);

      ctx.save();
      const sh = st.effects.getShakeOffset();
      ctx.translate(sh.x, sh.y);

      // Blueprint Tactical Night Arena Background
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, '#0B1120');
      bg.addColorStop(1, '#1E293B');
      ctx.fillStyle = bg;
      ctx.fillRect(-10, -10, GAME_W + 20, GAME_H + 20);

      // Tactical Grid inside Arena
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      for (let x = ARENA_L; x <= ARENA_R; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, ARENA_T);
        ctx.lineTo(x, ARENA_B);
        ctx.stroke();
      }
      for (let y = ARENA_T; y <= ARENA_B; y += 28) {
        ctx.beginPath();
        ctx.moveTo(ARENA_L, y);
        ctx.lineTo(ARENA_R, y);
        ctx.stroke();
      }

      // Steel Arena Border
      ctx.strokeStyle = st.slowMoTimer > 0 ? '#FACC15' : '#38BDF8';
      ctx.lineWidth = st.slowMoTimer > 0 ? 5 : 4;
      roundRectPath(ctx, ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T, 10);
      ctx.stroke();

      // Static Steel Walls
      for (const w of levelDef.walls) {
        if (w.kind === 'glass') continue;
        const wg = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
        wg.addColorStop(0, '#475569');
        wg.addColorStop(1, '#1E293B');
        ctx.fillStyle = wg;
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        roundRectPath(ctx, w.x, w.y, w.w, w.h, 5);
        ctx.fill();
        ctx.stroke();
      }

      // Breakable Cyan Glass Walls
      for (const gw of st.glassWalls) {
        if (gw.broken) continue;
        ctx.save();
        const gg = ctx.createLinearGradient(gw.x, gw.y, gw.x + gw.w, gw.y + gw.h);
        gg.addColorStop(0, 'rgba(103, 232, 249, 0.55)');
        gg.addColorStop(0.5, 'rgba(224, 242, 254, 0.72)');
        gg.addColorStop(1, 'rgba(34, 211, 238, 0.45)');
        ctx.fillStyle = gg;
        ctx.strokeStyle = '#CFFAFE';
        ctx.lineWidth = 2;
        roundRectPath(ctx, gw.x, gw.y, gw.w, gw.h, 4);
        ctx.fill();
        ctx.stroke();
        // Diagonal glass shine streaks
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.4;
        const stepY = 28;
        for (let yy = gw.y + 12; yy < gw.y + gw.h - 10; yy += stepY) {
          ctx.beginPath();
          ctx.moveTo(gw.x + 2, yy);
          ctx.lineTo(gw.x + gw.w - 2, yy - 8);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Moving Steel Platforms / Patrol Shields
      for (const mw of st.movingWalls) {
        ctx.save();
        // Rail track hint
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(mw.baseX - mw.moveDx + mw.w / 2, mw.baseY - mw.moveDy + mw.h / 2);
        ctx.lineTo(mw.baseX + mw.moveDx + mw.w / 2, mw.baseY + mw.moveDy + mw.h / 2);
        ctx.stroke();
        ctx.setLineDash([]);

        const mg = ctx.createLinearGradient(mw.x, mw.y, mw.x + mw.w, mw.y + mw.h);
        mg.addColorStop(0, '#64748B');
        mg.addColorStop(0.5, '#94A3B8');
        mg.addColorStop(1, '#334155');
        ctx.fillStyle = mg;
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2;
        roundRectPath(ctx, mw.x, mw.y, mw.w, mw.h, 5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Angled 45-degree Cyan Deflector Mirrors
      if (levelDef.mirrors) {
        for (const m of levelDef.mirrors) {
          ctx.save();
          ctx.strokeStyle = '#22D3EE';
          ctx.shadowColor = '#22D3EE';
          ctx.shadowBlur = 10;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(m.x1, m.y1);
          ctx.lineTo(m.x2, m.y2);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Paired Teleporter Portals (Blue <-> Orange, Teal <-> Magenta)
      if (levelDef.portals) {
        const spin = st.elapsed * 3.4;
        levelDef.portals.forEach((p, idx) => {
          const r = p.r || 22;
          const pal = PORTAL_COLORS[idx % PORTAL_COLORS.length];
          const drawPortal = (x: number, y: number, col: string, glow: string, dir: number) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.shadowColor = glow;
            ctx.shadowBlur = 16;
            const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
            pg.addColorStop(0, '#0F172A');
            pg.addColorStop(0.65, glow);
            pg.addColorStop(1, col);
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([8, 6]);
            ctx.rotate(spin * dir);
            ctx.beginPath();
            ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          };
          drawPortal(p.x1, p.y1, pal.a, pal.aGlow, 1);
          drawPortal(p.x2, p.y2, pal.b, pal.bGlow, -1);
        });
      }

      // Golden Bonus Coins
      for (const c of st.coins) {
        if (c.collected) continue;
        const bob = Math.sin(st.elapsed * 4 + c.x) * 3;
        const scaleX = 0.72 + Math.abs(Math.sin(st.elapsed * 3.2 + c.y)) * 0.28;
        ctx.save();
        ctx.translate(c.x, c.y + bob);
        ctx.scale(scaleX, 1);
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawOutlinedText(ctx, '$', 0, 1, 11, '#78350F', '#FEF08A', 1.5);
        ctx.restore();
      }

      // Hanging Ropes & Iron Weights
      for (const w of st.weights) {
        ctx.save();
        if (!w.cut) {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.moveTo(w.anchorX, w.anchorY);
          ctx.lineTo(w.x, w.y - 16);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(w.anchorX, w.anchorY, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, w.x - 18, w.y - 16, 36, 32, 8);
        ctx.fill();
        ctx.stroke();
        drawOutlinedText(ctx, '⚓', w.x, w.y + 1, 16, '#FACC15', '#0F172A', 2);
        ctx.restore();
      }

      // Compute Multi-Bounce Predicted Laser Sightline FIRST so we can highlight predicted targets/TNTs!
      const predictedTargets = new Set<number>();
      const predictedHostages = new Set<number>();
      const predictedTnts = new Set<number>();
      const sightSegments: Array<{ x1: number; y1: number; x2: number; y2: number; portalJump?: boolean }> = [];
      const portalNodes: Array<{ x: number; y: number; color: string }> = [];

      if (!st.bullet && st.phase === 'playing' && st.bulletsLeft > 0) {
        let ox = levelDef.heroX + Math.cos(st.aimAngle) * 26;
        let oy = levelDef.heroY - 8 + Math.sin(st.aimAngle) * 26;
        let dx = Math.cos(st.aimAngle);
        let dy = Math.sin(st.aimAngle);

        if (difficulty === 'nightmare' && opticLv === 0) {
          sightSegments.push({ x1: ox, y1: oy, x2: ox + dx * 85, y2: oy + dy * 85 });
        } else {
          let bouncesUsed = 0;
          let portalJumps = 0;
          const maxSteps = previewBounces + 5; // allow up to 3 portal jumps without eating bounce budget
          for (let i = 0; i < maxSteps && bouncesUsed <= previewBounces; i++) {
            const wallHit = raycastSegments(ox, oy, dx, dy, frameSegs);
            const maxT = wallHit ? wallHit.t : 600;
            const pHit =
              portalJumps < 3 ? raycastPortals(ox, oy, dx, dy, levelDef.portals, maxT) : null;

            const segEndX = pHit ? pHit.entryX : wallHit ? wallHit.x : ox + dx * 600;
            const segEndY = pHit ? pHit.entryY : wallHit ? wallHit.y : oy + dy * 600;
            const segLen = pHit ? pHit.t : maxT;

            // Check TNT intersection along this segment (stops sightline if TNT hit!)
            let tntBlockT: number | null = null;
            let hitTntIdx: number | null = null;
            st.tnts.forEach((tnt, ti) => {
              if (tnt.exploded) return;
              const tt = raycastCircleT(ox, oy, dx, dy, tnt.x, tnt.y, 22, segLen);
              if (tt !== null && (tntBlockT === null || tt < tntBlockT)) {
                tntBlockT = tt;
                hitTntIdx = ti;
              }
            });

            // Check target hits along this segment (up to TNT if TNT stops ray)
            const checkLen = tntBlockT !== null ? tntBlockT : segLen;
            for (const tg of st.targets) {
              if (!tg.alive) continue;
              const tt = raycastCircleT(ox, oy, dx, dy, tg.x, tg.y, tg.r + 5, checkLen);
              if (tt !== null) {
                if (tg.isHostage) predictedHostages.add(tg.id);
                else predictedTargets.add(tg.id);
              }
            }

            if (tntBlockT !== null && hitTntIdx !== null) {
              predictedTnts.add(hitTntIdx);
              sightSegments.push({
                x1: ox,
                y1: oy,
                x2: ox + dx * tntBlockT,
                y2: oy + dy * tntBlockT,
              });
              break;
            }

            sightSegments.push({ x1: ox, y1: oy, x2: segEndX, y2: segEndY });

            if (pHit) {
              portalNodes.push({ x: pHit.entryX, y: pHit.entryY, color: pHit.color });
              ox = pHit.exitX + dx * (pHit.r + 4);
              oy = pHit.exitY + dy * (pHit.r + 4);
              portalJumps++;
              continue;
            }

            if (!wallHit) break;
            const dot = dx * wallHit.nx + dy * wallHit.ny;
            dx -= 2 * dot * wallHit.nx;
            dy -= 2 * dot * wallHit.ny;
            ox = wallHit.x + wallHit.nx * 2;
            oy = wallHit.y + wallHit.ny * 2;
            bouncesUsed++;
          }
        }
      }

      // Explosive TNT Barrels (+ predicted blast radius preview!)
      const blastR = 116 + ricochetLv * 24;
      st.tnts.forEach((tnt, idx) => {
        if (tnt.exploded) return;
        ctx.save();
        if (predictedTnts.has(idx)) {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(tnt.x, tnt.y, blastR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = predictedTnts.has(idx) ? '#FFFFFF' : '#FEF08A';
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, tnt.x - 16, tnt.y - 20, 32, 40, 7);
        ctx.fill();
        ctx.stroke();
        drawOutlinedText(ctx, 'TNT', tnt.x, tnt.y + 1, 11, '#FEF08A', '#450A0A', 3);
        ctx.restore();
      });

      // Targets, Armored 2-HP Bosses & Hostages
      const pulse = 0.5 + Math.sin(st.elapsed * 10) * 0.5;
      for (const tg of st.targets) {
        if (!tg.alive) continue;
        ctx.save();
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(tg.x, tg.y + tg.r + 2, tg.r, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        if (tg.isHostage) {
          ctx.fillStyle = '#22C55E';
          ctx.strokeStyle = '#DCFCE7';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          drawOutlinedText(ctx, 'VIP', tg.x, tg.y + 1, 10.5, '#FFFFFF', '#052E16', 2.5);
          drawOutlinedText(ctx, 'DON’T HIT!', tg.x, tg.y - 25, 9.5, '#86EFAC', '#0F172A', 2.5);

          if (predictedHostages.has(tg.id)) {
            ctx.strokeStyle = `rgba(239, 68, 68, ${0.55 + pulse * 0.45})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(tg.x, tg.y, tg.r + 8 + pulse * 3, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          const isHit = tg.hitFlash > 0;
          ctx.fillStyle = isHit ? '#FFFFFF' : tg.isBoss ? '#991B1B' : '#F43F5E';
          ctx.strokeStyle = tg.isBoss ? '#FACC15' : '#0F172A';
          ctx.lineWidth = tg.isBoss ? 3 : 2.5;
          ctx.beginPath();
          ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          drawOutlinedText(
            ctx,
            tg.isBoss ? (tg.hp > 1 ? '🪖' : '😡') : '😈',
            tg.x,
            tg.y + 2,
            tg.isBoss ? 20 : 18,
            '#FFFFFF',
            '#0F172A',
            2
          );

          // 2-HP Armored Boss pips
          if (tg.isBoss) {
            for (let hpIdx = 0; hpIdx < tg.maxHp; hpIdx++) {
              const px = tg.x - 9 + hpIdx * 18;
              const py = tg.y - tg.r - 10;
              ctx.fillStyle = hpIdx < tg.hp ? '#FACC15' : '#334155';
              ctx.strokeStyle = '#0F172A';
              ctx.lineWidth = 1.5;
              roundRectPath(ctx, px - 6, py - 4, 12, 7, 3);
              ctx.fill();
              ctx.stroke();
            }
          }

          // Titanium Riot Shield
          if (tg.shieldDir) {
            const sx = tg.shieldDir === 'left' ? tg.x - tg.r - 6 : tg.x + tg.r + 1;
            ctx.fillStyle = '#38BDF8';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            roundRectPath(ctx, sx, tg.y - 20, 7, 40, 3);
            ctx.fill();
            ctx.stroke();
          }

          // Glowing Red Predicted-Hit Crosshair!
          if (predictedTargets.has(tg.id)) {
            ctx.strokeStyle = `rgba(244, 63, 94, ${0.65 + pulse * 0.35})`;
            ctx.shadowColor = '#F43F5E';
            ctx.shadowBlur = 10;
            ctx.lineWidth = 2.6;
            const cr = tg.r + 7 + pulse * 2;
            ctx.beginPath();
            ctx.arc(tg.x, tg.y, cr, 0, Math.PI * 2);
            ctx.stroke();
            // Crosshair ticks
            ctx.beginPath();
            ctx.moveTo(tg.x - cr - 5, tg.y);
            ctx.lineTo(tg.x - cr + 4, tg.y);
            ctx.moveTo(tg.x + cr - 4, tg.y);
            ctx.lineTo(tg.x + cr + 5, tg.y);
            ctx.moveTo(tg.x, tg.y - cr - 5);
            ctx.lineTo(tg.x, tg.y - cr + 4);
            ctx.moveTo(tg.x, tg.y + cr - 4);
            ctx.lineTo(tg.x, tg.y + cr + 5);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Draw Live Ricochet Laser Sightline Segments
      if (sightSegments.length > 0) {
        ctx.save();
        ctx.strokeStyle = st.homingArmed ? 'rgba(250, 204, 21, 0.88)' : 'rgba(244, 63, 94, 0.82)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([8, 6]);
        for (const s of sightSegments) {
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        for (const pn of portalNodes) {
          ctx.fillStyle = pn.color;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pn.x, pn.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Sniper Hero
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      const trail = loadoutRef.current?.trailSkin || getTrailSkin();
      ctx.save();
      ctx.fillStyle = skin.body;
      ctx.strokeStyle = skin.helmetTrim;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(levelDef.heroX, levelDef.heroY, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Rotating Sniper Rifle Barrel
      ctx.translate(levelDef.heroX, levelDef.heroY - 8);
      ctx.rotate(st.aimAngle);
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, 4, -4, 24, 8, 3);
      ctx.fill();
      ctx.fillStyle = st.homingArmed ? '#FACC15' : '#38BDF8';
      ctx.fillRect(24, -3, 5, 6);
      ctx.restore();

      // Flying Glass & Helmet Shards
      for (const shd of st.shards) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, shd.life / shd.maxLife);
        ctx.translate(shd.x, shd.y);
        ctx.rotate(shd.rot);
        ctx.fillStyle = shd.color;
        ctx.beginPath();
        ctx.moveTo(-shd.size * 0.6, -shd.size * 0.4);
        ctx.lineTo(shd.size * 0.7, 0);
        ctx.lineTo(-shd.size * 0.3, shd.size * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Active Ricochet Bullet & Glowing Trail (with clean portal jump gaps!)
      if (st.bullet && st.bullet.alive) {
        const b = st.bullet;
        ctx.save();
        ctx.strokeStyle = b.homing ? '#FACC15' : trail.primary;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        b.trail.forEach((pt, idx) => {
          if (idx === 0 || pt.gap) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = b.homing ? '#FACC15' : '#38BDF8';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Dramatic Slow-Mo Vignette during Final Kill
      if (st.slowMoTimer > 0) {
        ctx.save();
        const vg = ctx.createRadialGradient(
          GAME_W / 2,
          GAME_H / 2,
          120,
          GAME_W / 2,
          GAME_H / 2,
          GAME_H * 0.6
        );
        vg.addColorStop(0, 'rgba(250, 204, 21, 0)');
        vg.addColorStop(1, 'rgba(250, 204, 21, 0.24)');
        ctx.fillStyle = vg;
        ctx.fillRect(ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T);
        ctx.restore();
      }

      // Top HUD Bar (STRICTLY BELOW y=38px -> starts at y=40, ends at y=76!)
      drawGlossyPill(ctx, 16, 40, GAME_W - 32, 36, 13, '#1E293B', '#0F172A', 'rgba(255,255,255,0.22)');
      const stars = computeStarRating(st.shotsFired, startBullets, st.bulletsLeft);
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const ammoStr =
        '🔸'.repeat(Math.min(7, st.bulletsLeft)) +
        '⚫'.repeat(Math.max(0, Math.min(7, startBullets) - st.bulletsLeft));
      const coinTxt = st.coins.length > 0 ? `  🪙${coinsCollected()}/${st.coins.length}` : '';
      drawOutlinedText(
        ctx,
        `🎯 ${aliveEnemies()}  •  ${ammoStr}${coinTxt}  •  ${starStr}`,
        GAME_W / 2,
        58,
        12,
        '#FFFFFF',
        '#0F172A',
        2.8
      );

      // Hint ribbon
      drawOutlinedText(ctx, levelDef.hint, GAME_W / 2, 660, 10, '#CBD5E1', '#0F172A', 2.4);

      // Bottom Controls: SMART HOMING & RESET
      const homingCount = loadoutRef.current?.consumables['rs-homing'] || 0;
      drawGlossyPill(
        ctx,
        HOMING_BTN.x,
        HOMING_BTN.y,
        HOMING_BTN.w,
        HOMING_BTN.h,
        14,
        st.homingArmed ? '#FACC15' : homingCount > 0 ? '#38BDF8' : '#334155',
        st.homingArmed ? '#CA8A04' : homingCount > 0 ? '#0284C7' : '#1E293B',
        st.homingArmed ? '#FFFFFF' : 'rgba(255,255,255,0.28)'
      );
      drawOutlinedText(
        ctx,
        st.homingArmed ? '🚀 HOMING ACTIVE!' : `🚀 HOMING ROUND (${homingCount})`,
        HOMING_BTN.x + HOMING_BTN.w / 2,
        HOMING_BTN.y + HOMING_BTN.h / 2 + 1,
        13,
        st.homingArmed ? '#1E1B4B' : '#FFFFFF',
        st.homingArmed ? '#FEF08A' : '#0F172A',
        3
      );

      drawGlossyPill(ctx, RETRY_BTN.x, RETRY_BTN.y, RETRY_BTN.w, RETRY_BTN.h, 14, '#F97316', '#C2410C', '#FED7AA');
      drawOutlinedText(
        ctx,
        '🔄 RESET',
        RETRY_BTN.x + RETRY_BTN.w / 2,
        RETRY_BTN.y + RETRY_BTN.h / 2 + 1,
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
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [level, difficulty, restartSignal]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    />
  );
};

export default RicochetSniper;
