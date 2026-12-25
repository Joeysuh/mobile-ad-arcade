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

// ── Perspective Bridge Constants ───────────────────────────────────────────────
const HORIZON_Y = 95;
const PLAYER_Y = 615;
const TOP_HALF_W = 110; // width = 220 at y = 95
const BOT_HALF_W = 195; // width = 390 at y = 740
const MAX_LEVEL = 6;
const FEVER_CELL_BTN = { x: 288, y: 689, w: 92, h: 36 };

function pickTrailColor(trail: TrailSkinPalette, idx: number): string {
  const cols = trail.colors;
  if (!cols || cols.length === 0) return trail.primary || '#38BDF8';
  return cols[((idx % cols.length) + cols.length) % cols.length];
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function depthT(y: number): number {
  return clamp((y - HORIZON_Y) / (GAME_H - HORIZON_Y), 0, 1);
}

function roadHalfWidth(y: number): number {
  return TOP_HALF_W + depthT(y) * (BOT_HALF_W - TOP_HALF_W);
}

function roadLeft(y: number): number {
  return GAME_W * 0.5 - roadHalfWidth(y);
}

function roadRight(y: number): number {
  return GAME_W * 0.5 + roadHalfWidth(y);
}

function projectX(laneX: number, y: number): number {
  return GAME_W * 0.5 + laneX * roadHalfWidth(y);
}

function scaleAtY(y: number): number {
  return 0.54 + depthT(y) * 0.5;
}

// ── Types ──────────────────────────────────────────────────────────────────────
type WeaponType = 'rifle' | 'minigun' | 'shotgun' | 'laser' | 'rocket';
type BarrelReward = 'minigun' | 'shotgun' | 'laser' | 'rocket' | 'soldiers';
type GateOp = 'add' | 'mul' | 'div';
type EnemyKind = 'runner' | 'brute' | 'shield' | 'mini' | 'boss';
type HazardKind = 'sawblade' | 'barricade';
type BossAttackKind = 'moltenOrb' | 'slamLane';

interface Bullet {
  id: number;
  laneX: number;
  y: number;
  prevY: number;
  vLane: number;
  speed: number;
  dmg: number;
  gateDmg: number;
  radius: number;
  weapon: WeaponType;
  pierceLeft: number;
  fever: boolean;
  trailColor: string;
  hitIds: Set<number>;
}

interface MathGate {
  id: number;
  pairId: number;
  side: 'left' | 'right';
  minLane: number;
  maxLane: number;
  y: number;
  speed: number;
  op: GateOp;
  value: number;
  shootProgress: number;
  hitsPerTick: number;
  flash: number;
  bounce: number;
  consumed: boolean;
}

interface RewardBarrel {
  id: number;
  laneX: number;
  y: number;
  speed: number;
  hp: number;
  maxHp: number;
  reward: BarrelReward;
  soldierBonus: number;
  rollPhase: number;
  flash: number;
  bounce: number;
  broken: boolean;
}

interface Enemy {
  id: number;
  kind: EnemyKind;
  laneX: number;
  y: number;
  speed: number;
  hp: number;
  maxHp: number;
  radius: number;
  damageSquad: number;
  coinValue: number;
  scoreValue: number;
  bobOffset: number;
  hitFlash: number;
  swayPhase: number;
  summonTimer: number;
  stompTimer: number;
  attackTimer: number;
  attackCharge: number;
}

interface BridgeHazard {
  id: number;
  kind: HazardKind;
  laneX: number;
  baseLaneX: number;
  halfLaneW: number;
  y: number;
  speed: number;
  moveAmp: number;
  moveFreq: number;
  movePhase: number;
  spinAngle: number;
  hitCooldown: number;
  sparkFlash: number;
}

interface BossAttack {
  id: number;
  kind: BossAttackKind;
  laneX: number;
  halfLaneW: number;
  y: number;
  telegraph: number;
  maxTelegraph: number;
  active: boolean;
  eruptTimer: number;
  speed: number;
  hitApplied: boolean;
}

interface ScheduledEvent {
  time: number;
  fired: boolean;
  type: 'gates' | 'barrel' | 'horde' | 'hazard';
  // Gate pair config
  leftGate?: { op: GateOp; value: number };
  rightGate?: { op: GateOp; value: number };
  // Barrel config
  barrelSide?: 'left' | 'right';
  barrelReward?: BarrelReward;
  barrelHp?: number;
  soldierBonus?: number;
  // Horde config
  hordeSide?: 'left' | 'right' | 'center' | 'spread';
  runners?: number;
  brutes?: number;
  shields?: number;
  // Hazard config
  hazardKind?: HazardKind;
  hazardLane?: number;
  hazardMoveAmp?: number;
  hazardMoveFreq?: number;
  hazardHalfW?: number;
}

interface MuzzleFlash {
  x: number;
  y: number;
  life: number;
  color: string;
  size: number;
}

interface LevelConfig {
  level: number;
  duration: number;
  startSquad: number;
  gateSpeed: number;
  enemySpeedMult: number;
  enemyHpMult: number;
  gateHitsPerTick: number;
  bossHp: number;
  bossSpeed: number;
  bossAttackInterval: number;
  bossName: string;
  diffMult: number;
  rewardMult: number;
  events: ScheduledEvent[];
}

interface GameState {
  phase: GamePhase;
  level: number;
  difficulty: Difficulty;
  diffMult: number;
  rewardMult: number;
  config: LevelConfig;
  elapsed: number;
  scrollOffset: number;
  waterPhase: number;
  nextId: number;
  nextPairId: number;

  // Player squad
  playerLaneX: number;
  targetLaneX: number;
  squadCount: number;
  squadPulse: number;
  squadDamageFlash: number;
  weapon: WeaponType;
  weaponTier: number;
  fireCooldown: number;
  recoil: number;

  // Fever Overdrive & Tactical Dash
  feverCharge: number; // 0..100
  feverTimer: number; // >0 means active OVERDRIVE (4.5s)
  feverPulse: number;
  dashTimer: number; // >0 means active i-frame Tactical Dash
  dashCd: number;

  // Entities
  bullets: Bullet[];
  gates: MathGate[];
  barrels: RewardBarrel[];
  enemies: Enemy[];
  hazards: BridgeHazard[];
  bossAttacks: BossAttack[];
  muzzles: MuzzleFlash[];

  // Boss & endgame
  bossWarningTimer: number;
  bossSpawned: boolean;
  bossDefeated: boolean;
  winDelayTimer: number;
  fireworksTimer: number;
  outcomeSent: boolean;
  finishLineY: number | null;

  // Score & HUD
  score: number;
  coinsEarned: number;
  kills: number;
  trailColorIdx: number;
  lastHudSync: number;
  lastHudKey: string;
  lastSparkSoundAt: number;

  // Input
  pointerActive: boolean;
  activePointerId: number | null;
  keys: { left: boolean; right: boolean };
}

// ── Precomputed Golden-Angle Formation Offsets (60 visual soldiers) ────────────
const FORMATION_SLOTS: ReadonlyArray<{ dx: number; dy: number }> = (() => {
  const slots: Array<{ dx: number; dy: number }> = [{ dx: 0, dy: 0 }];
  const goldenAngle = 2.399963229728653;
  for (let i = 1; i < 60; i++) {
    const r = Math.sqrt(i) * 7.8;
    const theta = i * goldenAngle;
    slots.push({
      dx: Math.cos(theta) * r * 1.15,
      dy: Math.sin(theta) * r * 0.72,
    });
  }
  return slots;
})();

const WEAPON_META: Record<
  WeaponType,
  { label: string; badgeIcon: string; color: string; accent: string }
> = {
  rifle: { label: 'RIFLE', badgeIcon: '🔫', color: '#FACC15', accent: '#F59E0B' },
  minigun: { label: 'MINIGUN', badgeIcon: '⚡', color: '#FDE047', accent: '#EA580C' },
  shotgun: { label: 'SHOTGUN', badgeIcon: '💥', color: '#FB923C', accent: '#DC2626' },
  laser: { label: 'LASER', badgeIcon: '🔷', color: '#38BDF8', accent: '#0284C7' },
  rocket: { label: 'ROCKET', badgeIcon: '🚀', color: '#F43F5E', accent: '#9F1239' },
};

// ── Level Builder (5 Handcrafted Escalating Levels + Difficulty Scaling) ───────
function buildLevelConfig(rawLevel: number, difficulty?: Difficulty): LevelConfig {
  const level = Math.max(1, rawLevel);
  const diffMult = difficultyMultiplier(difficulty);
  const rewardMult = difficultyRewardMult(difficulty);
  const extraTier = Math.max(0, level - MAX_LEVEL);
  const extraScale = 1 + extraTier * 0.28;
  const speedScale = 1 + (diffMult - 1) * 0.2;
  const paceDiv = 1 + (diffMult - 1) * 0.12;
  const countScale = (n: number) => Math.max(1, Math.round(n * (1 + (diffMult - 1) * 0.55)));
  const extraTough = diffMult >= 1.6 ? 2 : diffMult >= 1.25 ? 1 : 0;

  const scaleEvents = (raw: ScheduledEvent[]): ScheduledEvent[] =>
    raw.map((ev) => {
      const scaledTime = Number((ev.time / paceDiv).toFixed(2));
      if (ev.type === 'horde') {
        return {
          ...ev,
          time: scaledTime,
          runners: ev.runners ? countScale(ev.runners) : 0,
          brutes: ev.brutes ? ev.brutes + (diffMult >= 1.55 ? 1 : 0) : 0,
          shields: ev.shields ? ev.shields + (diffMult >= 1.25 ? 1 : 0) : 0,
        };
      }
      if (ev.type === 'barrel' && ev.barrelHp) {
        return {
          ...ev,
          time: scaledTime,
          barrelHp: Math.round(ev.barrelHp * (1 + (diffMult - 1) * 0.45)),
        };
      }
      return { ...ev, time: scaledTime };
    });

  if (level === 1) {
    const events: ScheduledEvent[] = [
      { time: 1.0, fired: false, type: 'gates', leftGate: { op: 'add', value: -5 }, rightGate: { op: 'add', value: 3 } },
      { time: 2.9, fired: false, type: 'horde', hordeSide: 'right', runners: 7 },
      { time: 4.9, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'minigun', barrelHp: 18 },
      { time: 6.4, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: 0.46, hazardHalfW: 0.34 },
      { time: 8.0, fired: false, type: 'gates', leftGate: { op: 'add', value: 4 }, rightGate: { op: 'add', value: -6 } },
      { time: 10.2, fired: false, type: 'horde', hordeSide: 'spread', runners: 11, shields: 1 },
      { time: 12.6, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'soldiers', barrelHp: 28, soldierBonus: 8 },
      { time: 14.4, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0, hazardMoveAmp: 0.52, hazardMoveFreq: 2.1, hazardHalfW: 0.22 },
      { time: 16.0, fired: false, type: 'gates', leftGate: { op: 'mul', value: 2 }, rightGate: { op: 'add', value: 7 } },
      { time: 18.4, fired: false, type: 'horde', hordeSide: 'left', runners: 10, shields: 1, brutes: 1 },
      { time: 20.6, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'shotgun', barrelHp: 42 },
      { time: 22.8, fired: false, type: 'horde', hordeSide: 'spread', runners: 13, shields: 1 + extraTough, brutes: 1 },
      { time: 25.0, fired: false, type: 'gates', leftGate: { op: 'add', value: -9 }, rightGate: { op: 'add', value: 6 } },
    ];
    return {
      level,
      duration: Math.round(28 / paceDiv),
      startSquad: 3,
      gateSpeed: 138 * speedScale,
      enemySpeedMult: 1.06 * speedScale,
      enemyHpMult: 1.12 * diffMult,
      gateHitsPerTick: 2.2 * (1 + (diffMult - 1) * 0.2),
      bossHp: Math.round(460 * diffMult),
      bossSpeed: 24 * speedScale,
      bossAttackInterval: Math.max(1.5, 2.75 / diffMult),
      bossName: 'BRIDGE TITAN',
      diffMult,
      rewardMult,
      events: scaleEvents(events),
    };
  }

  if (level === 2) {
    const events: ScheduledEvent[] = [
      { time: 0.9, fired: false, type: 'gates', leftGate: { op: 'add', value: -7 }, rightGate: { op: 'add', value: 4 } },
      { time: 2.8, fired: false, type: 'horde', hordeSide: 'left', runners: 9, shields: 1 },
      { time: 4.8, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'shotgun', barrelHp: 22 },
      { time: 6.4, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0, hazardMoveAmp: 0.56, hazardMoveFreq: 2.3, hazardHalfW: 0.22 },
      { time: 8.0, fired: false, type: 'gates', leftGate: { op: 'add', value: -6 }, rightGate: { op: 'add', value: -8 } },
      { time: 10.2, fired: false, type: 'horde', hordeSide: 'spread', runners: 12, shields: 2, brutes: 1 },
      { time: 12.6, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'laser', barrelHp: 40 },
      { time: 14.3, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: -0.48, hazardHalfW: 0.36 },
      { time: 15.8, fired: false, type: 'gates', leftGate: { op: 'add', value: 8 }, rightGate: { op: 'mul', value: 2 } },
      { time: 18.2, fired: false, type: 'horde', hordeSide: 'right', runners: 13, shields: 2, brutes: 2 },
      { time: 20.6, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'soldiers', barrelHp: 48, soldierBonus: 10 },
      { time: 22.1, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: 0.45, hazardHalfW: 0.36 },
      { time: 23.8, fired: false, type: 'horde', hordeSide: 'spread', runners: 15, shields: 2 + extraTough, brutes: 1 },
      { time: 26.4, fired: false, type: 'gates', leftGate: { op: 'div', value: 2 }, rightGate: { op: 'add', value: -11 } },
    ];
    return {
      level,
      duration: Math.round(30 / paceDiv),
      startSquad: 4,
      gateSpeed: 144 * speedScale,
      enemySpeedMult: 1.12 * speedScale,
      enemyHpMult: 1.3 * diffMult,
      gateHitsPerTick: 2.45 * (1 + (diffMult - 1) * 0.22),
      bossHp: Math.round(780 * diffMult),
      bossSpeed: 25 * speedScale,
      bossAttackInterval: Math.max(1.4, 2.5 / diffMult),
      bossName: 'IRON JUGGERNAUT',
      diffMult,
      rewardMult,
      events: scaleEvents(events),
    };
  }

  if (level === 3) {
    const events: ScheduledEvent[] = [
      { time: 0.9, fired: false, type: 'gates', leftGate: { op: 'add', value: 5 }, rightGate: { op: 'add', value: -9 } },
      { time: 2.8, fired: false, type: 'horde', hordeSide: 'spread', runners: 11, shields: 1 },
      { time: 4.8, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'minigun', barrelHp: 28 },
      { time: 6.3, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: 0.48, hazardHalfW: 0.37 },
      { time: 7.9, fired: false, type: 'gates', leftGate: { op: 'div', value: 2 }, rightGate: { op: 'add', value: -10 } },
      { time: 10.2, fired: false, type: 'horde', hordeSide: 'right', runners: 13, shields: 2, brutes: 2 },
      { time: 12.6, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'rocket', barrelHp: 50 },
      { time: 14.2, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0, hazardMoveAmp: 0.6, hazardMoveFreq: 2.55, hazardHalfW: 0.22 },
      { time: 15.8, fired: false, type: 'gates', leftGate: { op: 'mul', value: 2 }, rightGate: { op: 'add', value: -7 } },
      { time: 18.2, fired: false, type: 'horde', hordeSide: 'spread', runners: 16, shields: 3, brutes: 2 },
      { time: 20.8, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'laser', barrelHp: 62 },
      { time: 22.4, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: -0.48, hazardHalfW: 0.37 },
      { time: 24.0, fired: false, type: 'horde', hordeSide: 'left', runners: 15, shields: 2 + extraTough, brutes: 3 },
      { time: 26.2, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0.15, hazardMoveAmp: 0.55, hazardMoveFreq: 2.8, hazardHalfW: 0.23 },
      { time: 27.6, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'soldiers', barrelHp: 58, soldierBonus: 12 },
      { time: 29.4, fired: false, type: 'gates', leftGate: { op: 'add', value: -13 }, rightGate: { op: 'mul', value: 2 } },
    ];
    return {
      level,
      duration: Math.round(33 / paceDiv),
      startSquad: 4,
      gateSpeed: 150 * speedScale,
      enemySpeedMult: 1.18 * speedScale,
      enemyHpMult: 1.52 * diffMult,
      gateHitsPerTick: 2.75 * (1 + (diffMult - 1) * 0.22),
      bossHp: Math.round(1150 * diffMult),
      bossSpeed: 26 * speedScale,
      bossAttackInterval: Math.max(1.3, 2.3 / diffMult),
      bossName: 'CRIMSON WARLORD',
      diffMult,
      rewardMult,
      events: scaleEvents(events),
    };
  }

  if (level === 4) {
    const events: ScheduledEvent[] = [
      { time: 0.9, fired: false, type: 'gates', leftGate: { op: 'add', value: -8 }, rightGate: { op: 'add', value: 6 } },
      { time: 2.7, fired: false, type: 'horde', hordeSide: 'spread', runners: 13, shields: 2, brutes: 1 },
      { time: 4.7, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'laser', barrelHp: 34 },
      { time: 6.2, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0, hazardMoveAmp: 0.62, hazardMoveFreq: 2.7, hazardHalfW: 0.23 },
      { time: 7.8, fired: false, type: 'gates', leftGate: { op: 'add', value: -11 }, rightGate: { op: 'div', value: 2 } },
      { time: 10.0, fired: false, type: 'horde', hordeSide: 'left', runners: 16, shields: 3, brutes: 2 },
      { time: 12.2, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: 0.48, hazardHalfW: 0.38 },
      { time: 13.4, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'minigun', barrelHp: 52 },
      { time: 15.6, fired: false, type: 'gates', leftGate: { op: 'mul', value: 2 }, rightGate: { op: 'add', value: 12 } },
      { time: 17.8, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: -0.48, hazardHalfW: 0.38 },
      { time: 19.2, fired: false, type: 'horde', hordeSide: 'spread', runners: 18, shields: 3, brutes: 3 },
      { time: 21.8, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'rocket', barrelHp: 70 },
      { time: 23.4, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0, hazardMoveAmp: 0.64, hazardMoveFreq: 3.0, hazardHalfW: 0.23 },
      { time: 24.8, fired: false, type: 'gates', leftGate: { op: 'add', value: -15 }, rightGate: { op: 'add', value: -12 } },
      { time: 27.2, fired: false, type: 'horde', hordeSide: 'right', runners: 18, shields: 3 + extraTough, brutes: 3 },
      { time: 29.4, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'soldiers', barrelHp: 68, soldierBonus: 14 },
      { time: 31.4, fired: false, type: 'gates', leftGate: { op: 'add', value: 14 }, rightGate: { op: 'mul', value: 2 } },
    ];
    return {
      level,
      duration: Math.round(35 / paceDiv),
      startSquad: 5,
      gateSpeed: 156 * speedScale,
      enemySpeedMult: 1.24 * speedScale,
      enemyHpMult: 1.78 * diffMult,
      gateHitsPerTick: 3.05 * (1 + (diffMult - 1) * 0.24),
      bossHp: Math.round(1600 * diffMult),
      bossSpeed: 27 * speedScale,
      bossAttackInterval: Math.max(1.2, 2.1 / diffMult),
      bossName: 'DREAD COLOSSUS',
      diffMult,
      rewardMult,
      events: scaleEvents(events),
    };
  }

  if (level === 5) {
    const events: ScheduledEvent[] = [
      { time: 0.85, fired: false, type: 'gates', leftGate: { op: 'add', value: -10 }, rightGate: { op: 'add', value: 6 } },
      { time: 2.6, fired: false, type: 'horde', hordeSide: 'spread', runners: 15, shields: 2, brutes: 1 },
      { time: 4.5, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'shotgun', barrelHp: 36 },
      { time: 6.0, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: 0.48, hazardHalfW: 0.39 },
      { time: 7.4, fired: false, type: 'gates', leftGate: { op: 'div', value: 2 }, rightGate: { op: 'add', value: -13 } },
      { time: 9.6, fired: false, type: 'horde', hordeSide: 'right', runners: 18, shields: 3, brutes: 2 },
      { time: 11.4, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0, hazardMoveAmp: 0.65, hazardMoveFreq: 3.0, hazardHalfW: 0.23 },
      { time: 12.8, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'laser', barrelHp: 58 },
      { time: 15.0, fired: false, type: 'gates', leftGate: { op: 'mul', value: 2 }, rightGate: { op: 'add', value: -11 } },
      { time: 17.0, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: -0.48, hazardHalfW: 0.39 },
      { time: 18.4, fired: false, type: 'horde', hordeSide: 'spread', runners: 20, shields: 4, brutes: 3 },
      { time: 20.8, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'rocket', barrelHp: 78 },
      { time: 22.4, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0, hazardMoveAmp: 0.66, hazardMoveFreq: 3.3, hazardHalfW: 0.24 },
      { time: 23.8, fired: false, type: 'gates', leftGate: { op: 'add', value: -17 }, rightGate: { op: 'add', value: -13 } },
      { time: 26.2, fired: false, type: 'horde', hordeSide: 'left', runners: 20, shields: 4 + extraTough, brutes: 4 },
      { time: 28.4, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: 0.0, hazardHalfW: 0.34 },
      { time: 29.8, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'minigun', barrelHp: 86 },
      { time: 31.6, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'soldiers', barrelHp: 74, soldierBonus: 16 },
      { time: 33.4, fired: false, type: 'gates', leftGate: { op: 'mul', value: 2 }, rightGate: { op: 'add', value: 16 } },
    ];
    return {
      level,
      duration: Math.round(37 / paceDiv),
      startSquad: 5,
      gateSpeed: Math.min(182, 162 * speedScale),
      enemySpeedMult: 1.3 * speedScale,
      enemyHpMult: 2.05 * diffMult,
      gateHitsPerTick: 3.25 * (1 + (diffMult - 1) * 0.24),
      bossHp: Math.round(2150 * diffMult),
      bossSpeed: Math.min(33, 28 * speedScale),
      bossAttackInterval: Math.max(1.1, 1.95 / diffMult),
      bossName: 'OMEGA BRIDGE TITAN',
      diffMult,
      rewardMult,
      events: scaleEvents(events),
    };
  }

  // Level 6+ — HYPERION OVERDRIVE (Twin red gates, double sawblades, brutal shield waves!)
  const events: ScheduledEvent[] = [
    { time: 0.8, fired: false, type: 'gates', leftGate: { op: 'add', value: -12 }, rightGate: { op: 'add', value: -8 } },
    { time: 2.5, fired: false, type: 'horde', hordeSide: 'spread', runners: 18, shields: 3, brutes: 2 },
    { time: 4.3, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'laser', barrelHp: Math.round(44 * extraScale) },
    { time: 5.7, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0, hazardMoveAmp: 0.68, hazardMoveFreq: 3.2, hazardHalfW: 0.23 },
    { time: 7.2, fired: false, type: 'gates', leftGate: { op: 'div', value: 2 }, rightGate: { op: 'add', value: -15 } },
    { time: 9.2, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: 0.48, hazardHalfW: 0.39 },
    { time: 10.6, fired: false, type: 'horde', hordeSide: 'right', runners: 22, shields: 4, brutes: 3 },
    { time: 12.6, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'rocket', barrelHp: Math.round(68 * extraScale) },
    { time: 14.4, fired: false, type: 'gates', leftGate: { op: 'mul', value: 2 }, rightGate: { op: 'div', value: 2 } },
    { time: 16.4, fired: false, type: 'hazard', hazardKind: 'barricade', hazardLane: -0.48, hazardHalfW: 0.39 },
    { time: 17.8, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: 0.1, hazardMoveAmp: 0.66, hazardMoveFreq: 3.5, hazardHalfW: 0.24 },
    { time: 19.2, fired: false, type: 'horde', hordeSide: 'spread', runners: 24, shields: 5, brutes: 4 },
    { time: 21.8, fired: false, type: 'barrel', barrelSide: 'left', barrelReward: 'minigun', barrelHp: Math.round(86 * extraScale) },
    { time: 23.6, fired: false, type: 'gates', leftGate: { op: 'add', value: -20 }, rightGate: { op: 'add', value: -16 } },
    { time: 26.0, fired: false, type: 'horde', hordeSide: 'left', runners: 24, shields: 5 + extraTough, brutes: 4 },
    { time: 28.4, fired: false, type: 'hazard', hazardKind: 'sawblade', hazardLane: -0.1, hazardMoveAmp: 0.68, hazardMoveFreq: 3.7, hazardHalfW: 0.24 },
    { time: 30.0, fired: false, type: 'barrel', barrelSide: 'right', barrelReward: 'soldiers', barrelHp: Math.round(88 * extraScale), soldierBonus: 20 },
    { time: 32.0, fired: false, type: 'gates', leftGate: { op: 'mul', value: 2 }, rightGate: { op: 'mul', value: 2 } },
    { time: 34.2, fired: false, type: 'horde', hordeSide: 'spread', runners: 26, shields: 5, brutes: 4 },
  ];
  return {
    level,
    duration: Math.round(39 / paceDiv),
    startSquad: 6 + Math.min(3, extraTier),
    gateSpeed: Math.min(194, (170 + extraTier * 4) * speedScale),
    enemySpeedMult: (1.36 + extraTier * 0.05) * speedScale,
    enemyHpMult: 2.38 * extraScale * diffMult,
    gateHitsPerTick: (3.5 + extraTier * 0.25) * (1 + (diffMult - 1) * 0.24),
    bossHp: Math.round(2950 * extraScale * diffMult),
    bossSpeed: Math.min(35, (30 + extraTier * 1) * speedScale),
    bossAttackInterval: Math.max(0.95, 1.72 / diffMult),
    bossName: extraTier > 0 ? `HYPERION MK.${extraTier + 2}` : 'HYPERION DESTROYER',
    diffMult,
    rewardMult,
    events: scaleEvents(events),
  };
}

function createInitialState(
  level: number,
  difficulty?: Difficulty,
  startSquadBonus = 0
): GameState {
  const diff: Difficulty = difficulty ?? 'normal';
  const config = buildLevelConfig(level, diff);
  return {
    phase: 'ready',
    level,
    difficulty: diff,
    diffMult: config.diffMult,
    rewardMult: config.rewardMult,
    config,
    elapsed: 0,
    scrollOffset: 0,
    waterPhase: 0,
    nextId: 1,
    nextPairId: 1,

    playerLaneX: 0,
    targetLaneX: 0,
    squadCount: config.startSquad + startSquadBonus,
    squadPulse: 0,
    squadDamageFlash: 0,
    weapon: 'rifle',
    weaponTier: 1,
    fireCooldown: 0,
    recoil: 0,

    feverCharge: 0,
    feverTimer: 0,
    feverPulse: 0,
    dashTimer: 0,
    dashCd: 0,

    bullets: [],
    gates: [],
    barrels: [],
    enemies: [],
    hazards: [],
    bossAttacks: [],
    muzzles: [],

    bossWarningTimer: 0,
    bossSpawned: false,
    bossDefeated: false,
    winDelayTimer: 0,
    fireworksTimer: 0,
    outcomeSent: false,
    finishLineY: null,

    score: 0,
    coinsEarned: 0,
    kills: 0,
    trailColorIdx: 0,
    lastHudSync: 0,
    lastHudKey: '',
    lastSparkSoundAt: -1,

    pointerActive: false,
    activePointerId: null,
    keys: { left: false, right: false },
  };
}

function formatGateLabel(op: GateOp, value: number): string {
  if (op === 'mul') return `×${value}`;
  if (op === 'div') return `÷${value}`;
  return value >= 0 ? `+${value}` : `${value}`;
}

function isGatePositive(op: GateOp, value: number): boolean {
  if (op === 'mul') return true;
  if (op === 'div') return false;
  return value >= 0;
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function BridgeBlitz({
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
}: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startSquadLvl = loadout?.upgrades['bb-start-squad'] ?? 0;
  const stateRef = useRef<GameState>(createInitialState(level, difficulty, startSquadLvl * 3));
  const fxRef = useRef<EffectsManager>(new EffectsManager());

  // Latest callbacks & loadout in refs so RAF loop stays clean and stable
  const callbacksRef = useRef({ onHudChange, onWin, onLose, onConsumeItem });
  callbacksRef.current = { onHudChange, onWin, onLose, onConsumeItem };

  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const activateFeverCell = () => {
    const s = stateRef.current;
    const fx = fxRef.current;
    const cellsLeft = loadoutRef.current?.consumables['bb-fever-cell'] ?? 0;
    if (s.phase !== 'playing' || s.feverTimer > 0 || cellsLeft <= 0) return false;

    callbacksRef.current.onConsumeItem?.('bb-fever-cell');
    s.feverCharge = 0;
    s.feverTimer = 4.5;
    s.feverPulse = 0;

    const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
    const px = projectX(s.playerLaneX, PLAYER_Y);
    fx.addShake(11);
    fx.ring(px, PLAYER_Y - 12, trailSkin.primary, 32);
    fx.ring(px, PLAYER_Y - 12, '#FACC15', 22);
    for (let c = 0; c < trailSkin.colors.length; c++) {
      fx.burst(
        px,
        PLAYER_Y - 12,
        trailSkin.colors[c],
        Math.max(5, Math.round(24 / trailSkin.colors.length)),
        240,
        5,
        170,
        c % 2 === 0 ? 'square' : 'circle'
      );
    }
    fx.popup(GAME_W * 0.5, PLAYER_Y - 88, '⚡ CELL OVERDRIVE!', '#FDE047', 1.38, '#78350F');
    audio.playUpgrade();
    audio.playGatePositive();
    return true;
  };
  const activateFeverCellRef = useRef(activateFeverCell);
  activateFeverCellRef.current = activateFeverCell;

  // Sync audio mute state
  useEffect(() => {
    audio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // Reset state whenever level, difficulty, or restartSignal changes
  useEffect(() => {
    const bonus = (loadoutRef.current?.upgrades['bb-start-squad'] ?? 0) * 3;
    const next = createInitialState(level, difficulty, bonus);
    stateRef.current = next;
    fxRef.current.clear();

    callbacksRef.current.onHudChange({
      phase: 'ready',
      level,
      maxLevel: MAX_LEVEL,
      score: 0,
      coinsEarned: 0,
      headline: `SQUAD: ${next.squadCount}`,
      progress: 0,
      badge: `${WEAPON_META.rifle.badgeIcon} ${WEAPON_META.rifle.label}`,
      message: 'Dodge hazards, shoot gates & barrels!',
    });
  }, [level, difficulty, restartSignal]);

  // Keep starting squad synced during ready phase if upgrade is purchased in shop
  useEffect(() => {
    const s = stateRef.current;
    if (s.phase === 'ready') {
      const target = s.config.startSquad + startSquadLvl * 3;
      if (s.squadCount !== target) {
        s.squadCount = target;
        callbacksRef.current.onHudChange({
          phase: 'ready',
          level: s.level,
          maxLevel: MAX_LEVEL,
          score: 0,
          coinsEarned: 0,
          headline: `SQUAD: ${s.squadCount}`,
          progress: 0,
          badge: `${WEAPON_META.rifle.badgeIcon} ${WEAPON_META.rifle.label}`,
          message: 'Dodge hazards, shoot gates & barrels!',
        });
      }
    }
  }, [startSquadLvl]);

  // Keyboard controls (Left/Right / A/D / E for Overdrive Cell)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      const s = stateRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        audio.unlock();
        s.keys.left = true;
        if (s.phase === 'ready') s.phase = 'playing';
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        audio.unlock();
        s.keys.right = true;
        if (s.phase === 'ready') s.phase = 'playing';
      } else if (e.key === 'e' || e.key === 'E') {
        audio.unlock();
        activateFeverCellRef.current();
      } else if (e.key === ' ' || e.key === 'Shift') {
        e.preventDefault();
        audio.unlock();
        if (s.phase === 'ready') {
          s.phase = 'playing';
        } else if (s.phase === 'playing' && s.dashCd <= 0) {
          s.dashTimer = 0.28;
          s.dashCd = 2.0;
          const dir = s.keys.left ? -1 : s.keys.right ? 1 : s.playerLaneX >= 0 ? -1 : 1;
          s.targetLaneX = clamp(s.playerLaneX + dir * 0.62, -0.84, 0.84);
          s.playerLaneX = s.targetLaneX;
          audio.playDash();
          const px = projectX(s.playerLaneX, PLAYER_Y);
          fxRef.current.ring(px, PLAYER_Y - 6, '#38BDF8', 22);
          fxRef.current.burst(px, PLAYER_Y - 6, '#38BDF8', 12, 200, 3.5, 180);
          fxRef.current.popup(clamp(px, 64, GAME_W - 64), PLAYER_Y - 46, '⚡ TACTICAL DASH!', '#38BDF8', 0.96);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        s.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        s.keys.right = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main 60fps Game Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const syncHud = (s: GameState, nowSec: number, force = false) => {
      const progress = s.bossSpawned
        ? 1
        : clamp(s.elapsed / s.config.duration, 0, 1);
      const wMeta = WEAPON_META[s.weapon];
      const tierStr = s.weapon !== 'rifle' && s.weaponTier > 1 ? ` LV.${s.weaponTier}` : '';
      const badge =
        s.feverTimer > 0
          ? `🔥 OVERDRIVE • ${wMeta.label}`
          : `${wMeta.badgeIcon} ${wMeta.label}${tierStr}`;
      const hudKey = `${s.phase}|${s.squadCount}|${Math.round(progress * 100)}|${badge}|${s.score}|${s.coinsEarned}`;
      if (!force && (hudKey === s.lastHudKey || nowSec - s.lastHudSync < 0.09)) {
        return;
      }
      s.lastHudSync = nowSec;
      s.lastHudKey = hudKey;
      callbacksRef.current.onHudChange({
        phase: s.phase,
        level: s.level,
        maxLevel: MAX_LEVEL,
        score: s.score,
        coinsEarned: s.coinsEarned,
        headline: `SQUAD: ${s.squadCount}`,
        progress,
        badge,
        message: s.bossSpawned
          ? `DODGE & DEFEAT ${s.config.bossName}!`
          : s.bossWarningTimer > 0
            ? 'BOSS APPROACHING!'
            : s.feverTimer > 0
              ? '🔥 FEVER OVERDRIVE ACTIVE!'
              : 'Dodge saws, shoot gates & barrels!',
      });
    };

    const addFever = (s: GameState, fx: EffectsManager, amount: number) => {
      if (s.feverTimer > 0 || s.phase !== 'playing') return;
      s.feverCharge = Math.min(100, s.feverCharge + amount);
      if (s.feverCharge >= 100) {
        s.feverCharge = 0;
        s.feverTimer = 4.5;
        s.feverPulse = 0;
        const px = projectX(s.playerLaneX, PLAYER_Y);
        fx.addShake(9);
        fx.ring(px, PLAYER_Y - 12, '#FACC15', 28);
        fx.burst(px, PLAYER_Y - 12, '#FDE047', 22, 230, 5, 160, 'square');
        fx.burst(px, PLAYER_Y - 12, '#FB923C', 14, 190, 4, 180);
        fx.popup(GAME_W * 0.5, PLAYER_Y - 86, '🔥 FEVER OVERDRIVE! 🔥', '#FDE047', 1.32, '#78350F');
        audio.playUpgrade();
        audio.playGatePositive();
      }
    };

    const spawnScheduledEvent = (s: GameState, ev: ScheduledEvent) => {
      if (ev.type === 'gates' && ev.leftGate && ev.rightGate) {
        const pairId = s.nextPairId++;
        const speed = s.config.gateSpeed;
        const hitsPerTick = s.config.gateHitsPerTick;
        s.gates.push(
          {
            id: s.nextId++,
            pairId,
            side: 'left',
            minLane: -0.94,
            maxLane: -0.04,
            y: HORIZON_Y + 8,
            speed,
            op: ev.leftGate.op,
            value: ev.leftGate.value,
            shootProgress: 0,
            hitsPerTick,
            flash: 0,
            bounce: 0,
            consumed: false,
          },
          {
            id: s.nextId++,
            pairId,
            side: 'right',
            minLane: 0.04,
            maxLane: 0.94,
            y: HORIZON_Y + 8,
            speed,
            op: ev.rightGate.op,
            value: ev.rightGate.value,
            shootProgress: 0,
            hitsPerTick,
            flash: 0,
            bounce: 0,
            consumed: false,
          }
        );
      } else if (ev.type === 'barrel' && ev.barrelReward) {
        const side = ev.barrelSide || 'left';
        const laneX = side === 'left' ? -0.52 : 0.52;
        const hp = ev.barrelHp ?? 20;
        s.barrels.push({
          id: s.nextId++,
          laneX,
          y: HORIZON_Y + 10,
          speed: s.config.gateSpeed * 0.84,
          hp,
          maxHp: hp,
          reward: ev.barrelReward,
          soldierBonus: ev.soldierBonus ?? 8,
          rollPhase: 0,
          flash: 0,
          bounce: 0,
          broken: false,
        });
      } else if (ev.type === 'hazard' && ev.hazardKind) {
        const isSaw = ev.hazardKind === 'sawblade';
        const baseLane = ev.hazardLane ?? 0;
        const moveAmp = isSaw ? (ev.hazardMoveAmp ?? 0.52) : 0;
        const moveFreq = isSaw ? (ev.hazardMoveFreq ?? 2.2) : 0;
        const halfW = ev.hazardHalfW ?? (isSaw ? 0.22 : 0.36);
        s.hazards.push({
          id: s.nextId++,
          kind: ev.hazardKind,
          laneX: baseLane,
          baseLaneX: baseLane,
          halfLaneW: halfW,
          y: HORIZON_Y + 8,
          speed: s.config.gateSpeed * (isSaw ? 0.92 : 0.96),
          moveAmp,
          moveFreq,
          movePhase: Math.random() * Math.PI * 2,
          spinAngle: 0,
          hitCooldown: 0,
          sparkFlash: 0,
        });
      } else if (ev.type === 'horde') {
        const runners = ev.runners ?? 0;
        const brutes = ev.brutes ?? 0;
        const shields = ev.shields ?? 0;
        const side = ev.hordeSide ?? 'spread';

        const pickLane = (idx: number, total: number): number => {
          if (side === 'left') return -0.78 + Math.random() * 0.68;
          if (side === 'right') return 0.1 + Math.random() * 0.68;
          if (side === 'center') return -0.38 + Math.random() * 0.76;
          const frac = total > 1 ? idx / (total - 1) : 0.5;
          return -0.78 + frac * 1.56 + (Math.random() - 0.5) * 0.14;
        };

        // Armored Front-Line Shield Zombies march in front to soak fire
        for (let i = 0; i < shields; i++) {
          const hp = Math.round((19 + i * 2) * s.config.enemyHpMult);
          const lane =
            shields === 1
              ? clamp(pickLane(0, 1), -0.68, 0.68)
              : clamp(-0.62 + (i / (shields - 1)) * 1.24 + (Math.random() - 0.5) * 0.1, -0.76, 0.76);
          s.enemies.push({
            id: s.nextId++,
            kind: 'shield',
            laneX: lane,
            y: HORIZON_Y + 14 - Math.random() * 16,
            speed: (56 + Math.random() * 8) * s.config.enemySpeedMult,
            hp,
            maxHp: hp,
            radius: 17.5,
            damageSquad: 2,
            coinValue: 6,
            scoreValue: 95,
            bobOffset: Math.random() * Math.PI * 2,
            hitFlash: 0,
            swayPhase: Math.random() * Math.PI * 2,
            summonTimer: 0,
            stompTimer: 0,
            attackTimer: 0,
            attackCharge: 0,
          });
        }

        for (let i = 0; i < runners; i++) {
          const hp = Math.round((2.8 + Math.random() * 1.2) * s.config.enemyHpMult);
          s.enemies.push({
            id: s.nextId++,
            kind: 'runner',
            laneX: clamp(pickLane(i, runners), -0.85, 0.85),
            y: HORIZON_Y + 2 - Math.random() * 78,
            speed: (90 + Math.random() * 24) * s.config.enemySpeedMult,
            hp,
            maxHp: hp,
            radius: 12,
            damageSquad: 1,
            coinValue: 2,
            scoreValue: 25,
            bobOffset: Math.random() * Math.PI * 2,
            hitFlash: 0,
            swayPhase: Math.random() * Math.PI * 2,
            summonTimer: 0,
            stompTimer: 0,
            attackTimer: 0,
            attackCharge: 0,
          });
        }

        for (let i = 0; i < brutes; i++) {
          const hp = Math.round((16 + i * 3) * s.config.enemyHpMult);
          s.enemies.push({
            id: s.nextId++,
            kind: 'brute',
            laneX: clamp(pickLane(i, brutes), -0.76, 0.76),
            y: HORIZON_Y - 14 - i * 26,
            speed: (62 + Math.random() * 10) * s.config.enemySpeedMult,
            hp,
            maxHp: hp,
            radius: 20,
            damageSquad: 3,
            coinValue: 8,
            scoreValue: 120,
            bobOffset: Math.random() * Math.PI * 2,
            hitFlash: 0,
            swayPhase: Math.random() * Math.PI * 2,
            summonTimer: 0,
            stompTimer: 0,
            attackTimer: 0,
            attackCharge: 0,
          });
        }
      }
    };

    const spawnBoss = (s: GameState, fx: EffectsManager) => {
      s.bossSpawned = true;
      s.enemies.push({
        id: s.nextId++,
        kind: 'boss',
        laneX: 0,
        y: HORIZON_Y + 22,
        speed: s.config.bossSpeed,
        hp: s.config.bossHp,
        maxHp: s.config.bossHp,
        radius: 42,
        damageSquad: 999,
        coinValue: 65 + s.level * 22,
        scoreValue: 1500 * s.level,
        bobOffset: 0,
        hitFlash: 0,
        swayPhase: 0,
        summonTimer: 2.2 / Math.sqrt(s.diffMult),
        stompTimer: 1.4,
        attackTimer: Math.max(1.1, s.config.bossAttackInterval * 0.72),
        attackCharge: 0,
      });
      fx.addShake(11);
      fx.popup(GAME_W * 0.5, 225, s.config.bossName + '!', '#FF4D6D', 1.35, '#0F172A');
      audio.playBossHorn();
      audio.playExplosion();
    };

    const fireSquadVolley = (s: GameState) => {
      const n = Math.max(1, s.squadCount);
      const isFever = s.feverTimer > 0;
      const tierMult = 1 + (s.weaponTier - 1) * 0.42;
      const feverDmgMult = isFever ? 1.25 : 1.0;
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      const fireRateLvl = loadoutRef.current?.upgrades['bb-fire-rate'] ?? 0;
      const fireRateMult = 1 + fireRateLvl * 0.15;
      // Scale power smoothly so 3 soldiers feel punchy and 80 soldiers melt the Boss without lagging
      const powerScale = (1 + Math.pow(n, 0.68) * 0.44) * tierMult * feverDmgMult;
      const spreadLane = clamp(0.05 + Math.sqrt(n) * 0.025, 0.06, 0.24);
      const baseY = PLAYER_Y - 18;

      const pushBullet = (
        laneOffset: number,
        vLane: number,
        speed: number,
        dmg: number,
        gateDmg: number,
        radius: number,
        pierceLeft: number
      ) => {
        if (s.bullets.length >= 145) return;
        const laneX = clamp(s.playerLaneX + laneOffset, -0.92, 0.92);
        const trailColor = pickTrailColor(trailSkin, s.trailColorIdx++);
        s.bullets.push({
          id: s.nextId++,
          laneX,
          y: baseY,
          prevY: baseY,
          vLane,
          speed,
          dmg,
          gateDmg,
          radius: isFever ? radius * 1.15 : radius,
          weapon: s.weapon,
          pierceLeft,
          fever: isFever,
          trailColor,
          hitIds: new Set<number>(),
        });
      };

      const screenX = projectX(s.playerLaneX, baseY);
      const muzzleCol = pickTrailColor(trailSkin, s.trailColorIdx);

      if (s.weapon === 'rifle') {
        const streams = n >= 14 ? 3 : n >= 5 ? 2 : 1;
        const perDmg = (1.15 * powerScale) / streams;
        const perGate = clamp((1.05 + Math.sqrt(n) * 0.14) / streams, 0.45, 1.35);
        for (let i = 0; i < streams; i++) {
          const frac = streams === 1 ? 0 : (i / (streams - 1) - 0.5) * 2;
          pushBullet(frac * spreadLane * 0.75, 0, 680, perDmg, perGate, 4.2, 1);
        }
        s.fireCooldown = clamp(0.24 - Math.min(n, 30) * 0.0032, 0.11, 0.24);
        s.muzzles.push({ x: screenX, y: baseY - 4, life: 0.06, color: muzzleCol, size: isFever ? 14 : 11 });
        audio.playShoot(isFever ? 1.25 : 1.0);
      } else if (s.weapon === 'minigun') {
        const streams = 3;
        const perDmg = (1.05 * powerScale) / streams;
        const perGate = clamp((0.92 + Math.sqrt(n) * 0.1) / streams, 0.38, 1.15);
        for (let i = 0; i < streams; i++) {
          const frac = (i - 1) * 0.85;
          const jitter = (Math.random() - 0.5) * 0.04;
          pushBullet(frac * spreadLane * 0.85, jitter, 760, perDmg, perGate, 3.8, 1);
        }
        s.fireCooldown = clamp(0.115 - Math.min(n, 40) * 0.0008, 0.075, 0.115);
        s.muzzles.push({
          x: screenX + (Math.random() - 0.5) * 24,
          y: baseY - 6,
          life: 0.055,
          color: muzzleCol,
          size: isFever ? 17 : 14,
        });
        audio.playShoot(isFever ? 1.55 : 1.38);
      } else if (s.weapon === 'shotgun') {
        const pellets = 5;
        const perDmg = (1.42 * powerScale) / 3.1;
        const perGate = clamp((1.2 + Math.sqrt(n) * 0.12) / 3.4, 0.35, 1.0);
        for (let i = 0; i < pellets; i++) {
          const frac = (i / (pellets - 1) - 0.5) * 2;
          pushBullet(frac * 0.08, frac * 0.48, 660, perDmg, perGate, 4.6, 1);
        }
        s.fireCooldown = clamp(0.36 - Math.min(n, 35) * 0.0028, 0.22, 0.36);
        s.muzzles.push({ x: screenX, y: baseY - 5, life: 0.085, color: muzzleCol, size: isFever ? 22 : 19 });
        audio.playShoot(isFever ? 0.85 : 0.68);
      } else if (s.weapon === 'laser') {
        const beams = n >= 18 ? 3 : 2;
        const perDmg = (1.55 * powerScale) / beams;
        const perGate = clamp((1.25 + Math.sqrt(n) * 0.12) / beams, 0.5, 1.25);
        for (let i = 0; i < beams; i++) {
          const frac = beams === 2 ? (i === 0 ? -0.65 : 0.65) : (i - 1) * 0.85;
          pushBullet(frac * spreadLane * 0.85, 0, 860, perDmg, perGate, 4.5, 4);
        }
        s.fireCooldown = clamp(0.2 - Math.min(n, 40) * 0.0018, 0.12, 0.2);
        s.muzzles.push({ x: screenX, y: baseY - 8, life: 0.07, color: muzzleCol, size: isFever ? 18 : 15 });
        audio.playShoot(isFever ? 1.8 : 1.65);
      } else {
        // Rocket
        const rockets = n >= 22 ? 2 : 1;
        const perDmg = (2.8 * powerScale) / rockets;
        const perGate = clamp((2.1 + Math.sqrt(n) * 0.15) / rockets, 0.9, 1.85);
        for (let i = 0; i < rockets; i++) {
          const frac = rockets === 1 ? 0 : i === 0 ? -0.55 : 0.55;
          pushBullet(frac * spreadLane, 0, 560, perDmg, perGate, 7.2, 1);
        }
        s.fireCooldown = clamp(0.42 - Math.min(n, 40) * 0.0032, 0.26, 0.42);
        s.muzzles.push({ x: screenX, y: baseY - 4, life: 0.09, color: muzzleCol, size: isFever ? 21 : 18 });
        audio.playShoot(isFever ? 0.72 : 0.55);
      }

      s.fireCooldown = Math.max(0.045, s.fireCooldown / fireRateMult);
      if (isFever) {
        s.fireCooldown = Math.max(0.042, s.fireCooldown / 1.7);
      }

      s.recoil = 1;
    };

    const damageEnemy = (
      s: GameState,
      fx: EffectsManager,
      e: Enemy,
      dmg: number,
      knockback: number,
      weapon: WeaponType = 'rifle',
      isFever = false
    ) => {
      if (e.hp <= 0) return;

      // Armored Shield Zombies resist standard rifle shots, rewarding Laser/Rocket/Minigun/FEVER!
      let finalDmg = dmg;
      let shieldedHit = false;
      if (e.kind === 'shield') {
        if (weapon === 'laser' || weapon === 'rocket' || isFever) {
          finalDmg = dmg * 1.25;
        } else if (weapon === 'rifle') {
          finalDmg = dmg * 0.72;
          shieldedHit = true;
        } else if (weapon === 'shotgun') {
          finalDmg = dmg * 0.88;
          shieldedHit = true;
        }
      }

      e.hp -= finalDmg;
      e.hitFlash = 0.11;
      if (e.kind !== 'boss') {
        const kbScale = e.kind === 'shield' ? 0.35 : 1;
        e.y = Math.max(HORIZON_Y + 4, e.y - knockback * kbScale);
      }
      const ex = projectX(e.laneX, e.y);
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      const sparkColA = pickTrailColor(trailSkin, s.trailColorIdx++);
      const sparkColB = pickTrailColor(trailSkin, s.trailColorIdx);

      if (e.hp <= 0) {
        s.kills += 1;
        s.score += e.scoreValue;
        const coinAward = Math.max(1, Math.round(e.coinValue * s.rewardMult));
        s.coinsEarned += coinAward;

        if (e.kind === 'boss') {
          s.bossDefeated = true;
          s.bossAttacks.length = 0;
          s.phase = 'won';
          s.winDelayTimer = 0.95;
          s.fireworksTimer = 0;
          fx.addShake(16);
          fx.burst(ex, e.y, '#FF4D6D', 20, 260, 6, 220);
          for (let c = 0; c < trailSkin.colors.length; c++) {
            fx.burst(ex, e.y, trailSkin.colors[c], 7, 250, 5.2, 230, c % 2 === 0 ? 'square' : 'circle');
          }
          fx.ring(ex, e.y, trailSkin.primary, 26);
          fx.ring(ex, e.y, '#FFD93D', 16);
          fx.confetti(ex, e.y, 48);
          fx.popup(ex, e.y - 24, 'TITAN DEFEATED!', '#FACC15', 1.45, '#0F172A');
          audio.playExplosion();
          audio.playWin();
        } else if (e.kind === 'brute') {
          addFever(s, fx, 11);
          fx.addShake(5);
          fx.burst(ex, e.y, sparkColA, 10, 195, 4.8, 280);
          fx.burst(ex, e.y, sparkColB, 8, 170, 4.2, 290, 'square');
          fx.ring(ex, e.y, sparkColA, 15);
          fx.popup(ex, e.y - 16, `+${coinAward} 🪙`, '#FACC15', 0.95);
          audio.playExplosion();
        } else if (e.kind === 'shield') {
          addFever(s, fx, 9);
          fx.addShake(4);
          fx.burst(ex, e.y, '#CBD5E1', 10, 185, 4.5, 270, 'square');
          fx.burst(ex, e.y, sparkColA, 9, 165, 4, 250);
          fx.ring(ex, e.y, sparkColA, 14);
          fx.popup(ex, e.y - 16, `SHIELD SHATTERED!`, '#E2E8F0', 0.88, '#0F172A');
          audio.playExplosion();
        } else {
          addFever(s, fx, 4.5);
          fx.burst(ex, e.y, sparkColA, 6, 155, 3.8, 290);
          fx.burst(ex, e.y, sparkColB, 4, 130, 3.2, 300);
          audio.playPop(true);
        }
      } else {
        if (shieldedHit) {
          fx.burst(ex, e.y + 6, '#E2E8F0', 3, 125, 2.2, 240);
        } else {
          fx.burst(ex, e.y, sparkColA, 2, 95, 2.3, 220);
        }
      }
    };

    const explodeRocket = (
      s: GameState,
      fx: EffectsManager,
      laneX: number,
      y: number,
      dmg: number,
      isFever = false
    ) => {
      const rx = projectX(laneX, y);
      fx.addShake(6);
      fx.ring(rx, y, isFever ? '#FACC15' : '#FB923C', 18);
      fx.burst(rx, y, '#F97316', 14, 210, 5, 240);
      fx.burst(rx, y, '#FDE047', 8, 150, 3.5, 180);
      audio.playExplosion();

      const splashRadius = 78;
      for (const e of s.enemies) {
        if (e.hp <= 0) continue;
        const ex = projectX(e.laneX, e.y);
        const dist = Math.hypot(ex - rx, e.y - y);
        if (dist <= splashRadius + e.radius * scaleAtY(e.y)) {
          const falloff = dist < 35 ? 1 : 0.65;
          damageEnemy(s, fx, e, dmg * falloff, 8, 'rocket', isFever);
        }
      }
    };

    const applyGateShot = (s: GameState, fx: EffectsManager, g: MathGate, gateDmg: number) => {
      g.flash = 0.1;
      g.bounce = 1;
      g.shootProgress += gateDmg;

      const gx = projectX((g.minLane + g.maxLane) * 0.5, g.y);
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      const sparkA = pickTrailColor(trailSkin, s.trailColorIdx++);
      const sparkB = pickTrailColor(trailSkin, s.trailColorIdx);

      if (g.op === 'add') {
        while (g.shootProgress >= g.hitsPerTick && g.value < 60) {
          g.shootProgress -= g.hitsPerTick;
          const wasNeg = g.value < 0;
          g.value += 1;
          audio.playPop(true);
          fx.burst(gx, g.y, g.value >= 0 ? sparkA : '#FB7185', 4, 115, 3, 240);
          if (wasNeg && g.value >= 0) {
            // Iconic red -> blue flip!
            g.value = Math.max(1, g.value);
            fx.ring(gx, g.y, sparkA, 18);
            fx.burst(gx, g.y, sparkA, 9, 195, 4.5, 220);
            fx.burst(gx, g.y, sparkB, 7, 175, 4.0, 220, 'square');
            fx.popup(gx, g.y - 24, 'FLIPPED BLUE!', '#38BDF8', 1.05);
            audio.playGatePositive();
          }
        }
      } else if (g.op === 'div') {
        const flipCost = g.hitsPerTick * 4.5;
        if (g.shootProgress >= flipCost) {
          g.shootProgress = 0;
          g.op = 'add';
          g.value = 2;
          fx.ring(gx, g.y, sparkA, 20);
          fx.burst(gx, g.y, sparkA, 10, 205, 4.5, 220);
          fx.burst(gx, g.y, sparkB, 8, 180, 4.0, 220, 'square');
          fx.popup(gx, g.y - 24, 'GATE FLIPPED!', '#38BDF8', 1.1);
          audio.playGatePositive();
        }
      } else if (g.op === 'mul' && g.value < 4) {
        const upgradeCost = g.hitsPerTick * (g.value === 2 ? 7.5 : 11);
        if (g.shootProgress >= upgradeCost) {
          g.shootProgress = 0;
          g.value += 1;
          fx.ring(gx, g.y, sparkA, 22);
          fx.burst(gx, g.y, sparkA, 10, 215, 4.5, 200);
          fx.burst(gx, g.y, sparkB, 8, 190, 4.0, 200, 'square');
          fx.popup(gx, g.y - 26, `UPGRADED ×${g.value}!`, '#FDE047', 1.15);
          audio.playGatePositive();
        }
      }
    };

    const applyBarrelBreak = (s: GameState, fx: EffectsManager, b: RewardBarrel) => {
      b.broken = true;
      const bx = projectX(b.laneX, b.y);
      s.score += 250;
      s.coinsEarned += Math.max(1, Math.round(10 * s.rewardMult));
      addFever(s, fx, 18);

      fx.addShake(9);
      fx.ring(bx, b.y, '#FACC15', 22);
      fx.burst(bx, b.y, '#FACC15', 18, 220, 5, 280, 'square');
      fx.burst(bx, b.y, '#FB923C', 14, 190, 4.5, 260);
      audio.playExplosion();
      audio.playGatePositive();

      if (b.reward === 'soldiers') {
        s.squadCount = Math.min(250, s.squadCount + b.soldierBonus);
        s.squadPulse = 1;
        fx.popup(bx, b.y - 22, `+${b.soldierBonus} TROOPS!`, '#38BDF8', 1.28);
      } else {
        if (s.weapon === b.reward) {
          s.weaponTier = Math.min(3, s.weaponTier + 1);
          fx.popup(
            bx,
            b.y - 22,
            `${WEAPON_META[b.reward].label} LV.${s.weaponTier}!`,
            '#FACC15',
            1.28
          );
        } else {
          s.weapon = b.reward;
          s.weaponTier = 1;
          fx.popup(
            bx,
            b.y - 22,
            `${WEAPON_META[b.reward].label} UNLOCKED!`,
            '#FACC15',
            1.25
          );
        }
      }
    };

    const triggerLose = (s: GameState, fx: EffectsManager, reason: string) => {
      if (s.outcomeSent) return;
      s.phase = 'lost';
      s.outcomeSent = true;
      const px = projectX(s.playerLaneX, PLAYER_Y);
      fx.addShake(14);
      fx.burst(px, PLAYER_Y, '#38BDF8', 22, 220, 5, 300);
      fx.burst(px, PLAYER_Y, '#FF4D6D', 18, 200, 5, 300);
      audio.playLose();
      callbacksRef.current.onLose(reason);
    };

    const step = (dt: number, nowSec: number) => {
      const s = stateRef.current;
      const fx = fxRef.current;

      s.waterPhase += dt * 1.9;
      fx.update(dt);

      // Update muzzle flashes regardless of phase
      for (let i = s.muzzles.length - 1; i >= 0; i--) {
        s.muzzles[i].life -= dt;
        if (s.muzzles[i].life <= 0) s.muzzles.splice(i, 1);
      }

      if (s.squadPulse > 0) s.squadPulse = Math.max(0, s.squadPulse - dt * 3.5);
      if (s.squadDamageFlash > 0) s.squadDamageFlash = Math.max(0, s.squadDamageFlash - dt * 3.5);
      if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 9);

      // Smooth player movement even during 'ready'
      const moveSpeed = 1.95;
      if (s.keys.left) s.targetLaneX -= moveSpeed * dt;
      if (s.keys.right) s.targetLaneX += moveSpeed * dt;
      const maxLane = clamp(0.84 - Math.sqrt(Math.min(s.squadCount, 45)) * 0.015, 0.68, 0.84);
      s.targetLaneX = clamp(s.targetLaneX, -maxLane, maxLane);
      const followRate = 1 - Math.exp(-18 * dt);
      s.playerLaneX += (s.targetLaneX - s.playerLaneX) * followRate;

      if (s.phase === 'won') {
        s.scrollOffset += dt * 45;
        s.fireworksTimer -= dt;
        if (s.fireworksTimer <= 0) {
          s.fireworksTimer = 0.28;
          const fxX = 95 + Math.random() * (GAME_W - 190);
          const fxY = 170 + Math.random() * 240;
          fx.confetti(fxX, fxY, 22);
          fx.ring(fxX, fxY, '#FACC15', 16);
        }
        if (!s.outcomeSent) {
          s.winDelayTimer -= dt;
          if (s.winDelayTimer <= 0) {
            s.outcomeSent = true;
            const bonusCoins = Math.round((45 + s.level * 18 + Math.min(50, s.squadCount)) * s.rewardMult);
            s.coinsEarned += bonusCoins;
            s.score += s.squadCount * 40;
            syncHud(s, nowSec, true);
            callbacksRef.current.onWin(s.coinsEarned, s.score);
          }
        }
        return;
      }

      if (s.phase !== 'playing') {
        s.scrollOffset += dt * 42;
        return;
      }

      // Playing phase
      s.elapsed += dt;
      s.scrollOffset += dt * (s.bossSpawned ? 70 : 185);

      // Update FEVER OVERDRIVE timer
      if (s.feverTimer > 0) {
        s.feverTimer = Math.max(0, s.feverTimer - dt);
        s.feverPulse += dt * 12;
      }

      // Fire scheduled events along bridge run
      for (const ev of s.config.events) {
        if (!ev.fired && s.elapsed >= ev.time) {
          ev.fired = true;
          spawnScheduledEvent(s, ev);
        }
      }

      // Approach finish stripe & Boss sequence at progress = 1.0
      if (!s.bossSpawned && s.elapsed >= s.config.duration) {
        if (s.bossWarningTimer === 0 && s.finishLineY === null) {
          s.bossWarningTimer = 1.45;
          s.finishLineY = HORIZON_Y + 6;
          fx.addShake(6);
          audio.playGateNegative();
        }
      }

      if (s.finishLineY !== null) {
        s.finishLineY += dt * (s.bossSpawned ? 65 : 175);
        if (s.finishLineY > GAME_H + 40) s.finishLineY = null;
      }

      if (s.bossWarningTimer > 0) {
        s.bossWarningTimer -= dt;
        if (s.bossWarningTimer <= 0 && !s.bossSpawned) {
          s.bossWarningTimer = 0;
          spawnBoss(s, fx);
        }
      }

      // Auto-fire!
      s.fireCooldown -= dt;
      if (s.fireCooldown <= 0 && s.squadCount > 0) {
        fireSquadVolley(s);
      }

      // Update Gates
      for (const g of s.gates) {
        g.y += g.speed * dt;
        if (g.flash > 0) g.flash = Math.max(0, g.flash - dt);
        if (g.bounce > 0) g.bounce = Math.max(0, g.bounce - dt * 5.5);

        if (!g.consumed && g.y >= PLAYER_Y - 12 && g.y <= PLAYER_Y + 34) {
          const pickedSide: 'left' | 'right' = s.playerLaneX < 0 ? 'left' : 'right';
          if (g.side === pickedSide) {
            // Apply math gate and consume pair
            const prev = s.squadCount;
            let nextCount = prev;
            if (g.op === 'add') nextCount = prev + g.value;
            else if (g.op === 'mul') nextCount = Math.round(prev * g.value);
            else if (g.op === 'div') nextCount = Math.floor(prev / g.value);
            nextCount = clamp(nextCount, 0, 250);

            const delta = nextCount - prev;
            s.squadCount = nextCount;
            s.squadPulse = 1;

            // Consume both gates in this pair
            for (const other of s.gates) {
              if (other.pairId === g.pairId) other.consumed = true;
            }

            const gx = projectX((g.minLane + g.maxLane) * 0.5, g.y);
            const positive = delta >= 0;
            if (positive) {
              const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
              const burstA = pickTrailColor(trailSkin, s.trailColorIdx++);
              const burstB = pickTrailColor(trailSkin, s.trailColorIdx++);
              audio.playGatePositive();
              fx.ring(gx, g.y, burstA, 22);
              fx.burst(gx, g.y, burstA, 11, 215, 4.5, 250, 'square');
              fx.burst(gx, g.y, burstB, 8, 185, 4.0, 240);
              const label =
                g.op === 'mul'
                  ? `×${g.value} SQUAD! (+${delta})`
                  : `+${delta} SQUAD!`;
              fx.popup(gx, g.y - 26, label, burstA, 1.2);
              s.score += Math.max(50, delta * 25);
              s.coinsEarned += Math.max(2, Math.round(Math.max(3, delta * 0.8) * s.rewardMult));
              addFever(s, fx, 6);
            } else {
              audio.playGateNegative();
              s.squadDamageFlash = 1;
              fx.addShake(8);
              fx.ring(gx, g.y, '#FF4D6D', 20);
              fx.burst(gx, g.y, '#FF4D6D', 16, 190, 4.5, 280);
              fx.popup(gx, g.y - 26, `${delta} TROOPS!`, '#FF4D6D', 1.2);
            }

            if (s.squadCount <= 0) {
              triggerLose(s, fx, 'A red gate wiped out your squad!');
              return;
            }
          }
        }
      }
      s.gates = s.gates.filter((g) => !g.consumed && g.y < GAME_H + 50);

      // Update Barrels
      for (const b of s.barrels) {
        if (b.broken) continue;
        b.y += b.speed * dt;
        b.rollPhase += dt * 7.5;
        if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
        if (b.bounce > 0) b.bounce = Math.max(0, b.bounce - dt * 5.5);

        // If barrel reaches player unbroken, it shatters harmlessly past the bridge
        if (b.y >= PLAYER_Y + 12) {
          const bx = projectX(b.laneX, b.y);
          const px = projectX(s.playerLaneX, PLAYER_Y);
          if (Math.abs(bx - px) < 52) {
            b.broken = true;
            fx.burst(bx, b.y, '#94A3B8', 8, 120, 4, 280);
            audio.playPop(false);
          }
        }
      }
      s.barrels = s.barrels.filter((b) => !b.broken && b.y < GAME_H + 60);

      // Update Indestructible Bridge Hazards (Spinning Sawblades & Red Concrete Barricades)
      for (const h of s.hazards) {
        h.y += h.speed * dt;
        if (h.sparkFlash > 0) h.sparkFlash = Math.max(0, h.sparkFlash - dt);
        if (h.hitCooldown > 0) h.hitCooldown = Math.max(0, h.hitCooldown - dt);
        if (h.kind === 'sawblade') {
          h.spinAngle += dt * 14;
          if (h.moveAmp > 0) {
            h.movePhase += dt * h.moveFreq;
            h.laneX = clamp(h.baseLaneX + Math.sin(h.movePhase) * h.moveAmp, -0.84, 0.84);
          }
        }

        // Squad collision with hazard — active steering required!
        if (h.hitCooldown <= 0 && h.y >= PLAYER_Y - 22 && h.y <= PLAYER_Y + 26) {
          const hx = projectX(h.laneX, h.y);
          const halfPxW = h.halfLaneW * roadHalfWidth(h.y);
          const px = projectX(s.playerLaneX, PLAYER_Y);
          const squadWidth = clamp(20 + Math.sqrt(Math.min(s.squadCount, 55)) * 4.4, 20, 48);
          if (Math.abs(hx - px) <= squadWidth * 0.72 + halfPxW) {
            h.hitCooldown = 0.34;
            h.sparkFlash = 0.14;
            if (s.dashTimer > 0) {
              // CLUTCH PHASE-GRAZE!
              s.score += 180;
              addFever(s, fx, 28);
              audio.playCrit();
              fx.ring(px, PLAYER_Y - 6, '#FDE047', 24);
              fx.burst(px, PLAYER_Y - 6, '#38BDF8', 14, 220, 3.5, 180);
              fx.popup(clamp(px, 64, GAME_W - 64), PLAYER_Y - 44, '⚡ CLUTCH GRAZE! +28% 🔥', '#FDE047', 1.12);
              continue;
            }
            const loss =
              h.kind === 'sawblade'
                ? clamp(Math.ceil(s.squadCount * 0.18), 2, 10)
                : clamp(Math.ceil(s.squadCount * 0.15), 2, 8);
            s.squadCount = Math.max(0, s.squadCount - loss);
            s.squadDamageFlash = 1;
            s.squadPulse = 1;
            fx.addShake(11);
            fx.burst(px, PLAYER_Y - 6, '#FDE047', 12, 210, 3.5, 250);
            fx.burst(px, PLAYER_Y - 6, '#FF4D6D', 10, 175, 4, 280);
            fx.ring(px, PLAYER_Y - 6, '#FB923C', 18);
            fx.popup(
              clamp(px, 60, GAME_W - 60),
              PLAYER_Y - 40,
              h.kind === 'sawblade' ? `-${loss} 🪚` : `-${loss} 🚧`,
              '#FF4D6D',
              1.15
            );
            audio.playSlash();
            audio.playGateNegative();
            if (s.squadCount <= 0) {
              triggerLose(
                s,
                fx,
                h.kind === 'sawblade'
                  ? 'Spinning sawblades shredded your squad!'
                  : 'Your squad slammed into a concrete barricade!'
              );
              return;
            }
          }
        }
      }
      s.hazards = s.hazards.filter((h) => h.y < GAME_H + 65);

      // Update Enemies
      for (const e of s.enemies) {
        if (e.hp <= 0) continue;
        e.y += e.speed * dt;
        e.bobOffset += dt * (e.kind === 'boss' ? 4.5 : 10);
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

        if (e.kind === 'boss') {
          e.swayPhase += dt * 0.95;
          e.laneX = Math.sin(e.swayPhase) * 0.34;
          e.stompTimer -= dt;
          if (e.stompTimer <= 0) {
            e.stompTimer = 1.45;
            fx.addShake(4);
          }

          // Boss Counter-Attacks: Telegraphed Molten Shockwave Orbs & Slam Lanes!
          e.attackTimer -= dt;
          if (e.attackTimer <= 0.45 && e.attackTimer > 0) {
            e.attackCharge = clamp(1 - e.attackTimer / 0.45, 0, 1);
          } else {
            e.attackCharge = Math.max(0, e.attackCharge - dt * 3);
          }
          if (e.attackTimer <= 0 && e.y < PLAYER_Y - 125) {
            e.attackTimer = s.config.bossAttackInterval;
            e.attackCharge = 1;
            const useSlam = Math.random() < (s.level >= 2 || e.hp < e.maxHp * 0.65 ? 0.52 : 0.35);
            const telegraphDur = Math.max(0.85, 1.12 - (s.diffMult - 1) * 0.2);

            if (useSlam) {
              // Slam Lane shockwave targeting player's current lane (+ optional 2nd lane on high level/difficulty, always leaving a safe lane!)
              const laneChoices = [-0.58, 0, 0.58];
              let primaryIdx = 1;
              if (s.playerLaneX < -0.25) primaryIdx = 0;
              else if (s.playerLaneX > 0.25) primaryIdx = 2;

              const targets = [laneChoices[primaryIdx]];
              if (s.level >= 3 || s.diffMult >= 1.3) {
                const otherIndices = [0, 1, 2].filter((idx) => idx !== primaryIdx);
                const pick = otherIndices[Math.floor(Math.random() * otherIndices.length)];
                targets.push(laneChoices[pick]);
              }

              for (const lane of targets) {
                s.bossAttacks.push({
                  id: s.nextId++,
                  kind: 'slamLane',
                  laneX: lane,
                  halfLaneW: 0.27,
                  y: e.y + 20,
                  telegraph: telegraphDur,
                  maxTelegraph: telegraphDur,
                  active: false,
                  eruptTimer: 0.36,
                  speed: 0,
                  hitApplied: false,
                });
              }
              fx.popup(GAME_W * 0.5, e.y + 42, '⚠️ DODGE SLAM!', '#FDE047', 1.1, '#7F1D1D');
              audio.playBossHorn();
            } else {
              // Molten Shockwave Orb aimed down player's lane
              const aimLane = clamp(s.playerLaneX, -0.68, 0.68);
              s.bossAttacks.push({
                id: s.nextId++,
                kind: 'moltenOrb',
                laneX: aimLane,
                halfLaneW: 0.24,
                y: e.y + 24,
                telegraph: 0.72,
                maxTelegraph: 0.72,
                active: false,
                eruptTimer: 0,
                speed: 375 + s.level * 24 + (s.diffMult - 1) * 55,
                hitApplied: false,
              });
              fx.popup(projectX(aimLane, e.y + 48), e.y + 48, '🔥 INCOMING!', '#FB923C', 1.0, '#450A0A');
              audio.playZap();
            }
          }

          e.summonTimer -= dt;
          if (e.summonTimer <= 0 && e.y < PLAYER_Y - 120) {
            e.summonTimer = Math.max(2.1, (3.4 - s.level * 0.2) / Math.sqrt(s.diffMult));
            const summonCount = 2 + Math.min(2, Math.floor(s.level / 2));
            for (let k = 0; k < summonCount; k++) {
              const sideSign = k % 2 === 0 ? -1 : 1;
              const hp = Math.round(2.8 * s.config.enemyHpMult);
              s.enemies.push({
                id: s.nextId++,
                kind: 'mini',
                laneX: clamp(e.laneX + sideSign * (0.28 + Math.random() * 0.26), -0.84, 0.84),
                y: e.y + 14 + Math.random() * 14,
                speed: 118 * s.config.enemySpeedMult,
                hp,
                maxHp: hp,
                radius: 10.5,
                damageSquad: 1,
                coinValue: 1,
                scoreValue: 20,
                bobOffset: Math.random() * Math.PI * 2,
                hitFlash: 0,
                swayPhase: 0,
                summonTimer: 0,
                stompTimer: 0,
                attackTimer: 0,
                attackCharge: 0,
              });
            }
          }

          if (e.y >= PLAYER_Y - 34) {
            s.squadCount = 0;
            triggerLose(s, fx, `The ${s.config.bossName} crushed your squad!`);
            return;
          }
        } else {
          // Slight homing toward player when close for tense arcade feel
          if (e.y > PLAYER_Y - 210) {
            const pull = clamp(s.playerLaneX - e.laneX, -1, 1);
            e.laneX += pull * dt * 0.42;
          }

          // Check squad collision
          if (e.y >= PLAYER_Y - 22 && e.y <= PLAYER_Y + 30) {
            const ex = projectX(e.laneX, e.y);
            const px = projectX(s.playerLaneX, PLAYER_Y);
            const squadWidth = clamp(24 + Math.sqrt(Math.min(s.squadCount, 55)) * 5.2, 24, 58);
            if (Math.abs(ex - px) <= squadWidth + e.radius * 0.7) {
              e.hp = 0;
              s.squadCount = Math.max(0, s.squadCount - e.damageSquad);
              s.squadDamageFlash = 1;
              s.squadPulse = 1;
              fx.addShake(e.kind === 'brute' ? 9 : 5);
              fx.burst(ex, e.y, '#FF4D6D', 10, 160, 4, 280);
              fx.popup(ex, PLAYER_Y - 34, `-${e.damageSquad}`, '#FF4D6D', 1.0);
              audio.playGateNegative();
              if (s.squadCount <= 0) {
                triggerLose(s, fx, 'Your squad was wiped out!');
                return;
              }
            }
          }
        }
      }

      // Update Boss Counter-Attacks (Molten Orbs & Slam Lanes)
      for (let i = s.bossAttacks.length - 1; i >= 0; i--) {
        const atk = s.bossAttacks[i];
        if (!atk.active) {
          atk.telegraph -= dt;
          if (atk.telegraph <= 0) {
            atk.active = true;
            if (atk.kind === 'slamLane') {
              const sx = projectX(atk.laneX, PLAYER_Y);
              fx.addShake(11);
              fx.ring(sx, PLAYER_Y - 10, '#F97316', 28);
              fx.burst(sx, PLAYER_Y - 20, '#F97316', 18, 220, 5, 210);
              fx.burst(sx, PLAYER_Y - 20, '#FDE047', 12, 175, 3.8, 190);
              audio.playExplosion();
            } else {
              audio.playShoot(0.5);
            }
          }
        } else if (atk.kind === 'slamLane') {
          if (!atk.hitApplied) {
            atk.hitApplied = true;
            if (Math.abs(s.playerLaneX - atk.laneX) <= atk.halfLaneW + 0.14) {
              const loss = clamp(Math.ceil(s.squadCount * 0.24), 3, 14);
              s.squadCount = Math.max(0, s.squadCount - loss);
              s.squadDamageFlash = 1;
              s.squadPulse = 1;
              const px = projectX(s.playerLaneX, PLAYER_Y);
              fx.addShake(13);
              fx.burst(px, PLAYER_Y, '#FF4D6D', 14, 210, 4.5, 250);
              fx.popup(clamp(px, 60, GAME_W - 60), PLAYER_Y - 46, `-${loss} 🔥`, '#FF4D6D', 1.2);
              audio.playGateNegative();
              if (s.squadCount <= 0) {
                triggerLose(s, fx, `${s.config.bossName}'s molten slam wiped out your squad!`);
                return;
              }
            }
          }
          atk.eruptTimer -= dt;
          if (atk.eruptTimer <= 0) {
            s.bossAttacks.splice(i, 1);
          }
        } else {
          // Active Molten Shockwave Orb flying down the bridge
          atk.y += atk.speed * dt;
          if (!atk.hitApplied && atk.y >= PLAYER_Y - 24 && atk.y <= PLAYER_Y + 26) {
            const ox = projectX(atk.laneX, atk.y);
            const px = projectX(s.playerLaneX, PLAYER_Y);
            const halfPx = atk.halfLaneW * roadHalfWidth(atk.y);
            const squadWidth = clamp(20 + Math.sqrt(Math.min(s.squadCount, 55)) * 4.2, 20, 46);
            if (Math.abs(ox - px) <= halfPx + squadWidth * 0.65) {
              atk.hitApplied = true;
              const loss = clamp(Math.ceil(s.squadCount * 0.2), 2, 12);
              s.squadCount = Math.max(0, s.squadCount - loss);
              s.squadDamageFlash = 1;
              s.squadPulse = 1;
              fx.addShake(12);
              fx.ring(ox, PLAYER_Y, '#FB923C', 24);
              fx.burst(ox, PLAYER_Y, '#F97316', 18, 230, 5, 240);
              fx.popup(clamp(ox, 60, GAME_W - 60), PLAYER_Y - 44, `-${loss} 💥`, '#FF4D6D', 1.18);
              audio.playExplosion();
              audio.playGateNegative();
              s.bossAttacks.splice(i, 1);
              if (s.squadCount <= 0) {
                triggerLose(s, fx, `${s.config.bossName}'s molten orb obliterated your squad!`);
                return;
              }
              continue;
            }
          }
          if (atk.y > GAME_H + 40) {
            s.bossAttacks.splice(i, 1);
          }
        }
      }

      // Update Bullets & Resolve Collisions (front-to-back priority)
      for (let i = s.bullets.length - 1; i >= 0; i--) {
        const b = s.bullets[i];
        b.prevY = b.y;
        b.y -= b.speed * dt;
        b.laneX += b.vLane * dt;

        if (b.y < HORIZON_Y - 10 || b.laneX < -1.06 || b.laneX > 1.06) {
          s.bullets.splice(i, 1);
          continue;
        }

        const bx = projectX(b.laneX, b.y);
        let consumed = false;

        // 0. Indestructible Bridge Hazards (bullets spark harmlessly off Sawblades & Barricades!)
        for (const h of s.hazards) {
          const sweptY = b.prevY >= h.y - 18 && b.y <= h.y + 18;
          if (sweptY && Math.abs(b.laneX - h.laneX) <= h.halfLaneW + 0.03) {
            h.sparkFlash = 0.08;
            fx.burst(bx, h.y + 6, '#FDE047', 4, 150, 2.3, 240);
            fx.burst(bx, h.y + 6, '#E2E8F0', 3, 125, 2.0, 260);
            if (nowSec - s.lastSparkSoundAt > 0.09) {
              s.lastSparkSoundAt = nowSec;
              audio.playPop(false);
            }
            if (b.weapon === 'rocket') {
              explodeRocket(s, fx, b.laneX, h.y + 6, b.dmg * 0.55, b.fever);
            }
            consumed = true;
            break;
          }
        }
        if (consumed) {
          s.bullets.splice(i, 1);
          continue;
        }

        // 1. Check Enemies
        for (const e of s.enemies) {
          if (e.hp <= 0 || b.hitIds.has(e.id)) continue;
          const sc = scaleAtY(e.y);
          const ex = projectX(e.laneX, e.y);
          const hitR = e.radius * sc + b.radius + 7;
          const sweptY = b.prevY >= e.y - hitR && b.y <= e.y + hitR;
          if (sweptY && Math.abs(bx - ex) <= hitR) {
            b.hitIds.add(e.id);
            if (b.weapon === 'rocket') {
              explodeRocket(s, fx, b.laneX, e.y, b.dmg, b.fever);
              consumed = true;
              break;
            } else {
              const kb = b.weapon === 'shotgun' ? 9 : b.weapon === 'laser' ? 3.5 : 4.5;
              damageEnemy(s, fx, e, b.dmg, kb, b.weapon, b.fever);
              b.pierceLeft -= 1;
              if (b.pierceLeft <= 0) {
                consumed = true;
                break;
              }
            }
          }
        }
        if (consumed) {
          s.bullets.splice(i, 1);
          continue;
        }

        // 2. Check Barrels
        for (const bar of s.barrels) {
          if (bar.broken || b.hitIds.has(bar.id)) continue;
          const sweptY = b.prevY >= bar.y - 26 && b.y <= bar.y + 26;
          if (sweptY && Math.abs(b.laneX - bar.laneX) <= 0.25) {
            b.hitIds.add(bar.id);
            bar.hp -= b.dmg;
            bar.flash = 0.09;
            bar.bounce = 1;
            const barX = projectX(bar.laneX, bar.y);
            fx.burst(barX, bar.y, '#FDE047', 3, 120, 2.6, 260);
            if (b.weapon === 'rocket') {
              explodeRocket(s, fx, b.laneX, bar.y, b.dmg * 0.7, b.fever);
            } else {
              audio.playPop(false);
            }
            if (bar.hp <= 0) {
              applyBarrelBreak(s, fx, bar);
            }
            consumed = true;
            break;
          }
        }
        if (consumed) {
          s.bullets.splice(i, 1);
          continue;
        }

        // 3. Check Shootable Math Gates
        for (const g of s.gates) {
          if (g.consumed || b.hitIds.has(g.id)) continue;
          const sweptY = b.prevY >= g.y - 16 && b.y <= g.y + 18;
          if (sweptY && b.laneX >= g.minLane && b.laneX <= g.maxLane) {
            b.hitIds.add(g.id);
            applyGateShot(s, fx, g, b.gateDmg);
            consumed = true;
            break;
          }
        }
        if (consumed) {
          s.bullets.splice(i, 1);
        }
      }

      // Clean dead/offscreen enemies
      s.enemies = s.enemies.filter((e) => e.hp > 0 && e.y < GAME_H + 55);

      syncHud(s, nowSec);
    };

    // ── Rendering Functions ────────────────────────────────────────────────────
    const drawBackdropAndBridge = (ctx: CanvasRenderingContext2D, s: GameState) => {
      // 1. Vibrant Sky Gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 12);
      skyGrad.addColorStop(0, '#0284C7');
      skyGrad.addColorStop(0.55, '#38BDF8');
      skyGrad.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, GAME_W, HORIZON_Y + 12);

      // Sun glow
      const sunGrad = ctx.createRadialGradient(GAME_W * 0.5, 44, 6, GAME_W * 0.5, 44, 78);
      sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
      sunGrad.addColorStop(0.4, 'rgba(253, 224, 71, 0.35)');
      sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(GAME_W * 0.5, 44, 78, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy drifting clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      const cloudShift = (s.waterPhase * 6) % (GAME_W + 120);
      const drawCloud = (cx: number, cy: number, sc: number) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 14 * sc, 0, Math.PI * 2);
        ctx.arc(cx + 15 * sc, cy - 4 * sc, 17 * sc, 0, Math.PI * 2);
        ctx.arc(cx + 31 * sc, cy, 13 * sc, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCloud((cloudShift + 20) % (GAME_W + 80) - 40, 36, 0.85);
      drawCloud((cloudShift * 0.65 + 240) % (GAME_W + 80) - 40, 52, 0.7);

      // Distant mountains / fortress horizon silhouette
      ctx.fillStyle = '#0369A1';
      ctx.beginPath();
      ctx.moveTo(0, HORIZON_Y + 2);
      ctx.lineTo(0, 74);
      ctx.lineTo(54, 58);
      ctx.lineTo(106, 76);
      ctx.lineTo(160, 62);
      ctx.lineTo(222, 74);
      ctx.lineTo(290, 55);
      ctx.lineTo(355, 72);
      ctx.lineTo(GAME_W, 60);
      ctx.lineTo(GAME_W, HORIZON_Y + 2);
      ctx.closePath();
      ctx.fill();

      // 2. Ocean Water Backdrop
      const seaGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, GAME_H);
      seaGrad.addColorStop(0, '#0284C7');
      seaGrad.addColorStop(0.5, '#0369A1');
      seaGrad.addColorStop(1, '#0C4A6E');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, HORIZON_Y, GAME_W, GAME_H - HORIZON_Y);

      // Animated water wave shimmer & sparkles on left & right of bridge
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const wy = HORIZON_Y + 18 + ((i * 44 + s.scrollOffset * 0.35) % (GAME_H - HORIZON_Y - 10));
        const wave = Math.sin(s.waterPhase + i * 1.3) * 8;
        const leftEdge = roadLeft(wy) - 18;
        const rightEdge = roadRight(wy) + 18;

        if (leftEdge > 8) {
          ctx.beginPath();
          ctx.moveTo(Math.max(4, leftEdge - 48 + wave), wy);
          ctx.lineTo(leftEdge - 6 + wave * 0.4, wy);
          ctx.stroke();
        }
        if (rightEdge < GAME_W - 8) {
          ctx.beginPath();
          ctx.moveTo(rightEdge + 6 - wave * 0.4, wy);
          ctx.lineTo(Math.min(GAME_W - 4, rightEdge + 48 - wave), wy);
          ctx.stroke();
        }
      }

      // 3. Bridge Stone Outer Parapet / Shadow on Water
      const topL = roadLeft(HORIZON_Y);
      const topR = roadRight(HORIZON_Y);
      const botL = roadLeft(GAME_H);
      const botR = roadRight(GAME_H);

      // Bridge shadow in ocean
      ctx.fillStyle = 'rgba(7, 26, 48, 0.38)';
      ctx.beginPath();
      ctx.moveTo(topL - 16, HORIZON_Y);
      ctx.lineTo(topR + 16, HORIZON_Y);
      ctx.lineTo(botR + 28, GAME_H);
      ctx.lineTo(botL - 28, GAME_H);
      ctx.closePath();
      ctx.fill();

      // Stone border ledges
      const stoneGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, GAME_H);
      stoneGrad.addColorStop(0, '#94A3B8');
      stoneGrad.addColorStop(1, '#64748B');
      ctx.fillStyle = stoneGrad;
      ctx.beginPath();
      ctx.moveTo(topL - 11, HORIZON_Y);
      ctx.lineTo(topR + 11, HORIZON_Y);
      ctx.lineTo(botR + 18, GAME_H);
      ctx.lineTo(botL - 18, GAME_H);
      ctx.closePath();
      ctx.fill();

      // Main Asphalt Road Surface
      const roadGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, GAME_H);
      roadGrad.addColorStop(0, '#475569');
      roadGrad.addColorStop(0.35, '#334155');
      roadGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(topL, HORIZON_Y);
      ctx.lineTo(topR, HORIZON_Y);
      ctx.lineTo(botR, GAME_H);
      ctx.lineTo(botL, GAME_H);
      ctx.closePath();
      ctx.fill();

      // Subtle stone deck expansion joints (perspective scrolling horizontal lines)
      const spacing = 54;
      const offsetMod = s.scrollOffset % spacing;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1.5;
      for (let y = HORIZON_Y + offsetMod; y < GAME_H; y += spacing) {
        ctx.beginPath();
        ctx.moveTo(roadLeft(y), y);
        ctx.lineTo(roadRight(y), y);
        ctx.stroke();
      }

      // Shoulder Lines
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(projectX(-0.92, HORIZON_Y), HORIZON_Y);
      ctx.lineTo(projectX(-0.92, GAME_H), GAME_H);
      ctx.moveTo(projectX(0.92, HORIZON_Y), HORIZON_Y);
      ctx.lineTo(projectX(0.92, GAME_H), GAME_H);
      ctx.stroke();

      // Center Scrolling Dashed Lane Divider
      const dashCycle = 48;
      const dashShift = s.scrollOffset % dashCycle;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
      for (let y = HORIZON_Y + dashShift - dashCycle; y < GAME_H; y += dashCycle) {
        const y0 = Math.max(HORIZON_Y, y);
        const y1 = Math.min(GAME_H, y + 22);
        if (y1 <= y0) continue;
        const w0 = 2.2 + depthT(y0) * 2.8;
        const w1 = 2.2 + depthT(y1) * 2.8;
        ctx.beginPath();
        ctx.moveTo(GAME_W * 0.5 - w0, y0);
        ctx.lineTo(GAME_W * 0.5 + w0, y0);
        ctx.lineTo(GAME_W * 0.5 + w1, y1);
        ctx.lineTo(GAME_W * 0.5 - w1, y1);
        ctx.closePath();
        ctx.fill();
      }

      // Guardrail metallic posts scrolling down both edges
      const postCycle = 64;
      const postShift = s.scrollOffset % postCycle;
      for (let y = HORIZON_Y + postShift; y < GAME_H; y += postCycle) {
        const sc = scaleAtY(y);
        const pw = 8 * sc;
        const ph = 11 * sc;
        const lx = roadLeft(y) - pw * 0.75;
        const rx = roadRight(y) - pw * 0.25;
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(lx, y - ph * 0.5, pw, ph);
        ctx.fillRect(rx, y - ph * 0.5, pw, ph);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(lx, y - ph * 0.5, pw, ph * 0.35);
        ctx.fillRect(rx, y - ph * 0.5, pw, ph * 0.35);
      }

      // Guardrail top highlight lines
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(topL - 6, HORIZON_Y);
      ctx.lineTo(botL - 10, GAME_H);
      ctx.moveTo(topR + 6, HORIZON_Y);
      ctx.lineTo(botR + 10, GAME_H);
      ctx.stroke();

      // Boss Approach Checkered Finish Stripe
      if (s.finishLineY !== null) {
        const fy = s.finishLineY;
        const fl = roadLeft(fy);
        const fr = roadRight(fy);
        const cols = 12;
        const cellW = (fr - fl) / cols;
        const cellH = 11 * scaleAtY(fy);
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < cols; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#0F172A';
            ctx.fillRect(fl + c * cellW, fy + r * cellH, cellW + 0.5, cellH);
          }
        }
      }
    };

    const drawGate = (ctx: CanvasRenderingContext2D, g: MathGate) => {
      const sc = scaleAtY(g.y);
      const bounceScale = 1 + g.bounce * 0.12;
      const x1 = projectX(g.minLane, g.y);
      const x2 = projectX(g.maxLane, g.y);
      const cx = (x1 + x2) * 0.5;
      const w = (x2 - x1) * bounceScale;
      const h = 58 * sc * bounceScale;
      const gx = cx - w * 0.5;
      const gy = g.y - h;

      const positive = isGatePositive(g.op, g.value);
      const isMul = g.op === 'mul';

      const topCol = g.flash > 0
        ? 'rgba(255,255,255,0.92)'
        : isMul
          ? 'rgba(139, 92, 246, 0.82)'
          : positive
            ? 'rgba(56, 189, 248, 0.80)'
            : 'rgba(244, 63, 94, 0.82)';
      const botCol = g.flash > 0
        ? 'rgba(224,242,254,0.85)'
        : isMul
          ? 'rgba(37, 99, 235, 0.72)'
          : positive
            ? 'rgba(29, 78, 216, 0.72)'
            : 'rgba(159, 18, 57, 0.76)';

      ctx.save();

      // Floor reflection glow
      ctx.fillStyle = positive ? 'rgba(56, 189, 248, 0.25)' : 'rgba(244, 63, 94, 0.26)';
      ctx.beginPath();
      ctx.ellipse(cx, g.y + 4, w * 0.48, 8 * sc, 0, 0, Math.PI * 2);
      ctx.fill();

      // Translucent Holographic Glass Panel
      const grad = ctx.createLinearGradient(gx, gy, gx, g.y);
      grad.addColorStop(0, topCol);
      grad.addColorStop(1, botCol);
      ctx.fillStyle = grad;
      roundRectPath(ctx, gx + 4, gy, w - 8, h, 8 * sc);
      ctx.fill();

      // Diagonal glass gloss reflection
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      roundRectPath(ctx, gx + 8, gy + 4, w - 16, h * 0.34, 5 * sc);
      ctx.fill();

      // Metallic Outer Posts & Top Bar
      const postW = 7 * sc;
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, gx, gy - 4, postW, h + 7, 3);
      ctx.fill();
      roundRectPath(ctx, gx + w - postW, gy - 4, postW, h + 7, 3);
      ctx.fill();

      ctx.fillStyle = positive ? '#7DD3FC' : '#FDA4AF';
      roundRectPath(ctx, gx, gy - 4, w, 7 * sc, 3);
      ctx.fill();

      // Shoot-to-upgrade progress bar along bottom edge
      const targetCost =
        g.op === 'add'
          ? g.hitsPerTick
          : g.op === 'div'
            ? g.hitsPerTick * 4.5
            : g.hitsPerTick * (g.value === 2 ? 7.5 : 11);
      const pct = clamp(g.shootProgress / Math.max(0.1, targetCost), 0, 1);
      if (pct > 0.02) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.fillRect(gx + postW + 2, g.y - 7 * sc, w - postW * 2 - 4, 5 * sc);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(gx + postW + 2, g.y - 7 * sc, (w - postW * 2 - 4) * pct, 5 * sc);
      }

      // Bold Value Label
      const label = formatGateLabel(g.op, g.value);
      drawOutlinedText(
        ctx,
        label,
        cx,
        gy + h * 0.52,
        Math.round(30 * sc * bounceScale),
        '#FFFFFF',
        positive ? '#0C4A6E' : '#4C0519',
        Math.max(3, 5 * sc)
      );

      ctx.restore();
    };

    const drawBarrel = (ctx: CanvasRenderingContext2D, b: RewardBarrel) => {
      const sc = scaleAtY(b.y);
      const bounce = 1 + b.bounce * 0.14;
      const bx = projectX(b.laneX, b.y);
      const w = 62 * sc * bounce;
      const h = 44 * sc * bounce;

      const palette: Record<BarrelReward, { top: string; bot: string; label: string; icon: string }> = {
        minigun: { top: '#FACC15', bot: '#CA8A04', label: 'MINIGUN', icon: '⚡' },
        shotgun: { top: '#FB923C', bot: '#C2410C', label: 'SHOTGUN', icon: '💥' },
        laser: { top: '#38BDF8', bot: '#0369A1', label: 'LASER', icon: '🔷' },
        rocket: { top: '#F43F5E', bot: '#9F1239', label: 'ROCKET', icon: '🚀' },
        soldiers: { top: '#4ADE80', bot: '#15803D', label: `+${b.soldierBonus} UNIT`, icon: '🛡️' },
      };
      const pal = palette[b.reward];

      ctx.save();
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(bx, b.y + h * 0.48, w * 0.52, h * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cylindrical Rolling Barrel Body
      const grad = ctx.createLinearGradient(bx, b.y - h * 0.5, bx, b.y + h * 0.5);
      if (b.flash > 0) {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(1, '#FEF08A');
      } else {
        grad.addColorStop(0, pal.top);
        grad.addColorStop(1, pal.bot);
      }
      ctx.fillStyle = grad;
      roundRectPath(ctx, bx - w * 0.5, b.y - h * 0.5, w, h, 12 * sc);
      ctx.fill();

      // Rolling horizontal metallic band animating vertically across cylinder face
      const rollY = Math.sin(b.rollPhase) * (h * 0.34);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(bx - w * 0.44, b.y + rollY - 2.5 * sc, w * 0.88, 5 * sc);

      // Steel barrel end hoops
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = Math.max(2, 3 * sc);
      roundRectPath(ctx, bx - w * 0.5, b.y - h * 0.5, w, h, 12 * sc);
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.fillRect(bx - w * 0.42, b.y - h * 0.5, 4 * sc, h);
      ctx.fillRect(bx + w * 0.42 - 4 * sc, b.y - h * 0.5, 4 * sc, h);

      // Weapon label banner above barrel
      const pillW = Math.max(66 * sc, 52);
      const pillH = 20 * sc;
      drawGlossyPill(
        ctx,
        bx - pillW * 0.5,
        b.y - h * 0.5 - pillH - 4 * sc,
        pillW,
        pillH,
        pillH * 0.5,
        '#0F172A',
        '#1E293B',
        pal.top
      );
      drawOutlinedText(
        ctx,
        `${pal.icon} ${pal.label}`,
        bx,
        b.y - h * 0.5 - pillH * 0.5 - 4 * sc,
        Math.max(9, Math.round(11 * sc)),
        '#FFFFFF',
        '#0F172A',
        2.5
      );

      // Bold HP Number on barrel center
      drawOutlinedText(
        ctx,
        `${Math.max(1, Math.ceil(b.hp))}`,
        bx,
        b.y + 1,
        Math.round(21 * sc * bounce),
        '#FFFFFF',
        '#0F172A',
        Math.max(3, 4 * sc)
      );

      // Mini HP bar under barrel
      const barW = w * 0.82;
      const barH = 5 * sc;
      const pct = clamp(b.hp / b.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      roundRectPath(ctx, bx - barW * 0.5, b.y + h * 0.5 + 3, barW, barH, 3);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      roundRectPath(ctx, bx - barW * 0.5, b.y + h * 0.5 + 3, barW * pct, barH, 3);
      ctx.fill();

      ctx.restore();
    };

    const drawHazard = (ctx: CanvasRenderingContext2D, h: BridgeHazard, nowSec: number) => {
      const sc = scaleAtY(h.y);
      const hx = projectX(h.laneX, h.y);
      const halfPx = h.halfLaneW * roadHalfWidth(h.y);

      ctx.save();

      if (h.kind === 'sawblade') {
        // Slotted steel rail on the bridge deck if sliding
        if (h.moveAmp > 0) {
          const minX = projectX(clamp(h.baseLaneX - h.moveAmp, -0.88, 0.88), h.y);
          const maxX = projectX(clamp(h.baseLaneX + h.moveAmp, -0.88, 0.88), h.y);
          ctx.fillStyle = '#0F172A';
          roundRectPath(ctx, minX - 10 * sc, h.y - 4 * sc, maxX - minX + 20 * sc, 9 * sc, 4 * sc);
          ctx.fill();
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        const r = Math.max(16, halfPx * 0.96);

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(hx, h.y + r * 0.34, r * 1.05, r * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();

        // Spinning Toothed Steel Sawblade Disc
        ctx.translate(hx, h.y - r * 0.16);
        ctx.rotate(h.spinAngle);

        const teeth = 12;
        ctx.beginPath();
        for (let i = 0; i < teeth; i++) {
          const a0 = (i / teeth) * Math.PI * 2;
          const a1 = ((i + 0.42) / teeth) * Math.PI * 2;
          const a2 = ((i + 0.85) / teeth) * Math.PI * 2;
          const innerR = r * 0.74;
          const outerR = r * 1.04;
          if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
          else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
          ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
          ctx.lineTo(Math.cos(a2) * innerR, Math.sin(a2) * innerR);
        }
        ctx.closePath();

        const bladeGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
        if (h.sparkFlash > 0) {
          bladeGrad.addColorStop(0, '#FFFFFF');
          bladeGrad.addColorStop(1, '#FDE047');
        } else {
          bladeGrad.addColorStop(0, '#F8FAFC');
          bladeGrad.addColorStop(0.55, '#CBD5E1');
          bladeGrad.addColorStop(1, '#475569');
        }
        ctx.fillStyle = bladeGrad;
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(1.5, 2.2 * sc);
        ctx.stroke();

        // Blood-red inner warning ring & steel hub bolt
        ctx.fillStyle = '#E11D48';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Red Concrete Jersey Barricade (indestructible)
        const w = halfPx * 2;
        const bodyH = 26 * sc;
        const left = hx - halfPx;
        const top = h.y - bodyH;

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        roundRectPath(ctx, left - 2, h.y - 4 * sc, w + 4, 11 * sc, 5 * sc);
        ctx.fill();

        // Concrete base plinth
        ctx.fillStyle = '#475569';
        roundRectPath(ctx, left - 3 * sc, h.y - 8 * sc, w + 6 * sc, 10 * sc, 4 * sc);
        ctx.fill();

        // Main Barricade Body
        ctx.fillStyle = h.sparkFlash > 0 ? '#FEF08A' : '#DC2626';
        roundRectPath(ctx, left, top, w, bodyH, 6 * sc);
        ctx.fill();

        // Bold Diagonal White Hazard Chevrons clipped to barricade
        ctx.save();
        roundRectPath(ctx, left, top, w, bodyH, 6 * sc);
        ctx.clip();
        ctx.fillStyle = '#F8FAFC';
        const stripeW = 14 * sc;
        for (let sx = left - bodyH; sx < left + w + bodyH; sx += stripeW * 2) {
          ctx.beginPath();
          ctx.moveTo(sx, top);
          ctx.lineTo(sx + stripeW, top);
          ctx.lineTo(sx + stripeW - bodyH * 0.65, top + bodyH);
          ctx.lineTo(sx - bodyH * 0.65, top + bodyH);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Heavy Steel Frame & Bolts
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(2, 2.5 * sc);
        roundRectPath(ctx, left, top, w, bodyH, 6 * sc);
        ctx.stroke();

        // Flashing Amber Hazard Beacons on Top
        const blink = Math.sin(nowSec * 14 + h.id) > 0;
        for (const offset of [-0.32, 0.32]) {
          const lx = hx + w * offset;
          const ly = top - 3 * sc;
          ctx.fillStyle = blink ? '#FACC15' : '#B45309';
          ctx.beginPath();
          ctx.arc(lx, ly, 4.5 * sc, 0, Math.PI * 2);
          ctx.fill();
          if (blink) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
            ctx.beginPath();
            ctx.arc(lx, ly, 9 * sc, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();
    };

    const drawBossAttackTelegraphs = (ctx: CanvasRenderingContext2D, s: GameState, nowSec: number) => {
      for (const atk of s.bossAttacks) {
        const minL = clamp(atk.laneX - atk.halfLaneW, -0.94, 0.94);
        const maxL = clamp(atk.laneX + atk.halfLaneW, -0.94, 0.94);
        const startY = Math.max(HORIZON_Y + 6, atk.kind === 'moltenOrb' ? atk.y : HORIZON_Y + 20);
        const endY = GAME_H;

        ctx.save();
        if (!atk.active) {
          // Bright pulsing perspective warning lane!
          const pct = clamp(1 - atk.telegraph / Math.max(0.05, atk.maxTelegraph), 0, 1);
          const pulse = 0.55 + 0.45 * Math.sin(nowSec * 22);

          const tlX = projectX(minL, startY);
          const trX = projectX(maxL, startY);
          const blX = projectX(minL, endY);
          const brX = projectX(maxL, endY);

          ctx.fillStyle = `rgba(239, 68, 68, ${0.22 + pct * 0.25 + pulse * 0.1})`;
          ctx.beginPath();
          ctx.moveTo(tlX, startY);
          ctx.lineTo(trX, startY);
          ctx.lineTo(brX, endY);
          ctx.lineTo(blX, endY);
          ctx.closePath();
          ctx.fill();

          // Filling inner magma charge bar down the lane
          const fillY = startY + (endY - startY) * pct;
          const flX = projectX(minL, fillY);
          const frX = projectX(maxL, fillY);
          ctx.fillStyle = `rgba(251, 146, 60, ${0.24 + pct * 0.3})`;
          ctx.beginPath();
          ctx.moveTo(tlX, startY);
          ctx.lineTo(trX, startY);
          ctx.lineTo(frX, fillY);
          ctx.lineTo(flX, fillY);
          ctx.closePath();
          ctx.fill();

          // Glowing warning edge rails
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + pulse * 0.4})`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.moveTo(tlX, startY);
          ctx.lineTo(blX, endY);
          ctx.moveTo(trX, startY);
          ctx.lineTo(brX, endY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Warning icon at player zone
          const warnX = projectX(atk.laneX, PLAYER_Y - 12);
          drawOutlinedText(
            ctx,
            atk.kind === 'slamLane' ? '⚠️ SLAM!' : '🔥 DODGE!',
            warnX,
            PLAYER_Y - 14,
            14,
            '#FEF08A',
            '#7F1D1D',
            3.5
          );
        } else if (atk.kind === 'slamLane') {
          // Blazing seismic lava eruption down the slam lane!
          const alpha = clamp(atk.eruptTimer / 0.36, 0, 1);
          const tlX = projectX(minL, startY);
          const trX = projectX(maxL, startY);
          const blX = projectX(minL, endY);
          const brX = projectX(maxL, endY);

          const grad = ctx.createLinearGradient(0, startY, 0, endY);
          grad.addColorStop(0, `rgba(253, 224, 71, ${alpha * 0.9})`);
          grad.addColorStop(0.5, `rgba(249, 115, 22, ${alpha * 0.9})`);
          grad.addColorStop(1, `rgba(220, 38, 38, ${alpha * 0.85})`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(tlX, startY);
          ctx.lineTo(trX, startY);
          ctx.lineTo(brX, endY);
          ctx.lineTo(blX, endY);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    };

    const drawBossAttackProjectiles = (ctx: CanvasRenderingContext2D, s: GameState, nowSec: number) => {
      for (const atk of s.bossAttacks) {
        if (atk.kind !== 'moltenOrb') continue;
        const sc = scaleAtY(atk.y);
        const ox = projectX(atk.laneX, atk.y);
        const r = (atk.active ? 22 : 14 + (1 - atk.telegraph / atk.maxTelegraph) * 8) * sc;

        ctx.save();
        // Fiery trail when flying
        if (atk.active) {
          const trailGrad = ctx.createLinearGradient(ox, atk.y - r * 3.2, ox, atk.y);
          trailGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
          trailGrad.addColorStop(1, 'rgba(249, 115, 22, 0.78)');
          ctx.fillStyle = trailGrad;
          ctx.beginPath();
          ctx.moveTo(ox - r * 0.8, atk.y);
          ctx.lineTo(ox + r * 0.8, atk.y);
          ctx.lineTo(ox, atk.y - r * 3.4);
          ctx.closePath();
          ctx.fill();
        }

        // Outer magma halo
        const pulse = 1 + Math.sin(nowSec * 24) * 0.08;
        const orbGrad = ctx.createRadialGradient(ox, atk.y, r * 0.15, ox, atk.y, r * 1.25 * pulse);
        orbGrad.addColorStop(0, '#FEF9C3');
        orbGrad.addColorStop(0.42, '#FACC15');
        orbGrad.addColorStop(0.75, '#EA580C');
        orbGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(ox, atk.y, r * 1.25 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Molten rock core
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ox, atk.y, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const drawEnemy = (ctx: CanvasRenderingContext2D, e: Enemy) => {
      const sc = scaleAtY(e.y);
      const ex = projectX(e.laneX, e.y);
      const r = e.radius * sc;

      if (e.kind === 'boss') {
        const bob = Math.sin(e.bobOffset) * 4;
        ctx.save();

        // Molten charge aura right before Boss counter-attack!
        if (e.attackCharge > 0.08) {
          ctx.fillStyle = `rgba(249, 115, 22, ${e.attackCharge * 0.45})`;
          ctx.beginPath();
          ctx.arc(ex, e.y, r * (1.2 + e.attackCharge * 0.42), 0, Math.PI * 2);
          ctx.fill();
        }

        // Huge ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(ex, e.y + r * 0.88, r * 1.15, r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Armored spiked pauldrons
        const bodyTop = e.hitFlash > 0 ? '#FFFFFF' : '#E11D48';
        const bodyBot = e.hitFlash > 0 ? '#FECDD3' : '#7F1D1D';

        ctx.fillStyle = e.hitFlash > 0 ? '#FFFFFF' : '#4C0519';
        roundRectPath(ctx, ex - r * 1.05, e.y - r * 0.45 + bob, r * 2.1, r * 0.82, r * 0.3);
        ctx.fill();

        // Core titan capsule
        drawCapsuleUnit(ctx, ex, e.y + bob * 0.4, r, bodyTop, bodyBot, e.bobOffset, true);

        // Glowing angry cyber visor
        ctx.fillStyle = e.attackCharge > 0.3 ? '#FFFFFF' : '#FACC15';
        roundRectPath(ctx, ex - r * 0.4, e.y - r * 0.84 + bob * 0.5, r * 0.8, r * 0.22, 4);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(ex - r * 0.28, e.y - r * 0.78 + bob * 0.5, r * 0.56, r * 0.08);

        // Massive Boss HP Bar above head
        const barW = 150 * Math.max(0.85, sc);
        const barH = 16;
        const barY = e.y - r * 1.68;
        const pct = clamp(e.hp / e.maxHp, 0, 1);

        drawGlossyPill(ctx, ex - barW * 0.5, barY, barW, barH, 8, '#1E293B', '#0F172A', '#F43F5E');
        if (pct > 0) {
          const fillW = Math.max(8, (barW - 4) * pct);
          const hpGrad = ctx.createLinearGradient(ex - barW * 0.5, barY, ex + barW * 0.5, barY);
          hpGrad.addColorStop(0, '#FF4D6D');
          hpGrad.addColorStop(1, '#F59E0B');
          ctx.fillStyle = hpGrad;
          roundRectPath(ctx, ex - barW * 0.5 + 2, barY + 2, fillW, barH - 4, 6);
          ctx.fill();
        }
        drawOutlinedText(
          ctx,
          `${Math.max(0, Math.ceil(e.hp))} / ${e.maxHp}`,
          ex,
          barY + barH * 0.5,
          11,
          '#FFFFFF',
          '#0F172A',
          3
        );
        ctx.restore();
        return;
      }

      const bodyColor =
        e.hitFlash > 0
          ? '#FFFFFF'
          : e.kind === 'brute'
            ? '#BE123C'
            : e.kind === 'shield'
              ? '#64748B'
              : e.kind === 'mini'
                ? '#FB7185'
                : '#FF4D6D';
      const darkColor =
        e.hitFlash > 0
          ? '#FFE4E6'
          : e.kind === 'brute'
            ? '#4C0519'
            : e.kind === 'shield'
              ? '#1E293B'
              : '#9F1239';

      drawCapsuleUnit(ctx, ex, e.y, r, bodyColor, darkColor, e.bobOffset, e.kind === 'brute');

      // Glowing hostile eyes
      const eyeY = e.y - r * 0.72 + Math.sin(e.bobOffset) * (r * 0.14);
      ctx.fillStyle = e.kind === 'shield' ? '#38BDF8' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(ex - r * 0.2, eyeY, Math.max(1.5, r * 0.13), 0, Math.PI * 2);
      ctx.arc(ex + r * 0.2, eyeY, Math.max(1.5, r * 0.13), 0, Math.PI * 2);
      ctx.fill();

      // Bright Metallic Riot Shield across front of Armored Shield Zombie!
      if (e.kind === 'shield') {
        const bob = Math.sin(e.bobOffset) * (r * 0.12);
        const shW = r * 1.9;
        const shH = r * 1.45;
        const sx = ex - shW * 0.5;
        const sy = e.y - r * 0.25 + bob;
        ctx.save();
        const shGrad = ctx.createLinearGradient(sx, sy, sx + shW, sy + shH);
        if (e.hitFlash > 0) {
          shGrad.addColorStop(0, '#FFFFFF');
          shGrad.addColorStop(1, '#BAE6FD');
        } else {
          shGrad.addColorStop(0, '#F8FAFC');
          shGrad.addColorStop(0.45, '#CBD5E1');
          shGrad.addColorStop(1, '#475569');
        }
        ctx.fillStyle = shGrad;
        roundRectPath(ctx, sx, sy, shW, shH, r * 0.35);
        ctx.fill();

        // Diagonal specular sheen
        ctx.fillStyle = 'rgba(255,255,255,0.52)';
        ctx.fillRect(sx + shW * 0.15, sy + shH * 0.14, shW * 0.7, shH * 0.18);

        // Crimson riot emblem bar
        ctx.fillStyle = '#E11D48';
        ctx.fillRect(sx + shW * 0.22, sy + shH * 0.48, shW * 0.56, shH * 0.2);

        // Metallic frame + corner rivets
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(1.6, 2.2 * sc);
        roundRectPath(ctx, sx, sy, shW, shH, r * 0.35);
        ctx.stroke();
        ctx.restore();
      }

      // HP badge for Brutes, Shields, and damaged runners
      if (e.kind === 'brute' || e.kind === 'shield' || e.hp < e.maxHp) {
        const bw = e.kind === 'brute' ? 36 * sc : e.kind === 'shield' ? 34 * sc : 22 * sc;
        const bh = e.kind === 'brute' || e.kind === 'shield' ? 5.5 * sc : 4 * sc;
        const by = e.y - r * 1.48;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        roundRectPath(ctx, ex - bw * 0.5, by, bw, bh, 3);
        ctx.fill();
        ctx.fillStyle = e.kind === 'shield' ? '#38BDF8' : '#FB7185';
        roundRectPath(ctx, ex - bw * 0.5, by, bw * clamp(e.hp / e.maxHp, 0, 1), bh, 3);
        ctx.fill();

        if (e.kind === 'brute' || e.kind === 'shield') {
          drawOutlinedText(
            ctx,
            e.kind === 'shield' ? `🛡️${Math.ceil(e.hp)}` : `${Math.ceil(e.hp)}`,
            ex,
            by - 8 * sc,
            Math.round(12 * sc),
            '#FFFFFF',
            e.kind === 'shield' ? '#0F172A' : '#4C0519',
            3
          );
        }
      }
    };

    const drawPlayerSquad = (ctx: CanvasRenderingContext2D, s: GameState) => {
      if (s.squadCount <= 0) return;

      const unitSkin = loadoutRef.current?.unitSkin ?? getUnitSkin();
      const visualCount = Math.min(60, s.squadCount);
      const centerX = projectX(s.playerLaneX, PLAYER_Y);
      const spreadScale = visualCount > 25 ? 0.92 : 1;
      const recoilOffset = s.recoil * 2.6;

      // Subtle Universal Skin Glow Aura beneath squad
      {
        const baseAuraR = clamp(32 + Math.sqrt(visualCount) * 6.5, 32, 72);
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = unitSkin.glow;
        ctx.beginPath();
        ctx.ellipse(centerX, PLAYER_Y + 5, baseAuraR, baseAuraR * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = unitSkin.glow;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(centerX, PLAYER_Y + 5, baseAuraR * 0.88, baseAuraR * 0.44, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Glowing Golden Aura beneath squad during FEVER OVERDRIVE!
      if (s.feverTimer > 0) {
        const auraPulse = 0.5 + 0.5 * Math.sin(s.feverPulse);
        const auraR = clamp(36 + Math.sqrt(visualCount) * 7, 36, 78) + auraPulse * 8;
        ctx.save();
        const auraGrad = ctx.createRadialGradient(centerX, PLAYER_Y, 6, centerX, PLAYER_Y, auraR);
        auraGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
        auraGrad.addColorStop(0.55, 'rgba(250, 204, 21, 0.32)');
        auraGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.ellipse(centerX, PLAYER_Y + 4, auraR, auraR * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(253, 224, 71, ${0.5 + auraPulse * 0.45})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(centerX, PLAYER_Y + 4, auraR * 0.85, auraR * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Sort drawn soldiers back-to-front by Y for crisp 2.5D overlap
      const units: Array<{ x: number; y: number; idx: number }> = [];
      for (let i = 0; i < visualCount; i++) {
        const slot = FORMATION_SLOTS[i];
        units.push({
          x: centerX + slot.dx * spreadScale,
          y: PLAYER_Y + slot.dy * spreadScale + recoilOffset,
          idx: i,
        });
      }
      units.sort((a, b) => a.y - b.y);

      const unitRadius = visualCount > 36 ? 8.2 : visualCount > 16 ? 9.2 : 10.4;
      const damaged = s.squadDamageFlash > 0.25;

      for (const u of units) {
        const isChamp = s.squadCount >= 30 && u.idx % 12 === 0;
        const r = isChamp ? unitRadius * 1.15 : unitRadius;
        const bobPhase = s.elapsed * 13 + u.idx * 0.9;
        const bob = Math.sin(bobPhase) * (r * 0.14);

        drawCapsuleUnit(
          ctx,
          u.x,
          u.y,
          r,
          damaged ? '#FCA5A5' : unitSkin.body,
          damaged ? '#DC2626' : unitSkin.dark,
          bobPhase,
          isChamp
        );

        // Universal Skin helmet crest & visored trim
        ctx.save();
        ctx.strokeStyle = damaged ? '#FEE2E2' : unitSkin.accent;
        ctx.lineWidth = Math.max(1.5, r * 0.17);
        ctx.beginPath();
        ctx.arc(u.x, u.y - r * 0.72 + bob, r * 0.52, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();

        ctx.fillStyle = damaged ? '#FECACA' : unitSkin.accent;
        roundRectPath(
          ctx,
          u.x - r * 0.36,
          u.y - r * 0.79 + bob,
          r * 0.72,
          Math.max(2, r * 0.22),
          1.5
        );
        ctx.fill();
        ctx.restore();

        // Mini weapon barrel pointing upward
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(u.x + r * 0.35, u.y - r * 0.95, 3, r * 0.9);
      }

      // Muzzle flashes
      for (const m of s.muzzles) {
        ctx.save();
        ctx.globalAlpha = clamp(m.life / 0.08, 0, 1);
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Glossy Floating Squad Counter Pill above formation tinted with Unit Skin
      const pulse = 1 + s.squadPulse * 0.16;
      const pillW = 64 * pulse;
      const pillH = 28 * pulse;
      const pillY = PLAYER_Y - 54 - Math.min(18, Math.sqrt(visualCount) * 2.2);
      ctx.save();
      ctx.shadowColor = damaged ? '#F43F5E' : unitSkin.accent;
      ctx.shadowBlur = 12;
      drawGlossyPill(
        ctx,
        centerX - pillW * 0.5,
        pillY,
        pillW,
        pillH,
        pillH * 0.5,
        damaged ? '#FB7185' : unitSkin.body,
        damaged ? '#BE123C' : unitSkin.dark,
        damaged ? '#FFFFFF' : unitSkin.accent
      );
      ctx.restore();
      drawOutlinedText(
        ctx,
        `${s.squadCount}`,
        centerX,
        pillY + pillH * 0.5 + 1,
        Math.round(18 * pulse),
        '#FFFFFF',
        '#0F172A',
        3.5
      );
    };

    const drawBullets = (ctx: CanvasRenderingContext2D, s: GameState) => {
      for (const b of s.bullets) {
        const bx = projectX(b.laneX, b.y);
        const sc = scaleAtY(b.y);
        const r = b.radius * sc;

        ctx.save();
        if (b.fever) {
          // Blazing OVERDRIVE Tracer Glow tinted with Universal Trail FX!
          ctx.globalAlpha = 0.72;
          ctx.strokeStyle = b.trailColor;
          ctx.lineWidth = r * 2.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx, b.y + 22 * sc);
          ctx.lineTo(bx, b.y - 6 * sc);
          ctx.stroke();

          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#FEF9C3';
          ctx.lineWidth = r * 1.05;
          ctx.beginPath();
          ctx.moveTo(bx, b.y + 15 * sc);
          ctx.lineTo(bx, b.y - 7 * sc);
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(bx, b.y - r * 0.5, r * 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.weapon === 'laser') {
          // Glowing Plasma Bolt tinted by Universal Trail FX
          ctx.globalAlpha = 0.68;
          ctx.strokeStyle = b.trailColor;
          ctx.lineWidth = r * 2.3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx, b.y + 18 * sc);
          ctx.lineTo(bx, b.y - 8 * sc);
          ctx.stroke();

          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = r * 0.9;
          ctx.beginPath();
          ctx.moveTo(bx, b.y + 14 * sc);
          ctx.lineTo(bx, b.y - 8 * sc);
          ctx.stroke();
        } else if (b.weapon === 'rocket') {
          // Fiery Rocket with Universal Trail FX exhaust
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = b.trailColor;
          ctx.beginPath();
          ctx.ellipse(bx, b.y + 12 * sc, r * 0.82, r * 1.7, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 1;
          ctx.fillStyle = '#F43F5E';
          roundRectPath(ctx, bx - r * 0.65, b.y - r * 1.4, r * 1.3, r * 2.2, r * 0.6);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(bx, b.y - r * 0.9, r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Rifle / Minigun / Shotgun Tracer tinted with Universal Trail FX!
          ctx.globalAlpha = 0.48;
          ctx.strokeStyle = b.trailColor;
          ctx.lineWidth = r * 1.45;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx, b.y + 13 * sc);
          ctx.lineTo(bx, b.y - 2 * sc);
          ctx.stroke();

          ctx.globalAlpha = 1;
          ctx.fillStyle = b.trailColor;
          ctx.beginPath();
          ctx.ellipse(bx, b.y, r * 0.9, r * 1.8, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(bx, b.y - r * 0.5, r * 0.46, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    const drawOverlays = (ctx: CanvasRenderingContext2D, s: GameState, nowSec: number) => {
      // Golden FEVER OVERDRIVE Screen Edge Energy Aura
      if (s.feverTimer > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 14);
        ctx.save();
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.32 + pulse * 0.28})`;
        ctx.lineWidth = 14;
        ctx.strokeRect(0, 0, GAME_W, GAME_H);
        ctx.restore();
      }

      // Boss Warning Siren Banner
      if (s.bossWarningTimer > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 18);
        ctx.save();
        ctx.fillStyle = `rgba(225, 29, 72, ${0.14 + pulse * 0.14})`;
        ctx.fillRect(0, 0, GAME_W, GAME_H);

        drawGlossyPill(ctx, 42, 235, GAME_W - 84, 58, 16, '#E11D48', '#881337', '#FDE047');
        drawOutlinedText(ctx, '⚠️ BOSS APPROACHING! ⚠️', GAME_W * 0.5, 264, 21, '#FEF08A', '#0F172A', 4);
        ctx.restore();
      }

      // Damage red vignette flash
      if (s.squadDamageFlash > 0.05) {
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${s.squadDamageFlash * 0.65})`;
        ctx.lineWidth = 18;
        ctx.strokeRect(0, 0, GAME_W, GAME_H);
        ctx.restore();
      }

      // Glowing Bottom FEVER OVERDRIVE Meter (+ Instant Overdrive Cell button if owned)
      if (s.phase === 'playing' || s.phase === 'ready') {
        const cellsLeft = loadoutRef.current?.consumables['bb-fever-cell'] ?? 0;
        const hasCells = cellsLeft > 0;
        const barW = hasCells ? 236 : 248;
        const barH = 26;
        const bx = hasCells ? 42 : (GAME_W - barW) * 0.5;
        const by = 694;
        const isOverdrive = s.feverTimer > 0;
        const pct = isOverdrive ? clamp(s.feverTimer / 4.5, 0, 1) : clamp(s.feverCharge / 100, 0, 1);

        ctx.save();
        if (isOverdrive) {
          ctx.shadowColor = '#FACC15';
          ctx.shadowBlur = 14;
        }
        drawGlossyPill(
          ctx,
          bx,
          by,
          barW,
          barH,
          13,
          '#1E293B',
          '#0F172A',
          isOverdrive ? '#FDE047' : 'rgba(251, 146, 60, 0.55)'
        );
        ctx.shadowBlur = 0;

        if (pct > 0.01) {
          const fillW = Math.max(10, (barW - 6) * pct);
          const grad = ctx.createLinearGradient(bx, by, bx + barW, by);
          if (isOverdrive) {
            grad.addColorStop(0, '#FEF08A');
            grad.addColorStop(0.5, '#FACC15');
            grad.addColorStop(1, '#F97316');
          } else {
            grad.addColorStop(0, '#F97316');
            grad.addColorStop(1, '#FACC15');
          }
          ctx.fillStyle = grad;
          roundRectPath(ctx, bx + 3, by + 3, fillW, barH - 6, 10);
          ctx.fill();
        }

        const label = isOverdrive
          ? `🔥 OVERDRIVE! ${s.feverTimer.toFixed(1)}s`
          : `🔥 FEVER ${Math.floor(s.feverCharge)}%`;
        drawOutlinedText(
          ctx,
          label,
          bx + barW * 0.5,
          by + barH * 0.5 + 1,
          13,
          isOverdrive ? '#FFFFFF' : '#FEF3C7',
          isOverdrive ? '#78350F' : '#0F172A',
          3.2
        );
        ctx.restore();

        // Clickable Glowing Instant Overdrive Cell Button (`🔥 ×{cellsLeft}`)
        if (hasCells) {
          const canUse = s.phase === 'playing' && !isOverdrive;
          const pulse = canUse ? 1 + Math.sin(nowSec * 7) * 0.04 : 1;
          const cx = FEVER_CELL_BTN.x + FEVER_CELL_BTN.w * 0.5;
          const cy = FEVER_CELL_BTN.y + FEVER_CELL_BTN.h * 0.5;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(pulse, pulse);
          ctx.translate(-cx, -cy);

          if (canUse) {
            ctx.shadowColor = '#FACC15';
            ctx.shadowBlur = 14;
          } else {
            ctx.globalAlpha = 0.62;
          }
          drawGlossyPill(
            ctx,
            FEVER_CELL_BTN.x,
            FEVER_CELL_BTN.y,
            FEVER_CELL_BTN.w,
            FEVER_CELL_BTN.h,
            14,
            canUse ? '#FB923C' : '#334155',
            canUse ? '#DC2626' : '#1E293B',
            canUse ? '#FEF08A' : 'rgba(148,163,184,0.4)'
          );
          ctx.shadowBlur = 0;

          drawOutlinedText(
            ctx,
            `🔥 ×${cellsLeft}`,
            cx,
            cy + 1,
            15,
            '#FFFFFF',
            canUse ? '#7C2D12' : '#0F172A',
            3.5
          );
          ctx.restore();
        }
      }

      // Inviting animated "SLIDE TO SHOOT!" prompt on Ready phase
      if (s.phase === 'ready') {
        const swipe = Math.sin(nowSec * 3.8) * 72;
        const promptY = 448;

        drawGlossyPill(ctx, 72, promptY - 26, GAME_W - 144, 52, 26, '#38BDF8', '#1D4ED8', '#FFFFFF');
        drawOutlinedText(ctx, 'SLIDE TO SHOOT!', GAME_W * 0.5, promptY, 22, '#FFFFFF', '#0F172A', 4);

        // Swipe track + animated finger badge
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(GAME_W * 0.5 - 76, promptY + 52);
        ctx.lineTo(GAME_W * 0.5 + 76, promptY + 52);
        ctx.stroke();

        // Arrows
        drawOutlinedText(ctx, '◀', GAME_W * 0.5 - 92, promptY + 52, 16, '#FDE047', '#0F172A', 3);
        drawOutlinedText(ctx, '▶', GAME_W * 0.5 + 92, promptY + 52, 16, '#FDE047', '#0F172A', 3);

        // Sliding glowing orb + hand icon
        const hx = GAME_W * 0.5 + swipe;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.beginPath();
        ctx.arc(hx, promptY + 52, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '26px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👆', hx, promptY + 60);
        ctx.restore();
      }
    };

    const render = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = setupHiDpiCanvas(canvas, GAME_W, GAME_H);
      if (!ctx) return;

      const s = stateRef.current;
      const fx = fxRef.current;

      ctx.save();
      fx.applyShake(ctx);

      drawBackdropAndBridge(ctx, s);
      drawBossAttackTelegraphs(ctx, s, nowSec);

      // Draw Gates, Barrels, Hazards, Enemies sorted back-to-front by Y for natural 2.5D depth
      type Renderable = { y: number; draw: () => void };
      const depthList: Renderable[] = [];
      for (const g of s.gates) {
        depthList.push({ y: g.y, draw: () => drawGate(ctx, g) });
      }
      for (const b of s.barrels) {
        depthList.push({ y: b.y, draw: () => drawBarrel(ctx, b) });
      }
      for (const h of s.hazards) {
        depthList.push({ y: h.y, draw: () => drawHazard(ctx, h, nowSec) });
      }
      for (const e of s.enemies) {
        depthList.push({ y: e.y, draw: () => drawEnemy(ctx, e) });
      }
      depthList.sort((a, b) => a.y - b.y);
      for (const item of depthList) {
        item.draw();
      }

      drawBossAttackProjectiles(ctx, s, nowSec);
      drawBullets(ctx, s);
      drawPlayerSquad(ctx, s);
      fx.draw(ctx);
      drawOverlays(ctx, s, nowSec);

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const nowSec = now / 1000;

      if (!pausedRef.current) {
        step(dt, nowSec);
      }
      render(nowSec);

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // ── Pointer Handlers (Mouse + Touch Seamless Drag) ───────────────────────────
  const updateTargetFromClientX = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = clientToLogical(canvas, clientX, clientY, GAME_W, GAME_H);
    const halfW = roadHalfWidth(PLAYER_Y);
    const norm = (pt.x - GAME_W * 0.5) / halfW;
    stateRef.current.targetLaneX = clamp(norm, -0.84, 0.84);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pausedRef.current) return;
    audio.unlock();
    const canvas = canvasRef.current;
    const s = stateRef.current;

    // Check clickable Instant Overdrive Cell button next to the FEVER bar
    if (canvas && (loadoutRef.current?.consumables['bb-fever-cell'] ?? 0) > 0) {
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      if (
        pt.x >= FEVER_CELL_BTN.x &&
        pt.x <= FEVER_CELL_BTN.x + FEVER_CELL_BTN.w &&
        pt.y >= FEVER_CELL_BTN.y &&
        pt.y <= FEVER_CELL_BTN.y + FEVER_CELL_BTN.h
      ) {
        if (!activateFeverCellRef.current()) {
          audio.playPop(false);
        }
        return;
      }
    }

    s.pointerActive = true;
    s.activePointerId = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateTargetFromClientX(e.clientX, e.clientY);
    if (s.phase === 'ready') {
      s.phase = 'playing';
      audio.playPop(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.pointerActive || s.activePointerId !== e.pointerId) return;
    updateTargetFromClientX(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.activePointerId !== e.pointerId) return;
    s.pointerActive = false;
    s.activePointerId = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    />
  );
}
