import React, { useEffect, useRef } from 'react';
import {
  GAME_H,
  GAME_W,
  difficultyRewardMult,
  type Difficulty,
  type GameComponentProps,
  type GamePhase,
} from '../engine/types';
import { audio } from '../engine/audio';
import { EffectsManager } from '../engine/particles';
import {
  getTrailSkin,
  getUnitSkin,
  type UnitSkinPalette,
} from '../engine/shop';
import {
  clientToLogical,
  drawGlossyPill,
  drawOutlinedText,
  roundRectPath,
  setupHiDpiCanvas,
} from '../engine/draw';

const MAX_LEVEL = 12;
const BALL_RADIUS = 8;
const GRAVITY = 620;
const MAX_SPEED = 520;
const SUBSTEPS = 4;

type BallType = 'gold' | 'lava' | 'water' | 'stone';

interface WallSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness?: number;
}

interface PinDef {
  id: string;
  /** Tip end (inside chamber) */
  x1: number;
  y1: number;
  /** Handle end (with golden ring; pin slides in direction (x1,y1)->(x2,y2)) */
  x2: number;
  y2: number;
  thickness?: number;
}

interface PinState extends PinDef {
  thickness: number;
  state: 'closed' | 'pulling' | 'removed';
  pullT: number;
  hoverT: number;
}

interface SpawnCluster {
  type: BallType;
  x: number;
  y: number;
  w: number;
  h: number;
  count: number;
}

interface GoblinDef {
  x: number;
  y: number;
  chaseHero: boolean;
}

interface TorchDef {
  x: number;
  y: number;
}

interface PitMarker {
  x: number;
  y: number;
  label?: [string, string];
}

interface LevelDef {
  name: string;
  hint: string;
  walls: WallSeg[];
  pins: PinDef[];
  spawns: SpawnCluster[];
  hero: { x: number; y: number };
  goblins: GoblinDef[];
  torches: TorchDef[];
  pits?: PitMarker[];
}

interface Ball {
  id: number;
  type: BallType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  shimmer: number;
  dead: boolean;
  /** Newly cooled stones briefly conduct cooling to adjacent lava so no single stray globule gets trapped */
  freshCoolTimer: number;
}

interface HeroState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  facing: number;
  walkPhase: number;
  r: number;
  alive: boolean;
  burned: boolean;
  ambushed: boolean;
  bounce: number;
  happyTimer: number;
  fearTimer: number;
  blinkTimer: number;
  cloakInvulnTimer: number;
}

interface GoblinState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alive: boolean;
  chaseHero: boolean;
  facing: number;
  bobPhase: number;
}

interface RunState {
  levelIndex: number;
  difficulty: Difficulty;
  phase: GamePhase;
  time: number;
  walls: Required<WallSeg>[];
  pins: PinState[];
  balls: Ball[];
  hero: HeroState;
  goblins: GoblinState[];
  torches: TorchDef[];
  pits: PitMarker[];
  totalGold: number;
  requiredGold: number;
  collectedGold: number;
  meltedGold: number;
  pinsPulled: number;
  score: number;
  hoveredPinId: string | null;
  resetHover: boolean;
  endCallbackFired: boolean;
  endDelayTimer: number;
  pendingEnd: { type: 'win'; coins: number; score: number } | { type: 'lose'; reason: string } | null;
  lastCoinSfxAt: number;
  lastSizzleSfxAt: number;
  lastHudSentAt: number;
  lastHudKey: string;
}

const RESET_BTN = { x: 286, y: 682, w: 108, h: 38 };

// ============================================================================
// 10 CAREFULLY ENGINEERED, ROCK-SOLID SOLVABLE PHYSICS LEVELS
// ============================================================================
const LEVELS: LevelDef[] = [
  // LEVEL 1 — "First Treasure"
  {
    name: 'First Treasure',
    hint: 'Pull the pin holding the gold!',
    walls: [
      // Outer dungeon frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Center divider between Gold (L) and Lava (R)
      { x1: 210, y1: 138, x2: 210, y2: 342, thickness: 14 },
      // Left Gold chamber sloped floor
      { x1: 42, y1: 272, x2: 142, y2: 334, thickness: 14 },
      // Right Lava chamber sloped floor
      { x1: 378, y1: 272, x2: 278, y2: 334, thickness: 14 },
      // Lower central funnel to Hero
      { x1: 42, y1: 422, x2: 166, y2: 512, thickness: 14 },
      { x1: 378, y1: 422, x2: 254, y2: 512, thickness: 14 },
      // Gentle bottom corners guiding gold to Hero
      { x1: 42, y1: 598, x2: 152, y2: 646, thickness: 14 },
      { x1: 378, y1: 598, x2: 268, y2: 646, thickness: 14 },
    ],
    pins: [
      { id: 'p1', x1: 208, y1: 335, x2: 74, y2: 335, thickness: 12 },
      { id: 'p2', x1: 212, y1: 335, x2: 346, y2: 335, thickness: 12 },
    ],
    spawns: [
      { type: 'gold', x: 64, y: 164, w: 128, h: 102, count: 14 },
      { type: 'lava', x: 228, y: 164, w: 128, h: 102, count: 12 },
    ],
    hero: { x: 210, y: 616 },
    goblins: [],
    torches: [
      { x: 108, y: 540 },
      { x: 312, y: 540 },
    ],
  },

  // LEVEL 2 — "Dump the Lava"
  {
    name: 'Dump the Lava',
    hint: 'Drain lava into the pit before dropping gold!',
    walls: [
      // Outer dungeon frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Right Gold vault walls
      { x1: 200, y1: 138, x2: 200, y2: 262, thickness: 14 },
      { x1: 356, y1: 138, x2: 356, y2: 342, thickness: 14 },
      // Ceiling roof connecting Gold left wall to Pin 2 gate
      { x1: 200, y1: 262, x2: 136, y2: 316, thickness: 14 },
      // Right outer inner wall below Pin 3 slot
      { x1: 356, y1: 356, x2: 356, y2: 646, thickness: 14 },
      // Left Lava Pit divider (separates Left Pit from Right Hero Chamber)
      { x1: 184, y1: 444, x2: 184, y2: 646, thickness: 14 },
      // Hero chamber funnel guides
      { x1: 184, y1: 444, x2: 218, y2: 498, thickness: 14 },
      { x1: 356, y1: 444, x2: 322, y2: 498, thickness: 14 },
      { x1: 184, y1: 608, x2: 230, y2: 646, thickness: 12 },
      { x1: 356, y1: 608, x2: 312, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Top Gold floor
      { id: 'p1', x1: 196, y1: 262, x2: 368, y2: 262, thickness: 12 },
      // Pin 2: Left trapdoor gate for Lava
      { id: 'p2', x1: 168, y1: 404, x2: 122, y2: 286, thickness: 12 },
      // Pin 3: Sloped floor under Lava (slides Lava left into Pit when Pin 2 opens!)
      { id: 'p3', x1: 166, y1: 400, x2: 372, y2: 336, thickness: 12 },
    ],
    spawns: [
      { type: 'gold', x: 216, y: 158, w: 124, h: 86, count: 15 },
      { type: 'lava', x: 180, y: 282, w: 152, h: 72, count: 12 },
    ],
    hero: { x: 270, y: 616 },
    goblins: [],
    torches: [
      { x: 108, y: 205 },
      { x: 272, y: 545 },
    ],
    pits: [{ x: 112, y: 580 }],
  },

  // LEVEL 3 — "Water Cools Lava"
  {
    name: 'Water Cools Lava',
    hint: 'Pour water onto lava to turn it into safe stone!',
    walls: [
      // Outer frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Center stone pillar between Water (L) and Gold (R)
      { x1: 196, y1: 138, x2: 196, y2: 294, thickness: 14 },
      { x1: 224, y1: 138, x2: 224, y2: 294, thickness: 14 },
      // Left Water chamber sloped floor
      { x1: 42, y1: 242, x2: 134, y2: 294, thickness: 14 },
      // Right Gold chamber sloped floor
      { x1: 378, y1: 242, x2: 286, y2: 294, thickness: 14 },
      // Middle Lava bowl walls
      { x1: 42, y1: 344, x2: 146, y2: 434, thickness: 14 },
      { x1: 378, y1: 344, x2: 274, y2: 434, thickness: 14 },
      // Bottom gentle Hero funnel bumpers (wide enough so stone spreads out cleanly)
      { x1: 42, y1: 616, x2: 96, y2: 646, thickness: 12 },
      { x1: 378, y1: 616, x2: 324, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Top-Left Water
      { id: 'p1', x1: 198, y1: 295, x2: 66, y2: 295, thickness: 12 },
      // Pin 2: Middle Lava floor above Hero
      { id: 'p2', x1: 142, y1: 435, x2: 352, y2: 435, thickness: 12 },
      // Pin 3: Top-Right Gold
      { id: 'p3', x1: 222, y1: 295, x2: 354, y2: 295, thickness: 12 },
    ],
    spawns: [
      { type: 'water', x: 60, y: 158, w: 120, h: 90, count: 16 },
      { type: 'gold', x: 242, y: 158, w: 120, h: 90, count: 15 },
      { type: 'lava', x: 142, y: 368, w: 136, h: 52, count: 11 },
    ],
    hero: { x: 210, y: 616 },
    goblins: [],
    torches: [
      { x: 98, y: 515 },
      { x: 322, y: 515 },
    ],
  },

  // LEVEL 4 — "Roast the Goblin"
  {
    name: 'Roast the Goblin',
    hint: 'Roast the goblin with lava, cool it, then grab the gold!',
    walls: [
      // Outer frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Left Lava chamber
      { x1: 42, y1: 208, x2: 104, y2: 250, thickness: 14 },
      { x1: 168, y1: 138, x2: 168, y2: 250, thickness: 14 },
      // Top-Right Gold chamber
      { x1: 222, y1: 138, x2: 222, y2: 248, thickness: 14 },
      { x1: 378, y1: 204, x2: 286, y2: 248, thickness: 14 },
      // Chute below Gold (directs Gold into left shaft & roofs Water chamber)
      { x1: 378, y1: 282, x2: 206, y2: 342, thickness: 14 },
      // Middle-Right Water chamber
      { x1: 224, y1: 336, x2: 224, y2: 444, thickness: 14 },
      { x1: 378, y1: 412, x2: 288, y2: 444, thickness: 14 },
      // Hero ceiling & Water deflector into Goblin/Lava chamber
      { x1: 378, y1: 492, x2: 228, y2: 534, thickness: 14 },
      // Lower sloped ramp (Goblin stands here; Gold rolls right to Hero!)
      { x1: 42, y1: 534, x2: 266, y2: 646, thickness: 14 },
      // Right corner guide
      { x1: 378, y1: 616, x2: 348, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Top-Left Lava (roasts Goblin)
      { id: 'p1', x1: 170, y1: 250, x2: 56, y2: 250, thickness: 12 },
      // Pin 2: Gate separating Goblin from Hero
      { id: 'p2', x1: 228, y1: 632, x2: 278, y2: 540, thickness: 12 },
      // Pin 3: Middle-Right Water (cools Lava)
      { id: 'p3', x1: 222, y1: 445, x2: 364, y2: 445, thickness: 12 },
      // Pin 4: Top-Right Gold
      { id: 'p4', x1: 220, y1: 248, x2: 364, y2: 248, thickness: 12 },
    ],
    spawns: [
      { type: 'lava', x: 60, y: 156, w: 92, h: 74, count: 10 },
      { type: 'gold', x: 240, y: 156, w: 118, h: 74, count: 16 },
      { type: 'water', x: 242, y: 348, w: 118, h: 74, count: 13 },
    ],
    hero: { x: 322, y: 616 },
    goblins: [{ x: 132, y: 554, chaseHero: true }],
    torches: [
      { x: 96, y: 420 },
      { x: 325, y: 558 },
    ],
  },

  // LEVEL 5 — "Twin Funnels"
  {
    name: 'Twin Funnels',
    hint: 'Cool upper lava, drain lower lava into the pit, then collect!',
    walls: [
      // Outer frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Left Water Reservoir
      { x1: 42, y1: 204, x2: 112, y2: 238, thickness: 14 },
      { x1: 184, y1: 138, x2: 184, y2: 238, thickness: 14 },
      // Top-Right Gold Vault
      { x1: 238, y1: 138, x2: 238, y2: 238, thickness: 14 },
      { x1: 378, y1: 204, x2: 312, y2: 238, thickness: 14 },
      // Water chute pouring Left->Right into Middle-Right Lava basin
      { x1: 42, y1: 282, x2: 206, y2: 340, thickness: 14 },
      // Middle-Right Lava basin walls
      { x1: 206, y1: 340, x2: 222, y2: 402, thickness: 14 },
      { x1: 378, y1: 348, x2: 316, y2: 402, thickness: 14 },
      // Lower-Center Lava basin walls
      { x1: 118, y1: 432, x2: 118, y2: 526, thickness: 14 },
      { x1: 344, y1: 428, x2: 344, y2: 482, thickness: 14 },
      // Divider between Bottom-Left Lava Pit and Bottom-Right Hero Chamber (safely right of p4/p5 tip at x=174!)
      { x1: 196, y1: 556, x2: 196, y2: 646, thickness: 14 },
      { x1: 196, y1: 556, x2: 224, y2: 586, thickness: 12 },
      // Right corner guide for Hero
      { x1: 378, y1: 608, x2: 336, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Top-Left Water
      { id: 'p1', x1: 186, y1: 238, x2: 56, y2: 238, thickness: 12 },
      // Pin 2: Top-Right Gold
      { id: 'p2', x1: 236, y1: 238, x2: 364, y2: 238, thickness: 12 },
      // Pin 3: Middle-Right Lava basin floor
      { id: 'p3', x1: 218, y1: 402, x2: 364, y2: 402, thickness: 12 },
      // Pin 4: Lower-Left Pit Drain (opens x=118..174 directly above Pit x=42..196!)
      { id: 'p4', x1: 176, y1: 528, x2: 56, y2: 528, thickness: 12 },
      // Pin 5: Lower-Right Sloped Ramp above Hero (slides lava cleanly left of divider x=196!)
      { id: 'p5', x1: 174, y1: 528, x2: 364, y2: 474, thickness: 12 },
    ],
    spawns: [
      { type: 'water', x: 60, y: 154, w: 108, h: 68, count: 16 },
      { type: 'gold', x: 256, y: 154, w: 104, h: 68, count: 18 },
      { type: 'lava', x: 224, y: 344, w: 96, h: 46, count: 10 },
      { type: 'lava', x: 146, y: 452, w: 144, h: 46, count: 10 },
    ],
    hero: { x: 288, y: 616 },
    goblins: [],
    torches: [
      { x: 86, y: 386 },
      { x: 332, y: 556 },
    ],
    pits: [{ x: 118, y: 594 }],
  },

  // LEVEL 6 — "Grand Dragon Vault"
  {
    name: 'Grand Dragon Vault',
    hint: 'Roast the guard, cool the magma, and claim the dragon hoard!',
    walls: [
      // Outer frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Left Gold Vault (20 Gold!)
      { x1: 42, y1: 196, x2: 112, y2: 228, thickness: 14 },
      { x1: 182, y1: 138, x2: 182, y2: 228, thickness: 14 },
      // Top-Right Water Reservoir (22 Water!)
      { x1: 228, y1: 138, x2: 228, y2: 228, thickness: 14 },
      { x1: 378, y1: 196, x2: 298, y2: 228, thickness: 14 },
      // Water chute -> directs Water into Middle-Left Lava Pocket 1 & roofs Pocket 2
      { x1: 378, y1: 258, x2: 192, y2: 312, thickness: 14 },
      // Middle-Left Lava Pocket 1
      { x1: 42, y1: 336, x2: 116, y2: 388, thickness: 14 },
      { x1: 192, y1: 312, x2: 192, y2: 388, thickness: 14 },
      // Middle-Right Lava Pocket 2 (Goblin Roaster!)
      { x1: 212, y1: 308, x2: 212, y2: 414, thickness: 14 },
      { x1: 378, y1: 376, x2: 296, y2: 414, thickness: 14 },
      // Hero Ceiling & Pocket 2 deflector onto Goblin
      { x1: 378, y1: 458, x2: 232, y2: 518, thickness: 14 },
      // Lower Ramp (Goblin -> Hero)
      { x1: 42, y1: 530, x2: 268, y2: 646, thickness: 14 },
      { x1: 378, y1: 616, x2: 348, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Middle-Right Lava (roasts Goblin)
      { id: 'p1', x1: 210, y1: 414, x2: 364, y2: 414, thickness: 12 },
      // Pin 2: Top-Right Water (cools Lava pockets)
      { id: 'p2', x1: 226, y1: 228, x2: 364, y2: 228, thickness: 12 },
      // Pin 3: Middle-Left Lava floor
      { id: 'p3', x1: 194, y1: 388, x2: 56, y2: 388, thickness: 12 },
      // Pin 4: Goblin Gate
      { id: 'p4', x1: 234, y1: 632, x2: 284, y2: 536, thickness: 12 },
      // Pin 5: Top-Left Grand Gold Hoard
      { id: 'p5', x1: 184, y1: 228, x2: 56, y2: 228, thickness: 12 },
    ],
    spawns: [
      { type: 'gold', x: 58, y: 152, w: 108, h: 62, count: 20 },
      { type: 'water', x: 244, y: 152, w: 116, h: 62, count: 18 },
      { type: 'lava', x: 74, y: 318, w: 102, h: 56, count: 9 },
      { type: 'lava', x: 228, y: 332, w: 120, h: 62, count: 9 },
    ],
    hero: { x: 320, y: 616 },
    goblins: [{ x: 132, y: 552, chaseHero: true }],
    torches: [
      { x: 96, y: 465 },
      { x: 336, y: 552 },
    ],
  },

  // LEVEL 7 — "Goblin Crossfire" (5 pins)
  {
    name: 'Goblin Crossfire',
    hint: 'Roast both goblins (or crush one with stone), cool the lava, then claim the gold!',
    walls: [
      // Outer frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Left Gold Vault
      { x1: 42, y1: 212, x2: 80, y2: 248, thickness: 14 },
      { x1: 142, y1: 138, x2: 142, y2: 314, thickness: 14 },
      // Center Water + Shared Lava Reservoir right wall
      { x1: 278, y1: 138, x2: 278, y2: 314, thickness: 14 },
      // Center splitter spine dividing Left & Right Goblin Chambers
      { x1: 210, y1: 274, x2: 210, y2: 478, thickness: 14 },
      // Middle-Left & Middle-Right Goblin ramps funneling to center double gate
      { x1: 42, y1: 420, x2: 144, y2: 478, thickness: 14 },
      { x1: 378, y1: 420, x2: 276, y2: 478, thickness: 14 },
      // Bottom gentle Hero bumpers
      { x1: 42, y1: 604, x2: 118, y2: 646, thickness: 12 },
      { x1: 378, y1: 604, x2: 302, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Left Lava Valve (roasts Left Goblin)
      { id: 'p1', x1: 208, y1: 314, x2: 110, y2: 314, thickness: 12 },
      // Pin 2: Right Lava Valve (roasts Right Goblin)
      { id: 'p2', x1: 212, y1: 314, x2: 332, y2: 314, thickness: 12 },
      // Pin 3: Top-Center Water Cooler (splits left & right to cool both chambers!)
      { id: 'p3', x1: 142, y1: 224, x2: 348, y2: 224, thickness: 12 },
      // Pin 4: Double Goblin Gate above Hero
      { id: 'p4', x1: 138, y1: 478, x2: 344, y2: 478, thickness: 12 },
      // Pin 5: Top-Left Gold Vault
      { id: 'p5', x1: 144, y1: 248, x2: 52, y2: 248, thickness: 12 },
    ],
    spawns: [
      { type: 'gold', x: 56, y: 152, w: 72, h: 78, count: 16 },
      { type: 'water', x: 156, y: 148, w: 108, h: 64, count: 22 },
      { type: 'lava', x: 156, y: 238, w: 108, h: 62, count: 16 },
    ],
    hero: { x: 210, y: 616 },
    goblins: [
      { x: 148, y: 446, chaseHero: true },
      { x: 272, y: 446, chaseHero: true },
    ],
    torches: [
      { x: 96, y: 528 },
      { x: 324, y: 528 },
    ],
  },

  // LEVEL 8 — "Lava Cascade" (5 pins)
  {
    name: 'Lava Cascade',
    hint: 'Drain lower lava into the pit, cool upper lava with water, then drop the gold!',
    walls: [
      // Outer frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Left High Water Pocket
      { x1: 42, y1: 194, x2: 96, y2: 224, thickness: 14 },
      { x1: 162, y1: 138, x2: 162, y2: 224, thickness: 14 },
      // Top-Right Side-Vault Gold
      { x1: 256, y1: 138, x2: 256, y2: 224, thickness: 14 },
      { x1: 378, y1: 194, x2: 324, y2: 224, thickness: 14 },
      // Converging chutes into Middle Upper Lava Tier
      { x1: 42, y1: 264, x2: 212, y2: 308, thickness: 14 },
      { x1: 378, y1: 266, x2: 318, y2: 308, thickness: 14 },
      // Upper Lava Tier funnel walls (opening x=232..322 -> drops cleanly onto Hero side!)
      { x1: 212, y1: 308, x2: 234, y2: 384, thickness: 14 },
      { x1: 318, y1: 308, x2: 324, y2: 384, thickness: 14 },
      // Lower Lava Tier side walls
      { x1: 112, y1: 424, x2: 112, y2: 522, thickness: 14 },
      { x1: 350, y1: 422, x2: 350, y2: 460, thickness: 14 },
      // Divider between Bottom-Left Drain Pit & Bottom-Right Hero Chamber
      { x1: 192, y1: 544, x2: 192, y2: 646, thickness: 14 },
      { x1: 192, y1: 544, x2: 228, y2: 584, thickness: 12 },
      // Right Hero bumper
      { x1: 378, y1: 604, x2: 332, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Lower-Left Drain Pin (drains Lower Lava into Pit)
      { id: 'p1', x1: 174, y1: 522, x2: 56, y2: 522, thickness: 12 },
      // Pin 2: Lower-Right Sloped Ramp above Hero
      { id: 'p2', x1: 172, y1: 522, x2: 364, y2: 458, thickness: 12 },
      // Pin 3: Top-Left High Water Pocket
      { id: 'p3', x1: 164, y1: 224, x2: 56, y2: 224, thickness: 12 },
      // Pin 4: Upper Lava Tier Floor
      { id: 'p4', x1: 230, y1: 384, x2: 358, y2: 384, thickness: 12 },
      // Pin 5: Top-Right Side-Vault Gold
      { id: 'p5', x1: 254, y1: 224, x2: 364, y2: 224, thickness: 12 },
    ],
    spawns: [
      { type: 'water', x: 58, y: 152, w: 90, h: 58, count: 5 },
      { type: 'gold', x: 270, y: 152, w: 92, h: 58, count: 18 },
      { type: 'lava', x: 226, y: 318, w: 84, h: 52, count: 10 },
      { type: 'lava', x: 142, y: 448, w: 154, h: 50, count: 14 },
    ],
    hero: { x: 288, y: 616 },
    goblins: [],
    torches: [
      { x: 82, y: 366 },
      { x: 332, y: 552 },
    ],
    pits: [{ x: 118, y: 596 }],
  },

  // LEVEL 9 — "The Stone Bridge" (5 pins)
  {
    name: 'The Stone Bridge',
    hint: 'Mix water and lava to plug the deep pit with stone before releasing the gold!',
    walls: [
      // Outer frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Left Upper Lava
      { x1: 42, y1: 196, x2: 96, y2: 228, thickness: 14 },
      { x1: 154, y1: 138, x2: 154, y2: 228, thickness: 14 },
      // Top-Right Upper Water
      { x1: 266, y1: 138, x2: 266, y2: 228, thickness: 14 },
      { x1: 378, y1: 196, x2: 324, y2: 228, thickness: 14 },
      // Chutes into Center Mixing Chamber
      { x1: 42, y1: 266, x2: 168, y2: 306, thickness: 14 },
      { x1: 378, y1: 266, x2: 252, y2: 306, thickness: 14 },
      // Center Mixing Chamber funnel walls
      { x1: 168, y1: 306, x2: 176, y2: 396, thickness: 14 },
      { x1: 252, y1: 306, x2: 244, y2: 396, thickness: 14 },
      // Middle-Left Gold Vault
      { x1: 144, y1: 300, x2: 144, y2: 422, thickness: 14 },
      { x1: 42, y1: 388, x2: 88, y2: 422, thickness: 14 },
      // Steep Left Gold Chute leading right to the Deep Pit lip
      { x1: 42, y1: 452, x2: 174, y2: 518, thickness: 14 },
      // Deep Pit walls (right lip lower than left lip so Stone Bridge slopes down-right to Hero!)
      { x1: 174, y1: 518, x2: 174, y2: 646, thickness: 14 },
      { x1: 222, y1: 564, x2: 222, y2: 646, thickness: 14 },
      // Steep Hero Ramp off the far side of the Deep Pit (nothing jams here!)
      { x1: 222, y1: 564, x2: 266, y2: 604, thickness: 14 },
      { x1: 378, y1: 604, x2: 340, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Top-Left Lava
      { id: 'p1', x1: 156, y1: 228, x2: 56, y2: 228, thickness: 12 },
      // Pin 2: Top-Right Water
      { id: 'p2', x1: 264, y1: 228, x2: 364, y2: 228, thickness: 12 },
      // Pin 3: Center Mixer Drop (pours Stone into Deep Pit)
      { id: 'p3', x1: 172, y1: 396, x2: 344, y2: 396, thickness: 12 },
      // Pin 4: Middle-Left Gold Vault
      { id: 'p4', x1: 146, y1: 422, x2: 54, y2: 422, thickness: 12 },
      // Pin 5: Tall Bridge Dam (keeps stone packed in pit until opened for gold!)
      { id: 'p5', x1: 222, y1: 562, x2: 256, y2: 454, thickness: 12 },
    ],
    spawns: [
      { type: 'lava', x: 58, y: 152, w: 82, h: 60, count: 9 },
      { type: 'water', x: 278, y: 150, w: 86, h: 64, count: 20 },
      { type: 'gold', x: 56, y: 322, w: 74, h: 78, count: 18 },
      { type: 'lava', x: 184, y: 590, w: 28, h: 42, count: 5 },
    ],
    hero: { x: 316, y: 616 },
    goblins: [],
    torches: [
      { x: 98, y: 558 },
      { x: 334, y: 526 },
    ],
    pits: [{ x: 198, y: 606, label: ['BRIDGE', 'PIT'] }],
  },

  // LEVEL 10 — "Obsidian Labyrinth" (6 pins)
  {
    name: 'Obsidian Labyrinth',
    hint: 'Roast the warden, drain the magma, cool the upper lava, and claim all 22 coins!',
    walls: [
      // Outer frame
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Left Royal Gold Hoard (22 Gold!)
      { x1: 42, y1: 192, x2: 96, y2: 224, thickness: 14 },
      { x1: 168, y1: 138, x2: 168, y2: 224, thickness: 14 },
      // Top-Right Water Reservoir
      { x1: 244, y1: 138, x2: 244, y2: 224, thickness: 14 },
      { x1: 378, y1: 192, x2: 320, y2: 224, thickness: 14 },
      // Water chute -> directs Water into Middle-Left Lava 1 & roofs Middle-Right Lava 2
      { x1: 378, y1: 256, x2: 194, y2: 298, thickness: 14 },
      // Middle-Left Lava Chamber 1
      { x1: 42, y1: 326, x2: 112, y2: 376, thickness: 14 },
      { x1: 194, y1: 298, x2: 194, y2: 376, thickness: 14 },
      // Guide ramp below Lava 1 -> directs Stone & Gold cleanly right of pit divider (x>198)
      { x1: 42, y1: 404, x2: 204, y2: 446, thickness: 14 },
      // Middle-Right Lava Chamber 2 (Goblin Roaster!)
      { x1: 214, y1: 294, x2: 214, y2: 394, thickness: 14 },
      { x1: 378, y1: 356, x2: 306, y2: 394, thickness: 14 },
      // Lower Warden Chamber walls
      { x1: 112, y1: 454, x2: 112, y2: 530, thickness: 14 },
      { x1: 348, y1: 422, x2: 348, y2: 478, thickness: 14 },
      // Bottom Pit / Hero Divider
      { x1: 186, y1: 556, x2: 186, y2: 646, thickness: 14 },
      { x1: 186, y1: 556, x2: 230, y2: 602, thickness: 12 },
      // Hero right bumper (steep enough so gold rolls cleanly down to Hero!)
      { x1: 378, y1: 598, x2: 328, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Middle-Right Lava 2 (roasts Goblin Warden)
      { id: 'p1', x1: 212, y1: 394, x2: 364, y2: 394, thickness: 12 },
      // Pin 2: Left Drain Trapdoor (drains Lava 2 into Bottom-Left Pit)
      { id: 'p2', x1: 170, y1: 530, x2: 54, y2: 530, thickness: 12 },
      // Pin 3: Top-Right Water Reservoir (cools Lava 1)
      { id: 'p3', x1: 242, y1: 224, x2: 364, y2: 224, thickness: 12 },
      // Pin 4: Middle-Left Lava 1 Floor
      { id: 'p4', x1: 196, y1: 376, x2: 54, y2: 376, thickness: 12 },
      // Pin 5: Sloped Hero Floor (slides Lava 2 left into Pit when closed; opens Hero path when pulled!)
      { id: 'p5', x1: 168, y1: 530, x2: 364, y2: 474, thickness: 12 },
      // Pin 6: Top-Left Royal Hoard (22 Gold!)
      { id: 'p6', x1: 170, y1: 224, x2: 54, y2: 224, thickness: 12 },
    ],
    spawns: [
      { type: 'gold', x: 56, y: 148, w: 98, h: 64, count: 22 },
      { type: 'water', x: 258, y: 148, w: 104, h: 62, count: 11 },
      { type: 'lava', x: 74, y: 312, w: 102, h: 52, count: 10 },
      { type: 'lava', x: 230, y: 314, w: 126, h: 62, count: 10 },
    ],
    hero: { x: 292, y: 616 },
    goblins: [{ x: 274, y: 468, chaseHero: true }],
    torches: [
      { x: 76, y: 484 },
      { x: 336, y: 556 },
    ],
    pits: [{ x: 114, y: 598 }],
  },

  // LEVEL 11 — "Twin Crucible" (6 pins — Dual Lava Pockets + Goblin + Pit Drain!)
  {
    name: 'Twin Crucible',
    hint: 'Roast the goblin, cool the left lava, drain the lower magma, then grab the hoard!',
    walls: [
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Left Gold Vault
      { x1: 42, y1: 196, x2: 96, y2: 228, thickness: 14 },
      { x1: 170, y1: 138, x2: 170, y2: 228, thickness: 14 },
      // Top-Right Water Reservoir
      { x1: 242, y1: 138, x2: 242, y2: 228, thickness: 14 },
      { x1: 378, y1: 196, x2: 320, y2: 228, thickness: 14 },
      // Water chute -> cools Middle-Left Lava
      { x1: 378, y1: 256, x2: 194, y2: 300, thickness: 14 },
      // Middle-Left Lava Pocket
      { x1: 42, y1: 328, x2: 112, y2: 378, thickness: 14 },
      { x1: 194, y1: 300, x2: 194, y2: 378, thickness: 14 },
      // Ramp below Left Lava -> directs cooled stone & gold to Hero right side
      { x1: 42, y1: 406, x2: 204, y2: 446, thickness: 14 },
      // Middle-Right Goblin Roaster Lava
      { x1: 214, y1: 296, x2: 214, y2: 394, thickness: 14 },
      { x1: 378, y1: 358, x2: 306, y2: 394, thickness: 14 },
      // Lower Goblin Chamber
      { x1: 112, y1: 454, x2: 112, y2: 530, thickness: 14 },
      { x1: 348, y1: 424, x2: 348, y2: 478, thickness: 14 },
      // Pit divider
      { x1: 186, y1: 556, x2: 186, y2: 646, thickness: 14 },
      { x1: 186, y1: 556, x2: 230, y2: 602, thickness: 12 },
      { x1: 378, y1: 598, x2: 328, y2: 646, thickness: 12 },
    ],
    pins: [
      { id: 'p1', x1: 212, y1: 394, x2: 364, y2: 394, thickness: 12 },
      { id: 'p2', x1: 170, y1: 530, x2: 54, y2: 530, thickness: 12 },
      { id: 'p3', x1: 240, y1: 228, x2: 364, y2: 228, thickness: 12 },
      { id: 'p4', x1: 196, y1: 378, x2: 54, y2: 378, thickness: 12 },
      { id: 'p5', x1: 168, y1: 530, x2: 364, y2: 474, thickness: 12 },
      { id: 'p6', x1: 172, y1: 228, x2: 54, y2: 228, thickness: 12 },
    ],
    spawns: [
      { type: 'gold', x: 56, y: 148, w: 98, h: 64, count: 22 },
      { type: 'water', x: 256, y: 148, w: 106, h: 62, count: 14 },
      { type: 'lava', x: 74, y: 312, w: 102, h: 52, count: 12 },
      { type: 'lava', x: 230, y: 314, w: 126, h: 62, count: 12 },
    ],
    hero: { x: 292, y: 616 },
    goblins: [
      { x: 248, y: 468, chaseHero: true },
      { x: 304, y: 462, chaseHero: true },
    ],
    torches: [
      { x: 76, y: 484 },
      { x: 336, y: 556 },
    ],
    pits: [{ x: 114, y: 598 }],
  },

  // LEVEL 12 — "Goblin King's Vault" (6 pins — Twin Gold Vaults, Twin Goblins, 24 Gold Hoard!)
  {
    name: "Goblin King's Vault",
    hint: 'Roast BOTH goblins with lava, quench it with water, then drop BOTH golden vaults!',
    walls: [
      { x1: 42, y1: 138, x2: 42, y2: 646, thickness: 14 },
      { x1: 378, y1: 138, x2: 378, y2: 646, thickness: 14 },
      { x1: 42, y1: 138, x2: 378, y2: 138, thickness: 14 },
      { x1: 42, y1: 646, x2: 378, y2: 646, thickness: 16 },
      // Top-Left Gold Vault
      { x1: 42, y1: 214, x2: 78, y2: 248, thickness: 14 },
      { x1: 142, y1: 138, x2: 142, y2: 314, thickness: 14 },
      // Top-Right Gold Vault
      { x1: 378, y1: 214, x2: 342, y2: 248, thickness: 14 },
      { x1: 278, y1: 138, x2: 278, y2: 314, thickness: 14 },
      // Center Splitter Spine
      { x1: 210, y1: 274, x2: 210, y2: 478, thickness: 14 },
      // Lower Goblin Ramps
      { x1: 42, y1: 420, x2: 144, y2: 478, thickness: 14 },
      { x1: 378, y1: 420, x2: 276, y2: 478, thickness: 14 },
      // Hero bottom bumpers
      { x1: 42, y1: 604, x2: 118, y2: 646, thickness: 12 },
      { x1: 378, y1: 604, x2: 302, y2: 646, thickness: 12 },
    ],
    pins: [
      // Pin 1: Left Lava Valve
      { id: 'p1', x1: 208, y1: 314, x2: 110, y2: 314, thickness: 12 },
      // Pin 2: Right Lava Valve
      { id: 'p2', x1: 212, y1: 314, x2: 310, y2: 314, thickness: 12 },
      // Pin 3: Top-Center Water Cooler
      { id: 'p3', x1: 142, y1: 224, x2: 348, y2: 224, thickness: 12 },
      // Pin 4: Double Goblin Gate above Hero
      { id: 'p4', x1: 138, y1: 478, x2: 344, y2: 478, thickness: 12 },
      // Pin 5: Top-Left Gold Vault
      { id: 'p5', x1: 144, y1: 248, x2: 52, y2: 248, thickness: 12 },
      // Pin 6: Top-Right Gold Vault
      { id: 'p6', x1: 276, y1: 248, x2: 368, y2: 248, thickness: 12 },
    ],
    spawns: [
      { type: 'gold', x: 56, y: 150, w: 72, h: 80, count: 12 },
      { type: 'gold', x: 292, y: 150, w: 72, h: 80, count: 12 },
      { type: 'water', x: 156, y: 146, w: 108, h: 66, count: 24 },
      { type: 'lava', x: 156, y: 238, w: 108, h: 64, count: 18 },
    ],
    hero: { x: 210, y: 616 },
    goblins: [
      { x: 148, y: 446, chaseHero: true },
      { x: 272, y: 446, chaseHero: true },
    ],
    torches: [
      { x: 96, y: 528 },
      { x: 324, y: 528 },
    ],
  },
];

// ============================================================================
// GEOMETRY & PHYSICS HELPERS
// ============================================================================

function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return { x: x1, y: y1, t: 0 };
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const c = closestPointOnSegment(px, py, x1, y1, x2, y2);
  return Math.hypot(px - c.x, py - c.y);
}

function resolveCircleVsSegment(
  body: { x: number; y: number; vx: number; vy: number; r: number },
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfThick: number,
  restitution: number,
  tangentDamp: number
): boolean {
  const c = closestPointOnSegment(body.x, body.y, x1, y1, x2, y2);
  let dx = body.x - c.x;
  let dy = body.y - c.y;
  let distSq = dx * dx + dy * dy;
  const minDist = body.r + halfThick;

  if (distSq >= minDist * minDist) return false;

  let dist = Math.sqrt(distSq);
  let nx: number;
  let ny: number;

  if (dist < 0.0001) {
    // Fallback normal perpendicular to segment pointing upward
    const sdx = x2 - x1;
    const sdy = y2 - y1;
    const slen = Math.hypot(sdx, sdy) || 1;
    nx = -sdy / slen;
    ny = sdx / slen;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    dist = 0;
  } else {
    nx = dx / dist;
    ny = dy / dist;
  }

  const overlap = minDist - dist;
  body.x += nx * overlap;
  body.y += ny * overlap;

  const vn = body.vx * nx + body.vy * ny;
  if (vn < 0) {
    const tx = -ny;
    const ty = nx;
    const vt = body.vx * tx + body.vy * ty;
    const newVn = -vn * restitution;
    const newVt = vt * tangentDamp;
    body.vx = nx * newVn + tx * newVt;
    body.vy = ny * newVn + ty * newVt;
  }
  return true;
}

function getBallMass(type: BallType): number {
  switch (type) {
    case 'stone':
      return 1.55;
    case 'gold':
      return 1.1;
    case 'lava':
      return 1.0;
    case 'water':
      return 0.85;
  }
}

function getGoldThreshold(difficulty: Difficulty): number {
  if (difficulty === 'nightmare') return 0.96;
  if (difficulty === 'insane') return 0.92;
  if (difficulty === 'hard') return 0.88;
  return 0.8;
}

function getGoblinChaseSpeed(difficulty: Difficulty): number {
  if (difficulty === 'nightmare') return 142;
  if (difficulty === 'insane') return 118;
  if (difficulty === 'hard') return 94;
  return 74;
}

function createRunState(levelProp: number, difficulty: Difficulty = 'normal'): RunState {
  const levelIndex = Math.max(0, Math.min(MAX_LEVEL - 1, levelProp - 1));
  const def = LEVELS[levelIndex];

  const walls: Required<WallSeg>[] = def.walls.map((w) => ({
    x1: w.x1,
    y1: w.y1,
    x2: w.x2,
    y2: w.y2,
    thickness: w.thickness ?? 14,
  }));

  const pins: PinState[] = def.pins.map((p) => ({
    ...p,
    thickness: p.thickness ?? 12,
    state: 'closed',
    pullT: 0,
    hoverT: 0,
  }));

  const balls: Ball[] = [];
  let nextId = 1;
  let totalGold = 0;

  for (const cluster of def.spawns) {
    const cols = Math.max(2, Math.floor(cluster.w / (BALL_RADIUS * 2.05)));
    const stepX = cluster.w / cols;
    const rows = Math.ceil(cluster.count / cols);
    const stepY = Math.min(BALL_RADIUS * 2.05, Math.max(BALL_RADIUS * 1.65, cluster.h / Math.max(1, rows)));

    for (let i = 0; i < cluster.count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const jitterX = ((i * 37) % 7 - 3) * 0.65;
      const jitterY = ((i * 53) % 5 - 2) * 0.55;
      const bx = cluster.x + stepX * (col + 0.5) + jitterX;
      const by = cluster.y + stepY * (row + 0.5) + jitterY;
      balls.push({
        id: nextId++,
        type: cluster.type,
        x: bx,
        y: by,
        vx: 0,
        vy: 0,
        r: BALL_RADIUS,
        shimmer: Math.random() * Math.PI * 2,
        dead: false,
        freshCoolTimer: 0,
      });
      if (cluster.type === 'gold') totalGold++;
    }
  }

  const requiredGold = Math.max(1, Math.min(totalGold, Math.ceil(totalGold * getGoldThreshold(difficulty))));

  const goblins: GoblinState[] = def.goblins.map((g) => ({
    x: g.x,
    y: g.y,
    vx: 0,
    vy: 0,
    r: 18,
    alive: true,
    chaseHero: g.chaseHero,
    facing: 1,
    bobPhase: Math.random() * Math.PI * 2,
  }));

  return {
    levelIndex,
    difficulty,
    phase: 'playing',
    time: 0,
    walls,
    pins,
    balls,
    hero: {
      x: def.hero.x,
      y: def.hero.y,
      vx: 0,
      vy: 0,
      homeX: def.hero.x,
      facing: 1,
      walkPhase: 0,
      r: 20,
      alive: true,
      burned: false,
      ambushed: false,
      bounce: 0,
      happyTimer: 0,
      fearTimer: 0,
      blinkTimer: 2.2,
      cloakInvulnTimer: 0,
    },
    goblins,
    torches: def.torches,
    pits: def.pits ?? [],
    totalGold,
    requiredGold,
    collectedGold: 0,
    meltedGold: 0,
    pinsPulled: 0,
    score: 0,
    hoveredPinId: null,
    resetHover: false,
    endCallbackFired: false,
    endDelayTimer: 0,
    pendingEnd: null,
    lastCoinSfxAt: -1,
    lastSizzleSfxAt: -1,
    lastHudSentAt: -1,
    lastHudKey: '',
  };
}

// ============================================================================
// REACT COMPONENT
// ============================================================================

export default function PullThePin({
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
  const stateRef = useRef<RunState>(createRunState(level, difficulty));
  const effectsRef = useRef<EffectsManager>(new EffectsManager());
  const difficultyRef = useRef<Difficulty>(difficulty);
  difficultyRef.current = difficulty;
  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const callbacksRef = useRef({ onHudChange, onWin, onLose, onConsumeItem });
  callbacksRef.current = { onHudChange, onWin, onLose, onConsumeItem };

  useEffect(() => {
    audio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const resetRun = (lvl: number, diff: Difficulty = difficultyRef.current) => {
    effectsRef.current.clear();
    const fresh = createRunState(lvl, diff);
    stateRef.current = fresh;
    const def = LEVELS[fresh.levelIndex];
    callbacksRef.current.onHudChange({
      phase: 'playing',
      level: fresh.levelIndex + 1,
      maxLevel: MAX_LEVEL,
      score: 0,
      coinsEarned: 0,
      headline: def.name,
      progress: 0,
      message: def.hint,
      badge: `0/${fresh.requiredGold} GOLD`,
    });
  };

  useEffect(() => {
    resetRun(level, difficulty);
  }, [level, difficulty, restartSignal]);

  // Keyboard support: 1-6 to quick-pull pins (App.tsx handles global R restart!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const s = stateRef.current;
        if (s.phase === 'playing' && s.pins[idx] && s.pins[idx].state === 'closed') {
          audio.unlock();
          triggerPinPull(s, s.pins[idx], effectsRef.current);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function triggerPinPull(s: RunState, pin: PinState, fx: EffectsManager) {
    if (pin.state !== 'closed' || s.phase !== 'playing') return;
    pin.state = 'pulling';
    pin.pullT = 0;
    s.pinsPulled++;
    audio.playPinPull();
    const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
    fx.ring(pin.x2, pin.y2, trailSkin.primary, 16);
    const perColor = Math.max(2, Math.ceil(12 / Math.max(1, trailSkin.colors.length)));
    for (const col of trailSkin.colors) {
      fx.burst(pin.x2, pin.y2, col, perColor, 145, 3.4, 120);
    }
  }

  function findPinAt(s: RunState, lx: number, ly: number): PinState | null {
    let best: PinState | null = null;
    let bestScore = Infinity;

    for (const pin of s.pins) {
      if (pin.state !== 'closed') continue;
      // Generous hitbox on the circular ring handle
      const handleDist = Math.hypot(lx - pin.x2, ly - pin.y2);
      if (handleDist <= 34) {
        const sc = handleDist * 0.7;
        if (sc < bestScore) {
          bestScore = sc;
          best = pin;
        }
        continue;
      }
      // Generous hitbox along the pin shaft
      const segDist = pointToSegmentDist(lx, ly, pin.x1, pin.y1, pin.x2, pin.y2);
      if (segDist <= 22 && segDist < bestScore) {
        bestScore = segDist;
        best = pin;
      }
    }
    return best;
  }

  function isPointInResetBtn(lx: number, ly: number): boolean {
    return (
      lx >= RESET_BTN.x - 4 &&
      lx <= RESET_BTN.x + RESET_BTN.w + 4 &&
      ly >= RESET_BTN.y - 4 &&
      ly <= RESET_BTN.y + RESET_BTN.h + 4
    );
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pausedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    audio.unlock();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }

    const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
    const s = stateRef.current;

    if (isPointInResetBtn(pt.x, pt.y)) {
      audio.playPop(false);
      resetRun(s.levelIndex + 1);
      return;
    }

    if (s.phase !== 'playing') return;

    const pin = findPinAt(s, pt.x, pt.y);
    if (pin) {
      triggerPinPull(s, pin, effectsRef.current);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
    const s = stateRef.current;
    s.resetHover = isPointInResetBtn(pt.x, pt.y);
    const pin = s.phase === 'playing' ? findPinAt(s, pt.x, pt.y) : null;
    s.hoveredPinId = pin ? pin.id : null;
    canvas.style.cursor = pin || s.resetHover ? 'pointer' : 'default';
  };

  const handlePointerUp = () => {
    // Keep hover cleanly updated on next move; no drag required for single-tap pin pull
  };

  const handlePointerLeave = () => {
    stateRef.current.hoveredPinId = null;
    stateRef.current.resetHover = false;
  };

  // ============================================================================
  // MAIN 60FPS PHYSICS & RENDER LOOP
  // ============================================================================
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const triggerWin = (s: RunState) => {
      if (s.phase !== 'playing' || s.endCallbackFired) return;
      s.phase = 'won';
      s.hero.happyTimer = 3;
      const parSec = 10 + s.pins.length * 2.4;
      const underPar = s.time <= parSec;
      const zeroLossGold = s.collectedGold >= s.totalGold;
      const isAlchemistSRank = underPar && zeroLossGold;
      const pinBonus = Math.max(0, (s.pins.length - s.pinsPulled) * 30);
      const speedBonus = underPar ? Math.round((parSec - s.time) * 28) : 0;
      const finalScore = s.score + 200 + pinBonus + speedBonus + (isAlchemistSRank ? 400 : 0);
      s.score = finalScore;
      const baseCoins = Math.max(15, s.collectedGold * 3 + 10 + (underPar ? 18 : 0));
      const coinsEarned = Math.round(
        baseCoins * difficultyRewardMult(s.difficulty) * (isAlchemistSRank ? 1.75 : 1)
      );
      if (isAlchemistSRank) audio.playJackpot();
      else audio.playWin();
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      effectsRef.current.confetti(s.hero.x, s.hero.y - 30, 32);
      effectsRef.current.confetti(GAME_W * 0.5, 220, 20);
      // Victory fireworks using Universal Trail FX palette
      const fwPerColor = Math.max(4, Math.ceil(24 / Math.max(1, trailSkin.colors.length)));
      for (const col of trailSkin.colors) {
        effectsRef.current.burst(s.hero.x, s.hero.y - 34, col, fwPerColor, 230, 4.4, 170, 'square');
        effectsRef.current.burst(GAME_W * 0.5, 210, col, fwPerColor, 240, 4.2, 160, 'circle');
      }
      effectsRef.current.ring(s.hero.x, s.hero.y - 26, trailSkin.primary, 20);
      effectsRef.current.ring(GAME_W * 0.5, 210, trailSkin.primary, 24);
      effectsRef.current.popup(
        s.hero.x,
        s.hero.y - 46,
        isAlchemistSRank
          ? `🏆 ALCHEMIST S-RANK (${s.time.toFixed(1)}s)! +75% 🪙`
          : underPar
            ? `⚡ SPEED CLEAR (${s.time.toFixed(1)}s)!`
            : 'TREASURE SAVED!',
        '#FDE047',
        1.22
      );
      s.pendingEnd = { type: 'win', coins: coinsEarned, score: finalScore };
      s.endDelayTimer = 0.65;
    };

    const triggerLose = (s: RunState, reason: string) => {
      if (s.phase !== 'playing' || s.endCallbackFired) return;
      s.phase = 'lost';
      audio.playLose();
      effectsRef.current.addShake(14);
      s.pendingEnd = { type: 'lose', reason };
      s.endDelayTimer = 0.65;
    };

    const stepPhysics = (s: RunState, dt: number) => {
      const fx = effectsRef.current;
      s.time += dt;

      // Update pins slide animation
      for (const pin of s.pins) {
        const targetHover = s.hoveredPinId === pin.id && pin.state === 'closed' ? 1 : 0;
        pin.hoverT += (targetHover - pin.hoverT) * Math.min(1, dt * 14);

        if (pin.state === 'pulling') {
          pin.pullT += dt / 0.24;
          if (pin.pullT >= 1) {
            pin.pullT = 1;
            pin.state = 'removed';
          }
        }
      }

      // Hero animation timers
      if (s.hero.bounce > 0) s.hero.bounce = Math.max(0, s.hero.bounce - dt * 5.5);
      if (s.hero.happyTimer > 0) s.hero.happyTimer = Math.max(0, s.hero.happyTimer - dt);
      if (s.hero.fearTimer > 0) s.hero.fearTimer = Math.max(0, s.hero.fearTimer - dt);
      if (s.hero.cloakInvulnTimer > 0) s.hero.cloakInvulnTimer = Math.max(0, s.hero.cloakInvulnTimer - dt);
      s.hero.blinkTimer -= dt;
      if (s.hero.blinkTimer < -0.14) s.hero.blinkTimer = 2.4 + Math.random() * 2.2;

      const hasMagnetBoots = (loadoutRef.current?.upgrades['pp-magnet-boots'] ?? 0) >= 1;
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();

      // Sub-stepped physics for rock-solid zero-tunneling stability
      const subDt = dt / SUBSTEPS;
      const activePins = s.pins.filter((p) => p.state === 'closed' || (p.state === 'pulling' && p.pullT < 0.14));

      for (let step = 0; step < SUBSTEPS; step++) {
        // 1. Integrate balls & wall/pin collisions
        for (let i = 0; i < s.balls.length; i++) {
          const b = s.balls[i];
          if (b.dead) continue;

          if (b.freshCoolTimer > 0) {
            b.freshCoolTimer = Math.max(0, b.freshCoolTimer - subDt);
          }

          b.vy += GRAVITY * subDt;

          // Magnet Boots: gently pull nearby gold coins within 48px toward the Hero
          if (hasMagnetBoots && s.hero.alive && s.phase === 'playing' && b.type === 'gold') {
            const mdx = s.hero.x - b.x;
            const mdy = s.hero.y - b.y;
            const mDist = Math.hypot(mdx, mdy);
            if (mDist > 1 && mDist <= 48) {
              const pullStrength = (1 - mDist / 48) * 540 + 280;
              b.vx += (mdx / mDist) * pullStrength * subDt;
              b.vy += (mdy / mDist) * pullStrength * subDt;
            }
          }

          // Subtle liquid lateral flow agitation so fluids never arch or freeze on shallow ramps
          if ((b.type === 'water' || b.type === 'lava') && Math.abs(b.vx) < 18 && Math.abs(b.vy) < 40) {
            b.vx += Math.sin(s.time * 9 + b.id * 1.7) * 28 * subDt;
          }

          // Clamp max speed for anti-tunneling
          const spdSq = b.vx * b.vx + b.vy * b.vy;
          if (spdSq > MAX_SPEED * MAX_SPEED) {
            const inv = MAX_SPEED / Math.sqrt(spdSq);
            b.vx *= inv;
            b.vy *= inv;
          }

          b.x += b.vx * subDt;
          b.y += b.vy * subDt;

          const rest = b.type === 'gold' ? 0.22 : b.type === 'stone' ? 0.14 : 0.08;
          const damp = b.type === 'stone' ? 0.96 : 0.992;

          // Collide against stone walls
          for (let w = 0; w < s.walls.length; w++) {
            const seg = s.walls[w];
            resolveCircleVsSegment(b, seg.x1, seg.y1, seg.x2, seg.y2, seg.thickness * 0.5, rest, damp);
          }

          // Collide against closed pins
          for (let p = 0; p < activePins.length; p++) {
            const pin = activePins[p];
            resolveCircleVsSegment(b, pin.x1, pin.y1, pin.x2, pin.y2, pin.thickness * 0.5, rest, damp);
          }

          // Soft clamp inside outer playable bounds
          if (b.x < 48) {
            b.x = 48;
            if (b.vx < 0) b.vx *= -0.2;
          } else if (b.x > 372) {
            b.x = 372;
            if (b.vx > 0) b.vx *= -0.2;
          }
          if (b.y > 642) {
            b.y = 642;
            if (b.vy > 0) b.vy *= -0.15;
          }
        }

        // 2. Ball-vs-Ball collisions & iconic chemical reactions
        const len = s.balls.length;
        for (let i = 0; i < len; i++) {
          const a = s.balls[i];
          if (a.dead) continue;

          for (let j = i + 1; j < len; j++) {
            const b = s.balls[j];
            if (b.dead) continue;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minDist = a.r + b.r;
            const distSq = dx * dx + dy * dy;

            if (distSq >= minDist * minDist) continue;

            // --- WATER + LAVA -> BOTH TURN INTO HARMLESS STONE + STEAM! ---
            if (
              (a.type === 'water' && b.type === 'lava') ||
              (a.type === 'lava' && b.type === 'water')
            ) {
              const mx = (a.x + b.x) * 0.5;
              const my = (a.y + b.y) * 0.5;
              a.type = 'stone';
              b.type = 'stone';
              a.freshCoolTimer = 0.2;
              b.freshCoolTimer = 0.2;
              a.r = 6.6;
              b.r = 6.6;
              s.score += 10;
              if (s.time - s.lastSizzleSfxAt > 0.09) {
                audio.playSizzle();
                s.lastSizzleSfxAt = s.time;
              }
              fx.burst(mx, my, '#F8FAFC', 7, 95, 5, -90);
              fx.ring(mx, my, 'rgba(226, 232, 240, 0.8)', 8);
            }
            // Brief thermal conduction from freshly-quenched stone so no lone lava pixel gets trapped in a corner
            else if (
              (a.type === 'stone' && a.freshCoolTimer > 0 && b.type === 'lava') ||
              (b.type === 'stone' && b.freshCoolTimer > 0 && a.type === 'lava')
            ) {
              const lavaBall = a.type === 'lava' ? a : b;
              lavaBall.type = 'stone';
              lavaBall.freshCoolTimer = 0.08;
              lavaBall.r = 6.6;
              s.score += 5;
              if (s.time - s.lastSizzleSfxAt > 0.11) {
                audio.playSizzle();
                s.lastSizzleSfxAt = s.time;
              }
              fx.burst(lavaBall.x, lavaBall.y, '#E2E8F0', 5, 80, 4.5, -80);
            }
            // --- LAVA + GOLD -> GOLD MELTS! ---
            else if (
              (a.type === 'lava' && b.type === 'gold') ||
              (a.type === 'gold' && b.type === 'lava')
            ) {
              const goldBall = a.type === 'gold' ? a : b;
              goldBall.dead = true;
              s.meltedGold++;
              if (s.time - s.lastSizzleSfxAt > 0.08) {
                audio.playSizzle();
                s.lastSizzleSfxAt = s.time;
              }
              fx.burst(goldBall.x, goldBall.y, '#FB923C', 8, 120, 4, -50);
              fx.burst(goldBall.x, goldBall.y, '#94A3B8', 4, 70, 4.5, -100);
              continue;
            }

            // Positional & velocity resolution
            const dist = Math.sqrt(distSq) || 0.001;
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;

            const ma = getBallMass(a.type);
            const mb = getBallMass(b.type);
            const invTotal = 1 / (ma + mb);

            a.x -= nx * overlap * (mb * invTotal);
            a.y -= ny * overlap * (mb * invTotal);
            b.x += nx * overlap * (ma * invTotal);
            b.y += ny * overlap * (ma * invTotal);

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;

            if (velAlongNormal < 0) {
              const isFluid =
                a.type === 'water' || a.type === 'lava' || b.type === 'water' || b.type === 'lava';
              const e = isFluid ? 0.06 : 0.18;
              const jImp = (-(1 + e) * velAlongNormal) * invTotal;
              a.vx -= jImp * mb * nx;
              a.vy -= jImp * mb * ny;
              b.vx += jImp * ma * nx;
              b.vy += jImp * ma * ny;
            }
          }
        }

        // 3. Goblin physics & chasing Hero
        for (const g of s.goblins) {
          if (!g.alive) continue;
          g.bobPhase += subDt * 9;
          g.vy += GRAVITY * subDt;

          if (g.chaseHero && s.hero.alive) {
            const dir = s.hero.x > g.x ? 1 : -1;
            g.facing = dir;
            const targetVx = dir * getGoblinChaseSpeed(s.difficulty);
            g.vx += (targetVx - g.vx) * Math.min(1, subDt * 6);
          }

          g.x += g.vx * subDt;
          g.y += g.vy * subDt;

          for (const seg of s.walls) {
            resolveCircleVsSegment(g, seg.x1, seg.y1, seg.x2, seg.y2, seg.thickness * 0.5, 0.05, 0.94);
          }
          for (const pin of activePins) {
            resolveCircleVsSegment(g, pin.x1, pin.y1, pin.x2, pin.y2, pin.thickness * 0.5, 0.05, 0.9);
          }
        }

        // 4. Hero eager gold-collection movement along accessible lower floor (blocked by walls & closed pins!)
        if (s.hero.alive && s.phase === 'playing') {
          let targetX: number | null = null;
          let bestDist = Infinity;
          const anyGoblinAlive = s.goblins.some((g) => g.alive);

          if (!anyGoblinAlive) {
            for (const b of s.balls) {
              if (b.dead || b.type !== 'gold' || b.y < 485) continue;
              // Never walk toward gold if lava is near that gold or near Hero's floor
              let unsafe = false;
              for (const lv of s.balls) {
                if (!lv.dead && lv.type === 'lava' && lv.y > 475) {
                  if (Math.hypot(lv.x - b.x, lv.y - b.y) < 75 || Math.hypot(lv.x - s.hero.x, lv.y - s.hero.y) < 82) {
                    unsafe = true;
                    break;
                  }
                }
              }
              if (unsafe) continue;
              const d = Math.abs(b.x - s.hero.x);
              if (d < bestDist) {
                bestDist = d;
                targetX = b.x;
              }
            }
          }

          let desiredVx = 0;
          if (targetX !== null && Math.abs(targetX - s.hero.x) > 6) {
            const dir = targetX > s.hero.x ? 1 : -1;
            s.hero.facing = dir;
            const heroMoveSpeed = hasMagnetBoots ? 155 * 1.35 : 155;
            desiredVx = dir * heroMoveSpeed;
            s.hero.walkPhase += subDt * (hasMagnetBoots ? 19 : 15);
          } else {
            desiredVx = 0;
          }

          s.hero.vx += (desiredVx - s.hero.vx) * Math.min(1, subDt * 14);
          s.hero.vy += GRAVITY * subDt;
          s.hero.x += s.hero.vx * subDt;
          s.hero.y += s.hero.vy * subDt;

          for (const seg of s.walls) {
            resolveCircleVsSegment(s.hero, seg.x1, seg.y1, seg.x2, seg.y2, seg.thickness * 0.5, 0.02, 0.94);
          }
          for (const pin of activePins) {
            resolveCircleVsSegment(s.hero, pin.x1, pin.y1, pin.x2, pin.y2, pin.thickness * 0.5, 0.02, 0.9);
          }
        }
      }

      // 4. Entity Interactions (Hero, Goblins, Win/Lose checks)
      if (s.phase === 'playing') {
        let aliveGold = 0;
        const cloaksLeft = loadoutRef.current?.consumables['pp-fire-cloak'] ?? 0;
        let cloakTriggeredThisTick = false;

        for (const b of s.balls) {
          if (b.dead) continue;

          // Check Goblin interactions
          for (const g of s.goblins) {
            if (!g.alive) continue;
            const distG = Math.hypot(b.x - g.x, b.y - g.y);
            if (distG < g.r + b.r + 3) {
              if (b.type === 'lava') {
                g.alive = false;
                s.score += 50;
                audio.playExplosion();
                fx.addShake(10);
                fx.burst(g.x, g.y, '#4ADE80', 18, 200, 5.5, 220);
                fx.burst(g.x, g.y, '#FB923C', 12, 160, 4.5, -40);
                fx.ring(g.x, g.y, '#4ADE80', 18);
                fx.popup(g.x, g.y - 24, '+50 ROASTED!', '#4ADE80', 1.15);
              } else if (b.type === 'stone' && Math.hypot(b.vx, b.vy) > 125) {
                g.alive = false;
                s.score += 50;
                audio.playExplosion();
                fx.addShake(9);
                fx.burst(g.x, g.y, '#4ADE80', 16, 180, 5, 240);
                fx.ring(g.x, g.y, '#94A3B8', 16);
                fx.popup(g.x, g.y - 24, '+50 CRUSHED!', '#4ADE80', 1.15);
              }
            }
          }

          // Check Hero interactions
          const dxH = b.x - s.hero.x;
          const dyH = b.y - s.hero.y;
          const distH = Math.hypot(dxH, dyH);

          if (b.type === 'lava') {
            if (distH < 88) {
              s.hero.fearTimer = 0.35;
            }
            if (distH < s.hero.r + b.r - 1) {
              if (s.hero.cloakInvulnTimer > 0) {
                // Post-save cloak invulnerability: safely quench touching lava into harmless stone!
                b.type = 'stone';
                b.r = 6.6;
                b.freshCoolTimer = 0.15;
                fx.burst(b.x, b.y, '#E0F2FE', 6, 95, 4, -90);
                continue;
              }
              if (cloaksLeft > 0 && !cloakTriggeredThisTick) {
                // FIREPROOF CLOAK CONSUMABLE SAVE!
                cloakTriggeredThisTick = true;
                s.hero.cloakInvulnTimer = 1.2;
                s.hero.bounce = 0.85;
                callbacksRef.current.onConsumeItem?.('pp-fire-cloak');

                // Vaporize all lava balls within 55px of Hero into harmless stone/steam
                for (const lv of s.balls) {
                  if (!lv.dead && lv.type === 'lava') {
                    const dLv = Math.hypot(lv.x - s.hero.x, lv.y - s.hero.y);
                    if (dLv <= 55) {
                      lv.type = 'stone';
                      lv.r = 6.6;
                      lv.freshCoolTimer = 0.25;
                      const invD = dLv > 0.01 ? 1 / dLv : 0;
                      lv.vx += (lv.x - s.hero.x) * invD * 95;
                      lv.vy -= 70;
                      fx.burst(lv.x, lv.y, '#E0F2FE', 6, 110, 4.5, -100);
                    }
                  }
                }

                audio.playFreeze();
                audio.playExplosion();
                fx.addShake(12);
                fx.ring(s.hero.x, s.hero.y, '#38BDF8', 22);
                fx.ring(s.hero.x, s.hero.y, '#FDE047', 14);
                fx.burst(s.hero.x, s.hero.y, '#7DD3FC', 18, 200, 4.5, -60);
                fx.popup(s.hero.x, s.hero.y - 38, '🛡️ CLOAK SAVED!', '#38BDF8', 1.2);
                continue;
              }

              s.hero.alive = false;
              s.hero.burned = true;
              fx.burst(s.hero.x, s.hero.y, '#FB923C', 22, 220, 5.5, 160);
              fx.burst(s.hero.x, s.hero.y, '#FEF08A', 12, 150, 4, -80);
              fx.popup(s.hero.x, s.hero.y - 34, 'OUCH!', '#FF4D6D', 1.25);
              triggerLose(s, 'The hero got burned by lava!');
              return;
            }
          } else if (b.type === 'gold') {
            if (distH < s.hero.r + b.r + 12) {
              b.dead = true;
              s.collectedGold++;
              s.score += 25;
              s.hero.bounce = 1;
              s.hero.happyTimer = 0.5;
              if (s.time - s.lastCoinSfxAt > 0.055) {
                audio.playCoin();
                s.lastCoinSfxAt = s.time;
              }
              const sparkCol1 = trailSkin.colors[s.collectedGold % trailSkin.colors.length] ?? trailSkin.primary;
              const sparkCol2 = trailSkin.colors[(s.collectedGold + 1) % trailSkin.colors.length] ?? '#FDE047';
              fx.burst(b.x, b.y, sparkCol1, 6, 135, 3.3, 200);
              if (sparkCol2 !== sparkCol1) {
                fx.burst(b.x, b.y, sparkCol2, 3, 110, 2.8, 180);
              }
              if (s.collectedGold % 3 === 1 || s.collectedGold === s.requiredGold) {
                fx.popup(s.hero.x + (Math.random() - 0.5) * 26, s.hero.y - 34, '+25', '#FDE047', 0.9);
              }
              continue;
            }
            aliveGold++;
          } else {
            // Stone & Water gently slide around the Hero so they never block gold
            const pushDist = s.hero.r + b.r;
            if (distH < pushDist && distH > 0.001) {
              const nx = dxH / distH;
              const ny = dyH / distH;
              b.x += nx * (pushDist - distH) * 0.65;
              b.y += ny * (pushDist - distH) * 0.65;
              b.vx += nx * 42;
            }
          }
        }

        // Check Goblin ambushing Hero
        for (const g of s.goblins) {
          if (!g.alive) continue;
          const distGH = Math.hypot(g.x - s.hero.x, g.y - s.hero.y);
          if (distGH < 95) {
            s.hero.fearTimer = 0.3;
          }
          if (distGH < g.r + s.hero.r - 2) {
            s.hero.alive = false;
            s.hero.ambushed = true;
            fx.burst(s.hero.x, s.hero.y, '#FF4D6D', 18, 200, 5, 220);
            fx.popup(s.hero.x, s.hero.y - 34, 'AMBUSHED!', '#FF4D6D', 1.2);
            triggerLose(s, 'The goblin ambushed the hero!');
            return;
          }
        }

        // Check Win condition (80% of gold collected!)
        if (s.collectedGold >= s.requiredGold) {
          triggerWin(s);
          return;
        }

        // Check Gold Melted Lose condition
        if (s.collectedGold + aliveGold < s.requiredGold) {
          fx.popup(GAME_W * 0.5, 360, 'GOLD MELTED!', '#FB923C', 1.25);
          triggerLose(s, 'The treasure melted in lava!');
          return;
        }
      }

      // Handle delayed end callback so player enjoys victory confetti / burn beat
      if (s.pendingEnd && !s.endCallbackFired) {
        s.endDelayTimer -= dt;
        if (s.endDelayTimer <= 0) {
          s.endCallbackFired = true;
          const end = s.pendingEnd;
          s.pendingEnd = null;
          if (end.type === 'win') {
            callbacksRef.current.onWin(end.coins, end.score);
          } else {
            callbacksRef.current.onLose(end.reason);
          }
        }
      }

      // Throttled HUD updates (~10Hz or on meaningful change)
      const def = LEVELS[s.levelIndex];
      const progress = Math.min(1, s.collectedGold / Math.max(1, s.requiredGold));
      const hudKey = `${s.phase}|${s.levelIndex}|${s.collectedGold}|${s.score}|${s.pinsPulled}`;
      if (hudKey !== s.lastHudKey && s.time - s.lastHudSentAt > 0.08) {
        s.lastHudKey = hudKey;
        s.lastHudSentAt = s.time;
        callbacksRef.current.onHudChange({
          phase: s.phase,
          level: s.levelIndex + 1,
          maxLevel: MAX_LEVEL,
          score: s.score,
          coinsEarned: Math.round(s.collectedGold * 3 * difficultyRewardMult(s.difficulty)),
          headline: def.name,
          progress,
          message: def.hint,
          badge: `${s.collectedGold}/${s.requiredGold} GOLD`,
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = stateRef.current;
      if (!pausedRef.current) {
        stepPhysics(s, dt);
        effectsRef.current.update(dt);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = setupHiDpiCanvas(canvas, GAME_W, GAME_H);
        if (ctx) {
          const unitSkin = loadoutRef.current?.unitSkin ?? getUnitSkin();
          const hasMagnetBoots = (loadoutRef.current?.upgrades['pp-magnet-boots'] ?? 0) >= 1;
          const cloaksLeft = loadoutRef.current?.consumables['pp-fire-cloak'] ?? 0;
          renderGame(ctx, s, effectsRef.current, unitSkin, hasMagnetBoots, cloaksLeft);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        touchAction: 'none',
        userSelect: 'none',
      }}
    />
  );
}

// ============================================================================
// ULTRA-JUICY MEDIEVAL DUNGEON RENDERER
// ============================================================================

function renderGame(
  ctx: CanvasRenderingContext2D,
  s: RunState,
  fx: EffectsManager,
  unitSkin: UnitSkinPalette,
  hasMagnetBoots: boolean,
  cloaksLeft: number
) {
  ctx.save();
  fx.applyShake(ctx);

  // 1. Medieval Stone Dungeon Background
  drawDungeonBackground(ctx, s);

  // 2. Pit danger emblems (behind everything in pit chambers)
  for (const pit of s.pits) {
    drawPitMarker(ctx, pit.x, pit.y, s.time, pit.label);
  }

  // 3. Wall Torches with flickering firelight glow
  for (let i = 0; i < s.torches.length; i++) {
    drawTorch(ctx, s.torches[i].x, s.torches[i].y, s.time, i);
  }

  // 4. Physics Balls (Water, Lava, Stone, Gold)
  drawBalls(ctx, s);

  // 5. Goblins & Hero
  for (const g of s.goblins) {
    if (g.alive) drawGoblin(ctx, g, s.time);
  }
  drawHero(ctx, s.hero, s.time, s.collectedGold, s.requiredGold, unitSkin, hasMagnetBoots, cloaksLeft);

  // 6. Carved Medieval Stone Walls
  drawStoneWalls(ctx, s.walls);

  // 7. Golden Slide-Pins
  drawPins(ctx, s);

  // 8. Level 1 First-Time Tap Hint (disabled on insane difficulty)
  if (s.levelIndex === 0 && s.pinsPulled === 0 && s.phase === 'playing' && s.difficulty !== 'insane') {
    const p1 = s.pins[0];
    if (p1 && p1.state === 'closed') {
      const pulse = 0.5 + 0.5 * Math.sin(s.time * 6);
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.4 + pulse * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p1.x2, p1.y2, 20 + pulse * 10, 0, Math.PI * 2);
      ctx.stroke();
      drawOutlinedText(ctx, 'TAP PIN!', p1.x2 + 22, p1.y2 + 34 + Math.sin(s.time * 5) * 3, 14, '#FDE047', '#0F172A', 3.5);
      ctx.restore();
    }
  }

  // 9. Particles & Floating Popups
  fx.draw(ctx);

  // 10. In-Canvas Level Subtitle Pill & Bottom Progress + Reset Bar
  drawCanvasChrome(ctx, s);

  ctx.restore();
}

function drawDungeonBackground(ctx: CanvasRenderingContext2D, s: RunState) {
  const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
  bg.addColorStop(0, '#1B1726');
  bg.addColorStop(0.5, '#15121F');
  bg.addColorStop(1, '#0F0D17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, GAME_W, GAME_H);

  // Inner dungeon chamber backdrop
  ctx.save();
  roundRectPath(ctx, 42, 138, 336, 508, 10);
  ctx.fillStyle = '#201C2E';
  ctx.fill();
  ctx.clip();

  // Carved stone masonry brick grid
  const brickH = 28;
  const brickW = 48;
  for (let row = 0; row < 20; row++) {
    const y = 138 + row * brickH;
    const offset = (row % 2) * (brickW * 0.5);
    for (let col = -1; col < 9; col++) {
      const x = 42 + col * brickW + offset;
      const hash = ((row * 31 + col * 17) & 7) / 7;
      ctx.fillStyle = `rgba(${38 + Math.round(hash * 14)}, ${33 + Math.round(hash * 12)}, ${54 + Math.round(hash * 14)}, 0.48)`;
      ctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);
      ctx.strokeStyle = 'rgba(10, 8, 16, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, brickW - 2, brickH - 2);
    }
  }

  // Subtle vignette inside chamber
  const vig = ctx.createRadialGradient(GAME_W * 0.5, 390, 90, GAME_W * 0.5, 390, 320);
  vig.addColorStop(0, 'rgba(255, 210, 140, 0.04)');
  vig.addColorStop(1, 'rgba(5, 4, 12, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(42, 138, 336, 508);

  // Warm ambient glow from lava balls
  for (const b of s.balls) {
    if (!b.dead && b.type === 'lava') {
      const glow = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, 34);
      glow.addColorStop(0, 'rgba(255, 100, 20, 0.22)');
      glow.addColorStop(1, 'rgba(255, 60, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 34, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawTorch(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, idx: number) {
  const flicker = Math.sin(t * 11 + idx * 2.3) * 0.5 + Math.sin(t * 23 + idx) * 0.25;
  const glowR = 54 + flicker * 7;

  ctx.save();
  // Ambient torchlight halo
  const halo = ctx.createRadialGradient(x, y - 10, 4, x, y - 10, glowR);
  halo.addColorStop(0, 'rgba(251, 146, 60, 0.34)');
  halo.addColorStop(0.5, 'rgba(234, 88, 12, 0.12)');
  halo.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y - 10, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Iron sconce & wooden handle
  ctx.fillStyle = '#475569';
  ctx.fillRect(x - 5, y + 2, 10, 4);
  ctx.fillStyle = '#78350F';
  ctx.fillRect(x - 3, y - 4, 6, 16);

  // Outer flame
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.ellipse(x + flicker * 1.2, y - 11, 5.5, 9 + flicker * 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright core flame
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.ellipse(x + flicker * 0.6, y - 9, 3, 5 + flicker * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPitMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  label?: [string, string]
) {
  const pulse = 0.55 + 0.3 * Math.sin(t * 3.5);
  const line1 = label ? label[0] : 'LAVA';
  const line2 = label ? label[1] : 'PIT';
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = 'rgba(239, 68, 68, 0.15)';
  roundRectPath(ctx, x - 34, y - 22, 68, 44, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawOutlinedText(ctx, line1, x, y - 6, 11, '#FCA5A5', '#1F1218', 2.5);
  drawOutlinedText(ctx, line2, x, y + 10, 11, '#FCA5A5', '#1F1218', 2.5);
  ctx.restore();
}

function drawStoneWalls(ctx: CanvasRenderingContext2D, walls: Required<WallSeg>[]) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Drop shadow pass
  for (const w of walls) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = w.thickness + 4;
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1 + 3);
    ctx.lineTo(w.x2, w.y2 + 3);
    ctx.stroke();
  }

  // Dark carved stone border pass
  for (const w of walls) {
    ctx.strokeStyle = '#2B253A';
    ctx.lineWidth = w.thickness + 2;
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
  }

  // Mid stone body pass
  for (const w of walls) {
    ctx.strokeStyle = '#5B5373';
    ctx.lineWidth = w.thickness - 2;
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
  }

  // Top bevel highlight pass
  for (const w of walls) {
    ctx.strokeStyle = 'rgba(226, 222, 245, 0.24)';
    ctx.lineWidth = Math.max(2, w.thickness * 0.28);
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1 - 2);
    ctx.lineTo(w.x2, w.y2 - 2);
    ctx.stroke();
  }

  // Stone corner rivets / chisel blocks at endpoints
  for (const w of walls) {
    for (const [cx, cy] of [
      [w.x1, w.y1],
      [w.x2, w.y2],
    ]) {
      ctx.fillStyle = '#473F5E';
      ctx.beginPath();
      ctx.arc(cx, cy, w.thickness * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawBalls(ctx: CanvasRenderingContext2D, s: RunState) {
  for (const b of s.balls) {
    if (b.dead) continue;

    if (b.type === 'gold') {
      const grad = ctx.createRadialGradient(b.x - 2.5, b.y - 2.5, 1, b.x, b.y, b.r);
      grad.addColorStop(0, '#FEF9C3');
      grad.addColorStop(0.4, '#FACC15');
      grad.addColorStop(0.85, '#CA8A04');
      grad.addColorStop(1, '#854D0E');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#713F12';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Coin embossed inner circle
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      // Animated gold sparkle
      const glint = Math.sin(s.time * 5.5 + b.shimmer);
      if (glint > 0.65) {
        const a = (glint - 0.65) / 0.35;
        ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.95})`;
        ctx.beginPath();
        ctx.arc(b.x - 2.4, b.y - 2.6, 2.2 * a, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.type === 'lava') {
      const pulse = 0.5 + 0.5 * Math.sin(s.time * 7 + b.shimmer);
      const grad = ctx.createRadialGradient(b.x - 1.5, b.y - 1.5, 1, b.x, b.y, b.r + 1);
      grad.addColorStop(0, pulse > 0.5 ? '#FEF08A' : '#FDE047');
      grad.addColorStop(0.45, '#FB923C');
      grad.addColorStop(0.82, '#DC2626');
      grad.addColorStop(1, '#7F1D1D');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'water') {
      const grad = ctx.createRadialGradient(b.x - 2.5, b.y - 2.5, 1, b.x, b.y, b.r);
      grad.addColorStop(0, '#E0F2FE');
      grad.addColorStop(0.42, '#38BDF8');
      grad.addColorStop(0.85, '#0284C7');
      grad.addColorStop(1, '#075985');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Glossy water droplet sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(b.x - 2.5, b.y - 2.8, 2.6, 1.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Solid Grey Stone Rock
      const grad = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, b.r);
      grad.addColorStop(0, '#CBD5E1');
      grad.addColorStop(0.55, '#64748B');
      grad.addColorStop(1, '#334155');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Tiny rock facet line
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(b.x - 3, b.y - 2);
      ctx.lineTo(b.x + 1, b.y - 4);
      ctx.lineTo(b.x + 3, b.y);
      ctx.stroke();
    }
  }
}

function drawPins(ctx: CanvasRenderingContext2D, s: RunState) {
  for (const pin of s.pins) {
    if (pin.state === 'removed') continue;

    const dx = pin.x2 - pin.x1;
    const dy = pin.y2 - pin.y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const angle = Math.atan2(dy, dx);

    // Smooth ease-in-out slide along pull axis
    const ease = pin.pullT * pin.pullT * (3 - 2 * pin.pullT);
    const slideDist = ease * (len + 65);
    const alpha = Math.max(0, 1 - Math.max(0, (pin.pullT - 0.55) / 0.45));

    const sx1 = pin.x1 + ux * slideDist;
    const sy1 = pin.y1 + uy * slideDist;
    const sx2 = pin.x2 + ux * slideDist;
    const sy2 = pin.y2 + uy * slideDist;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Hover glow halo on handle
    if (pin.hoverT > 0.02 && pin.state === 'closed') {
      const pulse = 0.5 + 0.5 * Math.sin(s.time * 8);
      const haloR = 24 + pulse * 6;
      const glow = ctx.createRadialGradient(sx2, sy2, 6, sx2, sy2, haloR);
      glow.addColorStop(0, `rgba(254, 240, 138, ${0.75 * pin.hoverT})`);
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx2, sy2, haloR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw shaft in local pin space
    ctx.save();
    ctx.translate(sx1, sy1);
    ctx.rotate(angle);

    const h = pin.thickness;

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    roundRectPath(ctx, -4, -h * 0.5 + 4, len + 4, h, h * 0.5);
    ctx.fill();

    // Metallic gold shaft gradient
    const shaftGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    shaftGrad.addColorStop(0, '#FEF08A');
    shaftGrad.addColorStop(0.32, '#FACC15');
    shaftGrad.addColorStop(0.75, '#D97706');
    shaftGrad.addColorStop(1, '#92400E');

    ctx.fillStyle = shaftGrad;
    roundRectPath(ctx, -4, -h * 0.5, len + 4, h, h * 0.5);
    ctx.fill();

    // Outline
    ctx.strokeStyle = pin.hoverT > 0.1 ? '#FEF9C3' : '#78350F';
    ctx.lineWidth = pin.hoverT > 0.1 ? 2.2 : 1.6;
    ctx.stroke();

    // Specular shine strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    roundRectPath(ctx, 2, -h * 0.34, Math.max(8, len - 10), h * 0.24, 2);
    ctx.fill();

    // Decorative collar near handle
    ctx.fillStyle = '#B45309';
    roundRectPath(ctx, len - 18, -h * 0.72, 8, h * 1.44, 3);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Chunky Golden Ring Handle at (len, 0)
    const ringScale = 1 + pin.hoverT * 0.14;
    ctx.translate(len + 6, 0);
    ctx.scale(ringScale, ringScale);

    // Handle drop shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.arc(0, 3, 13.5, 0, Math.PI * 2);
    ctx.stroke();

    // Handle outer dark rim
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
    ctx.stroke();

    // Handle bright gold ring
    const ringGrad = ctx.createLinearGradient(-14, -14, 14, 14);
    ringGrad.addColorStop(0, '#FEF9C3');
    ringGrad.addColorStop(0.45, '#FACC15');
    ringGrad.addColorStop(1, '#CA8A04');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
    ctx.stroke();

    // Specular glint on ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 13.5, -Math.PI * 0.85, -Math.PI * 0.35);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }
}

function drawHero(
  ctx: CanvasRenderingContext2D,
  hero: HeroState,
  t: number,
  collected: number,
  required: number,
  unitSkin: UnitSkinPalette,
  hasMagnetBoots: boolean,
  cloaksLeft: number
) {
  const idleBob = hero.alive ? Math.sin(t * 4.2) * 2.2 : 0;
  const jumpOffset = -Math.sin(hero.bounce * Math.PI) * 11;
  const x = hero.x;
  const y = hero.y + idleBob + jumpOffset;

  ctx.save();

  // Fireproof Cloak glowing shield aura behind Hero
  if (hero.alive && (cloaksLeft > 0 || hero.cloakInvulnTimer > 0)) {
    const pulse = 0.5 + 0.5 * Math.sin(t * (hero.cloakInvulnTimer > 0 ? 18 : 5));
    const auraR = 30 + pulse * 4;
    const auraGrad = ctx.createRadialGradient(x, y - 2, 10, x, y - 2, auraR);
    if (hero.cloakInvulnTimer > 0) {
      auraGrad.addColorStop(0, 'rgba(125, 211, 252, 0.35)');
      auraGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.48)');
      auraGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    } else {
      auraGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
      auraGrad.addColorStop(0.72, `rgba(56, 189, 248, ${0.24 + pulse * 0.14})`);
      auraGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    }
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(x, y - 2, auraR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle =
      hero.cloakInvulnTimer > 0
        ? `rgba(224, 242, 254, ${0.65 + pulse * 0.35})`
        : `rgba(125, 211, 252, ${0.42 + pulse * 0.28})`;
    ctx.lineWidth = hero.cloakInvulnTimer > 0 ? 2.8 : 1.8;
    ctx.beginPath();
    ctx.arc(x, y - 2, 26 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(hero.x, hero.y + 22, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Magnet Boots subtle cyan/gold glow around Hero's boots
  if (hasMagnetBoots && hero.alive) {
    const mPulse = 0.5 + 0.5 * Math.sin(t * 7.5);
    const bootGlow = ctx.createRadialGradient(x, y + 18, 2, x, y + 18, 24 + mPulse * 4);
    bootGlow.addColorStop(0, `rgba(250, 204, 21, ${0.38 + mPulse * 0.18})`);
    bootGlow.addColorStop(0.55, `rgba(34, 211, 238, ${0.28 + mPulse * 0.14})`);
    bootGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = bootGlow;
    ctx.beginPath();
    ctx.ellipse(x, y + 19, 24 + mPulse * 4, 11 + mPulse * 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Faint magnetic wave rings
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.28 + mPulse * 0.25})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(x, y + 19, 17 + mPulse * 7, 6 + mPulse * 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Treasure bag sitting right beside the hero
  const bagScale = 1 + Math.min(0.28, (collected / Math.max(1, required)) * 0.28);
  ctx.save();
  ctx.translate(hero.x + 22, hero.y + 13);
  ctx.scale(bagScale, bagScale);
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 11, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Golden tie ribbon & overflowing coins
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(-5, -9, 10, 3);
  if (collected > 0) {
    ctx.beginPath();
    ctx.arc(-2, -11, 3.2, 0, Math.PI * 2);
    ctx.arc(3, -10.5, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Fluttering Cape (universal unit skin!)
  ctx.fillStyle = hero.burned ? '#334155' : unitSkin.cape;
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 4);
  ctx.quadraticCurveTo(x - 20 - Math.sin(t * 5) * 2, y + 10, x - 16, y + 20);
  ctx.lineTo(x + 12, y + 18);
  ctx.lineTo(x + 10, y - 4);
  ctx.closePath();
  ctx.fill();

  // Boots (animated stride when walking to collect gold!)
  const stride = Math.abs(hero.vx) > 15 ? Math.sin(hero.walkPhase) * 3.5 : 0;
  ctx.fillStyle = hasMagnetBoots && hero.alive ? '#0E7490' : '#451A03';
  ctx.beginPath();
  ctx.ellipse(x - 7 + stride, y + 19 - Math.max(0, stride * 0.5), 5.5, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 7 - stride, y + 19 - Math.max(0, -stride * 0.5), 5.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (hasMagnetBoots && hero.alive) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Tunic / Armor Body (universal unit skin!)
  const bodyGrad = ctx.createLinearGradient(x - 12, y - 8, x + 12, y + 16);
  if (hero.burned) {
    bodyGrad.addColorStop(0, '#475569');
    bodyGrad.addColorStop(1, '#1E293B');
  } else {
    bodyGrad.addColorStop(0, unitSkin.body);
    bodyGrad.addColorStop(1, unitSkin.dark);
  }
  ctx.fillStyle = bodyGrad;
  roundRectPath(ctx, x - 12, y - 6, 24, 24, 9);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Belt & Accent Buckle
  ctx.fillStyle = '#78350F';
  ctx.fillRect(x - 11, y + 7, 22, 4);
  ctx.fillStyle = hero.burned ? '#64748B' : unitSkin.accent;
  ctx.fillRect(x - 3.5, y + 6.5, 7, 5);

  // Arms (raised when happy!)
  ctx.strokeStyle = hero.burned ? '#334155' : unitSkin.dark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const armUp = hero.happyTimer > 0 ? -12 : 4;
  ctx.beginPath();
  ctx.moveTo(x - 11, y);
  ctx.lineTo(x - 18, y + armUp);
  ctx.moveTo(x + 11, y);
  ctx.lineTo(x + 18, y + armUp);
  ctx.stroke();

  // Head
  ctx.fillStyle = hero.burned ? '#64748B' : '#FDE68A';
  ctx.beginPath();
  ctx.arc(x, y - 15, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Knight Helmet (tinted with universal unit skin helmetTrim & dark!)
  const helmGrad = ctx.createLinearGradient(x - 12, y - 28, x + 12, y - 14);
  helmGrad.addColorStop(0, hero.burned ? '#94A3B8' : unitSkin.helmetTrim);
  helmGrad.addColorStop(0.55, hero.burned ? '#64748B' : unitSkin.body);
  helmGrad.addColorStop(1, hero.burned ? '#334155' : unitSkin.dark);
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(x, y - 17, 12.2, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Helmet Plume (universal unit skin accent!)
  ctx.fillStyle = hero.burned ? '#475569' : unitSkin.accent;
  ctx.beginPath();
  ctx.ellipse(x, y - 30, 5, 7, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Tiny 🛡️ Cloak Badge beside Hero when Fireproof Cloaks are in inventory
  if (hero.alive && cloaksLeft > 0) {
    const bx = x - 24;
    const by = y - 18 + Math.sin(t * 4.5) * 1.6;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🛡️', bx, by + 0.5);
    if (cloaksLeft > 1) {
      drawOutlinedText(ctx, `${cloaksLeft}`, bx + 8, by + 8, 9.5, '#E0F2FE', '#0F172A', 2.5);
    }
    ctx.restore();
  }

  // Expressive Eyes & Mouth
  if (!hero.alive) {
    // X-eyes
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    for (const ex of [x - 4, x + 4]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2.2, y - 15.5);
      ctx.lineTo(ex + 2.2, y - 11.5);
      ctx.moveTo(ex + 2.2, y - 15.5);
      ctx.lineTo(ex - 2.2, y - 11.5);
      ctx.stroke();
    }
  } else if (hero.fearTimer > 0) {
    // Wide scared eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x - 4, y - 13.5, 3, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 13.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(x - 4, y - 13.5, 1.3, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 13.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 8.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const blinking = hero.blinkTimer < 0;
    ctx.fillStyle = '#0F172A';
    if (blinking) {
      ctx.fillRect(x - 6, y - 13.5, 4, 1.5);
      ctx.fillRect(x + 2, y - 13.5, 4, 1.5);
    } else {
      ctx.beginPath();
      ctx.arc(x - 4, y - 13.5, 2, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 13.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cheerful smile
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y - 10.5, 3.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function drawGoblin(ctx: CanvasRenderingContext2D, g: GoblinState, t: number) {
  const bob = Math.sin(g.bobPhase) * 2.2;
  const x = g.x;
  const y = g.y + bob;

  ctx.save();

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(g.x, g.y + 18, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pointy Goblin Ears
  ctx.fillStyle = '#22C55E';
  ctx.strokeStyle = '#14532D';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 13);
  ctx.lineTo(x - 21, y - 18);
  ctx.lineTo(x - 10, y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + 9, y - 13);
  ctx.lineTo(x + 21, y - 18);
  ctx.lineTo(x + 10, y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body
  const bodyGrad = ctx.createLinearGradient(x - 11, y - 4, x + 11, y + 16);
  bodyGrad.addColorStop(0, '#4ADE80');
  bodyGrad.addColorStop(1, '#15803D');
  ctx.fillStyle = bodyGrad;
  roundRectPath(ctx, x - 11, y - 4, 22, 20, 8);
  ctx.fill();
  ctx.strokeStyle = '#14532D';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Red barbarian loincloth
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(x - 10, y + 8, 20, 7);

  // Wooden club
  ctx.save();
  ctx.translate(x + g.facing * 13, y + 2);
  ctx.rotate(g.facing * (-0.4 + Math.sin(t * 7) * 0.22));
  ctx.fillStyle = '#78350F';
  roundRectPath(ctx, -3, -18, 6, 20, 3);
  ctx.fill();
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Head
  ctx.fillStyle = '#4ADE80';
  ctx.beginPath();
  ctx.arc(x, y - 11, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#14532D';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Angry glowing yellow-red eyes
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(x - 4, y - 12, 2.8, 0, Math.PI * 2);
  ctx.arc(x + 4, y - 12, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(x - 3.6 + g.facing * 0.7, y - 12, 1.5, 0, Math.PI * 2);
  ctx.arc(x + 4.4 + g.facing * 0.7, y - 12, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Furrowed angry brows
  ctx.strokeStyle = '#14532D';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 16);
  ctx.lineTo(x - 1, y - 14);
  ctx.moveTo(x + 7, y - 16);
  ctx.lineTo(x + 1, y - 14);
  ctx.stroke();

  // Jagged fang grin
  ctx.fillStyle = '#450A0A';
  roundRectPath(ctx, x - 5, y - 7, 10, 4, 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x - 3.5, y - 7, 2, 2.2);
  ctx.fillRect(x + 1.5, y - 7, 2, 2.2);

  ctx.restore();
}

function drawCanvasChrome(ctx: CanvasRenderingContext2D, s: RunState) {
  const def = LEVELS[s.levelIndex];

  // Compact medieval level subtitle pill right above the dungeon
  drawGlossyPill(ctx, 52, 96, 316, 30, 14, '#3B2F52', '#231B33', 'rgba(250, 204, 21, 0.42)');
  drawOutlinedText(ctx, `LV.${s.levelIndex + 1}  ${def.name.toUpperCase()}`, GAME_W * 0.5, 111, 13, '#FEF08A', '#130D1E', 3);

  // Bottom bar: Gold progress meter (left) + Quick Reset Pins button (right)
  const prog = Math.min(1, s.collectedGold / Math.max(1, s.requiredGold));

  // Progress bar housing
  drawGlossyPill(ctx, 26, 682, 248, 38, 16, '#2A233A', '#191426', 'rgba(255,255,255,0.2)');

  // Inner progress fill
  const fillW = Math.max(0, (240) * prog);
  if (fillW > 6) {
    drawGlossyPill(ctx, 30, 686, fillW, 30, 13, '#FDE047', '#D97706', 'rgba(255,255,255,0.4)');
  }

  drawOutlinedText(
    ctx,
    `GOLD  ${s.collectedGold} / ${s.requiredGold}`,
    150,
    701,
    15,
    '#FFFFFF',
    '#140F20',
    3.5
  );

  // Quick Reset Pins Button
  const topC = s.resetHover ? '#FB923C' : '#F59E0B';
  const botC = s.resetHover ? '#EA580C' : '#B45309';
  drawGlossyPill(
    ctx,
    RESET_BTN.x,
    RESET_BTN.y,
    RESET_BTN.w,
    RESET_BTN.h,
    15,
    topC,
    botC,
    'rgba(254, 240, 138, 0.65)'
  );
  drawOutlinedText(
    ctx,
    'RESET',
    RESET_BTN.x + RESET_BTN.w * 0.5,
    RESET_BTN.y + RESET_BTN.h * 0.5,
    14,
    '#FFFFFF',
    '#451A03',
    3.5
  );
}
