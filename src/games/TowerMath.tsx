import React, { useEffect, useRef } from 'react';
import {
  difficultyRewardMult,
  GameComponentProps,
  GameHudState,
  GamePhase,
  GAME_W,
  GAME_H,
} from '../engine/types';
import { audio } from '../engine/audio';
import { EffectsManager } from '../engine/particles';
import {
  getTrailSkin,
  getUnitSkin,
  type TrailSkinPalette,
  type UnitSkinPalette,
} from '../engine/shop';
import {
  clientToLogical,
  drawGlossyPill,
  drawOutlinedText,
  roundRectPath,
  setupHiDpiCanvas,
} from '../engine/draw';

// ---------------------------------------------------------------------------
// Types & Level Definitions (12 Mathematically Verified Solvable Levels)
// ---------------------------------------------------------------------------

type RoomKind = 'enemy' | 'boss' | 'buff_add' | 'buff_mul' | 'trap_sub' | 'trap_div';
type EnemyTier = 'goblin' | 'orc' | 'knight' | 'dragon';

interface RoomBlueprint {
  kind: RoomKind;
  value: number;
  tier?: EnemyTier;
  sealed?: boolean; // Chained shut until the room directly beneath it is cleared!
}

interface LevelDef {
  level: number;
  name: string;
  startPower: number;
  skyTop: string;
  skyBottom: string;
  towers: RoomBlueprint[][]; // Bottom-to-top per enemy tower
}

/**
 * ALL 12 LEVELS MATHEMATICALLY VERIFIED STEP-BY-STEP VIA EXACT DFS:
 * Rule: Enemy/Boss requires STRICTLY heroPower > enemyPower (heroPower <= enemyPower => KO).
 * Defeating Enemy/Boss adds +enemyPower. Buff +N adds N; Buff xM multiplies by M.
 * Traps (-N / ÷2) drain power (<= 0 => KO); some seal huge vaults directly above them!
 * Victory = ALL enemies & boss defeated!
 */
const LEVELS: LevelDef[] = [
  // =========================================================================
  // LEVEL 1 — "First Siege" (1 Tower, 3 Rooms)
  // Start: 10
  // Tower 0: [Goblin 7, Orc 15, Boss 30]
  // Proof:
  //   1) 10 > 7  -> 10 + 7  = 17
  //   2) 17 > 15 -> 17 + 15 = 32
  //   3) 32 > 30 -> 32 + 30 = 62  => WIN!
  // Greedy check: Attacking 15 or 30 first fails (10 <= 15).
  // =========================================================================
  {
    level: 1,
    name: 'First Siege',
    startPower: 10,
    skyTop: '#1D4ED8',
    skyBottom: '#7DD3FC',
    towers: [
      [
        { kind: 'enemy', value: 7, tier: 'goblin' },
        { kind: 'enemy', value: 15, tier: 'orc' },
        { kind: 'boss', value: 30, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 2 — "Twin Citadels" (2 Towers, 6 Rooms)
  // Start: 8
  // Tower 0: [Goblin 5, Sword +10, Knight 20]
  // Tower 1: [Orc 12, Knight 35, Boss 70]
  // Proof:
  //   1) 8 > 5   -> 13
  //   2) 13 > 12 -> 25
  //   3) +10     -> 35
  //   4) 35 > 20 -> 55
  //   5) 55 > 35 -> 90
  //   6) 90 > 70 -> 160 => WIN!
  // =========================================================================
  {
    level: 2,
    name: 'Twin Citadels',
    startPower: 8,
    skyTop: '#2563EB',
    skyBottom: '#93C5FD',
    towers: [
      [
        { kind: 'enemy', value: 5, tier: 'goblin' },
        { kind: 'buff_add', value: 10 },
        { kind: 'enemy', value: 20, tier: 'knight' },
      ],
      [
        { kind: 'enemy', value: 12, tier: 'orc' },
        { kind: 'enemy', value: 35, tier: 'knight' },
        { kind: 'boss', value: 70, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 3 — "Axe of Power" (2 Towers, 6 Rooms — Multiplier Timing Puzzle!)
  // Start: 6
  // Tower 0: [Goblin 4, Axe ×2, Knight 18]
  // Tower 1: [Orc 15, Knight 40, Boss 90]
  // Proof:
  //   1) 6 > 4   -> 10
  //   2) ×2      -> 20
  //   3) 20 > 18 -> 38
  //   4) 38 > 15 -> 53
  //   5) 53 > 40 -> 93
  //   6) 93 > 90 -> 183 => WIN!
  // Trap check: Taking ×2 first gives 6*2=12, +4=16, +15=31, +18=49, +40=89 <= 90 FAIL!
  // =========================================================================
  {
    level: 3,
    name: 'Axe of Power',
    startPower: 6,
    skyTop: '#312E81',
    skyBottom: '#60A5FA',
    towers: [
      [
        { kind: 'enemy', value: 4, tier: 'goblin' },
        { kind: 'buff_mul', value: 2 },
        { kind: 'enemy', value: 18, tier: 'knight' },
      ],
      [
        { kind: 'enemy', value: 15, tier: 'orc' },
        { kind: 'enemy', value: 40, tier: 'knight' },
        { kind: 'boss', value: 90, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 4 — "Cursed Keep" (2 Towers, 7 Rooms — Avoid Trap + Delay ×2)
  // Start: 12
  // Tower 0: [Goblin 9, Skull -15 (avoid!), Axe ×2]
  // Tower 1: [Orc 20, Sword +8, Knight 65, Boss 150]
  // Proof:
  //   1) 12 > 9  -> 21
  //   2) 21 > 20 -> 41
  //   3) +8      -> 49
  //   4) ×2      -> 98
  //   5) 98 > 65 -> 163
  //   6) 163 > 150 -> 313 => WIN! (Skull -15 avoided)
  // Trap check: Taking ×2 before Orc 20 gives (12+9+8)*2=58, +20=78, +65=143 <= 150 FAIL!
  // =========================================================================
  {
    level: 4,
    name: 'Cursed Keep',
    startPower: 12,
    skyTop: '#4C1D95',
    skyBottom: '#818CF8',
    towers: [
      [
        { kind: 'enemy', value: 9, tier: 'goblin' },
        { kind: 'trap_sub', value: 15 },
        { kind: 'buff_mul', value: 2 },
      ],
      [
        { kind: 'enemy', value: 20, tier: 'orc' },
        { kind: 'buff_add', value: 8 },
        { kind: 'enemy', value: 65, tier: 'knight' },
        { kind: 'boss', value: 150, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 5 — "Three Strongholds" (3 Towers, 8 Rooms)
  // Start: 15
  // Tower 0: [Goblin 11, Orc 25, Axe ×2]
  // Tower 1: [Sword +14, Knight 50]
  // Tower 2: [Knight 110, Skull -30 (avoid!), Boss 300]
  // Proof:
  //   1) 15 > 11  -> 26
  //   2) 26 > 25  -> 51
  //   3) 51 > 50  -> 101
  //   4) +14      -> 115
  //   5) ×2       -> 230
  //   6) 230 > 110 -> 340
  //   7) 340 > 300 -> 640 => WIN!
  // Trap check: Early ×2 after 11 & +14 gives 40*2=80, +25=105, +50=155, +110=265 <= 300 FAIL!
  // =========================================================================
  {
    level: 5,
    name: 'Three Strongholds',
    startPower: 15,
    skyTop: '#1E3A8A',
    skyBottom: '#F59E0B',
    towers: [
      [
        { kind: 'enemy', value: 11, tier: 'goblin' },
        { kind: 'enemy', value: 25, tier: 'orc' },
        { kind: 'buff_mul', value: 2 },
      ],
      [
        { kind: 'buff_add', value: 14 },
        { kind: 'enemy', value: 50, tier: 'knight' },
      ],
      [
        { kind: 'enemy', value: 110, tier: 'knight' },
        { kind: 'trap_sub', value: 30 },
        { kind: 'boss', value: 300, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 6 — "Double Edge" (3 Towers, 9 Rooms — Split Your Two ×2 Axes!)
  // Start: 10
  // Tower 0: [Goblin 8, Axe ×2, Knight 35]
  // Tower 1: [Orc 16, Curse ÷2 (avoid!), Axe ×2]
  // Tower 2: [Knight 75, Knight 220, Boss 520]
  // Proof:
  //   1) 10 > 8    -> 18
  //   2) 18 > 16   -> 34
  //   3) ×2 (1st)  -> 68
  //   4) 68 > 35   -> 103
  //   5) 103 > 75  -> 178
  //   6) ×2 (2nd)  -> 356
  //   7) 356 > 220 -> 576
  //   8) 576 > 520 -> 1096 => WIN!
  // Trap check: Stacking both ×2 at 34 gives 34*4=136, +35+75+220 = 466 <= 520 FAIL!
  // =========================================================================
  {
    level: 6,
    name: 'Double Edge',
    startPower: 10,
    skyTop: '#3B0764',
    skyBottom: '#EC4899',
    towers: [
      [
        { kind: 'enemy', value: 8, tier: 'goblin' },
        { kind: 'buff_mul', value: 2 },
        { kind: 'enemy', value: 35, tier: 'knight' },
      ],
      [
        { kind: 'enemy', value: 16, tier: 'orc' },
        { kind: 'trap_div', value: 2 },
        { kind: 'buff_mul', value: 2 },
      ],
      [
        { kind: 'enemy', value: 75, tier: 'knight' },
        { kind: 'enemy', value: 220, tier: 'knight' },
        { kind: 'boss', value: 520, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 7 — "Dragon's Gauntlet" (3 Towers, 10 Rooms — Climb Before ×2 & ×3)
  // Start: 7
  // Tower 0: [Goblin 5, Sword +6, Axe ×2]
  // Tower 1: [Orc 17, Knight 60, Skull -40 (avoid!)]
  // Tower 2: [Orc 34, Axe ×3, Knight 320, Boss 950]
  // Proof:
  //   1) 7 > 5     -> 12
  //   2) +6        -> 18
  //   3) 18 > 17   -> 35
  //   4) 35 > 34   -> 69
  //   5) 69 > 60   -> 129
  //   6) ×2        -> 258
  //   7) ×3        -> 774
  //   8) 774 > 320 -> 1094
  //   9) 1094 > 950 -> 2044 => WIN!
  // Trap check: Using ×2 after 17 gives 35*2=70, +34=104, +60=164, ×3=492, +320=812 <= 950 FAIL!
  // =========================================================================
  {
    level: 7,
    name: "Dragon's Gauntlet",
    startPower: 7,
    skyTop: '#7C2D12',
    skyBottom: '#FB923C',
    towers: [
      [
        { kind: 'enemy', value: 5, tier: 'goblin' },
        { kind: 'buff_add', value: 6 },
        { kind: 'buff_mul', value: 2 },
      ],
      [
        { kind: 'enemy', value: 17, tier: 'orc' },
        { kind: 'enemy', value: 60, tier: 'knight' },
        { kind: 'trap_sub', value: 40 },
      ],
      [
        { kind: 'enemy', value: 34, tier: 'orc' },
        { kind: 'buff_mul', value: 3 },
        { kind: 'enemy', value: 320, tier: 'knight' },
        { kind: 'boss', value: 950, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 8 — "Emperor's Citadel" (3 Towers, 10 Rooms — Save ×3 for Last!)
  // Start: 9
  // Tower 0: [Goblin 7, Sword +12, Axe ×2]
  // Tower 1: [Orc 15, Knight 42, Curse ÷2 (avoid!)]
  // Tower 2: [Knight 95, Axe ×3, Knight 480, Emperor Boss 1200]
  // Proof:
  //   1) 9 > 7      -> 16
  //   2) 16 > 15    -> 31
  //   3) +12        -> 43
  //   4) 43 > 42    -> 85
  //   5) ×2         -> 170
  //   6) 170 > 95   -> 265
  //   7) ×3         -> 795
  //   8) 795 > 480  -> 1275
  //   9) 1275 > 1200 -> 2475 => WIN!
  // Trap check: Using ×3 before 95 & ×2 after gives (85*3+95)*2+480 = 1180 <= 1200 FAIL!
  //             Using both ×2 & ×3 before 95 gives 85*6+95+480 = 1085 <= 1200 FAIL!
  // =========================================================================
  {
    level: 8,
    name: "Emperor's Citadel",
    startPower: 9,
    skyTop: '#1E1B4B',
    skyBottom: '#DC2626',
    towers: [
      [
        { kind: 'enemy', value: 7, tier: 'goblin' },
        { kind: 'buff_add', value: 12 },
        { kind: 'buff_mul', value: 2 },
      ],
      [
        { kind: 'enemy', value: 15, tier: 'orc' },
        { kind: 'enemy', value: 42, tier: 'knight' },
        { kind: 'trap_div', value: 2 },
      ],
      [
        { kind: 'enemy', value: 95, tier: 'knight' },
        { kind: 'buff_mul', value: 3 },
        { kind: 'enemy', value: 480, tier: 'knight' },
        { kind: 'boss', value: 1200, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 9 — "Blood Seal" (3 Towers, 10 Rooms — Break -22 Seal Before ×2, Save ×3!)
  // Start: 11 | Boss: 999 | Optimal Pre-Boss: 1011 (Razor-thin +12 margin!)
  // Tower 0: [Goblin 9, Orc 22, Axe ×3 (tempting decoy order!)]
  // Tower 1: [Sword +14, Trap -22, (SEALED) Axe ×2]
  // Tower 2: [Knight 52, Knight 165, Curse ÷2 (avoid!), Boss 999]
  // Proof:
  //   1) 11 > 9    -> 20
  //   2) +14       -> 34
  //   3) 34 > 22   -> 56
  //   4) 56 > 52   -> 108
  //   5) Trap -22  -> 86  (breaks chains on ×2!)
  //   6) ×2        -> 172
  //   7) 172 > 165 -> 337
  //   8) ×3        -> 1011
  //   9) 1011 > 999 -> 2010 => WIN! (+12 margin!)
  // Trap check: Grabbing unsealed ×3 before 165 & ×2 after gives (108*3+165-22)*2 = 934 <= 999 FAIL!
  // =========================================================================
  {
    level: 9,
    name: 'Blood Seal',
    startPower: 11,
    skyTop: '#450A0A',
    skyBottom: '#EA580C',
    towers: [
      [
        { kind: 'enemy', value: 9, tier: 'goblin' },
        { kind: 'enemy', value: 22, tier: 'orc' },
        { kind: 'buff_mul', value: 3 },
      ],
      [
        { kind: 'buff_add', value: 14 },
        { kind: 'trap_sub', value: 22 },
        { kind: 'buff_mul', value: 2, sealed: true },
      ],
      [
        { kind: 'enemy', value: 52, tier: 'knight' },
        { kind: 'enemy', value: 165, tier: 'knight' },
        { kind: 'trap_div', value: 2 },
        { kind: 'boss', value: 999, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 10 — "Halving Crucible" (3 Towers, 11 Rooms — Bite ÷2 on TURN 1!)
  // Start: 12 | Boss: 1450 | Optimal Pre-Boss: 1464 (Razor-thin +14 margin!)
  // Tower 0: [Goblin 9, Curse ÷2, (SEALED) Axe ×3, Knight 205]
  // Tower 1: [Goblin 10, Sword +14, Axe ×2]
  // Tower 2: [Orc 35, Knight 135, Skull -45 (avoid!), Boss 1450]
  // Proof:
  //   1) Curse ÷2  -> 6   (Sacrifice early! Loses only 6 power, unlocks ×3!)
  //   2) +14       -> 20
  //   3) 20 > 9    -> 29
  //   4) 29 > 10   -> 39
  //   5) 39 > 35   -> 74
  //   6) ×2        -> 148
  //   7) 148 > 135 -> 283
  //   8) 283 > 205 -> 488
  //   9) ×3        -> 1464
  //  10) 1464 > 1450 -> 2914 => WIN! (+14 margin!)
  // Trap check: Delaying ÷2 even 1 turn (after +14) drops to 13 -> 67*2 = 134 <= 135 FAIL!
  // =========================================================================
  {
    level: 10,
    name: 'Halving Crucible',
    startPower: 12,
    skyTop: '#0F172A',
    skyBottom: '#7E22CE',
    towers: [
      [
        { kind: 'enemy', value: 9, tier: 'goblin' },
        { kind: 'trap_div', value: 2 },
        { kind: 'buff_mul', value: 3, sealed: true },
        { kind: 'enemy', value: 205, tier: 'knight' },
      ],
      [
        { kind: 'enemy', value: 10, tier: 'goblin' },
        { kind: 'buff_add', value: 14 },
        { kind: 'buff_mul', value: 2 },
      ],
      [
        { kind: 'enemy', value: 35, tier: 'orc' },
        { kind: 'enemy', value: 135, tier: 'knight' },
        { kind: 'trap_sub', value: 45 },
        { kind: 'boss', value: 1450, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 11 — "Triple Forge" (3 Towers, 11 Rooms — Interleave ×2, -37, ×2, ×3!)
  // Start: 12 | Boss: 1999 | Optimal Pre-Boss: 2016 (Razor-thin +17 margin!)
  // Tower 0: [Goblin 10, Axe ×2, Knight 105, Curse ÷2 (avoid!)]
  // Tower 1: [Orc 20, Sword +14, Trap -37, (SEALED) Axe ×2]
  // Tower 2: [Knight 312, Axe ×3, Boss 1999]
  // Proof:
  //   1) 12 > 10   -> 22
  //   2) 22 > 20   -> 42
  //   3) +14       -> 56
  //   4) ×2 (1st)  -> 112
  //   5) 112 > 105 -> 217
  //   6) Trap -37  -> 180 (breaks chains on 2nd ×2!)
  //   7) ×2 (2nd)  -> 360
  //   8) 360 > 312 -> 672
  //   9) ×3        -> 2016
  //  10) 2016 > 1999 -> 4015 => WIN! (+17 margin!)
  // Trap check: Grabbing unsealed ×3 before 105 or 312 makes Boss 1999 UNBEATABLE!
  // =========================================================================
  {
    level: 11,
    name: 'Triple Forge',
    startPower: 12,
    skyTop: '#1E1B4B',
    skyBottom: '#D97706',
    towers: [
      [
        { kind: 'enemy', value: 10, tier: 'goblin' },
        { kind: 'buff_mul', value: 2 },
        { kind: 'enemy', value: 105, tier: 'knight' },
        { kind: 'trap_div', value: 2 },
      ],
      [
        { kind: 'enemy', value: 20, tier: 'orc' },
        { kind: 'buff_add', value: 14 },
        { kind: 'trap_sub', value: 37 },
        { kind: 'buff_mul', value: 2, sealed: true },
      ],
      [
        { kind: 'enemy', value: 312, tier: 'knight' },
        { kind: 'buff_mul', value: 3 },
        { kind: 'boss', value: 1999, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 12 — "Abyssal Reckoning" (3 Towers, 12 Rooms — Dual Seals + 3 Multipliers!)
  // Start: 12 | Boss: 2400 | Optimal Pre-Boss: 2414 (Razor-thin +14 margin!)
  // Tower 0: [Goblin 9, Curse ÷2, (SEALED) Axe ×3, Knight 460]
  // Tower 1: [Goblin 10, Sword +13, Axe ×2, Knight 130]
  // Tower 2: [Orc 34, Trap -75, (SEALED) Axe ×2, Abyssal Boss 2400]
  // Proof:
  //   1) Curse ÷2  -> 6    (Early sacrifice unlocks ×3!)
  //   2) +13       -> 19
  //   3) 19 > 9    -> 28
  //   4) 28 > 10   -> 38
  //   5) 38 > 34   -> 72
  //   6) ×2 (T1)   -> 144
  //   7) 144 > 130 -> 274
  //   8) ×3 (T0)   -> 822  (Must use ×3 BEFORE 460, saving T2's ×2 for last!)
  //   9) 822 > 460 -> 1282
  //  10) Trap -75  -> 1207 (Late sacrifice unlocks final ×2!)
  //  11) ×2 (T2)   -> 2414
  //  12) 2414 > 2400 -> 4814 => WIN! (+14 margin!)
  // =========================================================================
  {
    level: 12,
    name: 'Abyssal Reckoning',
    startPower: 12,
    skyTop: '#09090B',
    skyBottom: '#991B1B',
    towers: [
      [
        { kind: 'enemy', value: 9, tier: 'goblin' },
        { kind: 'trap_div', value: 2 },
        { kind: 'buff_mul', value: 3, sealed: true },
        { kind: 'enemy', value: 460, tier: 'knight' },
      ],
      [
        { kind: 'enemy', value: 10, tier: 'goblin' },
        { kind: 'buff_add', value: 13 },
        { kind: 'buff_mul', value: 2 },
        { kind: 'enemy', value: 130, tier: 'knight' },
      ],
      [
        { kind: 'enemy', value: 34, tier: 'orc' },
        { kind: 'trap_sub', value: 75 },
        { kind: 'buff_mul', value: 2, sealed: true },
        { kind: 'boss', value: 2400, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 13 — "Twin Sacrifice" (Turn-1 ÷2 + Late -55 Unlock for ×3! +13 margin!)
  // =========================================================================
  {
    level: 13,
    name: 'Twin Sacrifice',
    startPower: 14,
    skyTop: '#1E1B4B',
    skyBottom: '#BE123C',
    towers: [
      [
        { kind: 'enemy', value: 12, tier: 'goblin' },
        { kind: 'trap_div', value: 2 },
        { kind: 'buff_mul', value: 2, sealed: true },
        { kind: 'enemy', value: 240, tier: 'knight' },
      ],
      [
        { kind: 'enemy', value: 24, tier: 'orc' },
        { kind: 'buff_add', value: 17 },
        { kind: 'trap_sub', value: 55 },
        { kind: 'buff_mul', value: 3, sealed: true },
      ],
      [
        { kind: 'enemy', value: 13, tier: 'goblin' },
        { kind: 'enemy', value: 120, tier: 'knight' },
        { kind: 'boss', value: 1340, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 14 — "Chain of Ruin" (Double-Stacked Seal + Early ÷2 at Power 8 -> 4! +11 margin!)
  // =========================================================================
  {
    level: 14,
    name: 'Chain of Ruin',
    startPower: 10,
    skyTop: '#09090B',
    skyBottom: '#7E22CE',
    towers: [
      [
        { kind: 'enemy', value: 8, tier: 'goblin' },
        { kind: 'trap_sub', value: 10 },
        { kind: 'buff_add', value: 25, sealed: true },
        { kind: 'buff_mul', value: 2, sealed: true },
      ],
      [
        { kind: 'enemy', value: 18, tier: 'orc' },
        { kind: 'enemy', value: 95, tier: 'knight' },
        { kind: 'trap_div', value: 2 },
        { kind: 'buff_mul', value: 3, sealed: true },
      ],
      [
        { kind: 'enemy', value: 44, tier: 'knight' },
        { kind: 'enemy', value: 210, tier: 'knight' },
        { kind: 'boss', value: 1450, tier: 'dragon' },
      ],
    ],
  },

  // =========================================================================
  // LEVEL 15 — "Grandmaster's Citadel" (Triple Seals! Delay -48 until AFTER ×3! +24 margin!)
  // =========================================================================
  {
    level: 15,
    name: "Grandmaster's Citadel",
    startPower: 15,
    skyTop: '#020617',
    skyBottom: '#991B1B',
    towers: [
      [
        { kind: 'enemy', value: 12, tier: 'goblin' },
        { kind: 'trap_div', value: 2 },
        { kind: 'buff_mul', value: 3, sealed: true },
        { kind: 'enemy', value: 520, tier: 'knight' },
      ],
      [
        { kind: 'enemy', value: 22, tier: 'orc' },
        { kind: 'buff_add', value: 19 },
        { kind: 'trap_sub', value: 48 },
        { kind: 'buff_mul', value: 2, sealed: true },
      ],
      [
        { kind: 'enemy', value: 58, tier: 'knight' },
        { kind: 'enemy', value: 185, tier: 'knight' },
        { kind: 'trap_sub', value: 120 },
        { kind: 'buff_mul', value: 2, sealed: true },
        { kind: 'boss', value: 3780, tier: 'dragon' },
      ],
    ],
  },
];

const MAX_LEVEL = LEVELS.length;

// ---------------------------------------------------------------------------
// Runtime State Types
// ---------------------------------------------------------------------------

interface RoomInstance {
  id: number;
  towerIndex: number;
  floorIndex: number;
  kind: RoomKind;
  value: number;
  tier: EnemyTier;
  sealed: boolean; // Chained shut while the room directly beneath it is uncleared
  cleared: boolean;
  collapse: number; // 1 = full height, animates -> 0 when cleared
  hitFlash: number;
  lockShake: number; // 0..1 jiggle when player taps a locked vault
  // Computed layout rect (updated every frame from collapse state)
  x: number;
  y: number;
  w: number;
  h: number;
}

interface TowerLayout {
  x: number;
  w: number;
  isBossTower: boolean;
}

interface HistorySnapshot {
  heroPower: number;
  clearedIds: number[];
  score: number;
  coins: number;
  combo: number;
  conqueredCount: number;
}

interface FlyingEnemy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  tier: EnemyTier;
  scale: number;
  life: number;
  maxLife: number;
}

interface SlashArc {
  x: number;
  y: number;
  angle: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

type ActionState =
  | { type: 'idle' }
  | {
      type: 'leaping';
      targetRoomId: number;
      startX: number;
      startY: number;
      targetX: number;
      targetY: number;
      t: number;
      duration: number;
    }
  | {
      type: 'clashing';
      targetRoomId: number;
      t: number;
      duration: number;
      hit1Done: boolean;
      hit2Done: boolean;
    }
  | {
      type: 'returning';
      startX: number;
      startY: number;
      t: number;
      duration: number;
    }
  | {
      type: 'ko';
      targetRoomId: number;
      reason: string;
      t: number;
      duration: number;
      heroX: number;
      heroY: number;
    }
  | {
      type: 'victory';
      t: number;
      fireworkTimer: number;
    };

interface ButtonRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const GROUND_Y = 626;
const UNDO_BTN: ButtonRect = { x: 16, y: 658, w: 122, h: 52 };
const HINT_BTN: ButtonRect = { x: 282, y: 658, w: 122, h: 52 };

// ---------------------------------------------------------------------------
// Dynamic Optimal Solver for HINT Button
// ---------------------------------------------------------------------------

function isEnemyKind(kind: RoomKind): kind is 'enemy' | 'boss' {
  return kind === 'enemy' || kind === 'boss';
}

function getGuardRoom(rooms: RoomInstance[], room: RoomInstance): RoomInstance | null {
  if (!room.sealed) return null;
  for (const candidate of rooms) {
    if (
      candidate.towerIndex === room.towerIndex &&
      candidate.floorIndex === room.floorIndex - 1
    ) {
      return candidate;
    }
  }
  return null;
}

function isRoomSealed(rooms: RoomInstance[], room: RoomInstance): boolean {
  const guard = getGuardRoom(rooms, room);
  return guard !== null && !guard.cleared;
}

/**
 * Memoized DFS solver (<= 12 rooms, runs in <3ms).
 * Understands sealed vaults (unlocked by clearing the room directly below)
 * and necessary sacrifice traps (-N / ÷2 that unseal a room above).
 * Returns the room ID of the next optimal move from the current state,
 * or -1 if the current state is unwinnable (e.g., premature ×2 or missed sacrifice).
 */
function findOptimalHintRoom(rooms: RoomInstance[], currentPower: number): number {
  const n = rooms.length;
  let requiredEnemyMask = 0;
  let initialClearedMask = 0;
  const belowIdx: number[] = new Array<number>(n).fill(-1);
  const unlocksSealed: boolean[] = new Array<boolean>(n).fill(false);

  for (let i = 0; i < n; i++) {
    if (isEnemyKind(rooms[i].kind)) {
      requiredEnemyMask |= 1 << i;
    }
    if (rooms[i].cleared) {
      initialClearedMask |= 1 << i;
    }
    if (rooms[i].sealed) {
      for (let j = 0; j < n; j++) {
        if (
          rooms[j].towerIndex === rooms[i].towerIndex &&
          rooms[j].floorIndex === rooms[i].floorIndex - 1
        ) {
          belowIdx[i] = j;
          unlocksSealed[j] = true;
          break;
        }
      }
    }
  }

  if ((initialClearedMask & requiredEnemyMask) === requiredEnemyMask) {
    return -1;
  }

  const bestPowerSeen = new Map<number, number>();

  // Prefer intuitive winning order:
  // 1) Defeatable enemies ascending, 2) +N swords, 3) unlocking traps, 4) ×M axes ascending, 5) boss
  const orderedIndices = rooms.map((_, idx) => idx).sort((a, b) => {
    const ra = rooms[a];
    const rb = rooms[b];
    const rank = (k: RoomKind) =>
      k === 'enemy'
        ? 0
        : k === 'buff_add'
        ? 1
        : k === 'trap_div' || k === 'trap_sub'
        ? 2
        : k === 'buff_mul'
        ? 3
        : 4;
    if (rank(ra.kind) !== rank(rb.kind)) return rank(ra.kind) - rank(rb.kind);
    return ra.value - rb.value;
  });

  function dfs(mask: number, power: number): number {
    if ((mask & requiredEnemyMask) === requiredEnemyMask) {
      return -2; // Solved sentinel
    }

    const prevBest = bestPowerSeen.get(mask);
    if (prevBest !== undefined && prevBest >= power) {
      return -1;
    }
    bestPowerSeen.set(mask, power);

    for (const idx of orderedIndices) {
      if ((mask & (1 << idx)) !== 0) continue;
      if (belowIdx[idx] !== -1 && (mask & (1 << belowIdx[idx])) === 0) continue;

      const room = rooms[idx];
      if ((room.kind === 'trap_sub' || room.kind === 'trap_div') && !unlocksSealed[idx]) {
        continue;
      }

      let nextPower = power;
      if (room.kind === 'enemy' || room.kind === 'boss') {
        if (power <= room.value) continue;
        nextPower = power + room.value;
      } else if (room.kind === 'buff_add') {
        nextPower = power + room.value;
      } else if (room.kind === 'buff_mul') {
        nextPower = power * room.value;
      } else if (room.kind === 'trap_sub') {
        nextPower = power - room.value;
        if (nextPower <= 0) continue;
      } else if (room.kind === 'trap_div') {
        nextPower = Math.floor(power / room.value);
        if (nextPower <= 0) continue;
      }

      const res = dfs(mask | (1 << idx), nextPower);
      if (res !== -1) {
        return idx;
      }
    }
    return -1;
  }

  const winningIdx = dfs(initialClearedMask, currentPower);
  return winningIdx >= 0 ? rooms[winningIdx].id : -1;
}

// ---------------------------------------------------------------------------
// Custom Vector Sprite Renderers
// ---------------------------------------------------------------------------

function drawHeroKnight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  time: number,
  pose: 'idle' | 'leap' | 'clash' | 'victory' | 'ko',
  unitSkin: UnitSkinPalette
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const bob = pose === 'idle' ? Math.sin(time * 5.2) * 2.2 : pose === 'victory' ? Math.abs(Math.sin(time * 8)) * -5 : 0;
  const tilt =
    pose === 'leap'
      ? 0.16
      : pose === 'clash'
      ? Math.sin(time * 48) * 0.22
      : pose === 'ko'
      ? -0.45
      : 0;

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 18, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bob);
  ctx.rotate(tilt);

  // Flowing cape behind (universal unit skin)
  const capeWave = Math.sin(time * 6.5) * 3;
  ctx.fillStyle = unitSkin.cape;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.quadraticCurveTo(-20, 4 + capeWave, -17, 19);
  ctx.lineTo(-4, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Legs / armored boots
  ctx.fillStyle = unitSkin.dark;
  roundRectPath(ctx, -10, 10, 8, 12, 3);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 2, 10, 8, 12, 3);
  ctx.fill();
  ctx.stroke();

  // Armored chestplate
  const chestGrad = ctx.createLinearGradient(-12, -10, 12, 12);
  chestGrad.addColorStop(0, unitSkin.glow);
  chestGrad.addColorStop(0.5, unitSkin.body);
  chestGrad.addColorStop(1, unitSkin.dark);
  ctx.fillStyle = chestGrad;
  roundRectPath(ctx, -12, -8, 24, 21, 7);
  ctx.fill();
  ctx.stroke();

  // Breastplate trim highlight + accent belt
  ctx.fillStyle = unitSkin.helmetTrim;
  roundRectPath(ctx, -7, -5, 14, 9, 3);
  ctx.fill();
  ctx.fillStyle = unitSkin.accent;
  ctx.fillRect(-11, 6, 22, 4);

  // Left Shield (Royal Crest)
  ctx.save();
  ctx.translate(-14, 1);
  ctx.fillStyle = unitSkin.body;
  ctx.beginPath();
  ctx.moveTo(-7, -8);
  ctx.lineTo(7, -8);
  ctx.lineTo(7, 2);
  ctx.quadraticCurveTo(0, 11, 0, 11);
  ctx.quadraticCurveTo(0, 11, -7, 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = unitSkin.accent;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Cross emblem
  ctx.fillStyle = unitSkin.helmetTrim;
  ctx.fillRect(-1.5, -5, 3, 10);
  ctx.fillRect(-4.5, -2, 9, 3);
  ctx.restore();

  // Right Glowing Broadsword
  ctx.save();
  const swordAngle =
    pose === 'victory'
      ? -1.15
      : pose === 'clash'
      ? -0.4 + Math.sin(time * 55) * 1.15
      : -0.35 + Math.sin(time * 4) * 0.08;
  ctx.translate(13, 0);
  ctx.rotate(swordAngle);
  // Blade
  const bladeGrad = ctx.createLinearGradient(0, -28, 0, 0);
  bladeGrad.addColorStop(0, '#FFFFFF');
  bladeGrad.addColorStop(0.6, unitSkin.glow);
  bladeGrad.addColorStop(1, unitSkin.body);
  ctx.fillStyle = bladeGrad;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-3.2, -3);
  ctx.lineTo(-3.2, -23);
  ctx.lineTo(0, -30);
  ctx.lineTo(3.2, -23);
  ctx.lineTo(3.2, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Crossguard & hilt
  ctx.fillStyle = unitSkin.accent;
  roundRectPath(ctx, -7, -4, 14, 4, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#78350F';
  ctx.fillRect(-2, 0, 4, 6);
  ctx.restore();

  // Helmet Plume (universal skin accent)
  ctx.fillStyle = unitSkin.accent;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, -25);
  ctx.quadraticCurveTo(-13, -37, 2, -34);
  ctx.quadraticCurveTo(10, -32, 6, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Knight Helmet
  const helmGrad = ctx.createRadialGradient(-4, -20, 2, 0, -16, 15);
  helmGrad.addColorStop(0, unitSkin.helmetTrim);
  helmGrad.addColorStop(0.55, unitSkin.body);
  helmGrad.addColorStop(1, unitSkin.dark);
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(0, -16, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet crown trim band
  ctx.strokeStyle = unitSkin.helmetTrim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -16, 11.2, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Visor slit
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -8.5, -18.5, 17, 6.5, 3);
  ctx.fill();
  // Glowing hero eyes
  if (pose === 'ko') {
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -17);
    ctx.lineTo(-2, -13.5);
    ctx.moveTo(-2, -17);
    ctx.lineTo(-6, -13.5);
    ctx.moveTo(2, -17);
    ctx.lineTo(6, -13.5);
    ctx.moveTo(6, -17);
    ctx.lineTo(2, -13.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = unitSkin.glow;
    ctx.beginPath();
    ctx.arc(-4, -15.3, 2.2, 0, Math.PI * 2);
    ctx.arc(4, -15.3, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spinning comic stars during KO
  if (pose === 'ko') {
    for (let i = 0; i < 3; i++) {
      const a = time * 8 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 16;
      const sy = -30 + Math.sin(a) * 5;
      drawStar(ctx, sx, sy, 4.5, '#FDE047', '#B45309');
    }
  }

  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const ang = (Math.PI * i) / 5 - Math.PI / 2;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  tier: EnemyTier,
  time: number,
  hitFlash = 0
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const bob = Math.sin(time * 4.5 + x * 0.05) * 2;

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 19, tier === 'dragon' ? 22 : 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bob);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.1;

  if (tier === 'goblin') {
    // Pointy ears
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.lineTo(-20, -18);
    ctx.lineTo(-9, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -12);
    ctx.lineTo(20, -18);
    ctx.lineTo(9, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Body
    ctx.fillStyle = '#78350F';
    roundRectPath(ctx, -10, -3, 20, 19, 6);
    ctx.fill();
    ctx.stroke();

    // Head
    const gGrad = ctx.createRadialGradient(-3, -14, 2, 0, -10, 13);
    gGrad.addColorStop(0, '#86EFAC');
    gGrad.addColorStop(1, '#16A34A');
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.arc(0, -10, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Angry yellow eyes + grin
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-4, -11, 2.7, 0, Math.PI * 2);
    ctx.arc(4, -11, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(-4, -11, 1.2, 0, Math.PI * 2);
    ctx.arc(4, -11, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Spiked club
    ctx.fillStyle = '#92400E';
    ctx.save();
    ctx.translate(-14, 2);
    ctx.rotate(-0.4);
    roundRectPath(ctx, -3, -15, 6, 17, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (tier === 'orc') {
    // Bulky Red Orc
    const oGrad = ctx.createLinearGradient(-15, -14, 15, 16);
    oGrad.addColorStop(0, '#F87171');
    oGrad.addColorStop(1, '#B91C1C');
    ctx.fillStyle = oGrad;
    roundRectPath(ctx, -14, -5, 28, 22, 8);
    ctx.fill();
    ctx.stroke();

    // Leather harness
    ctx.fillStyle = '#451A03';
    ctx.fillRect(-13, 3, 26, 5);
    ctx.fillStyle = '#D4D4D8';
    ctx.fillRect(-4, 2, 8, 7);

    // Head
    ctx.fillStyle = oGrad;
    ctx.beginPath();
    ctx.arc(0, -12, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Iron horned helm
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.arc(0, -14, 12, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(-11, -15);
    ctx.lineTo(-18, -24);
    ctx.lineTo(-7, -19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(11, -15);
    ctx.lineTo(18, -24);
    ctx.lineTo(7, -19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing eyes + tusks
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-6, -12, 4, 3);
    ctx.fillRect(2, -12, 4, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(-4, -9);
    ctx.lineTo(-2, -4);
    ctx.moveTo(2, -4);
    ctx.lineTo(4, -9);
    ctx.lineTo(6, -4);
    ctx.fill();
  } else if (tier === 'knight') {
    // Purple Dark Knight
    const dGrad = ctx.createLinearGradient(-14, -18, 14, 18);
    dGrad.addColorStop(0, '#7E22CE');
    dGrad.addColorStop(1, '#3B0764');
    ctx.fillStyle = dGrad;
    roundRectPath(ctx, -13, -6, 26, 23, 7);
    ctx.fill();
    ctx.stroke();

    // Spiky shoulder pauldrons
    ctx.fillStyle = '#581C87';
    ctx.beginPath();
    ctx.arc(-13, -3, 6.5, 0, Math.PI * 2);
    ctx.arc(13, -3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dark Runeblade
    ctx.save();
    ctx.translate(-16, 4);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#C084FC';
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(-3, -22);
    ctx.lineTo(0, -28);
    ctx.lineTo(3, -22);
    ctx.lineTo(3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Horned dark helmet
    ctx.fillStyle = '#4C1D95';
    ctx.beginPath();
    ctx.arc(0, -14, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Horns
    ctx.fillStyle = '#E9D5FF';
    ctx.beginPath();
    ctx.moveTo(-10, -18);
    ctx.lineTo(-17, -28);
    ctx.lineTo(-5, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -18);
    ctx.lineTo(17, -28);
    ctx.lineTo(5, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing magenta visor eyes
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, -8, -16, 16, 5.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(-3.5, -13.3, 2.1, 0, Math.PI * 2);
    ctx.arc(3.5, -13.3, 2.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // CROWNED DRAGON BOSS!
    const wingFlap = Math.sin(time * 7) * 5;
    // Dragon Wings
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-28, -22 + wingFlap);
    ctx.lineTo(-24, 4 + wingFlap * 0.5);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(28, -22 + wingFlap);
    ctx.lineTo(24, 4 + wingFlap * 0.5);
    ctx.lineTo(10, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armored Crimson Body + Golden Belly
    const bGrad = ctx.createLinearGradient(0, -16, 0, 18);
    bGrad.addColorStop(0, '#EF4444');
    bGrad.addColorStop(1, '#7F1D1D');
    ctx.fillStyle = bGrad;
    roundRectPath(ctx, -14, -6, 28, 24, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDE047';
    roundRectPath(ctx, -7, -1, 14, 15, 5);
    ctx.fill();

    // Dragon Head
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(0, -13, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fiery Boss Eyes
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(-8, -16);
    ctx.lineTo(-2, -13);
    ctx.lineTo(-7, -11);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -16);
    ctx.lineTo(2, -13);
    ctx.lineTo(7, -11);
    ctx.closePath();
    ctx.fill();

    // Golden Royal Boss Crown!
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-10, -23);
    ctx.lineTo(-12, -34);
    ctx.lineTo(-5, -28);
    ctx.lineTo(0, -37);
    ctx.lineTo(5, -28);
    ctx.lineTo(12, -34);
    ctx.lineTo(10, -23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ruby jewel in crown
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, -26.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hit white flash overlay
  if (hitFlash > 0.05) {
    ctx.globalAlpha = Math.min(0.75, hitFlash);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, -2, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawItemSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  kind: 'buff_add' | 'buff_mul' | 'trap_sub' | 'trap_div',
  time: number
) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 5 + x * 0.07) * 2.8);
  ctx.scale(scale, scale);

  if (kind === 'buff_add') {
    // Glowing Cyan-Gold Sword
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(0.55);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    const grad = ctx.createLinearGradient(-5, -22, 5, 8);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.5, '#38BDF8');
    grad.addColorStop(1, '#0284C7');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-4.5, 6);
    ctx.lineTo(-4.5, -15);
    ctx.lineTo(0, -24);
    ctx.lineTo(4.5, -15);
    ctx.lineTo(4.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold crossguard & pommel
    ctx.fillStyle = '#FACC15';
    roundRectPath(ctx, -11, 5, 22, 5, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#92400E';
    ctx.fillRect(-3, 10, 6, 8);
    ctx.strokeRect(-3, 10, 6, 8);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 19, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'buff_mul') {
    // Enchanted Golden Multiplier Battle Axe
    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 24);
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.6)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(-0.35 + Math.sin(time * 4) * 0.08);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    // Handle
    ctx.fillStyle = '#92400E';
    roundRectPath(ctx, -3, -20, 6, 40, 2.5);
    ctx.fill();
    ctx.stroke();

    // Double golden crescent blades
    const axeGrad = ctx.createLinearGradient(-18, -16, 18, 4);
    axeGrad.addColorStop(0, '#FEF08A');
    axeGrad.addColorStop(0.5, '#F59E0B');
    axeGrad.addColorStop(1, '#D97706');
    ctx.fillStyle = axeGrad;
    // Left blade
    ctx.beginPath();
    ctx.moveTo(-3, -12);
    ctx.quadraticCurveTo(-18, -20, -18, -5);
    ctx.quadraticCurveTo(-18, 8, -3, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right blade
    ctx.beginPath();
    ctx.moveTo(3, -12);
    ctx.quadraticCurveTo(18, -20, 18, -5);
    ctx.quadraticCurveTo(18, 8, 3, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Center emerald gem
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(0, -5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Purple/Red Cursed Skull Trap (-N or ÷2)
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(0, 'rgba(192, 38, 211, 0.55)');
    glow.addColorStop(1, 'rgba(192, 38, 211, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    const sGrad = ctx.createRadialGradient(-3, -6, 2, 0, -2, 16);
    sGrad.addColorStop(0, '#F5D0FE');
    sGrad.addColorStop(0.7, '#C084FC');
    sGrad.addColorStop(1, '#7E22CE');
    ctx.fillStyle = sGrad;
    // Cranium
    ctx.beginPath();
    ctx.arc(0, -4, 13.5, Math.PI * 0.85, Math.PI * 2.15);
    ctx.lineTo(9, 13);
    ctx.lineTo(-9, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing red eyes
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(-5, -4, 3.6, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(5, -4, 3.6, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(-5, -4, 1.8, 0, Math.PI * 2);
    ctx.arc(5, -4, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Teeth lines
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-4, 7);
    ctx.lineTo(-4, 13);
    ctx.moveTo(0, 7);
    ctx.lineTo(0, 13);
    ctx.moveTo(4, 7);
    ctx.lineTo(4, 13);
    ctx.stroke();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function TowerMath({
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
  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const callbacksRef = useRef({ onHudChange, onWin, onLose, onConsumeItem });
  callbacksRef.current = { onHudChange, onWin, onLose, onConsumeItem };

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
    const rewardMult = difficultyRewardMult(difficulty);
    const isHard = difficulty === 'hard';
    const isNightmare = difficulty === 'nightmare';
    const isInsane = difficulty === 'insane' || isNightmare;

    // Build room instances
    const rooms: RoomInstance[] = [];
    let nextId = 0;
    let totalEnemies = 0;
    let maxRoomsInAnyTower = 0;

    levelDef.towers.forEach((towerRooms, tIdx) => {
      maxRoomsInAnyTower = Math.max(maxRoomsInAnyTower, towerRooms.length);
      towerRooms.forEach((bp, fIdx) => {
        if (isEnemyKind(bp.kind)) totalEnemies++;
        rooms.push({
          id: nextId++,
          towerIndex: tIdx,
          floorIndex: fIdx,
          kind: bp.kind,
          value: bp.value,
          tier: bp.tier ?? (bp.kind === 'boss' ? 'dragon' : 'goblin'),
          sealed: Boolean(bp.sealed),
          cleared: false,
          collapse: 1,
          hitFlash: 0,
          lockShake: 0,
          x: 0,
          y: 0,
          w: 100,
          h: 88,
        });
      });
    });

    // Compute tower horizontal layout (guaranteed non-overlapping across 1, 2, or 3 towers)
    const towerCount = levelDef.towers.length;
    let playerTowerX = 14;
    let playerTowerW = 90;
    const enemyTowers: TowerLayout[] = [];

    if (towerCount === 1) {
      playerTowerX = 32;
      playerTowerW = 114;
      enemyTowers.push({ x: 212, w: 162, isBossTower: true });
    } else if (towerCount === 2) {
      playerTowerX = 16;
      playerTowerW = 96;
      enemyTowers.push({ x: 138, w: 124, isBossTower: false });
      enemyTowers.push({ x: 278, w: 124, isBossTower: true });
    } else {
      playerTowerX = 10;
      playerTowerW = 84;
      enemyTowers.push({ x: 108, w: 94, isBossTower: false });
      enemyTowers.push({ x: 210, w: 94, isBossTower: false });
      enemyTowers.push({ x: 312, w: 94, isBossTower: true });
    }

    const baseRoomH = maxRoomsInAnyTower <= 3 ? 98 : maxRoomsInAnyTower === 4 ? 88 : 76;
    const playerRoomH = 108;

    const getActiveUnitSkin = (): UnitSkinPalette => loadoutRef.current?.unitSkin ?? getUnitSkin();
    const getActiveTrailSkin = (): TrailSkinPalette => loadoutRef.current?.trailSkin ?? getTrailSkin();
    const getCrystalsLeft = (): number => loadoutRef.current?.consumables['tm-hint-crystal'] ?? 0;

    // Mutable simulation state
    let phase: GamePhase = 'playing';
    const blessedLvl = loadoutRef.current?.upgrades['tm-start-power'] ?? 0;
    const blessedBonus = blessedLvl * 2;
    let heroPower = levelDef.startPower + blessedBonus;
    let score = 0;
    let coinsEarned = 0;
    let blitzChain = 0;
    let lastKillAt = -10;
    let usedUndoOrHint = false;
    let combo = 0;
    let conqueredCount = 0;
    let visualConquered = 0; // Smoothly lerps toward conqueredCount
    let powerPop = blessedBonus > 0 ? 0.8 : 0; // 0..1 bounce animation on hero badge
    let time = 0;
    let reportedOutcome = false;

    let action: ActionState = { type: 'idle' };
    const history: HistorySnapshot[] = [];
    const fx = new EffectsManager();
    const flyingEnemies: FlyingEnemy[] = [];
    const slashArcs: SlashArc[] = [];
    let leapTrailTimer = 0;
    let trailColorIdx = 0;

    // Hint & difficulty state
    let hintRoomId: number | null = null;
    let hintFromCrystal = false;
    let hintUndoPulse = 0;
    let hintTimer = 0;
    let hintsRemaining = isInsane ? 0 : isHard ? 1 : Number.POSITIVE_INFINITY;

    // 1-slot Snappy Input Buffer (queued next room during mid-attack!)
    let queuedRoomId: number | null = null;

    // Sealed vault guard highlight feedback
    let lockGuardHintId: number | null = null;
    let lockGuardHintTimer = 0;

    // Insane / Nightmare Mode Move Timer Pressure Bar (per-move countdown, resets on clear!)
    const baseLimit = clampedLevel <= 4 ? 9.0 : clampedLevel <= 8 ? 10.5 : 12.0;
    const moveTimeLimit = isNightmare ? Math.max(6.2, baseLimit - 2.8) : baseLimit;
    const initialMoveTime = moveTimeLimit + (isNightmare ? 2.0 : 3.0); // Opening scan grace
    let moveTimer = initialMoveTime;
    let maxMoveBarTime = initialMoveTime;
    let lastTimerWarnSec = 4;

    // Drag / tap interaction state
    let dragging = false;
    let dragPointerId: number | null = null;
    let dragX = 0;
    let dragY = 0;
    let hoveredRoomId: number | null = null;
    let pressedRoomId: number | null = null;
    let hasMovedOnce = false;

    // HUD throttling
    let lastHudSentAt = -1;
    let lastHudKey = '';

    function getDefeatedEnemiesCount(): number {
      let c = 0;
      for (const r of rooms) {
        if (r.cleared && isEnemyKind(r.kind)) c++;
      }
      return c;
    }

    function pushHud(force = false) {
      const defeated = getDefeatedEnemiesCount();
      const progress = totalEnemies > 0 ? defeated / totalEnemies : 1;
      const key = `${phase}|${heroPower}|${score}|${coinsEarned}|${defeated}`;
      if (!force && key === lastHudKey && time - lastHudSentAt < 0.1) return;
      lastHudKey = key;
      lastHudSentAt = time;

      const diffTag = isInsane ? ' 🔥2×' : isHard ? ' ⚡1.5×' : '';
      const hud: GameHudState = {
        phase,
        level: clampedLevel,
        maxLevel: MAX_LEVEL,
        score,
        coinsEarned,
        headline: levelDef.name,
        progress,
        badge: `⚔ ${heroPower}${diffTag}`,
        message: hasMovedOnce
          ? undefined
          : isInsane
          ? 'INSANE: Beat the move clock! 2× Coins!'
          : 'Drag hero or tap a room!',
      };
      callbacksRef.current.onHudChange(hud);
    }

    function getPlayerRoomRect(): { x: number; y: number; w: number; h: number } {
      const tierRise = Math.min(visualConquered, 7) * 18;
      const bottomY = GROUND_Y - 14 - tierRise;
      return {
        x: playerTowerX,
        y: bottomY - playerRoomH,
        w: playerTowerW,
        h: playerRoomH,
      };
    }

    function getHeroHomePos(): { x: number; y: number } {
      const pr = getPlayerRoomRect();
      return {
        x: pr.x + pr.w * 0.5,
        y: pr.y + pr.h - 26,
      };
    }

    function updateRoomRects() {
      for (let t = 0; t < enemyTowers.length; t++) {
        const tl = enemyTowers[t];
        let cursorY = GROUND_Y - 14;
        for (const r of rooms) {
          if (r.towerIndex !== t) continue;
          const h = baseRoomH * r.collapse;
          r.x = tl.x;
          r.w = tl.w;
          r.h = h;
          r.y = cursorY - h;
          cursorY = r.y;
        }
      }
    }

    function findRoomAtPoint(px: number, py: number): RoomInstance | null {
      for (const r of rooms) {
        if (r.cleared || r.collapse < 0.5) continue;
        if (px >= r.x - 4 && px <= r.x + r.w + 4 && py >= r.y - 4 && py <= r.y + r.h + 4) {
          return r;
        }
      }
      return null;
    }

    function pointInRect(px: number, py: number, rect: ButtonRect): boolean {
      return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
    }

    function formatBadge(room: RoomInstance): string {
      if (room.kind === 'buff_add') return `+${room.value}`;
      if (room.kind === 'buff_mul') return `×${room.value}`;
      if (room.kind === 'trap_sub') return `-${room.value}`;
      if (room.kind === 'trap_div') return `÷${room.value}`;
      return `${room.value}`;
    }

    function triggerLockedRoomFeedback(room: RoomInstance) {
      room.lockShake = 1.0;
      const guard = getGuardRoom(rooms, room);
      if (guard && !guard.cleared) {
        lockGuardHintId = guard.id;
        lockGuardHintTimer = 1.25;
        fx.ring(guard.x + guard.w * 0.5, guard.y + guard.h * 0.5, '#F472B6', 14);
      }
      audio.playGateNegative();
      fx.popup(room.x + room.w * 0.5, room.y + room.h * 0.44, 'CLEAR BELOW!', '#F472B6', 0.9);
    }

    function celebrateSealBrokenIfAny(clearedRoom: RoomInstance) {
      for (const above of rooms) {
        if (
          above.sealed &&
          !above.cleared &&
          above.towerIndex === clearedRoom.towerIndex &&
          above.floorIndex === clearedRoom.floorIndex + 1
        ) {
          const ax = above.x + above.w * 0.5;
          const ay = above.y + above.h * 0.5;
          fx.burst(ax, ay, '#38BDF8', 22, 220, 4.5);
          fx.ring(ax, ay, '#FACC15', 22);
          fx.popup(ax, above.y + 18, '🔓 UNLOCKED!', '#38BDF8', 1.02);
          audio.playUpgrade();
          break;
        }
      }
    }

    function resetInsaneMoveTimer() {
      if (!isInsane) return;
      moveTimer = moveTimeLimit;
      maxMoveBarTime = moveTimeLimit;
      lastTimerWarnSec = 4;
    }

    function startAttack(room: RoomInstance, fromPos?: { x: number; y: number }) {
      if (phase !== 'playing' || room.cleared) return;
      if (!fromPos && action.type !== 'idle') return;
      if (isRoomSealed(rooms, room)) {
        triggerLockedRoomFeedback(room);
        return;
      }

      hasMovedOnce = true;
      hintRoomId = null;
      hintFromCrystal = false;
      hintTimer = 0;
      hintUndoPulse = 0;
      lockGuardHintId = null;
      lockGuardHintTimer = 0;

      // Save snapshot for UNDO
      history.push({
        heroPower,
        clearedIds: rooms.filter((r) => r.cleared).map((r) => r.id),
        score,
        coins: coinsEarned,
        combo,
        conqueredCount,
      });

      const origin = fromPos ?? getHeroHomePos();
      audio.playPinPull();
      action = {
        type: 'leaping',
        targetRoomId: room.id,
        startX: origin.x,
        startY: origin.y,
        targetX: room.x + room.w * (isEnemyKind(room.kind) ? 0.34 : 0.5),
        targetY: room.y + room.h - 24,
        t: 0,
        duration: fromPos ? 0.18 : 0.21,
      };
      pushHud(true);
    }

    function tryLaunchQueuedOrReturn(returnStartX: number, returnStartY: number, returnDur: number) {
      if (queuedRoomId !== null && phase === 'playing') {
        const nextRoom = rooms.find((r) => r.id === queuedRoomId);
        queuedRoomId = null;
        if (nextRoom && !nextRoom.cleared && !isRoomSealed(rooms, nextRoom)) {
          startAttack(nextRoom, { x: returnStartX, y: returnStartY });
          return;
        }
      }
      action = {
        type: 'returning',
        startX: returnStartX,
        startY: returnStartY,
        t: 0,
        duration: returnDur,
      };
      pushHud(true);
    }

    function tryBufferRoom(room: RoomInstance) {
      if (phase !== 'playing' || room.cleared) return;
      if (
        (action.type === 'leaping' || action.type === 'clashing') &&
        action.targetRoomId === room.id
      ) {
        return;
      }

      // Toggle off if tapping the already queued room
      if (queuedRoomId === room.id) {
        queuedRoomId = null;
        audio.playPop(false);
        return;
      }

      // Allow queuing a sealed room ONLY if its direct guard is the room currently being attacked!
      if (isRoomSealed(rooms, room)) {
        const guard = getGuardRoom(rooms, room);
        const guardBeingAttacked =
          guard !== null &&
          (action.type === 'leaping' || action.type === 'clashing') &&
          action.targetRoomId === guard.id;
        if (!guardBeingAttacked) {
          triggerLockedRoomFeedback(room);
          return;
        }
      }

      queuedRoomId = room.id;
      audio.playPop(true);
      fx.ring(room.x + room.w * 0.5, room.y + room.h * 0.5, '#22D3EE', 15);
    }

    function handleUndo() {
      if (phase !== 'playing') return;
      // Clear any buffered next move immediately
      if (action.type !== 'idle') {
        if (queuedRoomId !== null) {
          queuedRoomId = null;
          audio.playPop(false);
          fx.popup(UNDO_BTN.x + UNDO_BTN.w * 0.5, UNDO_BTN.y - 16, 'QUEUE CLEARED', '#22D3EE', 0.85);
        }
        return;
      }
      queuedRoomId = null;
      if (history.length === 0) return;

      usedUndoOrHint = true;
      blitzChain = 0;
      const snap = history.pop()!;
      heroPower = snap.heroPower;
      score = snap.score;
      coinsEarned = snap.coins;
      combo = snap.combo;
      conqueredCount = snap.conqueredCount;
      const clearedSet = new Set(snap.clearedIds);
      for (const r of rooms) {
        const wasCleared = clearedSet.has(r.id);
        r.cleared = wasCleared;
        r.collapse = wasCleared ? 0 : 1;
        r.hitFlash = 0;
        r.lockShake = 0;
      }
      hintRoomId = null;
      hintFromCrystal = false;
      hintTimer = 0;
      hintUndoPulse = 0;
      lockGuardHintId = null;
      lockGuardHintTimer = 0;
      powerPop = 0.7;
      audio.playPinPull();
      const home = getHeroHomePos();
      fx.popup(home.x, home.y - 45, 'UNDO!', '#38BDF8', 0.95);
      pushHud(true);
    }

    function handleHint() {
      if (phase !== 'playing' || action.type !== 'idle') return;
      const crystalsLeft = getCrystalsLeft();
      const needsCrystal = isInsane || (isHard && hintsRemaining <= 0);

      if (needsCrystal) {
        if (crystalsLeft <= 0) {
          audio.playGateNegative();
          fx.popup(
            HINT_BTN.x + HINT_BTN.w * 0.5,
            HINT_BTN.y - 16,
            isInsane ? 'NO HINTS (INSANE)' : '0 HINTS LEFT!',
            isInsane ? '#FB7185' : '#F59E0B',
            0.9
          );
          return;
        }

        // Don't double-spend a crystal if the optimal hint is already glowing on screen
        if (hintRoomId === null && hintUndoPulse <= 0) {
          callbacksRef.current.onConsumeItem?.('tm-hint-crystal');
        }

        const bestId = findOptimalHintRoom(rooms, heroPower);
        audio.playUpgrade();
        fx.burst(HINT_BTN.x + HINT_BTN.w * 0.5, HINT_BTN.y + HINT_BTN.h * 0.5, '#C084FC', 14, 150, 4);
        fx.burst(HINT_BTN.x + HINT_BTN.w * 0.5, HINT_BTN.y + HINT_BTN.h * 0.5, '#F0ABFC', 8, 110, 3);

        if (bestId !== -1) {
          hintRoomId = bestId;
          hintFromCrystal = true;
          hintTimer = 4.2;
          hintUndoPulse = 0;
          const target = rooms.find((r) => r.id === bestId);
          if (target) {
            const tx = target.x + target.w * 0.5;
            const ty = target.y + target.h * 0.5;
            fx.ring(tx, ty, '#C084FC', 18);
            fx.burst(tx, ty, '#A855F7', 16, 175, 4);
            fx.burst(tx, ty, '#E9D5FF', 10, 125, 3);
            fx.popup(tx, target.y - 12, '🔮 ORACLE!', '#E9D5FF', 0.95);
          }
        } else {
          hintRoomId = null;
          hintFromCrystal = false;
          hintTimer = 0;
          hintUndoPulse = 3.2;
          fx.burst(UNDO_BTN.x + UNDO_BTN.w * 0.5, UNDO_BTN.y + UNDO_BTN.h * 0.5, '#C084FC', 14, 150, 4);
          fx.popup(UNDO_BTN.x + UNDO_BTN.w * 0.5, UNDO_BTN.y - 16, '🔮 Tap UNDO!', '#E9D5FF', 1.0);
        }
        return;
      }

      const bestId = findOptimalHintRoom(rooms, heroPower);
      if (isHard && hintRoomId === null && hintUndoPulse <= 0) {
        hintsRemaining = Math.max(0, hintsRemaining - 1);
      }

      audio.playCoin();
      if (bestId !== -1) {
        hintRoomId = bestId;
        hintFromCrystal = false;
        hintTimer = 3.8;
        hintUndoPulse = 0;
        const target = rooms.find((r) => r.id === bestId);
        if (target) {
          fx.ring(target.x + target.w * 0.5, target.y + target.h * 0.5, '#FACC15', 16);
        }
      } else {
        hintRoomId = null;
        hintFromCrystal = false;
        hintTimer = 0;
        hintUndoPulse = 3.2;
        fx.popup(UNDO_BTN.x + UNDO_BTN.w * 0.5, UNDO_BTN.y - 16, 'Tap UNDO!', '#FACC15', 1.0);
      }
    }

    function resolveClashOutcome(room: RoomInstance) {
      const cx = room.x + room.w * 0.5;
      const cy = room.y + room.h * 0.52;

      if (room.kind === 'enemy' || room.kind === 'boss') {
        if (heroPower > room.value) {
          // HERO WINS!
          const gain = room.value;
          heroPower += gain;
          powerPop = 1.0;
          combo += 1;
          conqueredCount += 1;
          room.cleared = true;
          resetInsaneMoveTimer();

          const baseCoins = room.kind === 'boss' ? 25 + clampedLevel * 5 : 4 + combo * 2;
          const bonusCoins = Math.round(baseCoins * rewardMult);
          coinsEarned += bonusCoins;
          score += Math.round((gain * 10 + combo * 50 + (room.kind === 'boss' ? 500 : 0)) * rewardMult);

          // Blast enemy off screen!
          flyingEnemies.push({
            x: room.x + room.w * 0.62,
            y: room.y + room.h - 24,
            vx: 240 + Math.random() * 110,
            vy: -320 - Math.random() * 90,
            rot: 0,
            vrot: 11,
            tier: room.tier,
            scale: Math.min(1, room.w / 106),
            life: 0.65,
            maxLife: 0.65,
          });

          const trailSkin = getActiveTrailSkin();
          const burstTotal = room.kind === 'boss' ? 28 : 18;
          const perColor = Math.max(3, Math.ceil(burstTotal / Math.max(1, trailSkin.colors.length)));
          for (const col of trailSkin.colors) {
            fx.burst(cx, cy, col, perColor, room.kind === 'boss' ? 240 : 210, room.kind === 'boss' ? 5 : 4.2);
          }
          fx.ring(cx, cy, trailSkin.primary, 18);
          fx.addShake(room.kind === 'boss' ? 12 : 7);
          fx.popup(cx, cy - 18, `+${gain}`, '#4ADE80', room.kind === 'boss' ? 1.35 : 1.15);
          fx.popup(cx + 22, cy + 8, `+${bonusCoins}🪙`, '#FDE047', 0.85);

          // Speed Blitz Chain!
          const nowSec = performance.now() / 1000;
          if (nowSec - lastKillAt <= 3.4) {
            blitzChain = Math.min(6, blitzChain + 1);
          } else {
            blitzChain = 1;
          }
          lastKillAt = nowSec;
          if (blitzChain >= 2) {
            const chainBonus = blitzChain * 80;
            score += chainBonus;
            audio.playChainCombo(blitzChain);
            fx.popup(cx, cy - 42, `⚡ BLITZ ×${blitzChain}! +${chainBonus}`, '#FACC15', 1.05);
          }

          audio.playGatePositive();
          if (room.kind === 'boss') {
            audio.playExplosion();
          }

          celebrateSealBrokenIfAny(room);

          // Check Victory: ALL enemies & boss defeated!
          const remainingEnemies = rooms.filter((r) => !r.cleared && isEnemyKind(r.kind)).length;
          if (remainingEnemies === 0) {
            phase = 'won';
            queuedRoomId = null;
            if (!usedUndoOrHint) {
              coinsEarned = Math.round(coinsEarned * 1.5);
              score += 600;
              audio.playJackpot();
              fx.popup(GAME_W * 0.5, 165, '🧠 IQ 200 FLAWLESS! +50% 🪙', '#FDE047', 1.24);
            } else {
              audio.playWin();
            }
            action = { type: 'victory', t: 0, fireworkTimer: 0 };
            fx.confetti(GAME_W * 0.5, 220, 46);
            fx.confetti(cx, cy, 30);
            pushHud(true);
            return;
          }

          tryLaunchQueuedOrReturn(room.x + room.w * 0.34, room.y + room.h - 24, 0.2);
        } else {
          // HERO LOSES!
          phase = 'lost';
          queuedRoomId = null;
          fx.burst(cx, cy, '#EF4444', 22, 210, 5);
          fx.ring(cx, cy, '#EF4444', 20);
          fx.addShake(15);
          fx.popup(cx, cy - 18, 'KO!', '#EF4444', 1.4);
          audio.playLose();
          action = {
            type: 'ko',
            targetRoomId: room.id,
            reason: `Need higher power than ${room.value}!`,
            t: 0,
            duration: 0.55,
            heroX: room.x + room.w * 0.28,
            heroY: room.y + room.h - 24,
          };
          pushHud(true);
        }
      } else if (room.kind === 'buff_add' || room.kind === 'buff_mul') {
        // BUFF ROOM!
        if (room.kind === 'buff_add') {
          heroPower += room.value;
          fx.popup(cx, cy - 14, `+${room.value}`, '#38BDF8', 1.2);
        } else {
          heroPower *= room.value;
          fx.popup(cx, cy - 14, `×${room.value}!`, '#FACC15', 1.35);
        }
        powerPop = 1.0;
        room.cleared = true;
        conqueredCount += 1;
        resetInsaneMoveTimer();

        const buffCoins = Math.round(5 * rewardMult);
        coinsEarned += buffCoins;
        score += Math.round(120 * rewardMult);
        fx.burst(cx, cy, '#FACC15', 18, 200, 4.5);
        fx.ring(cx, cy, '#38BDF8', 18);
        audio.playCoin();
        audio.playGatePositive();
        celebrateSealBrokenIfAny(room);
        tryLaunchQueuedOrReturn(room.x + room.w * 0.5, room.y + room.h - 24, 0.18);
      } else {
        // CURSE / TRAP ROOM!
        const nextPower =
          room.kind === 'trap_sub'
            ? heroPower - room.value
            : Math.floor(heroPower / room.value);
        const label = room.kind === 'trap_sub' ? `-${room.value}` : `÷${room.value}`;
        fx.burst(cx, cy, '#C026D3', 18, 190, 4.5);
        fx.ring(cx, cy, '#EF4444', 18);
        fx.addShake(11);
        fx.popup(cx, cy - 16, label, '#FB7185', 1.25);
        audio.playGateNegative();

        if (nextPower <= 0) {
          heroPower = 0;
          phase = 'lost';
          queuedRoomId = null;
          audio.playLose();
          action = {
            type: 'ko',
            targetRoomId: room.id,
            reason: 'Cursed trap drained all your power!',
            t: 0,
            duration: 0.55,
            heroX: room.x + room.w * 0.5,
            heroY: room.y + room.h - 24,
          };
          pushHud(true);
        } else {
          heroPower = nextPower;
          powerPop = 0.85;
          room.cleared = true;
          combo = 0;
          resetInsaneMoveTimer();
          celebrateSealBrokenIfAny(room);
          tryLaunchQueuedOrReturn(room.x + room.w * 0.5, room.y + room.h - 24, 0.2);
        }
      }
    }

    // -----------------------------------------------------------------------
    // Pointer & Keyboard Handlers
    // -----------------------------------------------------------------------

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      // Check on-canvas buttons first
      if (pointInRect(pt.x, pt.y, UNDO_BTN)) {
        handleUndo();
        return;
      }
      if (pointInRect(pt.x, pt.y, HINT_BTN)) {
        handleHint();
        return;
      }

      if (phase !== 'playing') return;

      // Snappy 1-slot Input Buffering during leap / clash / return!
      if (action.type === 'leaping' || action.type === 'clashing' || action.type === 'returning') {
        const tappedRoom = findRoomAtPoint(pt.x, pt.y);
        if (tappedRoom) {
          tryBufferRoom(tappedRoom);
        }
        return;
      }

      if (action.type !== 'idle') return;

      // Check if touching Hero's Blue Castle room -> initiate drag!
      const pr = getPlayerRoomRect();
      const nearHero =
        pt.x >= pr.x - 16 &&
        pt.x <= pr.x + pr.w + 16 &&
        pt.y >= pr.y - 26 &&
        pt.y <= pr.y + pr.h + 16;

      if (nearHero) {
        dragging = true;
        dragPointerId = e.pointerId;
        dragX = pt.x;
        dragY = pt.y;
        hoveredRoomId = null;
        pressedRoomId = null;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if synthetic event
        }
        audio.playPop(false);
        return;
      }

      // Otherwise check if tapping an occupied enemy/item room directly
      const tappedRoom = findRoomAtPoint(pt.x, pt.y);
      if (tappedRoom) {
        pressedRoomId = tappedRoom.id;
        hoveredRoomId = tappedRoom.id;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      if (dragging && e.pointerId === dragPointerId) {
        dragX = pt.x;
        dragY = pt.y;
        const hit = findRoomAtPoint(pt.x, pt.y);
        hoveredRoomId = hit ? hit.id : null;
        return;
      }

      if (phase === 'playing' && action.type === 'idle') {
        const hit = findRoomAtPoint(pt.x, pt.y);
        hoveredRoomId = hit ? hit.id : null;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      if (dragging && e.pointerId === dragPointerId) {
        dragging = false;
        dragPointerId = null;
        const dropRoom = findRoomAtPoint(pt.x, pt.y);
        hoveredRoomId = null;
        if (dropRoom) {
          startAttack(dropRoom);
        } else {
          audio.playPop(false);
        }
        return;
      }

      if (pressedRoomId !== null) {
        const releaseRoom = findRoomAtPoint(pt.x, pt.y);
        const targetId = pressedRoomId;
        pressedRoomId = null;
        hoveredRoomId = null;
        if (releaseRoom && releaseRoom.id === targetId) {
          startAttack(releaseRoom);
        }
      }
    };

    const onPointerCancel = () => {
      dragging = false;
      dragPointerId = null;
      pressedRoomId = null;
      hoveredRoomId = null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
        handleUndo();
      } else if (e.key === 'h' || e.key === 'H') {
        handleHint();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('keydown', onKeyDown);

    // -----------------------------------------------------------------------
    // Update Loop
    // -----------------------------------------------------------------------

    function update(dt: number) {
      time += dt;
      fx.update(dt);

      // Smoothly animate Blue Castle growth
      visualConquered += (conqueredCount - visualConquered) * Math.min(1, dt * 8);

      // Decay hero power bounce
      if (powerPop > 0) {
        powerPop = Math.max(0, powerPop - dt * 3.4);
      }

      // Hint & lock-guard timers
      if (hintTimer > 0) {
        hintTimer = Math.max(0, hintTimer - dt);
        if (hintTimer === 0) {
          hintRoomId = null;
          hintFromCrystal = false;
        }
      }
      if (hintUndoPulse > 0) {
        hintUndoPulse = Math.max(0, hintUndoPulse - dt);
      }
      if (lockGuardHintTimer > 0) {
        lockGuardHintTimer = Math.max(0, lockGuardHintTimer - dt);
        if (lockGuardHintTimer === 0) lockGuardHintId = null;
      }

      // Insane Mode Move Timer Pressure Bar (ticks while idle and thinking!)
      if (isInsane && phase === 'playing' && action.type === 'idle') {
        moveTimer = Math.max(0, moveTimer - dt);
        const ceilSec = Math.ceil(moveTimer);
        if (moveTimer > 0 && ceilSec <= 3 && ceilSec < lastTimerWarnSec) {
          lastTimerWarnSec = ceilSec;
          audio.playPop(false);
        }
        if (moveTimer <= 0) {
          phase = 'lost';
          queuedRoomId = null;
          dragging = false;
          dragPointerId = null;
          const home = getHeroHomePos();
          fx.addShake(15);
          fx.burst(home.x, home.y, '#EF4444', 24, 210, 5);
          fx.popup(GAME_W * 0.5, 210, "TIME'S UP!", '#EF4444', 1.45);
          audio.playLose();
          action = {
            type: 'ko',
            targetRoomId: -1,
            reason: 'Move timer expired in INSANE mode!',
            t: 0,
            duration: 0.6,
            heroX: home.x,
            heroY: home.y,
          };
          pushHud(true);
        }
      }

      // Smoothly collapse cleared rooms & fade hit flashes / lock shakes
      for (const r of rooms) {
        if (r.cleared && r.collapse > 0) {
          r.collapse = Math.max(0, r.collapse - dt * 4.2);
          if (r.collapse === 0) {
            fx.burst(r.x + r.w * 0.5, r.y, '#94A3B8', 7, 90, 3, 220);
          }
        }
        if (r.hitFlash > 0) {
          r.hitFlash = Math.max(0, r.hitFlash - dt * 5.5);
        }
        if (r.lockShake > 0) {
          r.lockShake = Math.max(0, r.lockShake - dt * 4.5);
        }
      }

      updateRoomRects();

      // Update flying defeated enemies
      for (let i = flyingEnemies.length - 1; i >= 0; i--) {
        const fe = flyingEnemies[i];
        fe.life -= dt;
        if (fe.life <= 0) {
          flyingEnemies.splice(i, 1);
          continue;
        }
        fe.vy += 680 * dt;
        fe.x += fe.vx * dt;
        fe.y += fe.vy * dt;
        fe.rot += fe.vrot * dt;
      }

      // Update diagonal slash arcs
      for (let i = slashArcs.length - 1; i >= 0; i--) {
        slashArcs[i].life -= dt;
        if (slashArcs[i].life <= 0) {
          slashArcs.splice(i, 1);
        }
      }

      // Action state machine
      if (action.type === 'leaping') {
        action.t += dt;
        const targetId = action.targetRoomId;
        const target = rooms.find((r) => r.id === targetId);
        if (!target) {
          action = { type: 'idle' };
          return;
        }
        // Emit Universal Trail FX sparks along hero leap arc
        leapTrailTimer += dt;
        if (leapTrailTimer >= 0.022) {
          leapTrailTimer = 0;
          const p = Math.min(1, action.t / action.duration);
          const ease = 1 - Math.pow(1 - p, 2);
          const lx = action.startX + (action.targetX - action.startX) * ease;
          const ly = action.startY + (action.targetY - action.startY) * ease - Math.sin(p * Math.PI) * 78;
          const trailSkin = getActiveTrailSkin();
          const col = trailSkin.colors[trailColorIdx++ % trailSkin.colors.length] ?? trailSkin.primary;
          fx.burst(lx, ly, col, 2, 55, 3.6, 40);
        }
        if (action.t >= action.duration) {
          const isCombat = isEnemyKind(target.kind);
          action = {
            type: 'clashing',
            targetRoomId: target.id,
            t: 0,
            duration: isCombat ? 0.28 : 0.14,
            hit1Done: false,
            hit2Done: false,
          };
        }
      } else if (action.type === 'clashing') {
        action.t += dt;
        const targetId = action.targetRoomId;
        const target = rooms.find((r) => r.id === targetId);
        if (!target) {
          action = { type: 'idle' };
          return;
        }

        if (isEnemyKind(target.kind)) {
          const cx = target.x + target.w * 0.55;
          const cy = target.y + target.h * 0.6;
          const trailSkin = getActiveTrailSkin();
          if (!action.hit1Done && action.t >= 0.04) {
            action.hit1Done = true;
            target.hitFlash = 1;
            audio.playSlash();
            fx.addShake(6);
            const c1 = trailSkin.colors[0] ?? trailSkin.primary;
            fx.burst(cx, cy, c1, 9, 165, 3.2);
            slashArcs.push({
              x: cx,
              y: cy,
              angle: -0.7,
              size: 36,
              life: 0.16,
              maxLife: 0.16,
              color: c1,
            });
          }
          if (!action.hit2Done && action.t >= 0.16) {
            action.hit2Done = true;
            target.hitFlash = 1;
            audio.playSlash();
            fx.addShake(8);
            const c2 = trailSkin.colors[1 % trailSkin.colors.length] ?? trailSkin.primary;
            fx.burst(cx, cy, c2, 11, 185, 3.6);
            slashArcs.push({
              x: cx,
              y: cy,
              angle: 0.75,
              size: 40,
              life: 0.18,
              maxLife: 0.18,
              color: c2,
            });
          }
        }

        if (action.t >= action.duration) {
          resolveClashOutcome(target);
        }
      } else if (action.type === 'returning') {
        action.t += dt;
        leapTrailTimer += dt;
        if (leapTrailTimer >= 0.028) {
          leapTrailTimer = 0;
          const home = getHeroHomePos();
          const p = Math.min(1, action.t / action.duration);
          const ease = 1 - Math.pow(1 - p, 2);
          const lx = action.startX + (home.x - action.startX) * ease;
          const ly = action.startY + (home.y - action.startY) * ease - Math.sin(p * Math.PI) * 56;
          const trailSkin = getActiveTrailSkin();
          const col = trailSkin.colors[trailColorIdx++ % trailSkin.colors.length] ?? trailSkin.primary;
          fx.burst(lx, ly, col, 2, 45, 3.2, 40);
        }
        if (action.t >= action.duration) {
          action = { type: 'idle' };
          if (queuedRoomId !== null && phase === 'playing') {
            const nextRoom = rooms.find((r) => r.id === queuedRoomId);
            queuedRoomId = null;
            if (nextRoom && !nextRoom.cleared && !isRoomSealed(rooms, nextRoom)) {
              startAttack(nextRoom);
            }
          }
        }
      } else if (action.type === 'ko') {
        action.t += dt;
        if (action.t >= action.duration && !reportedOutcome) {
          reportedOutcome = true;
          callbacksRef.current.onLose(action.reason);
        }
      } else if (action.type === 'victory') {
        action.t += dt;
        action.fireworkTimer += dt;
        if (action.fireworkTimer >= 0.28 && action.t < 1.8) {
          action.fireworkTimer = 0;
          fx.confetti(80 + Math.random() * (GAME_W - 160), 150 + Math.random() * 190, 20);
        }
        if (action.t >= 0.65 && !reportedOutcome) {
          reportedOutcome = true;
          callbacksRef.current.onWin(coinsEarned, score);
        }
      }
    }

    // -----------------------------------------------------------------------
    // Render Loop
    // -----------------------------------------------------------------------

    function drawBackground(c: CanvasRenderingContext2D) {
      // Sky gradient
      const skyGrad = c.createLinearGradient(0, 0, 0, GROUND_Y);
      skyGrad.addColorStop(0, levelDef.skyTop);
      skyGrad.addColorStop(1, levelDef.skyBottom);
      c.fillStyle = skyGrad;
      c.fillRect(0, 0, GAME_W, GAME_H);

      // Soft glowing sun / moon disc
      const sunGrad = c.createRadialGradient(GAME_W * 0.76, 130, 8, GAME_W * 0.76, 130, 88);
      sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.7)');
      sunGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      c.fillStyle = sunGrad;
      c.beginPath();
      c.arc(GAME_W * 0.76, 130, 88, 0, Math.PI * 2);
      c.fill();

      // Drifting clouds
      c.fillStyle = 'rgba(255, 255, 255, 0.22)';
      for (let i = 0; i < 4; i++) {
        const cx = ((time * (8 + i * 3) + i * 125) % (GAME_W + 120)) - 60;
        const cy = 92 + (i % 3) * 46;
        c.beginPath();
        c.arc(cx, cy, 22, 0, Math.PI * 2);
        c.arc(cx + 18, cy - 6, 26, 0, Math.PI * 2);
        c.arc(cx + 40, cy, 20, 0, Math.PI * 2);
        c.fill();
      }

      // Distant castle hills silhouette
      c.fillStyle = 'rgba(15, 23, 42, 0.22)';
      c.beginPath();
      c.moveTo(0, GROUND_Y);
      c.quadraticCurveTo(95, 515, 210, 565);
      c.quadraticCurveTo(325, 505, GAME_W, 555);
      c.lineTo(GAME_W, GROUND_Y);
      c.closePath();
      c.fill();

      // Lush emerald foreground ridge
      const grassGrad = c.createLinearGradient(0, GROUND_Y - 12, 0, GAME_H);
      grassGrad.addColorStop(0, '#22C55E');
      grassGrad.addColorStop(0.22, '#15803D');
      grassGrad.addColorStop(1, '#0F172A');
      c.fillStyle = grassGrad;
      c.fillRect(0, GROUND_Y - 6, GAME_W, GAME_H - GROUND_Y + 6);

      // Stone courtyard strip along GROUND_Y
      c.fillStyle = '#475569';
      c.fillRect(0, GROUND_Y - 8, GAME_W, 18);
      c.fillStyle = '#64748B';
      for (let sx = 6; sx < GAME_W; sx += 34) {
        roundRectPath(c, sx, GROUND_Y - 5, 26, 10, 3);
        c.fill();
      }
      c.fillStyle = '#334155';
      c.fillRect(0, GROUND_Y + 8, GAME_W, 4);
    }

    function drawBattlements(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      mainColor: string,
      topColor: string,
      isBlue: boolean,
      unitSkin?: UnitSkinPalette
    ) {
      const merlonW = 14;
      const count = Math.max(3, Math.floor((w + 6) / (merlonW + 6)));
      const totalSpan = count * merlonW + (count - 1) * 6;
      const startX = x + (w - totalSpan) * 0.5;

      // Parapet bar
      c.fillStyle = mainColor;
      c.strokeStyle = '#0F172A';
      c.lineWidth = 2;
      roundRectPath(c, x - 4, y - 8, w + 8, 12, 3);
      c.fill();
      c.stroke();

      // Merlons
      for (let i = 0; i < count; i++) {
        const mx = startX + i * (merlonW + 6);
        c.fillStyle = topColor;
        roundRectPath(c, mx, y - 18, merlonW, 13, 2);
        c.fill();
        c.stroke();
      }

      // Pointed turret roof / spire
      const cx = x + w * 0.5;
      const roofH = isBlue ? 36 : 30;
      const roofW = w * 0.44;
      const rGrad = c.createLinearGradient(cx - roofW, y - 18 - roofH, cx + roofW, y - 18);
      if (isBlue && unitSkin) {
        rGrad.addColorStop(0, unitSkin.body);
        rGrad.addColorStop(1, unitSkin.dark);
      } else if (isBlue) {
        rGrad.addColorStop(0, '#38BDF8');
        rGrad.addColorStop(1, '#1D4ED8');
      } else {
        rGrad.addColorStop(0, '#EF4444');
        rGrad.addColorStop(1, '#7F1D1D');
      }
      c.fillStyle = rGrad;
      c.beginPath();
      c.moveTo(cx - roofW, y - 18);
      c.lineTo(cx, y - 18 - roofH);
      c.lineTo(cx + roofW, y - 18);
      c.closePath();
      c.fill();
      c.stroke();

      // Fluttering Pennant Flag (Player Castle Banner uses unitSkin!)
      const wave = Math.sin(time * 7 + x * 0.1) * 3;
      const poleTop = y - 18 - roofH - 16;
      c.strokeStyle = isBlue && unitSkin ? unitSkin.accent : '#FACC15';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(cx, y - 18 - roofH);
      c.lineTo(cx, poleTop);
      c.stroke();

      c.fillStyle = isBlue && unitSkin ? unitSkin.cape : isBlue ? '#38BDF8' : '#F43F5E';
      c.beginPath();
      c.moveTo(cx, poleTop);
      c.lineTo(cx + 22, poleTop + 5 + wave);
      c.lineTo(cx, poleTop + 12);
      c.closePath();
      c.fill();
      if (isBlue && unitSkin) {
        // Accent crest stripe on player banner
        c.strokeStyle = unitSkin.accent;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(cx + 2, poleTop + 6);
        c.lineTo(cx + 15, poleTop + 5.5 + wave * 0.7);
        c.stroke();
      }
      c.strokeStyle = '#0F172A';
      c.lineWidth = 1.4;
      c.stroke();
    }

    function drawPlayerTower(c: CanvasRenderingContext2D) {
      const pr = getPlayerRoomRect();
      const baseBottom = GROUND_Y - 14;

      // Plinth foundation
      c.fillStyle = '#334155';
      c.strokeStyle = '#0F172A';
      c.lineWidth = 2.2;
      roundRectPath(c, pr.x - 5, baseBottom, pr.w + 10, 14, 4);
      c.fill();
      c.stroke();

      // Stacked conquered blue brick tiers below hero room
      const stackH = baseBottom - (pr.y + pr.h);
      if (stackH > 2) {
        const sGrad = c.createLinearGradient(pr.x, pr.y + pr.h, pr.x + pr.w, pr.y + pr.h);
        sGrad.addColorStop(0, '#60A5FA');
        sGrad.addColorStop(0.5, '#3B82F6');
        sGrad.addColorStop(1, '#1D4ED8');
        c.fillStyle = sGrad;
        c.fillRect(pr.x, pr.y + pr.h, pr.w, stackH);
        c.strokeRect(pr.x, pr.y + pr.h, pr.w, stackH);

        // Mortar horizontal lines
        c.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        c.lineWidth = 1.5;
        for (let ty = pr.y + pr.h + 18; ty < baseBottom - 2; ty += 18) {
          c.beginPath();
          c.moveTo(pr.x + 2, ty);
          c.lineTo(pr.x + pr.w - 2, ty);
          c.stroke();
        }
      }

      // Hero's Main Stone Chamber
      const wallGrad = c.createLinearGradient(pr.x, pr.y, pr.x + pr.w, pr.y);
      wallGrad.addColorStop(0, '#93C5FD');
      wallGrad.addColorStop(0.5, '#60A5FA');
      wallGrad.addColorStop(1, '#2563EB');
      c.fillStyle = wallGrad;
      c.strokeStyle = '#0F172A';
      c.lineWidth = 2.4;
      roundRectPath(c, pr.x, pr.y, pr.w, pr.h, 6);
      c.fill();
      c.stroke();

      // Bright sunlit interior arch
      const archPad = 7;
      const intGrad = c.createLinearGradient(0, pr.y + 8, 0, pr.y + pr.h - 6);
      intGrad.addColorStop(0, '#DBEAFE');
      intGrad.addColorStop(1, '#93C5FD');
      c.fillStyle = intGrad;
      roundRectPath(c, pr.x + archPad, pr.y + 8, pr.w - archPad * 2, pr.h - 14, 14);
      c.fill();
      c.strokeStyle = '#1E40AF';
      c.lineWidth = 2;
      c.stroke();

      // Subtle glowing pulse when idle & waiting for first move
      if (phase === 'playing' && action.type === 'idle' && !hasMovedOnce) {
        const pulse = 0.35 + Math.sin(time * 5) * 0.25;
        c.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
        c.lineWidth = 3.5;
        roundRectPath(c, pr.x - 3, pr.y - 3, pr.w + 6, pr.h + 6, 9);
        c.stroke();
      }

      // Stone floor inside Hero room
      c.fillStyle = '#3B82F6';
      c.fillRect(pr.x + archPad + 1, pr.y + pr.h - 14, pr.w - archPad * 2 - 2, 8);

      // Battlements & Player Castle Turret Roof + Banner (unitSkin!)
      const unitSkin = getActiveUnitSkin();
      drawBattlements(c, pr.x, pr.y, pr.w, unitSkin.dark, unitSkin.body, true, unitSkin);
    }

    function drawEnemyTowers(c: CanvasRenderingContext2D) {
      const unitSkin = getActiveUnitSkin();
      for (let t = 0; t < enemyTowers.length; t++) {
        const tl = enemyTowers[t];
        const towerRooms = rooms.filter((r) => r.towerIndex === t);
        const visibleRooms = towerRooms.filter((r) => r.collapse > 0.02);

        // Stone base plinth
        const baseY = GROUND_Y - 14;
        c.fillStyle = '#1E293B';
        c.strokeStyle = '#0F172A';
        c.lineWidth = 2.2;
        roundRectPath(c, tl.x - 5, baseY, tl.w + 10, 14, 4);
        c.fill();
        c.stroke();

        if (visibleRooms.length === 0) {
          // Conquered ruins with victory Player Banner flag!
          const cx = tl.x + tl.w * 0.5;
          c.strokeStyle = unitSkin.accent;
          c.lineWidth = 2.5;
          c.beginPath();
          c.moveTo(cx, baseY);
          c.lineTo(cx, baseY - 34);
          c.stroke();
          c.fillStyle = unitSkin.cape;
          c.beginPath();
          c.moveTo(cx, baseY - 34);
          c.lineTo(cx + 22, baseY - 27 + Math.sin(time * 7 + t) * 2.5);
          c.lineTo(cx, baseY - 19);
          c.closePath();
          c.fill();
          c.strokeStyle = '#0F172A';
          c.lineWidth = 1.4;
          c.stroke();
          continue;
        }

        // Draw each stacked room
        let topMostY = baseY;
        for (const r of visibleRooms) {
          topMostY = Math.min(topMostY, r.y);
          const isHovered = hoveredRoomId === r.id && !r.cleared;
          const isHinted = hintRoomId === r.id && !r.cleared;
          const isQueued = queuedRoomId === r.id && !r.cleared;
          const isSealedNow = !r.cleared && isRoomSealed(rooms, r);
          const isLockGuardHint = lockGuardHintId === r.id && !r.cleared;

          c.save();
          // Room outer dark stone frame
          const wallGrad = c.createLinearGradient(r.x, r.y, r.x + r.w, r.y);
          if (r.kind === 'boss') {
            wallGrad.addColorStop(0, '#581C87');
            wallGrad.addColorStop(0.5, '#3B0764');
            wallGrad.addColorStop(1, '#1E1B4B');
          } else {
            wallGrad.addColorStop(0, '#475569');
            wallGrad.addColorStop(0.5, '#334155');
            wallGrad.addColorStop(1, '#1E293B');
          }
          c.fillStyle = wallGrad;
          c.strokeStyle = '#0F172A';
          c.lineWidth = 2.2;
          c.fillRect(r.x, r.y, r.w, r.h);
          c.strokeRect(r.x, r.y, r.w, r.h);

          // Clip contents cleanly during collapse animation
          c.beginPath();
          c.rect(r.x + 2, r.y + 2, r.w - 4, Math.max(0, r.h - 4));
          c.clip();

          // Interior arched chamber
          const pad = 6;
          const intGrad = c.createLinearGradient(0, r.y + 4, 0, r.y + r.h - 4);
          if (r.kind === 'buff_add') {
            intGrad.addColorStop(0, '#0C4A6E');
            intGrad.addColorStop(1, '#075985');
          } else if (r.kind === 'buff_mul') {
            intGrad.addColorStop(0, '#713F12');
            intGrad.addColorStop(1, '#451A03');
          } else if (r.kind === 'trap_sub' || r.kind === 'trap_div') {
            intGrad.addColorStop(0, '#4A044E');
            intGrad.addColorStop(1, '#2E1065');
          } else if (r.kind === 'boss') {
            intGrad.addColorStop(0, '#450A0A');
            intGrad.addColorStop(1, '#1C1917');
          } else {
            intGrad.addColorStop(0, '#1E293B');
            intGrad.addColorStop(1, '#0F172A');
          }
          c.fillStyle = intGrad;
          roundRectPath(c, r.x + pad, r.y + 5, r.w - pad * 2, Math.max(4, r.h - 10), 10);
          c.fill();

          // Flickering medieval wall torch glow in enemy rooms
          if (isEnemyKind(r.kind)) {
            const flicker = 0.14 + Math.sin(time * 14 + r.id * 3) * 0.05;
            const tGlow = c.createRadialGradient(
              r.x + r.w * 0.5,
              r.y + r.h * 0.55,
              4,
              r.x + r.w * 0.5,
              r.y + r.h * 0.55,
              r.w * 0.45
            );
            tGlow.addColorStop(0, `rgba(251, 146, 60, ${flicker})`);
            tGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
            c.fillStyle = tGlow;
            c.fillRect(r.x, r.y, r.w, r.h);
          }

          // Stone floor ledge
          c.fillStyle = 'rgba(148, 163, 184, 0.25)';
          c.fillRect(r.x + pad, r.y + r.h - 10, r.w - pad * 2, 5);

          // Draw Entity Sprite inside room
          if (!r.cleared) {
            const spriteScale = Math.min(1, r.w / 106) * (r.kind === 'boss' ? 1.08 : 0.94);
            const sx = r.x + r.w * (isEnemyKind(r.kind) ? 0.56 : 0.5);
            const sy = r.y + r.h - 24;

            if (isEnemyKind(r.kind)) {
              drawEnemySprite(c, sx, sy, spriteScale, r.tier, time, r.hitFlash);
            } else {
              drawItemSprite(c, sx, sy - 6, spriteScale, r.kind, time);
            }

            // Crisp Number Badge Pill at top of room
            const badgeText = formatBadge(r);
            const pillW = Math.min(r.w - 14, Math.max(48, badgeText.length * 13 + 22));
            const pillH = 24;
            const pillX = r.x + (r.w - pillW) * 0.5;
            const pillY = r.y + 7;

            let topCol = '#EF4444';
            let botCol = '#B91C1C';
            let strokeCol = 'rgba(255,255,255,0.5)';
            if (r.kind === 'boss') {
              topCol = '#F59E0B';
              botCol = '#B91C1C';
              strokeCol = '#FDE047';
            } else if (r.kind === 'buff_add') {
              topCol = '#38BDF8';
              botCol = '#0284C7';
            } else if (r.kind === 'buff_mul') {
              topCol = '#FACC15';
              botCol = '#D97706';
            } else if (r.kind === 'trap_sub' || r.kind === 'trap_div') {
              topCol = '#C026D3';
              botCol = '#701A75';
            }

            drawGlossyPill(c, pillX, pillY, pillW, pillH, 10, topCol, botCol, strokeCol);
            drawOutlinedText(c, badgeText, pillX + pillW * 0.5, pillY + pillH * 0.53, 16, '#FFFFFF', '#0F172A', 3.5);

            // Sealed Vault Iron Chains & Padlock Overlay (clear room directly below to unlock!)
            if (isSealedNow) {
              const shakeOffset =
                r.lockShake > 0 ? Math.sin(r.lockShake * Math.PI * 6) * 4.5 * r.lockShake : 0;
              c.save();
              c.translate(shakeOffset, 0);

              // Subtle dark sealed shroud (keeps top value badge readable!)
              c.fillStyle = 'rgba(15, 23, 42, 0.34)';
              c.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);

              // Crossed forged chains across lower chamber
              const chainTop = r.y + 33;
              const chainBot = r.y + r.h - 5;
              const chainLeft = r.x + 6;
              const chainRight = r.x + r.w - 6;

              const drawChainLine = (x1: number, y1: number, x2: number, y2: number) => {
                c.strokeStyle = '#0F172A';
                c.lineWidth = 7.5;
                c.lineCap = 'round';
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x2, y2);
                c.stroke();

                c.strokeStyle = '#94A3B8';
                c.lineWidth = 4;
                c.setLineDash([6, 4]);
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x2, y2);
                c.stroke();
                c.setLineDash([]);
              };

              drawChainLine(chainLeft, chainTop, chainRight, chainBot);
              drawChainLine(chainRight, chainTop, chainLeft, chainBot);

              // Padlock emblem centered on chain X
              const lx = r.x + r.w * 0.5;
              const ly = (chainTop + chainBot) * 0.5 + 3;
              // Shackle
              c.strokeStyle = '#E2E8F0';
              c.lineWidth = 3;
              c.beginPath();
              c.arc(lx, ly - 8, 6, Math.PI, Math.PI * 2);
              c.stroke();
              // Lock body
              c.fillStyle = '#F59E0B';
              c.strokeStyle = '#0F172A';
              c.lineWidth = 2;
              roundRectPath(c, lx - 9, ly - 8, 18, 15, 3.5);
              c.fill();
              c.stroke();
              // Keyhole
              c.fillStyle = '#0F172A';
              c.beginPath();
              c.arc(lx, ly - 2, 2.2, 0, Math.PI * 2);
              c.fill();
              c.fillRect(lx - 1.1, ly - 1, 2.2, 5);
              c.restore();
            }
          }

          c.restore();

          // Subtle Gold Hover Highlight Ring (does NOT spoil win/lose math!)
          if (isHovered && !isQueued) {
            c.save();
            c.strokeStyle = isSealedNow ? '#F472B6' : '#FACC15';
            c.lineWidth = 3.5;
            c.shadowColor = isSealedNow ? '#F472B6' : '#FACC15';
            c.shadowBlur = 12;
            roundRectPath(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 6);
            c.stroke();
            c.restore();
          }

          // Guard-room callout ring when player taps a sealed vault above it
          if (isLockGuardHint) {
            const pulse = 0.6 + Math.sin(time * 16) * 0.4;
            c.save();
            c.strokeStyle = `rgba(244, 114, 182, ${pulse})`;
            c.lineWidth = 4;
            c.shadowColor = '#F472B6';
            c.shadowBlur = 14;
            roundRectPath(c, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 8);
            c.stroke();
            c.restore();
          }

          // Pulsing Cyan "NEXT" Input-Buffer Ring & Pill!
          if (isQueued) {
            const pulse = 0.72 + Math.sin(time * 13) * 0.28;
            c.save();
            c.strokeStyle = `rgba(34, 211, 238, ${pulse})`;
            c.lineWidth = 4.2;
            c.shadowColor = '#22D3EE';
            c.shadowBlur = 16;
            roundRectPath(c, r.x - 1.5, r.y - 1.5, r.w + 3, r.h + 3, 8);
            c.stroke();

            // Crisp pulsing cyan "NEXT" pill atop room
            const bob = Math.sin(time * 12) * 2.2;
            const nW = 54;
            const nH = 20;
            const nX = r.x + (r.w - nW) * 0.5;
            const nY = r.y - 12 + bob;
            c.shadowBlur = 8;
            drawGlossyPill(c, nX, nY, nW, nH, 9, '#22D3EE', '#0284C7', '#CFFAFE');
            drawOutlinedText(c, 'NEXT', nX + nW * 0.5, nY + nH * 0.54, 11.5, '#FFFFFF', '#083344', 3);
            c.restore();
          }

          // Pulsing Golden (or Purple Oracle Crystal) Hint Highlight & Bouncing Arrow
          if (isHinted) {
            const pulse = 0.65 + Math.sin(time * 9) * 0.35;
            const hintHex = hintFromCrystal ? '#C084FC' : '#FACC15';
            const hintRgb = hintFromCrystal ? '192, 132, 252' : '250, 204, 21';
            const hintStroke = hintFromCrystal ? '#581C87' : '#78350F';
            c.save();
            c.strokeStyle = `rgba(${hintRgb}, ${pulse})`;
            c.lineWidth = 4;
            c.shadowColor = hintHex;
            c.shadowBlur = 14;
            roundRectPath(c, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 8);
            c.stroke();
            c.restore();

            // Pointing arrow above hinted room
            const ax = r.x + r.w * 0.5;
            const ay = r.y - 12 + Math.sin(time * 10) * 5;
            c.save();
            c.fillStyle = hintHex;
            c.strokeStyle = hintStroke;
            c.lineWidth = 2.2;
            c.beginPath();
            c.moveTo(ax, ay + 12);
            c.lineTo(ax - 12, ay - 4);
            c.lineTo(ax - 5, ay - 4);
            c.lineTo(ax - 5, ay - 15);
            c.lineTo(ax + 5, ay - 15);
            c.lineTo(ax + 5, ay - 4);
            c.lineTo(ax + 12, ay - 4);
            c.closePath();
            c.fill();
            c.stroke();
            c.restore();
          }
        }

        // Draw stone battlements & medieval roof atop the topmost visible room
        drawBattlements(
          c,
          tl.x,
          topMostY,
          tl.w,
          tl.isBossTower ? '#4C1D95' : '#334155',
          tl.isBossTower ? '#7E22CE' : '#475569',
          false
        );
      }
    }

    function drawHeroAndBadge(c: CanvasRenderingContext2D) {
      const home = getHeroHomePos();
      let hx = home.x;
      let hy = home.y;
      let pose: 'idle' | 'leap' | 'clash' | 'victory' | 'ko' = 'idle';
      const heroScale = Math.min(1.06, playerTowerW / 86);

      if (action.type === 'leaping') {
        const p = Math.min(1, action.t / action.duration);
        const ease = 1 - Math.pow(1 - p, 2);
        hx = action.startX + (action.targetX - action.startX) * ease;
        hy = action.startY + (action.targetY - action.startY) * ease - Math.sin(p * Math.PI) * 78;
        pose = 'leap';
      } else if (action.type === 'clashing') {
        const targetId = action.targetRoomId;
        const target = rooms.find((r) => r.id === targetId);
        if (target) {
          const lunge = Math.sin((action.t / action.duration) * Math.PI * 4) * 9;
          hx = target.x + target.w * (isEnemyKind(target.kind) ? 0.34 : 0.5) + lunge;
          hy = target.y + target.h - 24;
        }
        pose = 'clash';
      } else if (action.type === 'returning') {
        const p = Math.min(1, action.t / action.duration);
        const ease = 1 - Math.pow(1 - p, 2);
        hx = action.startX + (home.x - action.startX) * ease;
        hy = action.startY + (home.y - action.startY) * ease - Math.sin(p * Math.PI) * 56;
        pose = 'leap';
      } else if (action.type === 'ko') {
        const knock = Math.min(1, action.t / 0.25);
        hx = action.heroX - knock * 20;
        hy = action.heroY + knock * 4;
        pose = 'ko';
      } else if (action.type === 'victory') {
        pose = 'victory';
      }

      const unitSkin = getActiveUnitSkin();

      // If dragging, draw dashed targeting arc & dragged hero preview
      if (dragging && action.type === 'idle') {
        // Faint home silhouette
        c.save();
        c.globalAlpha = 0.35;
        drawHeroKnight(c, home.x, home.y, heroScale, time, 'idle', unitSkin);
        c.restore();

        // Curved dashed golden targeting arc
        const midX = (home.x + dragX) * 0.5;
        const midY = Math.min(home.y, dragY) - 65;
        c.save();
        c.strokeStyle = 'rgba(250, 204, 21, 0.9)';
        c.lineWidth = 4;
        c.setLineDash([9, 7]);
        c.lineDashOffset = -time * 50;
        c.beginPath();
        c.moveTo(home.x, home.y - 12);
        c.quadraticCurveTo(midX, midY, dragX, dragY);
        c.stroke();

        // Target reticle at pointer
        c.setLineDash([]);
        c.strokeStyle = '#FACC15';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(dragX, dragY, 16 + Math.sin(time * 10) * 2, 0, Math.PI * 2);
        c.stroke();
        c.restore();

        hx = dragX;
        hy = dragY;
        pose = 'leap';
      }

      // Draw Hero Sprite
      drawHeroKnight(c, hx, hy, heroScale, time, pose, unitSkin);

      // Huge Crisp Emerald/Cyan Hero Power Badge floating above Hero!
      const popScale = 1 + Math.sin(powerPop * Math.PI) * 0.32;
      const badgeStr = `${heroPower}`;
      const pillW = Math.max(54, badgeStr.length * 14 + 26);
      const pillH = 29;
      const bx = hx;
      const by = hy - 54;

      c.save();
      c.translate(bx, by);
      c.scale(popScale, popScale);
      drawGlossyPill(
        c,
        -pillW * 0.5,
        -pillH * 0.5,
        pillW,
        pillH,
        13,
        '#22C55E',
        '#059669',
        '#A7F3D0'
      );
      drawOutlinedText(c, badgeStr, 0, 1, 19, '#FFFFFF', '#064E3B', 4);
      c.restore();
    }

    function drawSlashArcs(c: CanvasRenderingContext2D) {
      for (const s of slashArcs) {
        const p = 1 - s.life / s.maxLife;
        const alpha = Math.max(0, 1 - p * 0.9);
        c.save();
        c.translate(s.x, s.y);
        c.rotate(s.angle);
        c.globalAlpha = alpha;
        c.strokeStyle = s.color;
        c.lineWidth = 7 * (1 - p * 0.5);
        c.lineCap = 'round';
        c.beginPath();
        c.arc(0, 0, s.size * (0.7 + p * 0.4), -1.1, 1.1);
        c.stroke();
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 3 * (1 - p * 0.5);
        c.beginPath();
        c.arc(0, 0, s.size * (0.7 + p * 0.4), -0.9, 0.9);
        c.stroke();
        c.restore();
      }
    }

    function drawFlyingEnemies(c: CanvasRenderingContext2D) {
      for (const fe of flyingEnemies) {
        c.save();
        c.globalAlpha = Math.min(1, (fe.life / fe.maxLife) * 1.4);
        c.translate(fe.x, fe.y);
        c.rotate(fe.rot);
        drawEnemySprite(c, 0, 0, fe.scale, fe.tier, time, 0.5);
        c.restore();
      }
    }

    function drawInsaneTimerBar(c: CanvasRenderingContext2D) {
      if (!isInsane || phase === 'won') return;

      const barW = 336;
      const barH = 22;
      const barX = (GAME_W - barW) * 0.5;
      const barY = 104;
      const ratio = Math.max(0, Math.min(1, moveTimer / maxMoveBarTime));
      const urgent = moveTimer <= 3.0 && phase === 'playing';
      const shakeX = urgent ? Math.sin(time * 38) * 2.2 : 0;

      c.save();
      c.translate(shakeX, 0);

      // Outer pressure frame
      c.fillStyle = 'rgba(15, 23, 42, 0.85)';
      c.strokeStyle = urgent ? '#EF4444' : 'rgba(248, 113, 113, 0.75)';
      c.lineWidth = urgent ? 3 : 2;
      if (urgent) {
        c.shadowColor = '#EF4444';
        c.shadowBlur = 12;
      }
      roundRectPath(c, barX, barY, barW, barH, 11);
      c.fill();
      c.stroke();
      c.shadowBlur = 0;

      // Inner depleting bar fill
      const innerPad = 3;
      const fillW = Math.max(0, (barW - innerPad * 2) * ratio);
      if (fillW > 2) {
        const fillGrad = c.createLinearGradient(barX, barY, barX + barW, barY);
        if (ratio > 0.5) {
          fillGrad.addColorStop(0, '#22C55E');
          fillGrad.addColorStop(1, '#FACC15');
        } else if (ratio > 0.25) {
          fillGrad.addColorStop(0, '#F59E0B');
          fillGrad.addColorStop(1, '#F97316');
        } else {
          fillGrad.addColorStop(0, '#EF4444');
          fillGrad.addColorStop(1, '#DC2626');
        }
        c.fillStyle = fillGrad;
        roundRectPath(c, barX + innerPad, barY + innerPad, fillW, barH - innerPad * 2, 8);
        c.fill();
      }

      // Crisp overlay labels
      drawOutlinedText(
        c,
        `🔥 INSANE CLOCK  ${moveTimer.toFixed(1)}s`,
        GAME_W * 0.5,
        barY + barH * 0.54,
        12.5,
        urgent ? '#FEF08A' : '#FFFFFF',
        '#0F172A',
        3.2
      );

      c.restore();
    }

    function drawBottomControls(c: CanvasRenderingContext2D) {
      // UNDO button (bottom-left)
      const hasQueueWhileBusy = action.type !== 'idle' && queuedRoomId !== null;
      const canUndo =
        phase === 'playing' &&
        ((action.type === 'idle' && history.length > 0) || hasQueueWhileBusy);
      c.save();
      if (!canUndo) c.globalAlpha = 0.52;
      drawGlossyPill(
        c,
        UNDO_BTN.x,
        UNDO_BTN.y,
        UNDO_BTN.w,
        UNDO_BTN.h,
        16,
        hasQueueWhileBusy ? '#22D3EE' : canUndo ? '#60A5FA' : '#64748B',
        hasQueueWhileBusy ? '#0284C7' : canUndo ? '#2563EB' : '#334155',
        hintUndoPulse > 0 ? '#FACC15' : 'rgba(255,255,255,0.55)'
      );
      if (hintUndoPulse > 0 && canUndo) {
        c.strokeStyle = '#FACC15';
        c.lineWidth = 3.5;
        roundRectPath(c, UNDO_BTN.x - 2, UNDO_BTN.y - 2, UNDO_BTN.w + 4, UNDO_BTN.h + 4, 18);
        c.stroke();
      }
      drawOutlinedText(
        c,
        hasQueueWhileBusy ? '✕ CANCEL' : '↩ UNDO',
        UNDO_BTN.x + UNDO_BTN.w * 0.5,
        UNDO_BTN.y + UNDO_BTN.h * 0.52,
        16.5,
        '#FFFFFF',
        '#0F172A',
        3.5
      );
      c.restore();

      // Center remaining enemies status pill
      const remaining = rooms.filter((r) => !r.cleared && isEnemyKind(r.kind)).length;
      const statusText =
        phase === 'won'
          ? 'VICTORY!'
          : remaining === 1
          ? '👑 1 BOSS'
          : `⚔ ${remaining} LEFT`;
      drawGlossyPill(c, 146, 663, 128, 42, 14, '#1E293B', '#0F172A', 'rgba(148,163,184,0.45)');
      drawOutlinedText(c, statusText, 210, 685, 15, remaining === 1 ? '#FDE047' : '#E2E8F0', '#0F172A', 3);

      // HINT button (bottom-right) — difficulty-aware + Oracle Hint Crystal support!
      const crystalsLeft = getCrystalsLeft();
      const useCrystalHint = (isInsane || (isHard && hintsRemaining <= 0)) && crystalsLeft > 0;
      const hintsAvailable = useCrystalHint || (!isInsane && hintsRemaining > 0);
      const canHint = phase === 'playing' && action.type === 'idle' && hintsAvailable;
      c.save();
      if (!canHint) c.globalAlpha = 0.5;
      if (useCrystalHint && canHint) {
        c.shadowColor = '#C084FC';
        c.shadowBlur = 11 + Math.sin(time * 7) * 5;
      }
      drawGlossyPill(
        c,
        HINT_BTN.x,
        HINT_BTN.y,
        HINT_BTN.w,
        HINT_BTN.h,
        16,
        useCrystalHint
          ? '#A855F7'
          : isInsane
          ? '#7F1D1D'
          : hintsAvailable
          ? '#FACC15'
          : '#475569',
        useCrystalHint
          ? '#6B21A8'
          : isInsane
          ? '#450A0A'
          : hintsAvailable
          ? '#D97706'
          : '#1E293B',
        useCrystalHint
          ? '#F0ABFC'
          : isInsane
          ? '#FCA5A5'
          : hintsAvailable
          ? '#FEF08A'
          : 'rgba(148,163,184,0.4)'
      );
      c.shadowBlur = 0;
      const hintLabel = useCrystalHint
        ? `🔮 HINT ×${crystalsLeft}`
        : isInsane
        ? '🔒 NO HINT'
        : isHard
        ? hintsRemaining > 0
          ? '💡 HINT'
          : '🔒 0 LEFT'
        : '💡 HINT';
      drawOutlinedText(
        c,
        hintLabel,
        HINT_BTN.x + HINT_BTN.w * 0.5,
        HINT_BTN.y + HINT_BTN.h * 0.52,
        useCrystalHint ? 13.5 : isInsane ? 15 : 17,
        '#FFFFFF',
        useCrystalHint ? '#3B0764' : isInsane ? '#450A0A' : hintsAvailable ? '#78350F' : '#0F172A',
        3.5
      );
      c.restore();

      // Hard Mode "1 HINT LEFT" / Oracle badge above HINT button
      if (isHard && phase === 'playing') {
        const badgeW = 92;
        const badgeH = 19;
        const badgeX = HINT_BTN.x + (HINT_BTN.w - badgeW) * 0.5;
        const badgeY = HINT_BTN.y - 12;
        drawGlossyPill(
          c,
          badgeX,
          badgeY,
          badgeW,
          badgeH,
          9,
          useCrystalHint ? '#A855F7' : hintsRemaining > 0 ? '#F59E0B' : '#475569',
          useCrystalHint ? '#6B21A8' : hintsRemaining > 0 ? '#B45309' : '#1E293B',
          useCrystalHint ? '#F0ABFC' : hintsRemaining > 0 ? '#FEF08A' : '#94A3B8'
        );
        drawOutlinedText(
          c,
          useCrystalHint ? '🔮 ORACLE' : hintsRemaining > 0 ? '1 HINT LEFT' : '0 HINTS LEFT',
          badgeX + badgeW * 0.5,
          badgeY + badgeH * 0.54,
          10.5,
          '#FFFFFF',
          '#0F172A',
          2.8
        );
      }

      // Subtle onboarding prompt before first move
      if (!hasMovedOnce && phase === 'playing') {
        const alpha = 0.72 + Math.sin(time * 4.5) * 0.25;
        c.save();
        c.globalAlpha = alpha;
        drawOutlinedText(
          c,
          'DRAG HERO OR TAP A ROOM TO ATTACK!',
          GAME_W * 0.5,
          642,
          13,
          '#FEF08A',
          '#0F172A',
          3.2
        );
        c.restore();
      }
    }

    function render() {
      if (!ctx) return;
      ctx.save();
      fx.applyShake(ctx);

      drawBackground(ctx);
      drawPlayerTower(ctx);
      drawEnemyTowers(ctx);
      drawHeroAndBadge(ctx);
      drawFlyingEnemies(ctx);
      drawSlashArcs(ctx);
      fx.draw(ctx);

      ctx.restore();

      // Draw crisp HUD controls outside screen shake
      drawInsaneTimerBar(ctx);
      drawBottomControls(ctx);
    }

    // Initialize room rects & HUD
    updateRoomRects();
    if (blessedBonus > 0) {
      const home = getHeroHomePos();
      const trailSkin = getActiveTrailSkin();
      fx.burst(home.x, home.y - 16, '#FDE047', 12, 130, 3.6, 120);
      fx.burst(home.x, home.y - 16, trailSkin.primary, 8, 105, 3, 90);
      fx.ring(home.x, home.y - 12, '#FACC15', 14);
      fx.popup(home.x + 8, home.y - 68, `+${blessedBonus} BLESSED`, '#FEF08A', 0.92);
    }
    pushHud(true);

    let rafId = 0;
    let lastTime = performance.now();

    let lastBlessedBonus = blessedBonus;
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (!pausedRef.current) {
        const curBlessed = (loadoutRef.current?.upgrades['tm-start-power'] ?? 0) * 2;
        if (!hasMovedOnce && curBlessed !== lastBlessedBonus && phase === 'playing') {
          heroPower += curBlessed - lastBlessedBonus;
          lastBlessedBonus = curBlessed;
          powerPop = 1.0;
          pushHud(true);
        }
        update(dt);
      }
      render();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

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
}
