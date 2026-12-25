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
const ARENA_L = 16;
const ARENA_R = GAME_W - 16;
const ARENA_T = 76;
const ARENA_B = 646;

const CLONE_BTN = { x: 14, y: 672, w: 236, h: 48 };
const RETRY_BTN = { x: 266, y: 672, w: 140, h: 48 };

type FoeKind = 'grunt' | 'gunner' | 'turret' | 'drone' | 'boss';

interface FoeSpec {
  x: number;
  y: number;
  kind: FoeKind;
  hp?: number;
  patrolDx?: number;
}

interface SlashStage {
  name: string;
  bgTop: string;
  bgBot: string;
  startX: number;
  startY: number;
  foes: FoeSpec[];
}

const STAGES: SlashStage[] = [
  {
    name: 'Neon Rooftop',
    bgTop: '#0F172A',
    bgBot: '#312E81',
    startX: 210,
    startY: 575,
    foes: [
      { x: 120, y: 380, kind: 'grunt' },
      { x: 210, y: 310, kind: 'grunt' },
      { x: 300, y: 380, kind: 'grunt' },
      { x: 210, y: 175, kind: 'gunner' },
    ],
  },
  {
    name: 'Crossfire Alley',
    bgTop: '#1E1B4B',
    bgBot: '#4C1D95',
    startX: 210,
    startY: 580,
    foes: [
      { x: 96, y: 210, kind: 'gunner' },
      { x: 324, y: 210, kind: 'gunner' },
      { x: 155, y: 390, kind: 'grunt' },
      { x: 265, y: 390, kind: 'grunt' },
      { x: 210, y: 135, kind: 'grunt' },
    ],
  },
  {
    name: 'Laser Gallery',
    bgTop: '#09090B',
    bgBot: '#831843',
    startX: 210,
    startY: 585,
    foes: [
      { x: 82, y: 165, kind: 'turret' },
      { x: 338, y: 165, kind: 'turret' },
      { x: 210, y: 270, kind: 'drone', patrolDx: 95 },
      { x: 135, y: 425, kind: 'gunner' },
      { x: 285, y: 425, kind: 'gunner' },
    ],
  },
  {
    name: 'Drone Foundry',
    bgTop: '#082F49',
    bgBot: '#1E1B4B',
    startX: 210,
    startY: 585,
    foes: [
      { x: 210, y: 175, kind: 'drone', patrolDx: 120 },
      { x: 210, y: 295, kind: 'drone', patrolDx: -115 },
      { x: 85, y: 425, kind: 'turret' },
      { x: 335, y: 425, kind: 'turret' },
      { x: 155, y: 470, kind: 'grunt' },
      { x: 265, y: 470, kind: 'grunt' },
    ],
  },
  {
    name: 'CYBER SHOGUN DUEL',
    bgTop: '#450A0A',
    bgBot: '#18181B',
    startX: 210,
    startY: 585,
    foes: [
      { x: 210, y: 225, kind: 'boss', hp: 6 },
      { x: 88, y: 360, kind: 'gunner' },
      { x: 332, y: 360, kind: 'gunner' },
    ],
  },
  {
    name: 'Skyline Ambush',
    bgTop: '#064E3B',
    bgBot: '#0F172A',
    startX: 210,
    startY: 585,
    foes: [
      { x: 85, y: 165, kind: 'gunner' },
      { x: 210, y: 150, kind: 'turret' },
      { x: 335, y: 165, kind: 'gunner' },
      { x: 210, y: 315, kind: 'drone', patrolDx: 115 },
      { x: 125, y: 455, kind: 'grunt' },
      { x: 210, y: 430, kind: 'gunner' },
      { x: 295, y: 455, kind: 'grunt' },
    ],
  },
  {
    name: 'Bullet-Time Dojo',
    bgTop: '#3B0764',
    bgBot: '#0F172A',
    startX: 210,
    startY: 590,
    foes: [
      { x: 78, y: 170, kind: 'turret' },
      { x: 342, y: 170, kind: 'turret' },
      { x: 78, y: 365, kind: 'turret' },
      { x: 342, y: 365, kind: 'turret' },
      { x: 210, y: 255, kind: 'drone', patrolDx: 95 },
      { x: 210, y: 425, kind: 'gunner' },
    ],
  },
  {
    name: 'Crimson Spire',
    bgTop: '#7F1D1D',
    bgBot: '#1E1B4B',
    startX: 210,
    startY: 590,
    foes: [
      { x: 115, y: 165, kind: 'gunner' },
      { x: 305, y: 165, kind: 'gunner' },
      { x: 210, y: 235, kind: 'drone', patrolDx: 120 },
      { x: 85, y: 340, kind: 'turret' },
      { x: 335, y: 340, kind: 'turret' },
      { x: 155, y: 455, kind: 'gunner' },
      { x: 265, y: 455, kind: 'gunner' },
      { x: 210, y: 390, kind: 'grunt' },
    ],
  },
  {
    name: 'Phantom Gauntlet',
    bgTop: '#1E293B',
    bgBot: '#701A75',
    startX: 210,
    startY: 590,
    foes: [
      { x: 82, y: 150, kind: 'turret' },
      { x: 210, y: 140, kind: 'turret' },
      { x: 338, y: 150, kind: 'turret' },
      { x: 210, y: 260, kind: 'drone', patrolDx: 125 },
      { x: 210, y: 375, kind: 'drone', patrolDx: -125 },
      { x: 110, y: 475, kind: 'gunner' },
      { x: 310, y: 475, kind: 'gunner' },
    ],
  },
  {
    name: 'OMEGA RONIN CITADEL',
    bgTop: '#09090B',
    bgBot: '#9F1239',
    startX: 210,
    startY: 595,
    foes: [
      { x: 210, y: 215, kind: 'boss', hp: 10 },
      { x: 78, y: 175, kind: 'turret' },
      { x: 342, y: 175, kind: 'turret' },
      { x: 210, y: 365, kind: 'drone', patrolDx: 110 },
      { x: 110, y: 470, kind: 'gunner' },
      { x: 310, y: 470, kind: 'gunner' },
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
}

interface LaserBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  parried: boolean;
  life: number;
}

interface SlashArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  color: string;
  width: number;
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

  // Bullet-Time Aim
  aiming: boolean;
  aimOriginX: number;
  aimOriginY: number;
  aimTargetX: number;
  aimTargetY: number;

  foes: FoeEntity[];
  bolts: LaserBolt[];
  slashes: SlashArc[];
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

function hitRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function getStyleRank(pts: number): { rank: string; color: string } {
  if (pts >= 1400) return { rank: 'S+', color: '#FDE047' };
  if (pts >= 850) return { rank: 'S', color: '#FACC15' };
  if (pts >= 450) return { rank: 'A', color: '#38BDF8' };
  return { rank: 'B', color: '#94A3B8' };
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

    const maxDashDist = 235 * (1 + focusLv * 0.25);
    const slashRadius = 24 * (1 + bladeLv * 0.3);
    const maxHp = difficulty === 'nightmare' ? 2 : difficulty === 'insane' ? 3 : 4;
    const maxStamina = 3 + focusLv;

    const buildFoes = (): FoeEntity[] =>
      stage.foes.map((f, idx) => {
        const hp =
          f.kind === 'boss'
            ? Math.round((f.hp || 6) * Math.sqrt(diffMult))
            : f.kind === 'turret'
              ? 2
              : 1;
        return {
          ...f,
          id: idx + 1,
          baseX: f.x,
          hp,
          maxHp: hp,
          r: f.kind === 'boss' ? 30 : f.kind === 'turret' ? 19 : 16,
          fireCd: 1.0 + (idx % 3) * 0.45,
          chargeFlash: 0,
          hitFlash: 0,
          alive: true,
        };
      });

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
      aiming: false,
      aimOriginX: stage.startX,
      aimOriginY: stage.startY,
      aimTargetX: stage.startX,
      aimTargetY: stage.startY - 120,
      foes: buildFoes(),
      bolts: [],
      slashes: [],
      effects: new EffectsManager(),
      hudAcc: 0,
    };

    const aliveFoes = () => st.foes.filter((f) => f.alive).length;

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
        badge: st.aiming ? '⏱️ BULLET-TIME AIM!' : `STAGE ${clampedLevel}: ${stage.name}`,
      });
    };

    const executeSlash = (x1: number, y1: number, x2: number, y2: number, isClone = false) => {
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      const trail = loadoutRef.current?.trailSkin || getTrailSkin();
      st.slashes.push({
        x1,
        y1,
        x2,
        y2,
        life: 0.32,
        color: isClone ? '#C084FC' : trail.primary,
        width: isClone ? 8 : 11,
      });

      if (!isClone) {
        st.px = Math.max(ARENA_L + 18, Math.min(ARENA_R - 18, x2));
        st.py = Math.max(ARENA_T + 18, Math.min(ARENA_B - 18, y2));
        st.invuln = Math.max(st.invuln, 0.28);
        audio.playSlash();
      }

      // 1. Check PERFECT PARRY on enemy plasma bolts!
      let parries = 0;
      for (const b of st.bolts) {
        if (b.parried) continue;
        if (distPtToSeg(b.x, b.y, x1, y1, x2, y2) <= slashRadius + 10) {
          b.parried = true;
          b.life = 2.4;
          // Aim deflected bolt straight into nearest alive foe!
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
            const ang = Math.atan2(nearest.y - b.y, nearest.x - b.x);
            b.vx = Math.cos(ang) * 540;
            b.vy = Math.sin(ang) * 540;
          } else {
            b.vx = -b.vx * 2.1;
            b.vy = -b.vy * 2.1;
          }
          parries++;
          st.parryCount++;
          st.stylePts += 320;
          st.score += 350;
          st.stamina = st.maxStamina; // Full stamina refund on Perfect Parry!
          st.hitstop = 0.08;
          audio.playParry();
          st.effects.addShake(10);
          st.effects.ring(b.x, b.y, '#FDE047', 26);
          st.effects.burst(b.x, b.y, 18, ['#FDE047', '#38BDF8', '#FFFFFF'], 220);
          st.effects.popup(b.x, b.y - 24, '🛡️ PERFECT PARRY!', '#FDE047', 1.24);
        }
      }

      // 2. Check enemy cleaves along slash line!
      let kills = 0;
      const slashDmg = 1 + (bladeLv >= 2 ? 1 : 0);
      for (const f of st.foes) {
        if (!f.alive) continue;
        if (distPtToSeg(f.x, f.y, x1, y1, x2, y2) <= f.r + slashRadius) {
          f.hp -= slashDmg;
          f.hitFlash = 0.16;
          st.effects.burst(f.x, f.y, 14, [skin.glow, '#F43F5E', '#FFFFFF'], 175);
          if (f.hp <= 0) {
            f.alive = false;
            kills++;
            st.score += f.kind === 'boss' ? 1200 : 220;
            st.stylePts += f.kind === 'boss' ? 600 : 180;
            st.effects.burst(f.x, f.y, 22, ['#FACC15', '#F43F5E', '#FFFFFF'], 210);
          } else {
            audio.playCrit();
            st.effects.popup(f.x, f.y - 26, `-${slashDmg} ⚔️`, '#FDE047', 1.0);
          }
        }
      }

      if (kills >= 2) {
        st.maxChain = Math.max(st.maxChain, kills);
        st.stylePts += kills * 180;
        st.score += kills * 180;
        st.stamina = Math.min(st.maxStamina, st.stamina + 1); // Refund dash charge on multi-kill!
        st.hitstop = Math.max(st.hitstop, 0.065);
        audio.playChainCombo(kills + 2);
        st.effects.addShake(9);
        st.effects.popup(
          (x1 + x2) / 2,
          (y1 + y2) / 2 - 22,
          `⚔️ ${kills}× MULTI-SLASH! +1 DASH`,
          '#FDE047',
          1.22
        );
      } else if (kills === 1 && parries === 0) {
        audio.playPop(true);
      }

      // Victory check
      if (aliveFoes() === 0 && st.phase === 'playing') {
        st.phase = 'won';
        const rank = getStyleRank(st.stylePts);
        const sBonus = rank.rank === 'S+' ? 1.65 : rank.rank === 'S' ? 1.35 : 1;
        if (sBonus > 1) audio.playJackpot();
        else audio.playWin();
        const baseCoins = 92 + clampedLevel * 25 + st.parryCount * 18;
        const coins = Math.round(baseCoins * rewardMult * sBonus);
        st.score += st.stylePts;
        st.effects.popup(GAME_W / 2, 160, `🏆 ${rank.rank}-RANK ASSASSIN!`, '#FDE047', 1.25);
        onWinRef.current(coins, Math.round(st.score));
        syncHud();
      }
    };

    const triggerShadowClones = () => {
      if (st.phase !== 'playing') return;
      const count = loadoutRef.current?.consumables['hl-clone'] || 0;
      if (count <= 0) {
        st.effects.popup(GAME_W / 2, 620, 'BUY SHADOW CLONES IN SHOP!', '#FB7185', 0.95);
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
        [30, 320, 390, 320],
        [210, 90, 210, 610],
        [50, 520, 370, 180],
      ];
      pts.forEach(([x1, y1, x2, y2]) => executeSlash(x1, y1, x2, y2, true));
      st.effects.popup(GAME_W / 2, GAME_H / 2 - 40, '🥷 SHADOW CLONE STORM!', '#C084FC', 1.28);
      syncHud();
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
      if (hitRect(pt.x, pt.y, RETRY_BTN)) {
        st.px = stage.startX;
        st.py = stage.startY;
        st.hp = maxHp;
        st.stamina = maxStamina;
        st.foes = buildFoes();
        st.bolts = [];
        st.slashes = [];
        st.score = 0;
        st.stylePts = 0;
        st.parryCount = 0;
        audio.playPinPull();
        syncHud();
        return;
      }

      if (st.stamina < 1) {
        st.effects.popup(st.px, st.py - 28, 'RECHARGING...', '#94A3B8', 0.9);
        return;
      }

      st.aiming = true;
      st.aimOriginX = pt.x;
      st.aimOriginY = pt.y;
      // Direct target toward tapped/dragged point from hero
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

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'q' || k === 'e') triggerShadowClones();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', () => {
      st.aiming = false;
    });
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
          // BULLET-TIME SLOW-MO WHILE AIMING!
          const dt = st.aiming ? rawDt * 0.16 : rawDt;
          st.elapsed += dt;
          if (st.invuln > 0) st.invuln = Math.max(0, st.invuln - dt);
          if (st.stamina < st.maxStamina) {
            st.stamina = Math.min(st.maxStamina, st.stamina + rawDt * (st.aiming ? 0.3 : 1.05));
          }

          // Update foes & enemy gunfire
          const fireRateMult = difficulty === 'nightmare' ? 1.45 : difficulty === 'insane' ? 1.25 : 1.0;
          for (const f of st.foes) {
            if (!f.alive) continue;
            if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - rawDt);
            if (f.patrolDx) {
              f.x = f.baseX + Math.sin(st.elapsed * 1.9) * f.patrolDx;
            }
            if (f.kind === 'gunner' || f.kind === 'turret' || f.kind === 'boss') {
              f.fireCd -= dt * fireRateMult;
              f.chargeFlash = f.fireCd < 0.45 ? 1 - f.fireCd / 0.45 : 0;
              if (f.fireCd <= 0) {
                f.fireCd = f.kind === 'boss' ? 1.35 : f.kind === 'turret' ? 1.75 : 2.15;
                const ang = Math.atan2(st.py - f.y, st.px - f.x);
                const spd = (f.kind === 'boss' ? 235 : 210) * Math.sqrt(diffMult);
                const count = f.kind === 'boss' ? 3 : 1;
                for (let k = 0; k < count; k++) {
                  const a = ang + (k - (count - 1) / 2) * 0.24;
                  st.bolts.push({
                    x: f.x + Math.cos(a) * (f.r + 6),
                    y: f.y + Math.sin(a) * (f.r + 6),
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd,
                    parried: false,
                    life: 3.2,
                  });
                }
                audio.playShoot(0.8);
              }
            }
          }

          // Update plasma bolts (enemy & parried!)
          for (let i = st.bolts.length - 1; i >= 0; i--) {
            const b = st.bolts[i];
            b.life -= dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;

            if (b.parried) {
              for (const f of st.foes) {
                if (!f.alive) continue;
                if (Math.hypot(f.x - b.x, f.y - b.y) < f.r + 10) {
                  const dmg = f.kind === 'boss' ? 3 : f.hp;
                  f.hp -= dmg;
                  f.hitFlash = 0.2;
                  b.life = 0;
                  audio.playExplosion();
                  st.effects.addShake(9);
                  st.effects.burst(f.x, f.y, 18, ['#FDE047', '#38BDF8', '#FFFFFF'], 190);
                  st.effects.popup(f.x, f.y - 24, `💥 PARRY CRIT -${dmg}!`, '#FDE047', 1.15);
                  if (f.hp <= 0) {
                    f.alive = false;
                    st.score += 450;
                    if (aliveFoes() === 0 && st.phase === 'playing') {
                      st.phase = 'won';
                      audio.playJackpot();
                      const coins = Math.round((115 + clampedLevel * 28 + st.parryCount * 22) * rewardMult);
                      onWinRef.current(coins, Math.round(st.score + st.stylePts));
                      syncHud();
                    }
                  }
                  break;
                }
              }
            } else if (st.invuln <= 0 && Math.hypot(b.x - st.px, b.y - st.py) < 17) {
              b.life = 0;
              st.hp--;
              st.invuln = 0.75;
              st.stylePts = Math.max(0, st.stylePts - 250);
              st.effects.addShake(11);
              audio.playGateNegative();
              st.effects.burst(st.px, st.py, 14, ['#FB7185', '#FFFFFF'], 160);
              st.effects.popup(st.px, st.py - 28, '-1 ❤️ HIT!', '#FB7185', 1.1);
              if (st.hp <= 0) {
                st.phase = 'lost';
                audio.playLose();
                onLoseRef.current('Hit by laser fire! Drag to enter Bullet-Time & slice through red bolts to PARRY!');
                syncHud();
              }
            }

            if (
              b.life <= 0 ||
              b.x < ARENA_L ||
              b.x > ARENA_R ||
              b.y < ARENA_T ||
              b.y > ARENA_B
            ) {
              st.bolts.splice(i, 1);
            }
          }

          for (let i = st.slashes.length - 1; i >= 0; i--) {
            st.slashes[i].life -= rawDt;
            if (st.slashes[i].life <= 0) st.slashes.splice(i, 1);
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

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, stage.bgTop);
      bg.addColorStop(1, stage.bgBot);
      ctx.fillStyle = bg;
      ctx.fillRect(-10, -10, GAME_W + 20, GAME_H + 20);

      // Bullet-Time Vignette Overlay when aiming!
      if (st.aiming) {
        ctx.fillStyle = 'rgba(8, 47, 73, 0.34)';
        ctx.fillRect(0, 0, GAME_W, GAME_H);
      }

      // Neon Dojo Arena Frame
      ctx.strokeStyle = st.aiming ? '#22D3EE' : 'rgba(244, 63, 94, 0.55)';
      ctx.lineWidth = st.aiming ? 4 : 2.5;
      roundRectPath(ctx, ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T, 14);
      ctx.stroke();

      // Anime Slash Streaks
      for (const sl of st.slashes) {
        const a = Math.max(0, sl.life / 0.32);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = sl.color;
        ctx.shadowColor = sl.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = sl.width * a;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = sl.width * a * 0.42;
        ctx.stroke();
        ctx.restore();
      }

      // Katana Dash Aim Vector (during Bullet-Time!)
      if (st.aiming) {
        ctx.save();
        // Max range circle
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(st.px, st.py, maxDashDist, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing Katana Vector Line
        ctx.strokeStyle = '#22D3EE';
        ctx.shadowColor = '#22D3EE';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(st.px, st.py);
        ctx.lineTo(st.aimTargetX, st.aimTargetY);
        ctx.stroke();

        // Target marker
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
        // Charging laser telegraph ring!
        if (f.chargeFlash > 0.1) {
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.4 + f.chargeFlash * 0.6})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 12 * (1 - f.chargeFlash), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle =
          f.hitFlash > 0
            ? '#FFFFFF'
            : f.kind === 'boss'
              ? '#DC2626'
              : f.kind === 'turret'
                ? '#7C3AED'
                : f.kind === 'drone'
                  ? '#F97316'
                  : f.kind === 'gunner'
                    ? '#E11D48'
                    : '#FB7185';
        ctx.strokeStyle = f.kind === 'boss' ? '#FDE047' : '#0F172A';
        ctx.lineWidth = f.kind === 'boss' ? 3.5 : 2.4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const emoji =
          f.kind === 'boss'
            ? '👹'
            : f.kind === 'turret'
              ? '🗼'
              : f.kind === 'drone'
                ? '🛸'
                : f.kind === 'gunner'
                  ? '🔫'
                  : '🥷';
        drawOutlinedText(ctx, emoji, f.x, f.y + 1, f.kind === 'boss' ? 28 : 16, '#FFFFFF', '#0F172A', 2.5);

        if (f.maxHp > 1) {
          const bw = f.kind === 'boss' ? 68 : 34;
          ctx.fillStyle = 'rgba(15,23,42,0.85)';
          ctx.fillRect(f.x - bw / 2, f.y - f.r - 12, bw, 6);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(f.x - bw / 2, f.y - f.r - 12, bw * (f.hp / f.maxHp), 6);
        }
        ctx.restore();
      }

      // Plasma Laser Bolts (Red = Enemy, Gold = Parried!)
      for (const b of st.bolts) {
        ctx.save();
        ctx.fillStyle = b.parried ? '#FDE047' : '#F43F5E';
        ctx.shadowColor = b.parried ? '#FACC15' : '#F43F5E';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.parried ? 8 : 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ninja Hero
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      ctx.save();
      if (st.invuln > 0 && Math.floor(st.elapsed * 20) % 2 === 0) ctx.globalAlpha = 0.6;
      ctx.fillStyle = skin.body;
      ctx.strokeStyle = skin.helmetTrim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(st.px, st.py, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawOutlinedText(ctx, '⚔️', st.px, st.py + 1, 17, '#FFFFFF', '#0F172A', 2.5);
      ctx.restore();

      // Top HUD Pill: Hearts, Dash Stamina Pips & Live Style Rank
      const rank = getStyleRank(st.stylePts);
      drawGlossyPill(ctx, 16, 14, GAME_W - 32, 48, 15, '#1E293B', '#0F172A', 'rgba(255,255,255,0.22)');
      const heartsStr = '❤️'.repeat(st.hp) + '🖤'.repeat(Math.max(0, st.maxHp - st.hp));
      const dashStr = '⚡'.repeat(Math.floor(st.stamina));
      drawOutlinedText(ctx, `${heartsStr}  •  ${dashStr || '...'}  •  ${rank.rank}`, GAME_W / 2, 38, 14, rank.color, '#0F172A', 3.2);

      // Bottom Controls: SHADOW CLONE STORM & RESET
      const cloneCount = loadoutRef.current?.consumables['hl-clone'] || 0;
      drawGlossyPill(
        ctx,
        CLONE_BTN.x,
        CLONE_BTN.y,
        CLONE_BTN.w,
        CLONE_BTN.h,
        14,
        cloneCount > 0 ? '#A855F7' : '#334155',
        cloneCount > 0 ? '#6D28D9' : '#1E293B',
        cloneCount > 0 ? '#E9D5FF' : 'rgba(255,255,255,0.22)'
      );
      drawOutlinedText(
        ctx,
        `🥷 SHADOW CLONES (${cloneCount})`,
        CLONE_BTN.x + CLONE_BTN.w / 2,
        CLONE_BTN.y + CLONE_BTN.h / 2 + 1,
        13,
        '#FFFFFF',
        '#0F172A',
        3.2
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
