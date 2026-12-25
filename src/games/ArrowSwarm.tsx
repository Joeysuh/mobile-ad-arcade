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
const VOLLEY_BTN = { x: 14, y: 674, w: 184, h: 48 };
const FIRE_RAIN_BTN = { x: 222, y: 674, w: 184, h: 48 };
const HORIZON_Y = 128;
const PLAYER_Y = 588;

interface GateDef {
  z: number; // distance along track (0..length)
  side: 'left' | 'right' | 'moving';
  op: 'add' | 'sub' | 'mul' | 'div';
  val: number;
  baseX: number; // normalized road x (-1..1)
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  shootable?: boolean;
  hp?: number;
  maxHp?: number;
  triggered?: boolean;
  mystery?: boolean;
  mysteryRevealed?: boolean;
  dualStyle?: 'blue' | 'red';
}

interface GuardDef {
  z: number;
  x: number; // -0.75..0.75
  power: number;
  maxPower: number;
  kind: 'guard' | 'spike' | 'boost' | 'saw' | 'chest';
  sawAmp?: number;
  sawSpeed?: number;
  sawPhase?: number;
  defeated?: boolean;
  grazed?: boolean;
}

interface TrackDef {
  name: string;
  bossName: string;
  skyTop: string;
  skyBot: string;
  roadColor: string;
  railColor: string;
  length: number;
  speed: number;
  startArrows: number;
  bossHp: number;
  gateRows: number;
}

const TRACKS: TrackDef[] = [
  { name: 'Emerald Causeway', bossName: 'STONE COLOSSUS', skyTop: '#064E3B', skyBot: '#10B981', roadColor: '#1E293B', railColor: '#34D399', length: 3000, speed: 300, startArrows: 10, bossHp: 58, gateRows: 8 },
  { name: 'Sunlit Viaduct', bossName: 'BRONZE TITAN', skyTop: '#1E3A8A', skyBot: '#38BDF8', roadColor: '#1E293B', railColor: '#FACC15', length: 3300, speed: 320, startArrows: 10, bossHp: 88, gateRows: 9 },
  { name: 'Neon Skyway', bossName: 'CYBER SENTINEL', skyTop: '#3B0764', skyBot: '#EC4899', roadColor: '#111827', railColor: '#22D3EE', length: 3600, speed: 340, startArrows: 12, bossHp: 125, gateRows: 10 },
  { name: 'Crimson Canyon', bossName: 'MAGMA BEHEMOTH', skyTop: '#7F1D1D', skyBot: '#F97316', roadColor: '#1C1917', railColor: '#FB923C', length: 3900, speed: 355, startArrows: 12, bossHp: 165, gateRows: 11 },
  { name: 'Glacier Bridge', bossName: 'FROST GIANT', skyTop: '#082F49', skyBot: '#67E8F9', roadColor: '#0F172A', railColor: '#7DD3FC', length: 4200, speed: 370, startArrows: 14, bossHp: 210, gateRows: 11 },
  { name: 'Thunder Spire', bossName: 'STORM WARDEN', skyTop: '#1E1B4B', skyBot: '#6366F1', roadColor: '#0F172A', railColor: '#FDE047', length: 4500, speed: 385, startArrows: 14, bossHp: 265, gateRows: 12 },
  { name: 'Obsidian Highway', bossName: 'SHADOW DREADNOUGHT', skyTop: '#18181B', skyBot: '#9F1239', roadColor: '#09090B', railColor: '#F43F5E', length: 4800, speed: 400, startArrows: 16, bossHp: 330, gateRows: 13 },
  { name: 'Astral Conduit', bossName: 'STARFALL GOLEM', skyTop: '#0F172A', skyBot: '#7C3AED', roadColor: '#0B1120', railColor: '#C084FC', length: 5100, speed: 415, startArrows: 16, bossHp: 410, gateRows: 14 },
  { name: 'Solar Citadel', bossName: 'EMPEROR MECH', skyTop: '#78350F', skyBot: '#F59E0B', roadColor: '#1C1917', railColor: '#FEF08A', length: 5400, speed: 430, startArrows: 18, bossHp: 500, gateRows: 15 },
  { name: 'OMEGA SKY CITADEL', bossName: 'HYPERION GOD', skyTop: '#09090B', skyBot: '#E11D48', roadColor: '#030712', railColor: '#38BDF8', length: 5800, speed: 450, startArrows: 20, bossHp: 640, gateRows: 16 },
  { name: 'Aurora Ridge', bossName: 'FROST VALKYRIE', skyTop: '#042F2E', skyBot: '#2DD4BF', roadColor: '#0F172A', railColor: '#5EEAD4', length: 6000, speed: 458, startArrows: 22, bossHp: 780, gateRows: 16 },
  { name: 'Sakura Skybridge', bossName: 'BLOSSOM RONIN', skyTop: '#4A044E', skyBot: '#F472B6', roadColor: '#1E1B2E', railColor: '#FBCFE8', length: 6200, speed: 466, startArrows: 24, bossHp: 940, gateRows: 17 },
  { name: 'Volcanic Foundry', bossName: 'OBSIDIAN FORGE', skyTop: '#450A0A', skyBot: '#EF4444', roadColor: '#1C1917', railColor: '#FBBF24', length: 6450, speed: 475, startArrows: 24, bossHp: 1120, gateRows: 17 },
  { name: 'Biolume Reef', bossName: 'ABYSSAL LEVIATHAN', skyTop: '#0C4A6E', skyBot: '#06B6D4', roadColor: '#082F49', railColor: '#34D399', length: 6700, speed: 484, startArrows: 26, bossHp: 1320, gateRows: 18 },
  { name: 'Cyber Tokyo', bossName: 'MECHA SHOGUN', skyTop: '#2E1065', skyBot: '#A855F7', roadColor: '#09090B', railColor: '#F43F5E', length: 6950, speed: 492, startArrows: 26, bossHp: 1550, gateRows: 18 },
  { name: 'Gilded Mirage', bossName: 'PHARAOH COLOSSUS', skyTop: '#451A03', skyBot: '#FBBF24', roadColor: '#1F160A', railColor: '#FDE047', length: 7200, speed: 500, startArrows: 28, bossHp: 1800, gateRows: 19 },
  { name: 'Plasma Rift', bossName: 'VOID ARCHITECT', skyTop: '#172554', skyBot: '#8B5CF6', roadColor: '#0A0618', railColor: '#E879F9', length: 7450, speed: 508, startArrows: 28, bossHp: 2100, gateRows: 19 },
  { name: 'Crystal Spire', bossName: 'PRISM SOVEREIGN', skyTop: '#064E3B', skyBot: '#38BDF8', roadColor: '#0F172A', railColor: '#A5F3FC', length: 7700, speed: 516, startArrows: 30, bossHp: 2450, gateRows: 20 },
  { name: 'Supernova Run', bossName: 'SOLAR EMPEROR', skyTop: '#7C2D12', skyBot: '#FDE047', roadColor: '#1C1917', railColor: '#FB7185', length: 8000, speed: 524, startArrows: 32, bossHp: 2850, gateRows: 20 },
  { name: 'ETERNAL ZENITH', bossName: 'CELESTIAL OMEGA', skyTop: '#020617', skyBot: '#F43F5E', roadColor: '#030712', railColor: '#FDE047', length: 8400, speed: 535, startArrows: 36, bossHp: 3400, gateRows: 22 },
];

interface VolleyShot {
  x: number; // normalized road x (-1..1)
  z: number;
  vz: number;
  dmg: number;
  flaming: boolean;
  fromWingman?: boolean;
}

interface SniperArrow {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number;
  delay: number;
  color: string;
}

interface WindStreak {
  x: number;
  y: number;
  len: number;
  spd: number;
  alpha: number;
}

interface TrailPoint {
  x: number;
  y: number;
  t: number;
}

interface ArrowState {
  phase: GamePhase;
  subPhase: 'running' | 'sniper_aim' | 'sniper_fire';
  track: TrackDef;
  dist: number;
  elapsed: number;
  score: number;

  // Player swarm
  roadX: number; // -0.82 .. 0.82
  targetRoadX: number;
  arrows: number;
  fever: number; // 0..100
  feverTimer: number;
  grazeStreak: number;
  wingmanLevel: number; // 0 = none, 1 = left (50+), 2 = both (120+)
  wingmanCd: number;
  trails: TrailPoint[];
  wind: WindStreak[];

  // Entities
  gates: GateDef[];
  guards: GuardDef[];
  shots: VolleyShot[];
  shotCd: number;
  holdingFire: boolean;

  // Boss Sniper Finale
  bossHp: number;
  bossMaxHp: number;
  bossFlash: number;
  aimPos: number; // -1..1 oscillating crosshair
  aimSpeed: number;
  sniperMult: number;
  sniperLabel: string;
  sniperArrows: SniperArrow[];
  sniperDoneTimer: number;
  sniperDuration: number;

  // Input
  dragging: boolean;
  keys: Set<string>;
  effects: EffectsManager;
  hudAcc: number;
}

function projectRoad(roadX: number, dz: number): { x: number; y: number; scale: number; halfW: number } {
  // dz: 0 = player plane (PLAYER_Y), 1000 = horizon (HORIZON_Y)
  const clamped = Math.max(-80, Math.min(1150, dz));
  const depth = Math.max(0.08, 1 - clamped / 1120);
  const persp = Math.pow(depth, 1.55);
  const y = HORIZON_Y + (PLAYER_Y - HORIZON_Y) * persp;
  const halfW = 36 + 158 * persp;
  const x = GAME_W / 2 + roadX * halfW;
  return { x, y, scale: persp, halfW };
}

function generateTrackEntities(track: TrackDef, lvl: number, diffMult: number): { gates: GateDef[]; guards: GuardDef[] } {
  const gates: GateDef[] = [];
  const guards: GuardDef[] = [];
  const spacing = (track.length - 520) / track.gateRows;

  // Deterministic seeded pseudo-random per level for fair handcrafted balance
  let seed = lvl * 7919 + 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < track.gateRows; i++) {
    const z = 440 + i * spacing;
    const isMysteryRow = i >= 1 && (i % 5 === 2 || (lvl >= 11 && i % 4 === 3));
    const isDualBlueRow = !isMysteryRow && i >= 1 && i % 4 === 1;
    const isDualRedRow = !isMysteryRow && !isDualBlueRow && i >= 3 && i % 6 === 4;
    const isMoving = !isMysteryRow && !isDualBlueRow && !isDualRedRow && i >= 2 && lvl >= 2 && i % 3 === 1;

    if (isMysteryRow) {
      // Gold Mystery `?` Gates: same color so players shoot to reveal ×3, +45, or ÷2!
      const outcomes: Array<{ op: GateDef['op']; val: number }> = [
        { op: 'mul', val: 3 },
        { op: 'add', val: Math.round(28 + lvl * 2.5 + i * 2) },
        { op: 'div', val: 2 },
      ];
      const leftIdx = Math.floor(rand() * 3);
      let rightIdx = Math.floor(rand() * 3);
      if (rightIdx === leftIdx) rightIdx = (rightIdx + 1) % 3;
      const l = outcomes[leftIdx];
      const r = outcomes[rightIdx];
      gates.push({
        z,
        side: 'left',
        op: l.op,
        val: l.val,
        baseX: -0.48,
        shootable: true,
        hp: l.op === 'div' ? 3 : 2,
        maxHp: l.op === 'div' ? 3 : 2,
        mystery: true,
        mysteryRevealed: false,
      });
      gates.push({
        z,
        side: 'right',
        op: r.op,
        val: r.val,
        baseX: 0.48,
        shootable: true,
        hp: r.op === 'div' ? 3 : 2,
        maxHp: r.op === 'div' ? 3 : 2,
        mystery: true,
        mysteryRevealed: false,
      });
    } else if (isDualBlueRow) {
      // Dual-Math Decision Gates (both blue: e.g. +35 vs ×2)
      const addVal = Math.round(18 + lvl * 2.2 + i * 2.5);
      const mulVal = lvl >= 12 && rand() > 0.72 ? 3 : 2;
      const leftMul = rand() > 0.5;
      gates.push({
        z,
        side: 'left',
        op: leftMul ? 'mul' : 'add',
        val: leftMul ? mulVal : addVal,
        baseX: -0.48,
        shootable: false,
        hp: 0,
        dualStyle: 'blue',
      });
      gates.push({
        z,
        side: 'right',
        op: leftMul ? 'add' : 'mul',
        val: leftMul ? addVal : mulVal,
        baseX: 0.48,
        shootable: false,
        hp: 0,
        dualStyle: 'blue',
      });
    } else if (isDualRedRow) {
      // Dual-Math Decision Gates (both red: e.g. -24 vs ÷2)
      const subVal = Math.round((12 + lvl * 2.2 + i * 1.6) * diffMult);
      const leftDiv = rand() > 0.5;
      gates.push({
        z,
        side: 'left',
        op: leftDiv ? 'div' : 'sub',
        val: leftDiv ? 2 : subVal,
        baseX: -0.48,
        shootable: true,
        hp: 3,
        maxHp: 3,
        dualStyle: 'red',
      });
      gates.push({
        z,
        side: 'right',
        op: leftDiv ? 'sub' : 'div',
        val: leftDiv ? subVal : 2,
        baseX: 0.48,
        shootable: true,
        hp: 3,
        maxHp: 3,
        dualStyle: 'red',
      });
    } else if (isMoving) {
      const good = rand() > 0.35;
      gates.push({
        z,
        side: 'moving',
        op: good ? (rand() > 0.55 ? 'mul' : 'add') : 'sub',
        val: good ? (rand() > 0.55 ? 2 : 12 + lvl * 3) : Math.round((10 + lvl * 2.5) * diffMult),
        baseX: 0,
        moveAmp: 0.52,
        moveSpeed: 1.8 + Math.min(2.4, lvl * 0.12),
        movePhase: i * 1.4,
        shootable: !good,
        hp: !good ? 3 : 0,
        maxHp: !good ? 3 : 0,
      });
    } else {
      const leftGood = rand() > 0.45;
      const rightGood = !leftGood || (rand() > 0.6 && i % 2 === 0);
      const makeOp = (good: boolean): { op: GateDef['op']; val: number; shootable: boolean } => {
        if (good) {
          if (rand() > 0.65 && i < track.gateRows - 1) {
            return { op: 'mul', val: 2, shootable: false };
          }
          return { op: 'add', val: Math.round(8 + lvl * 2.8 + i * 2), shootable: false };
        }
        if (rand() > 0.72) {
          return { op: 'div', val: 2, shootable: true };
        }
        return { op: 'sub', val: Math.round((8 + lvl * 2.5 + i * 1.5) * diffMult), shootable: true };
      };
      const l = makeOp(leftGood);
      const r = makeOp(rightGood);
      gates.push({
        z,
        side: 'left',
        op: l.op,
        val: l.val,
        baseX: -0.48,
        shootable: l.shootable,
        hp: l.shootable ? 3 : 0,
        maxHp: l.shootable ? 3 : 0,
      });
      gates.push({
        z,
        side: 'right',
        op: r.op,
        val: r.val,
        baseX: 0.48,
        shootable: r.shootable,
        hp: r.shootable ? 3 : 0,
        maxHp: r.shootable ? 3 : 0,
      });
    }

    // Place a guard, spike, spinning saw, treasure chest, or cyan Turbo Boost Pad between gate rows
    if (i < track.gateRows - 1) {
      const gz = z + spacing * 0.52;
      const gx = (rand() - 0.5) * 1.25;
      const pwr = Math.round((6 + i * 3 + lvl * 3) * diffMult);
      if (i % 4 === 2) {
        // Treasure Chest (destroy with volley for instant Flame Fever + bonus!)
        const chestHp = Math.round((10 + lvl * 1.5) * Math.min(1.8, diffMult));
        guards.push({
          z: gz,
          x: (rand() - 0.5) * 0.9,
          power: chestHp,
          maxPower: chestHp,
          kind: 'chest',
        });
      } else if (i >= 1 && (i % 4 === 0 || (lvl >= 5 && i % 5 === 3))) {
        // Spinning Saw Hazard (oscillates laterally!)
        guards.push({
          z: gz,
          x: 0,
          power: pwr,
          maxPower: pwr,
          kind: 'saw',
          sawAmp: 0.48 + (lvl >= 11 ? 0.14 : 0),
          sawSpeed: 2.1 + Math.min(2.2, lvl * 0.1),
          sawPhase: i * 1.7 + rand() * Math.PI,
        });
      } else {
        const isBoost = i % 3 === 1;
        const isSpike = !isBoost && (i + lvl) % 2 === 0;
        guards.push({
          z: gz,
          x: gx,
          power: pwr,
          maxPower: pwr,
          kind: isBoost ? 'boost' : isSpike ? 'spike' : 'guard',
        });
      }
    }
  }
  return { gates, guards };
}

function gateLabel(g: GateDef): string {
  if (g.mystery && !g.mysteryRevealed) return '?';
  if (g.op === 'add') return `+${g.val}`;
  if (g.op === 'sub') return `-${g.val}`;
  if (g.op === 'mul') return `×${g.val}`;
  return `÷${g.val}`;
}

function isGatePositive(g: GateDef): boolean {
  return g.op === 'add' || g.op === 'mul';
}

export const ArrowSwarm: React.FC<GameComponentProps> = ({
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
    const track = TRACKS[clampedLevel - 1];
    const diffMult = difficultyMultiplier(difficulty as Difficulty);
    const rewardMult = difficultyRewardMult(difficulty as Difficulty);
    const quiverLv = loadoutRef.current?.upgrades['as-quiver'] || 0;
    const broadheadLv = loadoutRef.current?.upgrades['as-broadheads'] || 0;

    const { gates, guards } = generateTrackEntities(track, clampedLevel, diffMult);
    const bossMaxHp = Math.round(track.bossHp * diffMult);

    const initialWind: WindStreak[] = Array.from({ length: 18 }, () => ({
      x: Math.random() * GAME_W,
      y: HORIZON_Y + Math.random() * (GAME_H - HORIZON_Y),
      len: 18 + Math.random() * 44,
      spd: 320 + Math.random() * 480,
      alpha: 0.12 + Math.random() * 0.25,
    }));

    const st: ArrowState = {
      phase: 'playing',
      subPhase: 'running',
      track,
      dist: 0,
      elapsed: 0,
      score: 0,
      roadX: 0,
      targetRoadX: 0,
      arrows: track.startArrows + quiverLv * 6,
      fever: 0,
      feverTimer: 0,
      grazeStreak: 0,
      wingmanLevel: 0,
      wingmanCd: 0.45,
      trails: [],
      wind: initialWind,
      gates,
      guards,
      shots: [],
      shotCd: 0,
      holdingFire: false,
      bossHp: bossMaxHp,
      bossMaxHp,
      bossFlash: 0,
      aimPos: 0,
      aimSpeed: 2.3 + Math.min(2.6, clampedLevel * 0.14) + (difficulty === 'nightmare' ? 0.9 : difficulty === 'insane' ? 0.5 : 0),
      sniperMult: 1,
      sniperLabel: '',
      sniperArrows: [],
      sniperDoneTimer: 0,
      sniperDuration: 1.65,
      dragging: false,
      keys: new Set(),
      effects: new EffectsManager(),
      hudAcc: 0,
    };

    const syncHud = () => {
      onHudRef.current({
        phase: st.phase,
        level: clampedLevel,
        maxLevel: MAX_LEVEL,
        score: Math.round(st.score),
        coinsEarned: 0,
        progress: Math.min(1, st.dist / track.length),
        headline:
          st.subPhase === 'running'
            ? `🏹 ${st.arrows}${st.wingmanLevel > 0 ? ` • 🛸×${st.wingmanLevel}` : ''}${st.feverTimer > 0 ? ' • 🔥' : ''}`
            : `🎯 BOSS HP: ${Math.max(0, Math.ceil(st.bossHp))}`,
        badge:
          st.subPhase === 'sniper_aim'
            ? '🎯 TAP ON BULLSEYE FOR 3× CRIT!'
            : st.feverTimer > 0
              ? '🔥 FLAME FEVER 2× DAMAGE!'
              : `STAGE ${clampedLevel}/${MAX_LEVEL}: ${track.name}`,
      });
    };

    const checkWingmanUnlock = () => {
      const targetLv = st.arrows >= 120 ? 2 : st.arrows >= 50 ? 1 : 0;
      if (targetLv > st.wingmanLevel) {
        st.wingmanLevel = targetLv;
        const p = projectRoad(st.roadX, 0);
        audio.playLevelUp();
        st.effects.burst(p.x, PLAYER_Y - 12, 22, ['#38BDF8', '#FDE047', '#FFFFFF'], 200);
        st.effects.popup(
          GAME_W / 2,
          PLAYER_Y - 96,
          targetLv === 2 ? '🛸 DUAL WINGMEN!' : '🛸 WINGMAN!',
          '#38BDF8',
          1.22
        );
      } else if (targetLv < st.wingmanLevel) {
        st.wingmanLevel = targetLv;
      }
    };

    const fireVolley = () => {
      if (st.phase !== 'playing' || st.subPhase !== 'running' || st.shotCd > 0) return;
      if (st.arrows <= 2) return;
      st.arrows -= 1; // small tactical cost to flip red gates, reveal mystery gates, or crack chests!
      // Smoothly scale shot cadence slightly faster with huge swarms
      st.shotCd = st.arrows >= 100 ? 0.11 : st.arrows >= 50 ? 0.13 : 0.16;
      const dmg = Math.round((1 + broadheadLv * 0.5) * (st.feverTimer > 0 ? 2 : 1));
      st.shots.push({
        x: st.roadX,
        z: st.dist + 50,
        vz: 1240,
        dmg,
        flaming: st.feverTimer > 0,
      });
      audio.playShoot(st.feverTimer > 0 ? 1.35 : 1.15);
    };

    const triggerFireRain = () => {
      if (st.phase !== 'playing') return;
      const count = loadoutRef.current?.consumables['as-fire-rain'] || 0;
      if (count <= 0) {
        st.effects.popup(GAME_W / 2, 620, 'BUY FIRE RAIN IN SHOP!', '#FB7185', 0.95);
        audio.playGateNegative();
        return;
      }
      onConsumeRef.current?.('as-fire-rain');
      st.arrows += 40;
      st.fever = 100;
      st.feverTimer = 6.5;
      st.score += 350;
      checkWingmanUnlock();
      audio.playJackpot();
      st.effects.addShake(8);
      st.effects.burst(GAME_W / 2, PLAYER_Y - 20, 28, ['#F97316', '#FACC15', '#FEF08A'], 220);
      st.effects.popup(GAME_W / 2, PLAYER_Y - 75, '☄️ +40 FLAMING ARROWS!', '#FACC15', 1.25);
      syncHud();
    };

    const releaseSniperVolley = () => {
      if (st.subPhase !== 'sniper_aim') return;
      const absAim = Math.abs(st.aimPos);
      if (absAim < 0.16) {
        st.sniperMult = 3.0;
        st.sniperLabel = '💥 PERFECT 3× BULLSEYE!';
        audio.playCrit();
        audio.playJackpot();
      } else if (absAim < 0.42) {
        st.sniperMult = 1.8;
        st.sniperLabel = '🎯 GREAT 1.8× CRIT!';
        audio.playCrit();
      } else {
        st.sniperMult = 1.0;
        st.sniperLabel = 'GLANCING HIT (1.0×)';
        audio.playShoot(0.8);
      }

      // Guaranteed Fair Boss Scaling: fire rate & barrage density scale smoothly with arrow count!
      const visualCount = Math.min(110, Math.max(10, Math.round(10 + Math.sqrt(st.arrows) * 5.2)));
      const wingmanBonusArrows = st.wingmanLevel * 8;
      const totalVis = visualCount + wingmanBonusArrows;
      const fireWindow = Math.min(1.25, 0.55 + Math.sqrt(st.arrows) * 0.045);
      st.sniperDuration = fireWindow + 0.72;
      st.sniperDoneTimer = st.sniperDuration;
      st.subPhase = 'sniper_fire';

      const targetX = GAME_W / 2 + st.aimPos * 92;
      const targetY = 260;
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      for (let i = 0; i < totalVis; i++) {
        const isWingmanShot = i >= visualCount;
        const wingSide = i % 2 === 0 ? -1 : 1;
        st.sniperArrows.push({
          sx: isWingmanShot
            ? GAME_W / 2 + wingSide * 86
            : GAME_W / 2 + (Math.random() - 0.5) * Math.min(168, 60 + Math.sqrt(st.arrows) * 6),
          sy: PLAYER_Y + (Math.random() - 0.5) * 28,
          tx: targetX + (Math.random() - 0.5) * 52,
          ty: targetY + (Math.random() - 0.5) * 52,
          t: 0,
          delay: (i / totalVis) * fireWindow,
          color: isWingmanShot
            ? '#38BDF8'
            : st.sniperMult >= 3 || st.feverTimer > 0
              ? '#FACC15'
              : skin.body,
        });
      }
      st.effects.popup(GAME_W / 2, 168, st.sniperLabel, st.sniperMult >= 3 ? '#FDE047' : '#38BDF8', 1.24);
      st.effects.addShake(st.sniperMult >= 3 ? 13 : 7);
    };

    checkWingmanUnlock();
    syncHud();

    const hitRect = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) =>
      x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      if (hitRect(pt.x, pt.y, FIRE_RAIN_BTN)) {
        triggerFireRain();
        return;
      }

      if (st.subPhase === 'sniper_aim') {
        releaseSniperVolley();
        return;
      }

      if (hitRect(pt.x, pt.y, VOLLEY_BTN)) {
        st.holdingFire = true;
        fireVolley();
        return;
      }

      st.dragging = true;
      st.targetRoadX = Math.max(-0.82, Math.min(0.82, (pt.x - GAME_W / 2) / 168));
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pausedRef.current || !st.dragging || st.subPhase !== 'running') return;
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      st.targetRoadX = Math.max(-0.82, Math.min(0.82, (pt.x - GAME_W / 2) / 168));
    };

    const onPointerUp = () => {
      st.dragging = false;
      st.holdingFire = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        if (st.subPhase === 'sniper_aim') releaseSniperVolley();
        else {
          st.holdingFire = true;
          fireVolley();
        }
      } else if (k === 'e' || k === 'q') {
        triggerFireRain();
      } else {
        st.keys.add(k);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ') st.holdingFire = false;
      st.keys.delete(k);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (!pausedRef.current && st.phase === 'playing') {
        st.elapsed += dt;
        if (st.shotCd > 0) st.shotCd = Math.max(0, st.shotCd - dt);
        if (st.feverTimer > 0) {
          st.feverTimer = Math.max(0, st.feverTimer - dt);
          if (st.feverTimer === 0) st.fever = 0;
        }

        if (st.bossFlash > 0) st.bossFlash = Math.max(0, st.bossFlash - dt * 6);

        if (st.subPhase === 'running') {
          // Keyboard steering
          if (st.keys.has('a') || st.keys.has('arrowleft')) {
            st.targetRoadX = Math.max(-0.82, st.targetRoadX - 2.2 * dt);
          }
          if (st.keys.has('d') || st.keys.has('arrowright')) {
            st.targetRoadX = Math.min(0.82, st.targetRoadX + 2.2 * dt);
          }
          st.roadX += (st.targetRoadX - st.roadX) * Math.min(1, dt * 15);

          if (st.holdingFire) fireVolley();

          const spd = track.speed * (st.feverTimer > 0 ? 1.14 : 1) * (difficulty === 'nightmare' ? 1.15 : 1);
          st.dist += spd * dt;
          st.score += spd * dt * 0.15;

          // Update wind streaks
          for (const w of st.wind) {
            w.y += (w.spd + spd * 0.55) * (st.feverTimer > 0 ? 1.35 : 1) * dt;
            if (w.y > GAME_H + 30) {
              w.y = HORIZON_Y - 10;
              w.x = Math.random() * GAME_W;
              w.len = 20 + Math.random() * 48;
            }
          }

          // Update arrow trail ribbons
          const curProj = projectRoad(st.roadX, 0);
          st.trails.push({ x: curProj.x, y: PLAYER_Y + 12, t: 0 });
          if (st.trails.length > 22) st.trails.shift();
          for (let i = st.trails.length - 1; i >= 0; i--) {
            st.trails[i].y += spd * 0.42 * dt;
            st.trails[i].t += dt;
            if (st.trails[i].t > 0.38) st.trails.splice(i, 1);
          }

          // Wingman Companion Drones auto-fire extra flanking bolts (free!)
          if (st.wingmanLevel > 0) {
            st.wingmanCd -= dt;
            if (st.wingmanCd <= 0) {
              st.wingmanCd = st.feverTimer > 0 ? 0.38 : 0.56;
              const wDmg = Math.round((1 + broadheadLv * 0.4) * (st.feverTimer > 0 ? 2 : 1));
              st.shots.push({
                x: Math.max(-0.92, st.roadX - 0.24),
                z: st.dist + 55,
                vz: 1280,
                dmg: wDmg,
                flaming: st.feverTimer > 0,
                fromWingman: true,
              });
              if (st.wingmanLevel >= 2) {
                st.shots.push({
                  x: Math.min(0.92, st.roadX + 0.24),
                  z: st.dist + 55,
                  vz: 1280,
                  dmg: wDmg,
                  flaming: st.feverTimer > 0,
                  fromWingman: true,
                });
              }
            }
          }

          // Update volley shots (can reveal mystery gates, flip red gates green, crack chests & chip guards!)
          for (let i = st.shots.length - 1; i >= 0; i--) {
            const s = st.shots[i];
            s.z += s.vz * dt;
            let hit = false;

            for (const g of st.gates) {
              if (g.triggered || !g.shootable) continue;
              const gx =
                g.side === 'moving'
                  ? Math.sin(st.elapsed * (g.moveSpeed || 2) + (g.movePhase || 0)) * (g.moveAmp || 0.5)
                  : g.baseX;
              const halfSpan = g.side === 'moving' ? 0.36 : 0.45;
              if (Math.abs(s.z - g.z) < 42 && Math.abs(s.x - gx) < halfSpan) {
                hit = true;
                const p = projectRoad(gx, g.z - st.dist);

                // First hit on a Gold Mystery `?` Gate reveals it!
                if (g.mystery && !g.mysteryRevealed) {
                  g.mysteryRevealed = true;
                  st.score += 90;
                  audio.playCrit();
                  st.effects.burst(p.x, p.y, 16, ['#FDE047', '#F59E0B', '#FFFFFF'], 170);
                  const revCol = isGatePositive(g) ? '#4ADE80' : '#FB7185';
                  st.effects.popup(p.x, p.y - 30, `REVEALED: ${gateLabel(g)}!`, revCol, 1.05);
                  if (isGatePositive(g)) {
                    g.shootable = false;
                  }
                  break;
                }

                g.hp = (g.hp || 1) - s.dmg;
                if (g.hp <= 0) {
                  // FLIP RED GATE TO GREEN!
                  g.op = 'add';
                  g.val = Math.max(10, Math.round((g.val === 2 ? 18 : g.val) * 0.85));
                  g.shootable = false;
                  g.dualStyle = undefined;
                  st.score += 180;
                  st.fever = Math.min(100, st.fever + 28);
                  audio.playGatePositive();
                  st.effects.burst(p.x, p.y, 16, ['#4ADE80', '#FDE047', '#FFFFFF'], 160);
                  st.effects.popup(p.x, p.y - 26, '🔄 FLIPPED GREEN!', '#4ADE80', 1.0);
                } else {
                  audio.playPop(true);
                  st.effects.burst(p.x, p.y, 6, ['#FACC15', '#FB7185'], 90);
                }
                break;
              }
            }

            if (!hit) {
              for (const gd of st.guards) {
                if (gd.defeated || gd.kind === 'spike' || gd.kind === 'boost' || gd.kind === 'saw') continue;
                if (Math.abs(s.z - gd.z) < 42 && Math.abs(s.x - gd.x) < 0.28) {
                  gd.power -= s.dmg * 4;
                  hit = true;
                  const p = projectRoad(gd.x, gd.z - st.dist);
                  if (gd.power <= 0) {
                    gd.defeated = true;
                    if (gd.kind === 'chest') {
                      st.arrows = Math.min(800, st.arrows + 15);
                      st.fever = 100;
                      st.feverTimer = Math.max(st.feverTimer, 6.0);
                      st.score += 420;
                      checkWingmanUnlock();
                      audio.playJackpot();
                      audio.playLevelUp();
                      st.effects.addShake(8);
                      st.effects.burst(p.x, p.y, 26, ['#FDE047', '#F97316', '#FFFFFF'], 210);
                      st.effects.popup(p.x, p.y - 30, 'CHEST +15!', '#FDE047', 1.25);
                    } else {
                      st.score += 150;
                      audio.playExplosion();
                      st.effects.burst(p.x, p.y, 14, ['#F97316', '#FACC15'], 140);
                    }
                  } else {
                    audio.playPop(gd.kind === 'chest');
                    st.effects.burst(p.x, p.y, 5, gd.kind === 'chest' ? ['#FDE047', '#F59E0B'] : ['#FB923C'], 80);
                  }
                  break;
                }
              }
            }

            if (hit || s.z - st.dist > 1100) st.shots.splice(i, 1);
          }

          // Check gates crossing player plane
          for (const g of st.gates) {
            if (g.triggered) continue;
            if (g.z <= st.dist) {
              g.triggered = true;
              const gx =
                g.side === 'moving'
                  ? Math.sin(st.elapsed * (g.moveSpeed || 2) + (g.movePhase || 0)) * (g.moveAmp || 0.5)
                  : g.baseX;
              const halfSpan = g.side === 'moving' ? 0.36 : 0.48;
              if (Math.abs(st.roadX - gx) <= halfSpan) {
                if (g.mystery) g.mysteryRevealed = true;
                const prev = st.arrows;
                if (g.op === 'add') st.arrows = Math.min(800, st.arrows + g.val);
                else if (g.op === 'mul') st.arrows = Math.min(800, st.arrows * g.val);
                else if (g.op === 'sub') st.arrows = Math.max(0, st.arrows - g.val);
                else if (g.op === 'div') st.arrows = Math.floor(st.arrows / g.val);

                const p = projectRoad(st.roadX, 0);
                if (st.arrows >= prev) {
                  audio.playGatePositive();
                  st.score += (st.arrows - prev) * 18;
                  st.fever = Math.min(100, st.fever + (g.op === 'mul' ? 26 : 18));
                  st.effects.burst(
                    p.x,
                    PLAYER_Y - 12,
                    g.op === 'mul' ? 24 : 16,
                    g.op === 'mul' ? ['#FDE047', '#38BDF8', '#FFFFFF'] : ['#4ADE80', '#38BDF8', '#FFFFFF'],
                    g.op === 'mul' ? 190 : 150
                  );
                  const label = g.op === 'mul' ? `×${g.val}!` : `${gateLabel(g)}!`;
                  st.effects.popup(p.x, PLAYER_Y - 56, label, g.op === 'mul' ? '#FDE047' : '#4ADE80', g.op === 'mul' ? 1.32 : 1.18);
                } else {
                  audio.playGateNegative();
                  st.grazeStreak = 0;
                  st.effects.addShake(7);
                  st.effects.burst(p.x, PLAYER_Y - 12, 14, ['#F43F5E', '#FB923C'], 140);
                  st.effects.popup(p.x, PLAYER_Y - 56, gateLabel(g), '#FB7185', 1.12);
                }
                checkWingmanUnlock();
              }
            }
          }

          // Check guards, spikes, spinning saws, treasure chests & cyan Turbo Boost Pads
          for (const gd of st.guards) {
            if (gd.defeated) continue;
            if (gd.kind === 'saw') {
              gd.x = Math.sin(st.elapsed * (gd.sawSpeed || 2.2) + (gd.sawPhase || 0)) * (gd.sawAmp || 0.5);
            }
            if (gd.z <= st.dist) {
              gd.defeated = true;
              const distX = Math.abs(st.roadX - gd.x);
              const p = projectRoad(gd.x, 0);
              if (gd.kind === 'boost') {
                if (distX < 0.32) {
                  st.arrows = Math.min(800, st.arrows + 6);
                  st.fever = Math.min(100, st.fever + 35);
                  st.score += 220;
                  checkWingmanUnlock();
                  audio.playDash();
                  audio.playCrit();
                  st.effects.burst(p.x, PLAYER_Y - 12, 18, ['#22D3EE', '#FDE047', '#FFFFFF'], 190);
                  st.effects.popup(p.x, PLAYER_Y - 62, '⚡ TURBO +6!', '#22D3EE', 1.15);
                }
                continue;
              }
              if (gd.kind === 'chest') {
                if (distX < 0.32) {
                  // Smash open with a big arrow cluster!
                  st.arrows = Math.min(800, st.arrows + 10);
                  st.fever = 100;
                  st.feverTimer = Math.max(st.feverTimer, 5.5);
                  st.score += 320;
                  checkWingmanUnlock();
                  audio.playJackpot();
                  st.effects.addShake(7);
                  st.effects.burst(p.x, PLAYER_Y - 12, 24, ['#FDE047', '#F97316', '#FFFFFF'], 200);
                  st.effects.popup(p.x, PLAYER_Y - 64, 'CHEST +10!', '#FDE047', 1.24);
                }
                continue;
              }
              if (gd.kind === 'saw') {
                if (distX < 0.28) {
                  const loss = Math.max(5, Math.round(st.arrows * 0.22));
                  st.arrows = Math.max(0, st.arrows - loss);
                  st.grazeStreak = 0;
                  checkWingmanUnlock();
                  audio.playExplosion();
                  st.effects.addShake(11);
                  st.effects.burst(p.x, PLAYER_Y - 10, 22, ['#E11D48', '#E2E8F0', '#FACC15'], 190);
                  st.effects.popup(p.x, PLAYER_Y - 58, `SAW -${loss}!`, '#FB7185', 1.18);
                } else if (distX < 0.46 && !gd.grazed) {
                  gd.grazed = true;
                  st.grazeStreak++;
                  st.fever = Math.min(100, st.fever + 30);
                  st.arrows = Math.min(800, st.arrows + 5);
                  st.score += 180 * st.grazeStreak;
                  checkWingmanUnlock();
                  audio.playChainCombo(st.grazeStreak + 1);
                  st.effects.popup(GAME_W / 2, PLAYER_Y - 76, '⚡ SAW DODGE +5!', '#FDE047', 1.08);
                }
                continue;
              }
              if (distX < 0.24) {
                const loss =
                  gd.kind === 'spike'
                    ? Math.max(4, Math.round(st.arrows * 0.28))
                    : Math.max(1, Math.round(gd.power / (st.feverTimer > 0 ? 1.8 : 1)));
                st.arrows = Math.max(0, st.arrows - loss);
                st.grazeStreak = 0;
                checkWingmanUnlock();
                audio.playExplosion();
                st.effects.addShake(9);
                st.effects.burst(p.x, PLAYER_Y - 10, 18, ['#F43F5E', '#FACC15'], 170);
                st.effects.popup(p.x, PLAYER_Y - 54, `-${loss} ARROWS!`, '#FB7185', 1.1);
              } else if (distX < 0.44 && !gd.grazed) {
                // THREAD GRAZE BONUS!
                gd.grazed = true;
                st.grazeStreak++;
                st.fever = Math.min(100, st.fever + 30);
                st.arrows = Math.min(800, st.arrows + 4);
                st.score += 140 * st.grazeStreak;
                checkWingmanUnlock();
                audio.playChainCombo(st.grazeStreak + 1);
                st.effects.popup(GAME_W / 2, PLAYER_Y - 76, `⚡ THREAD GRAZE! +4`, '#FDE047', 1.05);
              }
            }
          }

          if (st.fever >= 100 && st.feverTimer <= 0) {
            st.feverTimer = 5.5;
            audio.playLevelUp();
            st.effects.popup(GAME_W / 2, 240, '🔥 FLAME FEVER! 2× DMG!', '#FACC15', 1.24);
          }

          if (st.arrows <= 0) {
            st.phase = 'lost';
            audio.playLose();
            onLoseRef.current(`Your quiver ran empty on ${track.name}! Shoot ? & red gates to flip them green!`);
            syncHud();
          } else if (st.dist >= track.length) {
            st.subPhase = 'sniper_aim';
            st.holdingFire = false;
            audio.playBossHorn();
            syncHud();
          }
        } else if (st.subPhase === 'sniper_aim') {
          st.aimPos = Math.sin(st.elapsed * st.aimSpeed);
        } else if (st.subPhase === 'sniper_fire') {
          st.sniperDoneTimer -= dt;
          const totalDmg =
            st.arrows *
            (1 + broadheadLv * 0.25) *
            (st.feverTimer > 0 ? 1.5 : 1) *
            (1 + st.wingmanLevel * 0.1) *
            st.sniperMult;
          const totalVis = Math.max(1, st.sniperArrows.length);
          const dmgPerArrow = totalDmg / totalVis;

          for (const sa of st.sniperArrows) {
            if (sa.delay > 0) {
              sa.delay -= dt;
            } else if (sa.t < 1) {
              sa.t = Math.min(1, sa.t + dt * 3.8);
              if (sa.t >= 1) {
                st.bossHp = Math.max(0, st.bossHp - dmgPerArrow);
                st.bossFlash = 1;
                st.effects.burst(sa.tx, sa.ty, 5, [sa.color, '#FDE047', '#FFFFFF'], 110);
                if (Math.random() < 0.45) audio.playPop(true);
              }
            }
          }

          if (st.sniperDoneTimer <= 0) {
            st.bossHp = Math.max(0, st.bossMaxHp - totalDmg);
            if (st.bossHp <= 0) {
              st.phase = 'won';
              audio.playWin();
              const overkillBonus = Math.min(180, Math.round((totalDmg - st.bossMaxHp) * 0.45));
              const baseCoins = Math.round(
                (90 + clampedLevel * 24 + overkillBonus + (st.sniperMult >= 3 ? 45 : 0)) * rewardMult
              );
              st.score += Math.round(totalDmg * 8);
              onWinRef.current(baseCoins, Math.round(st.score));
              syncHud();
            } else {
              st.phase = 'lost';
              audio.playLose();
              onLoseRef.current(
                `${track.bossName} survived with ${Math.ceil(st.bossHp)} HP! Aim for the 3× Bullseye!`
              );
              syncHud();
            }
          }
        }

        st.effects.update(dt);
        st.hudAcc += dt;
        if (st.hudAcc >= 0.14) {
          st.hudAcc = 0;
          syncHud();
        }
      }

      // ===== RENDER =====
      ctx.save();
      const sh = st.effects.getShakeOffset();
      ctx.translate(sh.x, sh.y);

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 60);
      sky.addColorStop(0, track.skyTop);
      sky.addColorStop(1, track.skyBot);
      ctx.fillStyle = sky;
      ctx.fillRect(-10, -10, GAME_W + 20, GAME_H + 20);

      // Subtle horizon glow matching track biome
      const hGlow = ctx.createRadialGradient(GAME_W / 2, HORIZON_Y, 10, GAME_W / 2, HORIZON_Y, 210);
      hGlow.addColorStop(0, track.railColor + '55');
      hGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hGlow;
      ctx.fillRect(0, HORIZON_Y - 110, GAME_W, 200);

      // Ground below horizon
      const gnd = ctx.createLinearGradient(0, HORIZON_Y, 0, GAME_H);
      gnd.addColorStop(0, '#0F172A');
      gnd.addColorStop(1, '#020617');
      ctx.fillStyle = gnd;
      ctx.fillRect(-10, HORIZON_Y, GAME_W + 20, GAME_H - HORIZON_Y + 20);

      // 3D Perspective Road Polygon
      const pTopL = projectRoad(-1, 1080);
      const pTopR = projectRoad(1, 1080);
      const pBotL = projectRoad(-1, -80);
      const pBotR = projectRoad(1, -80);

      const roadGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, GAME_H);
      roadGrad.addColorStop(0, '#020617');
      roadGrad.addColorStop(0.28, track.roadColor);
      roadGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(pTopL.x, pTopL.y);
      ctx.lineTo(pTopR.x, pTopR.y);
      ctx.lineTo(pBotR.x, pBotR.y);
      ctx.lineTo(pBotL.x, pBotL.y);
      ctx.closePath();
      ctx.fill();

      // Golden Fever edge flames along road rails
      const isFlaming = st.feverTimer > 0;
      if (isFlaming) {
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.lineWidth = 10 + Math.sin(st.elapsed * 22) * 3;
        ctx.beginPath();
        ctx.moveTo(pTopL.x, pTopL.y);
        ctx.lineTo(pBotL.x, pBotL.y);
        ctx.moveTo(pTopR.x, pTopR.y);
        ctx.lineTo(pBotR.x, pBotR.y);
        ctx.stroke();
        ctx.restore();
      }

      // Scrolling perspective cross-lines & side pylons
      const gridGap = 140;
      const gridOff = st.dist % gridGap;
      ctx.strokeStyle = isFlaming ? 'rgba(250,204,21,0.16)' : 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 1.5;
      for (let z = 1060 - gridOff; z > -40; z -= gridGap) {
        const gl = projectRoad(-1, z);
        const gr = projectRoad(1, z);
        ctx.beginPath();
        ctx.moveTo(gl.x, gl.y);
        ctx.lineTo(gr.x, gr.y);
        ctx.stroke();

        // Side glowing speed pylons outside rails
        const pH = 26 * gl.scale + 4;
        const pW = 5 * gl.scale + 2;
        ctx.fillStyle = isFlaming ? '#FACC15' : track.railColor;
        ctx.fillRect(gl.x - pW - 4 * gl.scale, gl.y - pH, pW, pH);
        ctx.fillRect(gr.x + 4 * gl.scale, gr.y - pH, pW, pH);
      }

      // Glowing Neon Rails
      ctx.save();
      ctx.strokeStyle = isFlaming ? '#FDE047' : track.railColor;
      ctx.shadowColor = isFlaming ? '#F97316' : track.railColor;
      ctx.shadowBlur = isFlaming ? 14 : 6;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pTopL.x, pTopL.y);
      ctx.lineTo(pBotL.x, pBotL.y);
      ctx.moveTo(pTopR.x, pTopR.y);
      ctx.lineTo(pBotR.x, pBotR.y);
      ctx.stroke();
      ctx.restore();

      // Scrolling road lane dashes
      const dashGap = 110;
      const offset = st.dist % dashGap;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      for (let z = 1040 - offset; z > -40; z -= dashGap) {
        const a = projectRoad(0, z);
        const b = projectRoad(0, z - 46);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Flying wind streaks
      ctx.save();
      for (const w of st.wind) {
        ctx.strokeStyle = isFlaming
          ? `rgba(253, 224, 71, ${Math.min(0.65, w.alpha * 2.1)})`
          : `rgba(226, 232, 240, ${w.alpha})`;
        ctx.lineWidth = isFlaming ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(w.x, w.y + w.len * (isFlaming ? 1.45 : 1));
        ctx.stroke();
      }
      ctx.restore();

      // Draw far-to-near gates & guards
      interface DrawItem {
        dz: number;
        draw: () => void;
      }
      const drawList: DrawItem[] = [];

      for (const g of st.gates) {
        if (g.triggered) continue;
        const dz = g.z - st.dist;
        if (dz < -20 || dz > 1060) continue;
        drawList.push({
          dz,
          draw: () => {
            const gx =
              g.side === 'moving'
                ? Math.sin(st.elapsed * (g.moveSpeed || 2) + (g.movePhase || 0)) * (g.moveAmp || 0.5)
                : g.baseX;
            const p = projectRoad(gx, dz);
            const w = p.halfW * (g.side === 'moving' ? 0.72 : 0.9);
            const h = 76 * p.scale + 12;
            const pos = isGatePositive(g);
            const isMysteryHidden = Boolean(g.mystery && !g.mysteryRevealed);
            ctx.save();

            let fill = pos ? 'rgba(34, 197, 94, 0.8)' : 'rgba(244, 63, 94, 0.84)';
            let stroke = pos ? '#BBF7D0' : '#FECDD3';
            let textStroke = pos ? '#052E16' : '#4C0519';

            if (isMysteryHidden) {
              fill = 'rgba(234, 179, 8, 0.9)';
              stroke = '#FEF08A';
              textStroke = '#422006';
            } else if (g.dualStyle === 'blue') {
              fill = 'rgba(14, 165, 233, 0.84)';
              stroke = '#BAE6FD';
              textStroke = '#082F49';
            } else if (g.dualStyle === 'red') {
              fill = 'rgba(225, 29, 72, 0.86)';
              stroke = '#FECDD3';
              textStroke = '#4C0519';
            }

            ctx.fillStyle = fill;
            ctx.strokeStyle = stroke;
            ctx.lineWidth = Math.max(1.5, 3 * p.scale);
            roundRectPath(ctx, p.x - w / 2, p.y - h, w, h, 8 * p.scale + 3);
            ctx.fill();
            ctx.stroke();

            // Subtle glossy top sheen
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            roundRectPath(ctx, p.x - w / 2 + 2, p.y - h + 2, Math.max(4, w - 4), h * 0.28, 5 * p.scale + 2);
            ctx.fill();

            drawOutlinedText(
              ctx,
              gateLabel(g),
              p.x,
              p.y - h * 0.52,
              Math.max(11, Math.round((isMysteryHidden ? 30 : 24) * p.scale + 5)),
              isMysteryHidden ? '#FEF08A' : '#FFFFFF',
              textStroke,
              Math.max(2, 4 * p.scale)
            );
            if (isMysteryHidden && p.scale > 0.24) {
              drawOutlinedText(
                ctx,
                'SHOOT ?',
                p.x,
                p.y - h + 11 * p.scale + 4,
                Math.max(7, Math.round(9.5 * p.scale + 2)),
                '#FFFFFF',
                '#422006',
                2
              );
            } else if (g.shootable && (g.hp || 0) > 0 && p.scale > 0.25) {
              drawOutlinedText(
                ctx,
                `SHOOT (${g.hp})`,
                p.x,
                p.y - h + 11 * p.scale + 4,
                Math.max(7, Math.round(10 * p.scale + 2)),
                '#FDE047',
                '#0F172A',
                2
              );
            } else if (g.dualStyle === 'blue' && p.scale > 0.28) {
              drawOutlinedText(
                ctx,
                'MATH!',
                p.x,
                p.y - h + 11 * p.scale + 4,
                Math.max(7, Math.round(9.5 * p.scale + 2)),
                '#FEF08A',
                '#082F49',
                2
              );
            }
            ctx.restore();
          },
        });
      }

      for (const gd of st.guards) {
        if (gd.defeated) continue;
        const dz = gd.z - st.dist;
        if (dz < -20 || dz > 1060) continue;
        drawList.push({
          dz,
          draw: () => {
            const drawX =
              gd.kind === 'saw'
                ? Math.sin(st.elapsed * (gd.sawSpeed || 2.2) + (gd.sawPhase || 0)) * (gd.sawAmp || 0.5)
                : gd.x;
            const p = projectRoad(drawX, dz);
            const r = 24 * p.scale + 6;
            ctx.save();
            if (gd.kind === 'boost') {
              const bw = 46 * p.scale + 10;
              const bh = 18 * p.scale + 5;
              ctx.fillStyle = 'rgba(34, 211, 238, 0.85)';
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2;
              roundRectPath(ctx, p.x - bw / 2, p.y - bh, bw, bh, 6);
              ctx.fill();
              ctx.stroke();
              drawOutlinedText(
                ctx,
                '⚡+6',
                p.x,
                p.y - bh * 0.5,
                Math.max(8, Math.round(12 * p.scale + 3)),
                '#FFFFFF',
                '#083344',
                2.5
              );
            } else if (gd.kind === 'chest') {
              const cw = 44 * p.scale + 12;
              const ch = 30 * p.scale + 10;
              // Glow aura
              ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
              ctx.beginPath();
              ctx.arc(p.x, p.y - ch * 0.5, cw * 0.72, 0, Math.PI * 2);
              ctx.fill();
              // Chest body
              ctx.fillStyle = '#B45309';
              ctx.strokeStyle = '#FDE047';
              ctx.lineWidth = Math.max(2, 3 * p.scale);
              roundRectPath(ctx, p.x - cw / 2, p.y - ch, cw, ch, 6 * p.scale + 2);
              ctx.fill();
              ctx.stroke();
              // Gold lid band & clasp
              ctx.fillStyle = '#FACC15';
              ctx.fillRect(p.x - cw / 2, p.y - ch * 0.6, cw, Math.max(3, 5 * p.scale));
              drawOutlinedText(
                ctx,
                '🎁',
                p.x,
                p.y - ch * 0.5,
                Math.max(11, Math.round(18 * p.scale + 4)),
                '#FFFFFF',
                '#422006',
                2
              );
              // Chest HP bar
              if (p.scale > 0.24) {
                const hpPct = Math.max(0, gd.power / Math.max(1, gd.maxPower));
                ctx.fillStyle = 'rgba(15,23,42,0.85)';
                ctx.fillRect(p.x - cw / 2, p.y - ch - 10, cw, 5);
                ctx.fillStyle = '#FACC15';
                ctx.fillRect(p.x - cw / 2, p.y - ch - 10, cw * hpPct, 5);
              }
            } else if (gd.kind === 'saw') {
              // Mounting slot line across road
              const lSlot = projectRoad(-0.68, dz);
              const rSlot = projectRoad(0.68, dz);
              ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
              ctx.lineWidth = Math.max(2, 4 * p.scale);
              ctx.beginPath();
              ctx.moveTo(lSlot.x, lSlot.y - r * 0.25);
              ctx.lineTo(rSlot.x, rSlot.y - r * 0.25);
              ctx.stroke();

              // Spinning sawblade
              ctx.translate(p.x, p.y - r * 0.9);
              ctx.rotate(st.elapsed * 11);
              ctx.fillStyle = '#CBD5E1';
              ctx.strokeStyle = '#E11D48';
              ctx.lineWidth = Math.max(1.5, 2.5 * p.scale);
              ctx.beginPath();
              const teeth = 12;
              for (let i = 0; i < teeth * 2; i++) {
                const a = (i * Math.PI) / teeth;
                const rad = i % 2 === 0 ? r * 1.25 : r * 0.78;
                if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
              }
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Crimson hub
              ctx.fillStyle = '#E11D48';
              ctx.beginPath();
              ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
              ctx.fill();
            } else if (gd.kind === 'spike') {
              ctx.translate(p.x, p.y - r);
              ctx.rotate(st.elapsed * 4.5);
              ctx.fillStyle = '#E11D48';
              ctx.strokeStyle = '#FECDD3';
              ctx.lineWidth = 2;
              ctx.beginPath();
              for (let i = 0; i < 10; i++) {
                const a = (i * Math.PI) / 5;
                const rad = i % 2 === 0 ? r * 1.15 : r * 0.55;
                if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
              }
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.fillStyle = '#F97316';
              ctx.strokeStyle = '#0F172A';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(p.x, p.y - r, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              drawOutlinedText(
                ctx,
                `${Math.ceil(gd.power)}`,
                p.x,
                p.y - r,
                Math.max(10, Math.round(16 * p.scale + 4)),
                '#FFFFFF',
                '#431407',
                3
              );
            }
            ctx.restore();
          },
        });
      }

      drawList.sort((a, b) => b.dz - a.dz);
      drawList.forEach((d) => d.draw());

      // Volley Shots flying down the road (with ribbons)
      for (const s of st.shots) {
        const dz = s.z - st.dist;
        if (dz < 0 || dz > 1060) continue;
        const p = projectRoad(s.x, dz);
        const pTail = projectRoad(s.x, Math.max(0, dz - 56));
        ctx.save();
        ctx.strokeStyle = s.flaming ? 'rgba(250, 204, 21, 0.7)' : s.fromWingman ? 'rgba(56, 189, 248, 0.65)' : 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = Math.max(1.5, 4 * p.scale);
        ctx.beginPath();
        ctx.moveTo(pTail.x, pTail.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        ctx.fillStyle = s.flaming ? '#FACC15' : s.fromWingman ? '#A5F3FC' : '#38BDF8';
        ctx.shadowColor = s.flaming ? '#F97316' : '#38BDF8';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 14 * p.scale - 4);
        ctx.lineTo(p.x - 5 * p.scale - 2, p.y + 6 * p.scale);
        ctx.lineTo(p.x + 5 * p.scale + 2, p.y + 6 * p.scale);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Boss Finale Arena visual (during sniper_aim & sniper_fire)
      if (st.subPhase !== 'running') {
        const bx = GAME_W / 2 + (st.bossFlash > 0 ? (Math.random() - 0.5) * 6 * st.bossFlash : 0);
        const by = 265 + (st.bossFlash > 0 ? (Math.random() - 0.5) * 4 * st.bossFlash : 0);
        ctx.save();
        // Boss Titan body
        const bGrad = ctx.createRadialGradient(bx - 18, by - 25, 10, bx, by, 105);
        bGrad.addColorStop(0, st.bossFlash > 0.35 ? '#FFFFFF' : '#FB7185');
        bGrad.addColorStop(0.6, st.bossFlash > 0.35 ? '#FDE047' : '#BE123C');
        bGrad.addColorStop(1, '#4C0519');
        ctx.fillStyle = bGrad;
        ctx.strokeStyle = st.bossFlash > 0.3 ? '#FFFFFF' : '#FDE047';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(bx, by, 86, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Boss Horns & Eyes
        drawOutlinedText(ctx, '👹', bx, by - 12, 54, '#FFFFFF', '#0F172A', 4);
        drawOutlinedText(ctx, track.bossName, bx, by - 104, 15, '#FDE047', '#0F172A', 4);

        // Boss HP Bar
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        roundRectPath(ctx, 64, 112, GAME_W - 128, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#F43F5E';
        roundRectPath(
          ctx,
          66,
          114,
          Math.max(0, (GAME_W - 132) * (st.bossHp / st.bossMaxHp)),
          18,
          9
        );
        ctx.fill();
        drawOutlinedText(
          ctx,
          `BOSS HP ${Math.ceil(st.bossHp)} / ${st.bossMaxHp}`,
          GAME_W / 2,
          123,
          11.5,
          '#FFFFFF',
          '#0F172A',
          3
        );

        // Bullseye Gauge during sniper_aim
        if (st.subPhase === 'sniper_aim') {
          const gx = bx - 96;
          const gy = by + 42;
          const gw = 192;
          ctx.fillStyle = 'rgba(15,23,42,0.85)';
          roundRectPath(ctx, gx, gy, gw, 20, 10);
          ctx.fill();
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(bx - 42, gy + 2, 84, 16);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(bx - 16, gy + 2, 32, 16);

          const cx = bx + st.aimPos * 92;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, by + 52, 18, 0, Math.PI * 2);
          ctx.moveTo(cx - 24, by + 52);
          ctx.lineTo(cx + 24, by + 52);
          ctx.moveTo(cx, by + 28);
          ctx.lineTo(cx, by + 76);
          ctx.stroke();

          drawOutlinedText(ctx, 'TAP SCREEN / SPACE TO SNIPE!', bx, by + 104, 14, '#FDE047', '#0F172A', 4);
        }

        // Flying Sniper Arrows with luminous trails!
        for (const sa of st.sniperArrows) {
          if (sa.delay > 0 || sa.t >= 1) continue;
          const x = sa.sx + (sa.tx - sa.sx) * sa.t;
          const y = sa.sy + (sa.ty - sa.sy) * sa.t;
          const ang = Math.atan2(sa.ty - sa.sy, sa.tx - sa.sx);
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          ctx.strokeStyle = sa.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-24, 0);
          ctx.lineTo(10, 0);
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(6, -4);
          ctx.lineTo(6, 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // Draw Arrow Trail Ribbons
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      const trail = loadoutRef.current?.trailSkin || getTrailSkin();
      if (st.subPhase === 'running' && st.trails.length > 2) {
        const offsets = st.arrows >= 40 ? [-22, 0, 22] : [0];
        ctx.save();
        for (const ox of offsets) {
          ctx.beginPath();
          for (let i = 0; i < st.trails.length; i++) {
            const tp = st.trails[i];
            if (i === 0) ctx.moveTo(tp.x + ox, tp.y);
            else ctx.lineTo(tp.x + ox, tp.y);
          }
          ctx.strokeStyle = isFlaming ? 'rgba(250, 204, 21, 0.36)' : `${trail.primary}55`;
          ctx.lineWidth = isFlaming ? 7 : 5;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Player Arrow Swarm Formation
      const playerProj = projectRoad(st.roadX, 0);
      if (isFlaming) {
        // Golden Fever flame halo behind swarm
        ctx.save();
        const fGrad = ctx.createRadialGradient(playerProj.x, PLAYER_Y + 4, 8, playerProj.x, PLAYER_Y, 68);
        fGrad.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
        fGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.3)');
        fGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(playerProj.x, PLAYER_Y, 68 + Math.sin(st.elapsed * 20) * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const visArrows = Math.min(48, Math.max(1, st.arrows));
      for (let i = 0; i < visArrows; i++) {
        const ring = Math.floor(Math.sqrt(i * 1.4));
        const theta = i * 2.39996;
        const spread = Math.min(58, 10 + Math.sqrt(st.arrows) * 3.8);
        const ax = playerProj.x + Math.cos(theta) * (ring / 6.5) * spread;
        const ay = PLAYER_Y + Math.sin(theta) * (ring / 6.5) * (spread * 0.42);
        ctx.save();
        ctx.translate(ax, ay);
        // Shaft
        ctx.strokeStyle = isFlaming ? '#FACC15' : '#E2E8F0';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 14);
        ctx.lineTo(0, -14);
        ctx.stroke();
        // Fletching
        ctx.fillStyle = isFlaming ? '#F97316' : trail.primary;
        ctx.beginPath();
        ctx.moveTo(0, 14);
        ctx.lineTo(-4.5, 19);
        ctx.lineTo(0, 9);
        ctx.lineTo(4.5, 19);
        ctx.closePath();
        ctx.fill();
        // Broadhead tip
        ctx.fillStyle = isFlaming ? '#FEF08A' : skin.body;
        ctx.beginPath();
        ctx.moveTo(0, -19);
        ctx.lineTo(-4.5, -10);
        ctx.lineTo(4.5, -10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Draw Wingman Companion Drones (unlock at 50+ and 120+ arrows)
      if (st.wingmanLevel > 0) {
        const sides = st.wingmanLevel >= 2 ? [-1, 1] : [-1];
        for (const side of sides) {
          const wx = playerProj.x + side * 66;
          const wy = PLAYER_Y - 6 + Math.sin(st.elapsed * 6 + side) * 5;
          ctx.save();
          ctx.translate(wx, wy);
          // Thruster glow
          ctx.fillStyle = isFlaming ? '#FACC15' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(0, 10, 6 + Math.sin(st.elapsed * 24) * 2, 0, Math.PI * 2);
          ctx.fill();
          // Drone chassis
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = isFlaming ? '#FDE047' : '#38BDF8';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(0, -12);
          ctx.lineTo(12, 8);
          ctx.lineTo(0, 4);
          ctx.lineTo(-12, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Core eye
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, -2, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Swarm Count Badge above arrows
      drawGlossyPill(
        ctx,
        playerProj.x - 38,
        PLAYER_Y - 54,
        76,
        24,
        12,
        isFlaming ? '#F97316' : '#0284C7',
        isFlaming ? '#B91C1C' : '#1E3A8A',
        '#FFFFFF'
      );
      drawOutlinedText(ctx, `🏹 ${st.arrows}`, playerProj.x, PLAYER_Y - 41, 13, '#FFFFFF', '#0F172A', 3);

      // Top Fever & Distance HUD (strictly below y=38px!)
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      roundRectPath(ctx, 14, 42, GAME_W - 28, 22, 11);
      ctx.fill();
      const fevPct = st.feverTimer > 0 ? Math.min(1, st.feverTimer / 6.0) : st.fever / 100;
      const fevGrad = ctx.createLinearGradient(14, 42, GAME_W - 14, 42);
      fevGrad.addColorStop(0, '#F97316');
      fevGrad.addColorStop(1, '#FACC15');
      ctx.fillStyle = fevGrad;
      roundRectPath(ctx, 16, 44, Math.max(8, (GAME_W - 32) * fevPct), 18, 9);
      ctx.fill();
      drawOutlinedText(
        ctx,
        st.feverTimer > 0
          ? `🔥 FLAME FEVER ACTIVE (${st.feverTimer.toFixed(1)}s)`
          : `🔥 FEVER ${Math.round(st.fever)}%  •  BOSS GOAL ${Math.round((st.dist / track.length) * 100)}%`,
        GAME_W / 2,
        53,
        10.5,
        '#FFFFFF',
        '#0F172A',
        3
      );
      ctx.restore();

      // Bottom Controls: VOLLEY FIRE & FIRE RAIN
      drawGlossyPill(
        ctx,
        VOLLEY_BTN.x,
        VOLLEY_BTN.y,
        VOLLEY_BTN.w,
        VOLLEY_BTN.h,
        14,
        st.subPhase === 'sniper_aim' ? '#FACC15' : '#38BDF8',
        st.subPhase === 'sniper_aim' ? '#D97706' : '#0284C7',
        '#FFFFFF'
      );
      drawOutlinedText(
        ctx,
        st.subPhase === 'sniper_aim' ? '🎯 SNIPE NOW!' : '🏹 FLIP-SHOT [SPC]',
        VOLLEY_BTN.x + VOLLEY_BTN.w / 2,
        VOLLEY_BTN.y + VOLLEY_BTN.h / 2 + 1,
        13,
        '#FFFFFF',
        '#0F172A',
        3.5
      );

      const rainCount = loadoutRef.current?.consumables['as-fire-rain'] || 0;
      drawGlossyPill(
        ctx,
        FIRE_RAIN_BTN.x,
        FIRE_RAIN_BTN.y,
        FIRE_RAIN_BTN.w,
        FIRE_RAIN_BTN.h,
        14,
        rainCount > 0 ? '#F97316' : '#334155',
        rainCount > 0 ? '#DC2626' : '#1E293B',
        rainCount > 0 ? '#FED7AA' : 'rgba(255,255,255,0.2)'
      );
      drawOutlinedText(
        ctx,
        `☄️ FIRE RAIN (${rainCount})`,
        FIRE_RAIN_BTN.x + FIRE_RAIN_BTN.w / 2,
        FIRE_RAIN_BTN.y + FIRE_RAIN_BTN.h / 2 + 1,
        13,
        '#FFFFFF',
        '#0F172A',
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
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [level, difficulty, restartSignal]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    />
  );
};

export default ArrowSwarm;
