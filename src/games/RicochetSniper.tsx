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
const ARENA_L = 18;
const ARENA_R = GAME_W - 18;
const ARENA_T = 76;
const ARENA_B = 644;

const HOMING_BTN = { x: 14, y: 672, w: 224, h: 48 };
const RETRY_BTN = { x: 254, y: 672, w: 152, h: 48 };

interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: 'steel' | 'crate';
}

interface MirrorSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface TargetDef {
  x: number;
  y: number;
  shieldDir?: 'left' | 'right'; // front titanium shield deflects bullets!
  patrolDx?: number;
  patrolSpeed?: number;
  isHostage?: boolean;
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
  mirrors?: MirrorSeg[];
  targets: TargetDef[];
  tnts?: TntDef[];
  weights?: WeightDef[];
}

const LEVELS: SniperLevel[] = [
  {
    name: 'Bank Shot 101',
    hint: 'Bounce your steel round off the ceiling over the concrete wall!',
    heroX: 64,
    heroY: 560,
    bullets: 4,
    walls: [{ x: 184, y: 310, w: 34, h: 334, kind: 'steel' }],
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
      { x: 255, y: 76, w: 28, h: 370, kind: 'steel' },
    ],
    mirrors: [
      { x1: 28, y1: 185, x2: 112, y2: 100 },
      { x1: 310, y1: 590, x2: 392, y2: 505 },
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
    targets: [
      { x: 200, y: 590, isHostage: true },
      { x: 200, y: 330 },
      { x: 334, y: 590, shieldDir: 'left' },
      { x: 334, y: 410, patrolDx: 36, patrolSpeed: 2.1 },
      { x: 200, y: 180, patrolDx: 42, patrolSpeed: 1.7 },
    ],
    tnts: [{ x: 334, y: 520 }],
    weights: [{ anchorX: 200, anchorY: 96, weightY: 135 }],
  },
];

interface TargetEntity extends TargetDef {
  id: number;
  baseX: number;
  alive: boolean;
  r: number;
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

interface BulletEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  maxBounces: number;
  homing: boolean;
  killsThisShot: number;
  trail: Array<{ x: number; y: number }>;
  alive: boolean;
}

interface SniperState {
  phase: GamePhase;
  levelDef: SniperLevel;
  elapsed: number;
  hitstop: number;
  score: number;
  bulletsLeft: number;
  shotsFired: number;
  homingArmed: boolean;
  aiming: boolean;
  aimAngle: number;
  targets: TargetEntity[];
  tnts: TntEntity[];
  weights: WeightEntity[];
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

function buildSegments(walls: WallRect[], mirrors?: MirrorSeg[]): Seg[] {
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
    add(w.x, w.y, w.x + w.w, w.y);
    add(w.x + w.w, w.y, w.x + w.w, w.y + w.h);
    add(w.x + w.w, w.y + w.h, w.x, w.y + w.h);
    add(w.x, w.y + w.h, w.x, w.y);
  }
  if (mirrors) {
    for (const m of mirrors) {
      add(m.x1, m.y1, m.x2, m.y2);
    }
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
  // Ensure normal opposes ray direction
  let nx = bestSeg.nx;
  let ny = bestSeg.ny;
  if (nx * dx + ny * dy > 0) {
    nx = -nx;
    ny = -ny;
  }
  return { t: bestT, x: ox + dx * bestT, y: oy + dy * bestT, nx, ny };
}

function distPtToSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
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
    const maxBounces = 5 + ricochetLv * 2;
    const previewBounces =
      difficulty === 'nightmare'
        ? 0
        : difficulty === 'insane'
          ? opticLv
          : difficulty === 'hard'
            ? 1 + opticLv
            : 2 + opticLv;

    const segs = buildSegments(levelDef.walls, levelDef.mirrors);

    const st: SniperState = {
      phase: 'playing',
      levelDef,
      elapsed: 0,
      hitstop: 0,
      score: 0,
      bulletsLeft: startBullets,
      shotsFired: 0,
      homingArmed: false,
      aiming: false,
      aimAngle: -0.55,
      targets: levelDef.targets.map((t, i) => ({
        ...t,
        id: i + 1,
        baseX: t.x,
        alive: true,
        r: 17,
      })),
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
      bullet: null,
      effects: new EffectsManager(),
      hudAcc: 0,
      endDelay: 0,
    };

    const aliveEnemies = () => st.targets.filter((t) => t.alive && !t.isHostage).length;
    const totalEnemies = st.targets.filter((t) => !t.isHostage).length;

    const syncHud = () => {
      onHudRef.current({
        phase: st.phase,
        level: clampedLevel,
        maxLevel: MAX_LEVEL,
        score: Math.round(st.score),
        coinsEarned: 0,
        progress: (totalEnemies - aliveEnemies()) / Math.max(1, totalEnemies),
        headline: `🎯 ${aliveEnemies()} TARGETS • 🔫 ${st.bulletsLeft} ROUNDS`,
        badge: st.homingArmed ? '🚀 SMART HOMING ARMED!' : `LVL ${clampedLevel}: ${levelDef.name}`,
      });
    };

    const explodeTnt = (tnt: TntEntity) => {
      if (tnt.exploded) return;
      tnt.exploded = true;
      const blastR = 112 + ricochetLv * 24;
      audio.playExplosion();
      st.effects.addShake(13);
      st.effects.ring(tnt.x, tnt.y, '#F97316', 24);
      st.effects.burst(tnt.x, tnt.y, 26, ['#F97316', '#FACC15', '#EF4444', '#FFFFFF'], 240);
      st.effects.popup(tnt.x, tnt.y - 24, '💥 BOOM!', '#FACC15', 1.25);

      for (const tg of st.targets) {
        if (!tg.alive) continue;
        if (Math.hypot(tg.x - tnt.x, tg.y - tnt.y) <= blastR) {
          tg.alive = false;
          if (tg.isHostage) {
            st.phase = 'lost';
            audio.playLose();
            onLoseRef.current('TNT blast hit the VIP Hostage! Keep hostages clear of explosions!');
            return;
          }
          st.score += 320;
          st.effects.burst(tg.x, tg.y, 14, ['#FB7185', '#FDE047'], 150);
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
      const spd = homing ? 540 : 780;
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
        trail: [{ x: mx, y: my }],
        alive: true,
      };
      audio.playShoot(homing ? 1.35 : 0.92);
      st.effects.burst(mx, my, 8, ['#FACC15', '#FFFFFF'], 120);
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
        // Quick local restart
        st.bulletsLeft = startBullets;
        st.shotsFired = 0;
        st.bullet = null;
        st.homingArmed = false;
        st.score = 0;
        st.targets.forEach((t, i) => {
          t.alive = true;
          t.x = levelDef.targets[i].x;
        });
        st.tnts.forEach((t) => (t.exploded = false));
        st.weights.forEach((w, i) => {
          w.cut = false;
          w.settled = false;
          w.vy = 0;
          w.y = (levelDef.weights || [])[i].weightY;
        });
        audio.playPinPull();
        syncHud();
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

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', () => {
      st.aiming = false;
    });

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (!pausedRef.current && st.phase === 'playing') {
        if (st.hitstop > 0) {
          st.hitstop = Math.max(0, st.hitstop - rawDt);
        } else {
          const dt = rawDt;
          st.elapsed += dt;

          // Update patrol targets
          for (const tg of st.targets) {
            if (!tg.alive || !tg.patrolDx) continue;
            tg.x = tg.baseX + Math.sin(st.elapsed * (tg.patrolSpeed || 1.6)) * tg.patrolDx;
          }

          // Update falling chandelier iron weights
          for (const w of st.weights) {
            if (w.cut && !w.settled) {
              w.vy += 980 * dt;
              w.y += w.vy * dt;
              for (const tg of st.targets) {
                if (!tg.alive) continue;
                if (Math.hypot(tg.x - w.x, tg.y - w.y) < 34) {
                  tg.alive = false;
                  if (tg.isHostage) {
                    st.phase = 'lost';
                    audio.playLose();
                    onLoseRef.current('Iron weight crushed the VIP Hostage!');
                    return;
                  }
                  st.score += 450;
                  st.hitstop = 0.05;
                  audio.playExplosion();
                  st.effects.addShake(10);
                  st.effects.burst(tg.x, tg.y, 18, ['#FACC15', '#FB7185', '#FFFFFF'], 170);
                  st.effects.popup(tg.x, tg.y - 24, '💥 CRUSHED!', '#FDE047', 1.18);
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
                const hit = raycastSegments(b.x, b.y, dx, dy, segs);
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

              // Check target / shield / hostage hits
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

                  tg.alive = false;
                  if (tg.isHostage) {
                    b.alive = false;
                    st.phase = 'lost';
                    audio.playLose();
                    st.effects.addShake(12);
                    onLoseRef.current('You shot the VIP Hostage! Ricochet around them!');
                    return;
                  }

                  b.killsThisShot++;
                  const bankMult = b.bounces >= 3 ? 4 : b.bounces >= 1 ? 2 : 1;
                  st.score += 250 * bankMult * b.killsThisShot;
                  st.hitstop = 0.045;
                  if (b.bounces >= 1) audio.playCrit();
                  else audio.playPop(true);
                  st.effects.burst(tg.x, tg.y, 16, ['#FB7185', '#FACC15', '#FFFFFF'], 170);
                  const lbl =
                    b.bounces >= 3
                      ? `🔥 TRIPLE BANK ×4!`
                      : b.bounces >= 1
                        ? `⚡ BANK SHOT ×2!`
                        : `💥 ELIMINATED!`;
                  st.effects.popup(tg.x, tg.y - 24, lbl, b.bounces >= 1 ? '#FDE047' : '#FFFFFF', 1.1);
                }
              }
            }
            b.trail.push({ x: b.x, y: b.y });
            if (b.trail.length > 26) b.trail.shift();
            if (!b.alive) {
              st.bullet = null;
              syncHud();
            }
          }

          // Check Win / Out-of-bullets Lose (wait until weights settle & bullet gone)
          const anyWeightFalling = st.weights.some((w) => w.cut && !w.settled);
          if (aliveEnemies() === 0 && !anyWeightFalling) {
            st.endDelay += dt;
            if (st.endDelay >= 0.45) {
              st.phase = 'won';
              const isOneShot = st.shotsFired === 1;
              if (isOneShot) audio.playJackpot();
              else audio.playWin();
              const baseCoins = 85 + clampedLevel * 24 + st.bulletsLeft * 14;
              const coins = Math.round(baseCoins * rewardMult * (isOneShot ? 1.8 : 1));
              st.score += st.bulletsLeft * 200 + (isOneShot ? 800 : 0);
              if (isOneShot) {
                st.effects.popup(GAME_W / 2, 160, '🏆 1-SHOT GRANDMASTER! +80% 🪙', '#FDE047', 1.2);
              }
              onWinRef.current(coins, Math.round(st.score));
              syncHud();
            }
          } else if (!st.bullet && !anyWeightFalling && st.bulletsLeft <= 0 && aliveEnemies() > 0) {
            st.endDelay += dt;
            if (st.endDelay >= 0.55) {
              st.phase = 'lost';
              audio.playLose();
              onLoseRef.current(`Out of ammo with ${aliveEnemies()} target(s) left! Try bank-shots & TNT!`);
              syncHud();
            }
          } else {
            st.endDelay = 0;
          }

          st.effects.update(dt);
          st.hudAcc += dt;
          if (st.hudAcc >= 0.16) {
            st.hudAcc = 0;
            syncHud();
          }
        }
      }

      // ===== RENDER =====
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
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      roundRectPath(ctx, ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T, 10);
      ctx.stroke();

      // Walls
      for (const w of levelDef.walls) {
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

      // Explosive TNT Barrels
      for (const tnt of st.tnts) {
        if (tnt.exploded) continue;
        ctx.save();
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, tnt.x - 16, tnt.y - 20, 32, 40, 7);
        ctx.fill();
        ctx.stroke();
        drawOutlinedText(ctx, 'TNT', tnt.x, tnt.y + 1, 11, '#FEF08A', '#450A0A', 3);
        ctx.restore();
      }

      // Targets & Hostages
      for (const tg of st.targets) {
        if (!tg.alive) continue;
        ctx.save();
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(tg.x, tg.y + 18, 16, 6, 0, 0, Math.PI * 2);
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
        } else {
          ctx.fillStyle = '#F43F5E';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          drawOutlinedText(ctx, '😈', tg.x, tg.y + 1, 18, '#FFFFFF', '#0F172A', 2);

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

      // Live Ricochet Laser Trajectory Preview!
      if (!st.bullet && st.phase === 'playing' && st.bulletsLeft > 0) {
        ctx.save();
        let ox = levelDef.heroX + Math.cos(st.aimAngle) * 26;
        let oy = levelDef.heroY - 8 + Math.sin(st.aimAngle) * 26;
        let dx = Math.cos(st.aimAngle);
        let dy = Math.sin(st.aimAngle);

        ctx.strokeStyle = st.homingArmed ? 'rgba(250, 204, 21, 0.85)' : 'rgba(244, 63, 94, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(ox, oy);

        if (difficulty === 'nightmare' && opticLv === 0) {
          ctx.lineTo(ox + dx * 85, oy + dy * 85);
        } else {
          for (let bounce = 0; bounce <= previewBounces; bounce++) {
            const hit = raycastSegments(ox, oy, dx, dy, segs);
            if (!hit) {
              ctx.lineTo(ox + dx * 500, oy + dy * 500);
              break;
            }
            ctx.lineTo(hit.x, hit.y);
            const dot = dx * hit.nx + dy * hit.ny;
            dx -= 2 * dot * hit.nx;
            dy -= 2 * dot * hit.ny;
            ox = hit.x + hit.nx * 2;
            oy = hit.y + hit.ny * 2;
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // Active Ricochet Bullet & Glowing Trail
      if (st.bullet && st.bullet.alive) {
        const b = st.bullet;
        ctx.save();
        ctx.strokeStyle = b.homing ? '#FACC15' : trail.primary;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        b.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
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

      // Top HUD Bar
      drawGlossyPill(ctx, 16, 14, GAME_W - 32, 46, 15, '#1E293B', '#0F172A', 'rgba(255,255,255,0.22)');
      const ammoStr = '🔸'.repeat(st.bulletsLeft) + '⚫'.repeat(Math.max(0, startBullets - st.bulletsLeft));
      drawOutlinedText(
        ctx,
        `🎯 ${aliveEnemies()} LEFT   •   ${ammoStr}`,
        GAME_W / 2,
        37,
        13.5,
        '#FFFFFF',
        '#0F172A',
        3.2
      );

      // Hint ribbon
      drawOutlinedText(ctx, levelDef.hint, GAME_W / 2, 660, 10.5, '#CBD5E1', '#0F172A', 2.5);

      // Bottom Controls: SMART HOMING & RETRY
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
