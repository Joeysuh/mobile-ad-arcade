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

const MAX_LEVEL = 10;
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
  triggered?: boolean;
}

interface GuardDef {
  z: number;
  x: number; // -0.75..0.75
  power: number;
  maxPower: number;
  kind: 'guard' | 'spike' | 'boost';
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
];

interface VolleyShot {
  x: number; // normalized road x (-1..1)
  z: number;
  vz: number;
  dmg: number;
  flaming: boolean;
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

  // Entities
  gates: GateDef[];
  guards: GuardDef[];
  shots: VolleyShot[];
  shotCd: number;
  holdingFire: boolean;

  // Boss Sniper Finale
  bossHp: number;
  bossMaxHp: number;
  aimPos: number; // -1..1 oscillating crosshair
  aimSpeed: number;
  sniperMult: number;
  sniperLabel: string;
  sniperArrows: SniperArrow[];
  sniperDoneTimer: number;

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
    const isMoving = i >= 2 && lvl >= 2 && i % 3 === 1;
    if (isMoving) {
      const good = rand() > 0.35;
      gates.push({
        z,
        side: 'moving',
        op: good ? (rand() > 0.55 ? 'mul' : 'add') : 'sub',
        val: good ? (rand() > 0.55 ? 2 : 12 + lvl * 3) : Math.round((10 + lvl * 3) * diffMult),
        baseX: 0,
        moveAmp: 0.52,
        moveSpeed: 1.8 + lvl * 0.14,
        movePhase: i * 1.4,
        shootable: !good,
        hp: !good ? 3 : 0,
      });
    } else {
      const leftGood = rand() > 0.45;
      const rightGood = !leftGood || (rand() > 0.6 && i % 2 === 0);
      const makeOp = (good: boolean): { op: GateDef['op']; val: number; shootable: boolean } => {
        if (good) {
          if (rand() > 0.65 && i < track.gateRows - 1) {
            return { op: 'mul', val: 2, shootable: false };
          }
          return { op: 'add', val: Math.round(8 + lvl * 3 + i * 2), shootable: false };
        }
        if (rand() > 0.72) {
          return { op: 'div', val: 2, shootable: true };
        }
        return { op: 'sub', val: Math.round((8 + lvl * 3 + i * 1.5) * diffMult), shootable: true };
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
      });
      gates.push({
        z,
        side: 'right',
        op: r.op,
        val: r.val,
        baseX: 0.48,
        shootable: r.shootable,
        hp: r.shootable ? 3 : 0,
      });
    }

    // Place a guard, spike barrier, or cyan Turbo Boost Pad between gate rows
    if (i < track.gateRows - 1) {
      const gz = z + spacing * 0.52;
      const isBoost = i % 3 === 1;
      const isSpike = !isBoost && (i + lvl) % 2 === 0;
      const gx = (rand() - 0.5) * 1.25;
      const pwr = Math.round((6 + i * 3 + lvl * 3) * diffMult);
      guards.push({
        z: gz,
        x: gx,
        power: pwr,
        maxPower: pwr,
        kind: isBoost ? 'boost' : isSpike ? 'spike' : 'guard',
      });
    }
  }
  return { gates, guards };
}

function gateLabel(g: GateDef): string {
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
      gates,
      guards,
      shots: [],
      shotCd: 0,
      holdingFire: false,
      bossHp: bossMaxHp,
      bossMaxHp,
      aimPos: 0,
      aimSpeed: 2.3 + clampedLevel * 0.22 + (difficulty === 'nightmare' ? 0.9 : difficulty === 'insane' ? 0.5 : 0),
      sniperMult: 1,
      sniperLabel: '',
      sniperArrows: [],
      sniperDoneTimer: 0,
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
            ? `🏹 ${st.arrows} ARROWS${st.feverTimer > 0 ? ' • 🔥 FEVER!' : ''}`
            : `🎯 BOSS HP: ${Math.max(0, Math.ceil(st.bossHp))}`,
        badge:
          st.subPhase === 'sniper_aim'
            ? '🎯 TAP ON BULLSEYE FOR 3× CRIT!'
            : st.feverTimer > 0
              ? '🔥 FLAME FEVER 2× DAMAGE!'
              : `STAGE ${clampedLevel}: ${track.name}`,
      });
    };

    const fireVolley = () => {
      if (st.phase !== 'playing' || st.subPhase !== 'running' || st.shotCd > 0) return;
      if (st.arrows <= 2) return;
      st.arrows -= 1; // small tactical cost to flip red gates or snipe guards!
      st.shotCd = 0.16;
      const dmg = Math.round((1 + broadheadLv * 0.5) * (st.feverTimer > 0 ? 2 : 1));
      st.shots.push({
        x: st.roadX,
        z: st.dist + 50,
        vz: 1180,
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

      st.subPhase = 'sniper_fire';
      st.sniperDoneTimer = 1.65;
      const targetX = GAME_W / 2 + st.aimPos * 92;
      const targetY = 260;
      const visualCount = Math.min(48, Math.max(8, st.arrows));
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      for (let i = 0; i < visualCount; i++) {
        st.sniperArrows.push({
          sx: GAME_W / 2 + (Math.random() - 0.5) * 140,
          sy: PLAYER_Y + (Math.random() - 0.5) * 28,
          tx: targetX + (Math.random() - 0.5) * 40,
          ty: targetY + (Math.random() - 0.5) * 44,
          t: 0,
          delay: (i / visualCount) * 0.65,
          color: st.sniperMult >= 3 || st.feverTimer > 0 ? '#FACC15' : skin.body,
        });
      }
      st.effects.popup(GAME_W / 2, 165, st.sniperLabel, st.sniperMult >= 3 ? '#FDE047' : '#38BDF8', 1.22);
      st.effects.addShake(st.sniperMult >= 3 ? 12 : 6);
    };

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

          const spd = track.speed * (st.feverTimer > 0 ? 1.12 : 1) * (difficulty === 'nightmare' ? 1.15 : 1);
          st.dist += spd * dt;
          st.score += spd * dt * 0.15;

          // Update volley shots (can flip red gates green & chip guards!)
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
                g.hp = (g.hp || 1) - s.dmg;
                hit = true;
                const p = projectRoad(gx, g.z - st.dist);
                if (g.hp <= 0) {
                  // FLIP RED GATE TO GREEN!
                  g.op = 'add';
                  g.val = Math.max(8, Math.round(g.val * 0.85));
                  g.shootable = false;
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
                if (gd.defeated || gd.kind === 'spike' || gd.kind === 'boost') continue;
                if (Math.abs(s.z - gd.z) < 42 && Math.abs(s.x - gd.x) < 0.24) {
                  gd.power -= s.dmg * 4;
                  hit = true;
                  const p = projectRoad(gd.x, gd.z - st.dist);
                  if (gd.power <= 0) {
                    gd.defeated = true;
                    st.score += 150;
                    audio.playExplosion();
                    st.effects.burst(p.x, p.y, 14, ['#F97316', '#FACC15'], 140);
                  } else {
                    audio.playPop(false);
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
                const prev = st.arrows;
                if (g.op === 'add') st.arrows += g.val;
                else if (g.op === 'mul') st.arrows = Math.min(600, st.arrows * g.val);
                else if (g.op === 'sub') st.arrows = Math.max(0, st.arrows - g.val);
                else if (g.op === 'div') st.arrows = Math.floor(st.arrows / g.val);

                const p = projectRoad(st.roadX, 0);
                if (st.arrows >= prev) {
                  audio.playGatePositive();
                  st.score += (st.arrows - prev) * 18;
                  st.fever = Math.min(100, st.fever + 18);
                  st.effects.burst(p.x, PLAYER_Y - 12, 16, ['#4ADE80', '#38BDF8', '#FFFFFF'], 150);
                  st.effects.popup(p.x, PLAYER_Y - 56, gateLabel(g), '#4ADE80', 1.18);
                } else {
                  audio.playGateNegative();
                  st.grazeStreak = 0;
                  st.effects.addShake(7);
                  st.effects.burst(p.x, PLAYER_Y - 12, 14, ['#F43F5E', '#FB923C'], 140);
                  st.effects.popup(p.x, PLAYER_Y - 56, gateLabel(g), '#FB7185', 1.12);
                }
              }
            }
          }

          // Check guards, spikes & cyan Turbo Boost Pads
          for (const gd of st.guards) {
            if (gd.defeated) continue;
            if (gd.z <= st.dist) {
              gd.defeated = true;
              const distX = Math.abs(st.roadX - gd.x);
              const p = projectRoad(gd.x, 0);
              if (gd.kind === 'boost') {
                if (distX < 0.32) {
                  st.arrows += 6;
                  st.fever = Math.min(100, st.fever + 35);
                  st.score += 220;
                  audio.playDash();
                  audio.playCrit();
                  st.effects.burst(p.x, PLAYER_Y - 12, 18, ['#22D3EE', '#FDE047', '#FFFFFF'], 190);
                  st.effects.popup(p.x, PLAYER_Y - 62, '⚡ TURBO BOOST +6 🏹!', '#22D3EE', 1.15);
                }
                continue;
              }
              if (distX < 0.24) {
                const loss = gd.kind === 'spike' ? Math.max(4, Math.round(st.arrows * 0.28)) : Math.max(1, Math.round(gd.power / (st.feverTimer > 0 ? 1.8 : 1)));
                st.arrows = Math.max(0, st.arrows - loss);
                st.grazeStreak = 0;
                audio.playExplosion();
                st.effects.addShake(9);
                st.effects.burst(p.x, PLAYER_Y - 10, 18, ['#F43F5E', '#FACC15'], 170);
                st.effects.popup(p.x, PLAYER_Y - 54, `-${loss} ARROWS!`, '#FB7185', 1.1);
              } else if (distX < 0.44 && !gd.grazed) {
                // THREAD GRAZE BONUS!
                gd.grazed = true;
                st.grazeStreak++;
                st.fever = Math.min(100, st.fever + 30);
                st.arrows += 4;
                st.score += 140 * st.grazeStreak;
                audio.playChainCombo(st.grazeStreak + 1);
                st.effects.popup(GAME_W / 2, PLAYER_Y - 76, `⚡ THREAD GRAZE! +4 🏹`, '#FDE047', 1.05);
              }
            }
          }

          if (st.fever >= 100 && st.feverTimer <= 0) {
            st.feverTimer = 5.5;
            audio.playLevelUp();
            st.effects.popup(GAME_W / 2, 240, '🔥 FLAME FEVER ACTIVATED! 2× DMG!', '#FACC15', 1.2);
          }

          if (st.arrows <= 0) {
            st.phase = 'lost';
            audio.playLose();
            onLoseRef.current(`Your quiver ran empty on ${track.name}! Shoot red gates to flip them green!`);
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
            st.sniperMult;
          const dmgRate = totalDmg / 0.95;

          for (const sa of st.sniperArrows) {
            if (sa.delay > 0) {
              sa.delay -= dt;
            } else if (sa.t < 1) {
              sa.t = Math.min(1, sa.t + dt * 3.4);
              if (sa.t >= 1) {
                st.bossHp = Math.max(0, st.bossHp - dmgRate * 0.045);
                st.effects.burst(sa.tx, sa.ty, 4, [sa.color, '#FDE047'], 95);
                audio.playPop(true);
              }
            }
          }

          if (st.sniperDoneTimer <= 0) {
            st.bossHp = Math.max(0, st.bossMaxHp - totalDmg);
            if (st.bossHp <= 0) {
              st.phase = 'won';
              audio.playWin();
              const overkillBonus = Math.min(140, Math.round((totalDmg - st.bossMaxHp) * 0.45));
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

      ctx.fillStyle = track.roadColor;
      ctx.beginPath();
      ctx.moveTo(pTopL.x, pTopL.y);
      ctx.lineTo(pTopR.x, pTopR.y);
      ctx.lineTo(pBotR.x, pBotR.y);
      ctx.lineTo(pBotL.x, pBotL.y);
      ctx.closePath();
      ctx.fill();

      // Glowing Neon Rails
      ctx.strokeStyle = track.railColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pTopL.x, pTopL.y);
      ctx.lineTo(pBotL.x, pBotL.y);
      ctx.moveTo(pTopR.x, pTopR.y);
      ctx.lineTo(pBotR.x, pBotR.y);
      ctx.stroke();

      // Scrolling road lane dashes
      const dashGap = 110;
      const offset = st.dist % dashGap;
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 2;
      for (let z = 1040 - offset; z > -40; z -= dashGap) {
        const a = projectRoad(0, z);
        const b = projectRoad(0, z - 46);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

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
            ctx.save();
            ctx.fillStyle = pos ? 'rgba(34, 197, 94, 0.78)' : 'rgba(244, 63, 94, 0.82)';
            ctx.strokeStyle = pos ? '#BBF7D0' : '#FECDD3';
            ctx.lineWidth = Math.max(1.5, 3 * p.scale);
            roundRectPath(ctx, p.x - w / 2, p.y - h, w, h, 8 * p.scale + 3);
            ctx.fill();
            ctx.stroke();

            drawOutlinedText(
              ctx,
              gateLabel(g),
              p.x,
              p.y - h * 0.52,
              Math.max(11, Math.round(24 * p.scale + 5)),
              '#FFFFFF',
              pos ? '#052E16' : '#4C0519',
              Math.max(2, 4 * p.scale)
            );
            if (g.shootable && (g.hp || 0) > 0 && p.scale > 0.25) {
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
            const p = projectRoad(gd.x, dz);
            const r = 24 * p.scale + 6;
            ctx.save();
            if (gd.kind === 'boost') {
              const bw = 46 * p.scale + 10;
              const bh = 18 * p.scale + 5;
              ctx.fillStyle = 'rgba(34, 211, 238, 0.82)';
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

      // Volley Shots flying down the road
      for (const s of st.shots) {
        const dz = s.z - st.dist;
        if (dz < 0 || dz > 1060) continue;
        const p = projectRoad(s.x, dz);
        ctx.save();
        ctx.fillStyle = s.flaming ? '#FACC15' : '#38BDF8';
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
        const bx = GAME_W / 2;
        const by = 265;
        ctx.save();
        // Boss Titan body
        const bGrad = ctx.createRadialGradient(bx - 18, by - 25, 10, bx, by, 105);
        bGrad.addColorStop(0, '#FB7185');
        bGrad.addColorStop(0.6, '#BE123C');
        bGrad.addColorStop(1, '#4C0519');
        ctx.fillStyle = bGrad;
        ctx.strokeStyle = '#FDE047';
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
          // Draw timing bar across Boss chest
          const gx = bx - 96;
          const gy = by + 42;
          const gw = 192;
          ctx.fillStyle = 'rgba(15,23,42,0.85)';
          roundRectPath(ctx, gx, gy, gw, 20, 10);
          ctx.fill();
          // 1.8x zone
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(bx - 42, gy + 2, 84, 16);
          // 3x Bullseye center zone
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(bx - 16, gy + 2, 32, 16);

          // Moving Crosshair reticle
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

        // Flying Sniper Arrows!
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
          ctx.moveTo(-14, 0);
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

      // Draw Player Arrow Swarm Formation
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      const trail = loadoutRef.current?.trailSkin || getTrailSkin();
      const playerProj = projectRoad(st.roadX, 0);
      const visArrows = Math.min(42, Math.max(1, st.arrows));
      const isFlaming = st.feverTimer > 0;
      for (let i = 0; i < visArrows; i++) {
        const ring = Math.floor(Math.sqrt(i * 1.4));
        const theta = i * 2.39996;
        const spread = Math.min(54, 10 + Math.sqrt(st.arrows) * 3.8);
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

      // Swarm Count Badge above arrows
      drawGlossyPill(
        ctx,
        playerProj.x - 36,
        PLAYER_Y - 52,
        72,
        24,
        12,
        isFlaming ? '#F97316' : '#0284C7',
        isFlaming ? '#B91C1C' : '#1E3A8A',
        '#FFFFFF'
      );
      drawOutlinedText(ctx, `🏹 ${st.arrows}`, playerProj.x, PLAYER_Y - 39, 13, '#FFFFFF', '#0F172A', 3);

      // Top Fever & Distance HUD
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      roundRectPath(ctx, 14, 10, GAME_W - 28, 22, 11);
      ctx.fill();
      const fevPct = st.feverTimer > 0 ? st.feverTimer / 5.5 : st.fever / 100;
      const fevGrad = ctx.createLinearGradient(14, 10, GAME_W - 14, 10);
      fevGrad.addColorStop(0, '#F97316');
      fevGrad.addColorStop(1, '#FACC15');
      ctx.fillStyle = fevGrad;
      roundRectPath(ctx, 16, 12, Math.max(8, (GAME_W - 32) * fevPct), 18, 9);
      ctx.fill();
      drawOutlinedText(
        ctx,
        st.feverTimer > 0
          ? `🔥 FLAME FEVER ACTIVE (${st.feverTimer.toFixed(1)}s)`
          : `🔥 FEVER ${Math.round(st.fever)}%  •  BOSS GOAL ${Math.round((st.dist / track.length) * 100)}%`,
        GAME_W / 2,
        21,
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
