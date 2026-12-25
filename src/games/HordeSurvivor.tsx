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
const DASH_BTN = { x: 14, y: 672, w: 178, h: 50 };
const ORBITAL_BTN = { x: 228, y: 672, w: 178, h: 50 };

type EnemyKind = 'swarmer' | 'charger' | 'spitter' | 'splitter' | 'mini' | 'boss';

interface StageDef {
  name: string;
  bossName: string;
  duration: number; // seconds until boss spawns
  bgTop: string;
  bgBot: string;
  gridColor: string;
  spawnRate: number; // base enemies per second
  pool: EnemyKind[];
  bossHp: number;
  bossColor: string;
}

const STAGES: StageDef[] = [
  {
    name: 'Neon Courtyard',
    bossName: 'IRON BUTCHER',
    duration: 24,
    bgTop: '#0B1120',
    bgBot: '#1E1B4B',
    gridColor: 'rgba(56, 189, 248, 0.11)',
    spawnRate: 1.55,
    pool: ['swarmer', 'swarmer', 'charger'],
    bossHp: 460,
    bossColor: '#F43F5E',
  },
  {
    name: 'Cyber Foundry',
    bossName: 'CHROME CRUSHER',
    duration: 26,
    bgTop: '#130F26',
    bgBot: '#2E1065',
    gridColor: 'rgba(192, 132, 252, 0.12)',
    spawnRate: 1.75,
    pool: ['swarmer', 'charger', 'spitter'],
    bossHp: 620,
    bossColor: '#EC4899',
  },
  {
    name: 'Toxic Sewers',
    bossName: 'VENOM QUEEN',
    duration: 28,
    bgTop: '#052E16',
    bgBot: '#0F172A',
    gridColor: 'rgba(74, 222, 128, 0.11)',
    spawnRate: 1.9,
    pool: ['swarmer', 'splitter', 'spitter'],
    bossHp: 780,
    bossColor: '#22C55E',
  },
  {
    name: 'Volcanic Caldera',
    bossName: 'MAGMA WARDEN',
    duration: 30,
    bgTop: '#450A0A',
    bgBot: '#18181B',
    gridColor: 'rgba(251, 146, 60, 0.12)',
    spawnRate: 2.05,
    pool: ['swarmer', 'charger', 'spitter', 'splitter'],
    bossHp: 960,
    bossColor: '#F97316',
  },
  {
    name: 'Frost Spire',
    bossName: 'CRYO TITAN',
    duration: 30,
    bgTop: '#082F49',
    bgBot: '#0F172A',
    gridColor: 'rgba(103, 232, 249, 0.13)',
    spawnRate: 2.2,
    pool: ['swarmer', 'charger', 'spitter', 'splitter'],
    bossHp: 1180,
    bossColor: '#38BDF8',
  },
  {
    name: 'Shadow Dojo',
    bossName: 'SHOGUN PHANTOM',
    duration: 32,
    bgTop: '#1E1B4B',
    bgBot: '#09090B',
    gridColor: 'rgba(244, 63, 94, 0.12)',
    spawnRate: 2.35,
    pool: ['charger', 'splitter', 'spitter', 'swarmer'],
    bossHp: 1420,
    bossColor: '#E11D48',
  },
  {
    name: 'Plasma Reactor',
    bossName: 'CORE OVERLORD',
    duration: 33,
    bgTop: '#0C4A6E',
    bgBot: '#1E1B4B',
    gridColor: 'rgba(34, 211, 238, 0.13)',
    spawnRate: 2.5,
    pool: ['spitter', 'charger', 'splitter', 'swarmer'],
    bossHp: 1680,
    bossColor: '#06B6D4',
  },
  {
    name: 'Obsidian Rift',
    bossName: 'VOID KNIGHT',
    duration: 34,
    bgTop: '#2E1065',
    bgBot: '#09090B',
    gridColor: 'rgba(168, 85, 247, 0.14)',
    spawnRate: 2.65,
    pool: ['charger', 'spitter', 'splitter'],
    bossHp: 1980,
    bossColor: '#A855F7',
  },
  {
    name: 'Apex Gauntlet',
    bossName: 'DREAD ARCHON',
    duration: 35,
    bgTop: '#7F1D1D',
    bgBot: '#111827',
    gridColor: 'rgba(250, 204, 21, 0.12)',
    spawnRate: 2.85,
    pool: ['charger', 'spitter', 'splitter', 'swarmer'],
    bossHp: 2300,
    bossColor: '#F59E0B',
  },
  {
    name: 'OMEGA SINGULARITY',
    bossName: 'SINGULARITY GOD',
    duration: 36,
    bgTop: '#09090B',
    bgBot: '#312E81',
    gridColor: 'rgba(244, 114, 182, 0.15)',
    spawnRate: 3.1,
    pool: ['charger', 'spitter', 'splitter'],
    bossHp: 2800,
    bossColor: '#F472B6',
  },
];

type UpgradeKey = 'kunai' | 'blades' | 'lightning' | 'axe' | 'nova' | 'crit' | 'magnet';

interface DraftOption {
  key: UpgradeKey;
  title: string;
  icon: string;
  desc: string;
  color: string;
  nextLv: number;
}

const UPGRADE_META: Record<
  UpgradeKey,
  { title: string; icon: string; color: string; descFor: (lv: number) => string }
> = {
  kunai: {
    title: 'Twin Kunai',
    icon: '🗡️',
    color: '#38BDF8',
    descFor: (lv) =>
      lv >= 4 ? 'EVOLVED: Phantom Shuriken Storm!' : `Fires ${lv + 1} rapid auto-aimed knives`,
  },
  blades: {
    title: 'Orbit Sawblades',
    icon: '⚙️',
    color: '#F43F5E',
    descFor: (lv) =>
      lv >= 4 ? 'EVOLVED: Crimson Vortex (6 Blades!)' : `${lv + 1} spinning blades shred crowds`,
  },
  lightning: {
    title: 'Chain Lightning',
    icon: '⚡',
    color: '#FACC15',
    descFor: (lv) => `Zaps & chains across ${lv + 2} enemies`,
  },
  axe: {
    title: 'Boomerang Axe',
    icon: '🪓',
    color: '#FB923C',
    descFor: (lv) => `Throws ${lv} piercing returning heavy axes`,
  },
  nova: {
    title: 'Plasma Nova',
    icon: '💥',
    color: '#C084FC',
    descFor: (lv) => `Radial shockwave ring (radius +${lv * 24})`,
  },
  crit: {
    title: 'Crit Overclock',
    icon: '🎯',
    color: '#FDE047',
    descFor: (lv) => `+${lv * 16}% Crit Chance & massive Crit DMG`,
  },
  magnet: {
    title: 'Vampiric Turbo',
    icon: '🧲',
    color: '#4ADE80',
    descFor: (lv) => `+${lv * 14}% speed, wider vacuum & heal +20 HP`,
  },
};

interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  color: string;
  hitFlash: number;
  aiTimer: number;
  chargeState?: 'idle' | 'telegraph' | 'lunging';
  chargeDirX?: number;
  chargeDirY?: number;
  grazed?: boolean;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  pierce: number;
  color: string;
  kind: 'kunai' | 'axe' | 'enemy';
  life: number;
  maxLife: number;
  returning?: boolean;
  hitIds: Set<number>;
  grazed?: boolean;
}

interface XpGem {
  x: number;
  y: number;
  value: number;
  color: string;
  isHeal?: boolean;
  isMagnet?: boolean;
}

interface LightningBolt {
  pts: Array<{ x: number; y: number }>;
  life: number;
}

interface GhostTrail {
  x: number;
  y: number;
  life: number;
}

interface NovaRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  color: string;
}

interface OrbitalBeam {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface HordeState {
  phase: GamePhase;
  stage: StageDef;
  elapsed: number;
  hitstop: number;
  score: number;
  kills: number;
  grazeCount: number;
  styleCombo: number;
  styleTimer: number;

  // Player (world coords centered near camera)
  px: number;
  py: number;
  pvx: number;
  pvy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  invuln: number;
  xp: number;
  xpNeed: number;
  heroLevel: number;

  // Dash
  dashTimer: number;
  dashCd: number;
  dashMaxCd: number;
  dashDirX: number;
  dashDirY: number;
  ghosts: GhostTrail[];

  // Build
  weapons: Record<UpgradeKey, number>;
  kunaiCd: number;
  lightningCd: number;
  axeCd: number;
  novaCd: number;
  bladeAngle: number;
  bladeHitMap: Map<number, number>;

  // Draft modal
  drafting: boolean;
  draftChoices: DraftOption[];

  // Entities
  nextId: number;
  enemies: Enemy[];
  bullets: Bullet[];
  gems: XpGem[];
  bolts: LightningBolt[];
  novas: NovaRing[];
  orbitals: OrbitalBeam[];
  spawnAcc: number;
  bossSpawned: boolean;
  bossDefeated: boolean;
  bossWarnTimer: number;

  // Controls
  joyActive: boolean;
  joyOriginX: number;
  joyOriginY: number;
  joyCurX: number;
  joyCurY: number;
  keys: Set<string>;

  effects: EffectsManager;
  hudAcc: number;
}

function getDraftCardRect(index: number) {
  const cardW = 356;
  const cardH = 104;
  const x = (GAME_W - cardW) / 2;
  const y = 216 + index * 118;
  return { x, y, w: cardW, h: cardH };
}

function hitRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export const HordeSurvivor: React.FC<GameComponentProps> = ({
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
    const thrustersLv = loadoutRef.current?.upgrades['hs-thrusters'] || 0;
    const magnetLv = loadoutRef.current?.upgrades['hs-magnet'] || 0;

    const maxHp = Math.round((100 + thrustersLv * 18) * (difficulty === 'nightmare' ? 0.88 : 1));
    const dashMaxCd = Math.max(1.05, 2.15 * (1 - thrustersLv * 0.22));

    const st: HordeState = {
      phase: 'playing',
      stage,
      elapsed: 0,
      hitstop: 0,
      score: 0,
      kills: 0,
      grazeCount: 0,
      styleCombo: 1,
      styleTimer: 0,
      px: 0,
      py: 0,
      pvx: 0,
      pvy: 0,
      facingX: 0,
      facingY: -1,
      hp: maxHp,
      maxHp,
      invuln: 0.6,
      xp: 0,
      xpNeed: 36,
      heroLevel: 1,
      dashTimer: 0,
      dashCd: 0,
      dashMaxCd,
      dashDirX: 0,
      dashDirY: -1,
      ghosts: [],
      weapons: {
        kunai: 1,
        blades: 0,
        lightning: 0,
        axe: 0,
        nova: 0,
        crit: 0,
        magnet: 0,
      },
      kunaiCd: 0.25,
      lightningCd: 1.5,
      axeCd: 1.8,
      novaCd: 2.6,
      bladeAngle: 0,
      bladeHitMap: new Map(),
      drafting: false,
      draftChoices: [],
      nextId: 1,
      enemies: [],
      bullets: [],
      gems: [],
      bolts: [],
      novas: [],
      orbitals: [],
      spawnAcc: 0,
      bossSpawned: false,
      bossDefeated: false,
      bossWarnTimer: 0,
      joyActive: false,
      joyOriginX: 0,
      joyOriginY: 0,
      joyCurX: 0,
      joyCurY: 0,
      keys: new Set(),
      effects: new EffectsManager(),
      hudAcc: 0,
    };

    const syncHud = () => {
      const boss = st.enemies.find((e) => e.kind === 'boss');
      const progress = boss
        ? Math.max(0.05, 1 - boss.hp / boss.maxHp)
        : Math.min(0.96, st.elapsed / stage.duration);
      onHudRef.current({
        phase: st.phase,
        level: clampedLevel,
        maxLevel: MAX_LEVEL,
        score: Math.round(st.score),
        coinsEarned: 0,
        progress,
        headline: boss
          ? `👹 ${stage.bossName}: ${Math.ceil(boss.hp)} HP`
          : `LV ${st.heroLevel} • ${st.kills} KILLS • ${Math.max(0, Math.ceil(stage.duration - st.elapsed))}s`,
        badge:
          st.styleCombo > 1
            ? `⚡ STYLE ×${st.styleCombo} • ${stage.name}`
            : `STAGE ${clampedLevel}: ${stage.name}`,
      });
    };

    const openDraft = () => {
      const allKeys: UpgradeKey[] = ['kunai', 'blades', 'lightning', 'axe', 'nova', 'crit', 'magnet'];
      const avail = allKeys.filter((k) => st.weapons[k] < 4);
      if (avail.length === 0) {
        st.hp = Math.min(st.maxHp, st.hp + 25);
        st.score += 300;
        st.effects.popup(GAME_W / 2, GAME_H / 2 - 40, 'MAX POWER! +25 HP', '#4ADE80', 1.1);
        return;
      }
      // Shuffle & pick 3
      for (let i = avail.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [avail[i], avail[j]] = [avail[j], avail[i]];
      }
      const picks = avail.slice(0, Math.min(3, avail.length));
      st.draftChoices = picks.map((k) => {
        const nextLv = st.weapons[k] + 1;
        const meta = UPGRADE_META[k];
        return {
          key: k,
          title: meta.title,
          icon: meta.icon,
          color: meta.color,
          nextLv,
          desc: meta.descFor(nextLv),
        };
      });
      st.drafting = true;
      st.joyActive = false;
      audio.playLevelUp();
    };

    const pickDraft = (idx: number) => {
      if (!st.drafting || idx < 0 || idx >= st.draftChoices.length) return;
      const choice = st.draftChoices[idx];
      st.weapons[choice.key] = choice.nextLv;
      if (choice.key === 'magnet') {
        st.hp = Math.min(st.maxHp, st.hp + 20);
      }
      st.drafting = false;
      st.draftChoices = [];
      st.invuln = Math.max(st.invuln, 0.7);
      audio.playUpgrade();
      st.effects.burst(GAME_W / 2, GAME_H / 2, 22, [choice.color, '#FFFFFF', '#FDE047'], 200);
      st.effects.popup(GAME_W / 2, GAME_H / 2 - 42, `${choice.icon} ${choice.title.toUpperCase()} LV.${choice.nextLv}!`, choice.color, 1.15);
      syncHud();
    };

    const triggerDash = () => {
      if (st.phase !== 'playing' || st.drafting || st.dashCd > 0) return;
      const len = Math.hypot(st.pvx, st.pvy);
      if (len > 15) {
        st.dashDirX = st.pvx / len;
        st.dashDirY = st.pvy / len;
      } else {
        st.dashDirX = st.facingX;
        st.dashDirY = st.facingY;
      }
      st.dashTimer = 0.24;
      st.invuln = Math.max(st.invuln, 0.34);
      st.dashCd = st.dashMaxCd;
      audio.playDash();
      const trail = loadoutRef.current?.trailSkin || getTrailSkin();
      st.effects.burst(GAME_W / 2, GAME_H / 2, 16, trail.colors, 180);
    };

    const triggerOrbital = () => {
      if (st.phase !== 'playing' || st.drafting) return;
      const count = loadoutRef.current?.consumables['hs-orbital'] || 0;
      if (count <= 0) {
        st.effects.popup(GAME_W / 2, 620, 'BUY ORBITAL BEAMS IN SHOP!', '#FB7185', 0.95);
        audio.playGateNegative();
        return;
      }
      onConsumeRef.current?.('hs-orbital');
      audio.playExplosion();
      audio.playZap();
      st.effects.addShake(14);
      st.orbitals.push({ x: st.px, y: st.py, life: 0.75, maxLife: 0.75 });
      st.novas.push({ x: st.px, y: st.py, r: 24, maxR: 290, life: 0.55, color: '#22D3EE' });
      let hits = 0;
      for (const e of st.enemies) {
        const d = Math.hypot(e.x - st.px, e.y - st.py);
        if (d < 300) {
          const dmg = e.kind === 'boss' ? e.maxHp * 0.32 : e.maxHp + 100;
          e.hp -= dmg;
          e.hitFlash = 0.2;
          hits++;
        }
      }
      // Clear enemy bullets too
      st.bullets = st.bullets.filter((b) => b.kind !== 'enemy');
      st.effects.popup(GAME_W / 2, GAME_H / 2 - 60, `🛰️ ORBITAL STRIKE! (${hits} HIT)`, '#22D3EE', 1.25);
    };

    const spawnEnemy = (forcedKind?: EnemyKind) => {
      const kind = forcedKind || stage.pool[Math.floor(Math.random() * stage.pool.length)];
      const angle = Math.random() * Math.PI * 2;
      const dist = 265 + Math.random() * 55;
      const ex = st.px + Math.cos(angle) * dist;
      const ey = st.py + Math.sin(angle) * dist;

      const scale = (1 + (clampedLevel - 1) * 0.16) * diffMult;
      if (kind === 'boss') {
        const hp = Math.round(stage.bossHp * diffMult);
        st.enemies.push({
          id: st.nextId++,
          kind: 'boss',
          x: st.px,
          y: st.py - 245,
          vx: 0,
          vy: 0,
          r: 32,
          hp,
          maxHp: hp,
          speed: 74 + clampedLevel * 3,
          color: stage.bossColor,
          hitFlash: 0,
          aiTimer: 2.2,
          chargeState: 'idle',
        });
        st.bossSpawned = true;
        st.bossWarnTimer = 2.0;
        audio.playBossHorn();
        st.effects.addShake(10);
        st.effects.popup(GAME_W / 2, 165, `⚠️ ${stage.bossName} APPROACHES!`, '#FACC15', 1.25);
        return;
      }

      const defs: Record<Exclude<EnemyKind, 'boss'>, { hp: number; speed: number; r: number; color: string }> = {
        swarmer: { hp: 24, speed: 78, r: 12, color: '#FB7185' },
        charger: { hp: 42, speed: 72, r: 15, color: '#F97316' },
        spitter: { hp: 30, speed: 62, r: 14, color: '#C084FC' },
        splitter: { hp: 48, speed: 68, r: 17, color: '#4ADE80' },
        mini: { hp: 14, speed: 112, r: 9, color: '#86EFAC' },
      };
      const d = defs[kind];
      const hp = Math.round(d.hp * scale);
      st.enemies.push({
        id: st.nextId++,
        kind,
        x: ex,
        y: ey,
        vx: 0,
        vy: 0,
        r: d.r,
        hp,
        maxHp: hp,
        speed: d.speed * (1 + (clampedLevel - 1) * 0.03) * (difficulty === 'nightmare' ? 1.15 : 1),
        color: d.color,
        hitFlash: 0,
        aiTimer: 1.4 + Math.random() * 1.4,
        chargeState: 'idle',
      });
    };

    const damageEnemy = (e: Enemy, baseDmg: number, knockX = 0, knockY = 0) => {
      const critChance = 0.08 + st.weapons.crit * 0.16;
      const isCrit = Math.random() < critChance;
      const dmg = Math.round(baseDmg * (isCrit ? 1.9 + st.weapons.crit * 0.25 : 1));
      e.hp -= dmg;
      e.hitFlash = 0.12;
      if (e.kind !== 'boss') {
        e.x += knockX;
        e.y += knockY;
      }
      const sx = GAME_W / 2 + (e.x - st.px);
      const sy = GAME_H / 2 + (e.y - st.py);
      if (isCrit && sx > 0 && sx < GAME_W && sy > 0 && sy < GAME_H) {
        st.effects.popup(sx, sy - e.r - 4, `${dmg}!`, '#FDE047', 0.85);
        audio.playCrit();
      }
    };

    const triggerGraze = (worldX: number, worldY: number) => {
      st.grazeCount++;
      st.styleCombo = Math.min(5, st.styleCombo + 1);
      st.styleTimer = 5.5;
      st.dashCd = Math.max(0.15, st.dashCd * 0.45);
      st.xp += 12;
      st.hp = Math.min(st.maxHp, st.hp + 5);
      st.score += 120 * st.styleCombo;
      st.hitstop = 0.055;
      audio.playChainCombo(st.styleCombo + 2);
      const sx = GAME_W / 2 + (worldX - st.px);
      const sy = GAME_H / 2 + (worldY - st.py);
      st.effects.burst(sx, sy, 14, ['#FDE047', '#22D3EE', '#FFFFFF'], 170);
      st.effects.popup(GAME_W / 2, GAME_H / 2 - 42, `⚡ CLUTCH GRAZE ×${st.styleCombo}!`, '#FDE047', 1.12);
    };

    // Initial wave of 5 enemies around perimeter so action starts frame 1
    for (let i = 0; i < 5; i++) spawnEnemy('swarmer');
    syncHud();

    // Input handlers
    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      if (st.drafting) {
        for (let i = 0; i < st.draftChoices.length; i++) {
          if (hitRect(pt.x, pt.y, getDraftCardRect(i))) {
            pickDraft(i);
            return;
          }
        }
        return;
      }

      if (hitRect(pt.x, pt.y, DASH_BTN)) {
        triggerDash();
        return;
      }
      if (hitRect(pt.x, pt.y, ORBITAL_BTN)) {
        triggerOrbital();
        return;
      }

      st.joyActive = true;
      st.joyOriginX = pt.x;
      st.joyOriginY = pt.y;
      st.joyCurX = pt.x;
      st.joyCurY = pt.y;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pausedRef.current || !st.joyActive || st.drafting) return;
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      st.joyCurX = pt.x;
      st.joyCurY = pt.y;
    };

    const onPointerUp = () => {
      st.joyActive = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      const k = e.key.toLowerCase();
      if (st.drafting) {
        if (k === '1') pickDraft(0);
        else if (k === '2') pickDraft(1);
        else if (k === '3') pickDraft(2);
        return;
      }
      if (k === ' ' || k === 'shift') {
        e.preventDefault();
        triggerDash();
      } else if (k === 'q' || k === 'e') {
        triggerOrbital();
      } else {
        st.keys.add(k);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      st.keys.delete(e.key.toLowerCase());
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
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (!pausedRef.current && st.phase === 'playing') {
        if (st.hitstop > 0) {
          st.hitstop = Math.max(0, st.hitstop - rawDt);
        } else if (!st.drafting) {
          const dt = rawDt;
          st.elapsed += dt;
          if (st.invuln > 0) st.invuln = Math.max(0, st.invuln - dt);
          if (st.dashCd > 0) st.dashCd = Math.max(0, st.dashCd - dt);
          if (st.bossWarnTimer > 0) st.bossWarnTimer = Math.max(0, st.bossWarnTimer - dt);
          if (st.styleTimer > 0) {
            st.styleTimer -= dt;
            if (st.styleTimer <= 0) st.styleCombo = 1;
          }

          // Compute player movement vector
          let ix = 0;
          let iy = 0;
          if (st.keys.has('a') || st.keys.has('arrowleft')) ix -= 1;
          if (st.keys.has('d') || st.keys.has('arrowright')) ix += 1;
          if (st.keys.has('w') || st.keys.has('arrowup')) iy -= 1;
          if (st.keys.has('s') || st.keys.has('arrowdown')) iy += 1;
          if (st.joyActive) {
            const dx = st.joyCurX - st.joyOriginX;
            const dy = st.joyCurY - st.joyOriginY;
            const d = Math.hypot(dx, dy);
            if (d > 6) {
              const mag = Math.min(1, d / 44);
              ix = (dx / d) * mag;
              iy = (dy / d) * mag;
            }
          } else if (ix !== 0 || iy !== 0) {
            const d = Math.hypot(ix, iy);
            ix /= d;
            iy /= d;
          }

          const moveSpeed = 165 * (1 + st.weapons.magnet * 0.14);
          if (st.dashTimer > 0) {
            st.dashTimer = Math.max(0, st.dashTimer - dt);
            st.pvx = st.dashDirX * 480;
            st.pvy = st.dashDirY * 480;
            st.ghosts.push({ x: st.px, y: st.py, life: 0.24 });
          } else {
            st.pvx = ix * moveSpeed;
            st.pvy = iy * moveSpeed;
          }
          if (Math.hypot(st.pvx, st.pvy) > 10) {
            const mag = Math.hypot(st.pvx, st.pvy);
            st.facingX = st.pvx / mag;
            st.facingY = st.pvy / mag;
          }
          st.px += st.pvx * dt;
          st.py += st.pvy * dt;

          // Update ghosts
          for (let i = st.ghosts.length - 1; i >= 0; i--) {
            st.ghosts[i].life -= dt;
            if (st.ghosts[i].life <= 0) st.ghosts.splice(i, 1);
          }

          // Spawn enemies & boss
          if (!st.bossSpawned && st.elapsed >= stage.duration) {
            spawnEnemy('boss');
          } else if (st.enemies.length < 48) {
            const waveRamp = 1 + (st.elapsed / stage.duration) * 0.85;
            st.spawnAcc += stage.spawnRate * waveRamp * dt * (st.bossSpawned ? 0.5 : 1);
            while (st.spawnAcc >= 1) {
              st.spawnAcc -= 1;
              spawnEnemy();
            }
          }

          // Weapon 1: Twin Kunai (auto-aim nearest enemy)
          st.kunaiCd -= dt;
          if (st.kunaiCd <= 0 && st.enemies.length > 0) {
            const lv = st.weapons.kunai;
            const evolved = lv >= 4;
            st.kunaiCd = evolved ? 0.24 : Math.max(0.32, 0.56 - lv * 0.06);
            let nearest: Enemy | null = null;
            let bestD = Infinity;
            for (const e of st.enemies) {
              const d = Math.hypot(e.x - st.px, e.y - st.py);
              if (d < bestD) {
                bestD = d;
                nearest = e;
              }
            }
            if (nearest && bestD < 340) {
              const baseAng = Math.atan2(nearest.y - st.py, nearest.x - st.px);
              const count = evolved ? 5 : lv + 1;
              const spread = evolved ? 0.16 : 0.14;
              for (let i = 0; i < count; i++) {
                const off = (i - (count - 1) / 2) * spread;
                const ang = baseAng + off;
                st.bullets.push({
                  x: st.px,
                  y: st.py,
                  vx: Math.cos(ang) * 430,
                  vy: Math.sin(ang) * 430,
                  r: evolved ? 7 : 5.5,
                  dmg: evolved ? 28 : 16 + lv * 4,
                  pierce: evolved ? 3 : lv >= 3 ? 2 : 1,
                  color: evolved ? '#F472B6' : '#38BDF8',
                  kind: 'kunai',
                  life: 0.95,
                  maxLife: 0.95,
                  hitIds: new Set(),
                });
              }
              audio.playShoot(evolved ? 1.3 : 1.05);
            }
          }

          // Weapon 2: Orbiting Sawblades
          if (st.weapons.blades > 0) {
            const lv = st.weapons.blades;
            const evolved = lv >= 4;
            st.bladeAngle += dt * (evolved ? 5.6 : 3.8 + lv * 0.45);
            const count = evolved ? 6 : lv + 1;
            const orbitR = evolved ? 72 : 58 + lv * 4;
            for (const [eid, tLeft] of st.bladeHitMap.entries()) {
              if (tLeft - dt <= 0) st.bladeHitMap.delete(eid);
              else st.bladeHitMap.set(eid, tLeft - dt);
            }
            for (let i = 0; i < count; i++) {
              const ang = st.bladeAngle + (i * Math.PI * 2) / count;
              const bx = st.px + Math.cos(ang) * orbitR;
              const by = st.py + Math.sin(ang) * orbitR;
              for (const e of st.enemies) {
                if (st.bladeHitMap.has(e.id)) continue;
                if (Math.hypot(e.x - bx, e.y - by) < e.r + 14) {
                  damageEnemy(e, evolved ? 28 : 14 + lv * 5, Math.cos(ang) * 10, Math.sin(ang) * 10);
                  st.bladeHitMap.set(e.id, 0.28);
                  audio.playPop(true);
                }
              }
            }
          }

          // Weapon 3: Chain Lightning
          if (st.weapons.lightning > 0) {
            st.lightningCd -= dt;
            if (st.lightningCd <= 0 && st.enemies.length > 0) {
              const lv = st.weapons.lightning;
              st.lightningCd = Math.max(0.85, 1.85 - lv * 0.24);
              const targets = st.enemies
                .filter((e) => Math.hypot(e.x - st.px, e.y - st.py) < 250)
                .sort((a, b) => Math.hypot(a.x - st.px, a.y - st.py) - Math.hypot(b.x - st.px, b.y - st.py))
                .slice(0, lv + 2);
              if (targets.length > 0) {
                const pts = [{ x: st.px, y: st.py }];
                for (const t of targets) {
                  pts.push({ x: t.x, y: t.y });
                  damageEnemy(t, 26 + lv * 12);
                }
                st.bolts.push({ pts, life: 0.26 });
                audio.playZap();
              }
            }
          }

          // Weapon 4: Boomerang Axe
          if (st.weapons.axe > 0) {
            st.axeCd -= dt;
            if (st.axeCd <= 0) {
              const lv = st.weapons.axe;
              st.axeCd = Math.max(1.15, 2.15 - lv * 0.22);
              const baseAng = Math.atan2(st.facingY, st.facingX);
              for (let i = 0; i < lv; i++) {
                const ang = baseAng + (i - (lv - 1) / 2) * 0.45;
                st.bullets.push({
                  x: st.px,
                  y: st.py,
                  vx: Math.cos(ang) * 320,
                  vy: Math.sin(ang) * 320,
                  r: 13,
                  dmg: 32 + lv * 10,
                  pierce: 99,
                  color: '#FB923C',
                  kind: 'axe',
                  life: 1.5,
                  maxLife: 1.5,
                  returning: false,
                  hitIds: new Set(),
                });
              }
              audio.playSlash();
            }
          }

          // Weapon 5: Plasma Nova
          if (st.weapons.nova > 0) {
            st.novaCd -= dt;
            if (st.novaCd <= 0) {
              const lv = st.weapons.nova;
              st.novaCd = Math.max(1.6, 3.0 - lv * 0.3);
              const maxR = 95 + lv * 26;
              st.novas.push({ x: st.px, y: st.py, r: 16, maxR, life: 0.4, color: '#C084FC' });
              for (const e of st.enemies) {
                const d = Math.hypot(e.x - st.px, e.y - st.py);
                if (d < maxR + e.r) {
                  const nx = d > 1 ? (e.x - st.px) / d : 1;
                  const ny = d > 1 ? (e.y - st.py) / d : 0;
                  damageEnemy(e, 24 + lv * 14, nx * 26, ny * 26);
                }
              }
              audio.playExplosion();
            }
          }

          // Update bullets
          for (let i = st.bullets.length - 1; i >= 0; i--) {
            const b = st.bullets[i];
            b.life -= dt;
            if (b.kind === 'axe') {
              if (!b.returning && b.life < b.maxLife * 0.55) {
                b.returning = true;
                b.hitIds.clear();
              }
              if (b.returning) {
                const dx = st.px - b.x;
                const dy = st.py - b.y;
                const d = Math.hypot(dx, dy) || 1;
                b.vx = (dx / d) * 390;
                b.vy = (dy / d) * 390;
                if (d < 18) b.life = 0;
              }
            }
            b.x += b.vx * dt;
            b.y += b.vy * dt;

            if (b.kind === 'enemy') {
              const d = Math.hypot(b.x - st.px, b.y - st.py);
              if (st.dashTimer > 0 && !b.grazed && d < 36) {
                b.grazed = true;
                triggerGraze(b.x, b.y);
              } else if (d < b.r + 12 && st.invuln <= 0) {
                st.hp -= b.dmg;
                st.invuln = 0.55;
                st.styleCombo = 1;
                st.effects.addShake(7);
                audio.playGateNegative();
                b.life = 0;
              }
            } else {
              for (const e of st.enemies) {
                if (b.hitIds.has(e.id)) continue;
                if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
                  b.hitIds.add(e.id);
                  const mag = Math.hypot(b.vx, b.vy) || 1;
                  damageEnemy(e, b.dmg, (b.vx / mag) * 5, (b.vy / mag) * 5);
                  b.pierce--;
                  if (b.pierce <= 0) {
                    b.life = 0;
                    break;
                  }
                }
              }
            }
            if (b.life <= 0) st.bullets.splice(i, 1);
          }

          // Update enemies
          for (let i = st.enemies.length - 1; i >= 0; i--) {
            const e = st.enemies[i];
            if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

            if (e.hp <= 0) {
              st.kills++;
              st.score += (e.kind === 'boss' ? 2500 : 45) * st.styleCombo;
              const sx = GAME_W / 2 + (e.x - st.px);
              const sy = GAME_H / 2 + (e.y - st.py);
              st.effects.burst(sx, sy, e.kind === 'boss' ? 40 : 10, [e.color, '#FDE047', '#FFFFFF'], e.kind === 'boss' ? 260 : 120);

              if (e.kind === 'splitter') {
                for (let s = 0; s < 2; s++) {
                  const ang = Math.random() * Math.PI * 2;
                  st.enemies.push({
                    id: st.nextId++,
                    kind: 'mini',
                    x: e.x + Math.cos(ang) * 14,
                    y: e.y + Math.sin(ang) * 14,
                    vx: 0,
                    vy: 0,
                    r: 9,
                    hp: Math.round(14 * diffMult),
                    maxHp: Math.round(14 * diffMult),
                    speed: 118,
                    color: '#86EFAC',
                    hitFlash: 0,
                    aiTimer: 1,
                  });
                }
              }

              if (e.kind === 'boss') {
                st.bossDefeated = true;
                st.phase = 'won';
                audio.playWin();
                const baseCoins = Math.round((105 + clampedLevel * 28 + st.grazeCount * 8) * rewardMult);
                st.effects.popup(GAME_W / 2, GAME_H / 2 - 40, '🏆 BOSS OBLITERATED!', '#FDE047', 1.3);
                onWinRef.current(baseCoins, Math.round(st.score));
                syncHud();
                return;
              } else {
                const roll = Math.random();
                const isChest = e.kind === 'charger' && roll < 0.22;
                st.gems.push({
                  x: e.x,
                  y: e.y,
                  value: isChest ? 999 : e.kind === 'charger' || e.kind === 'splitter' ? 16 : 9,
                  color: isChest ? '#FDE047' : roll < 0.04 ? '#4ADE80' : roll < 0.065 ? '#FACC15' : '#38BDF8',
                  isHeal: !isChest && roll < 0.04,
                  isMagnet: !isChest && roll >= 0.04 && roll < 0.065,
                });
                audio.playPop(true);
              }
              st.enemies.splice(i, 1);
              continue;
            }

            const dx = st.px - e.x;
            const dy = st.py - e.y;
            const dist = Math.hypot(dx, dy) || 1;
            const nx = dx / dist;
            const ny = dy / dist;

            if (e.kind === 'charger' || e.kind === 'boss') {
              const bossPhase2 = e.kind === 'boss' && e.hp <= e.maxHp * 0.5;
              e.aiTimer -= dt * (bossPhase2 ? 1.38 : 1);
              if (e.chargeState === 'telegraph') {
                if (e.aiTimer <= 0) {
                  e.chargeState = 'lunging';
                  e.aiTimer = e.kind === 'boss' ? 0.55 : 0.45;
                  e.grazed = false;
                  audio.playDash();
                }
              } else if (e.chargeState === 'lunging') {
                const spd = e.kind === 'boss' ? (bossPhase2 ? 365 : 310) : 270;
                e.x += (e.chargeDirX || nx) * spd * dt;
                e.y += (e.chargeDirY || ny) * spd * dt;
                if (e.aiTimer <= 0) {
                  e.chargeState = 'idle';
                  e.aiTimer = e.kind === 'boss' ? (bossPhase2 ? 1.75 : 2.4) : 2.8;
                  if (e.kind === 'boss') {
                    // Radial bullet-hell ring (double ring in Phase 2 Enrage!)
                    const spokes = (bossPhase2 ? 12 : 8) + Math.min(6, Math.floor(clampedLevel / 2));
                    for (let k = 0; k < spokes; k++) {
                      const a = (k * Math.PI * 2) / spokes + st.elapsed;
                      st.bullets.push({
                        x: e.x,
                        y: e.y,
                        vx: Math.cos(a) * (bossPhase2 ? 195 : 165),
                        vy: Math.sin(a) * (bossPhase2 ? 195 : 165),
                        r: 6.5,
                        dmg: Math.round(14 * diffMult),
                        pierce: 1,
                        color: bossPhase2 ? '#FACC15' : '#F472B6',
                        kind: 'enemy',
                        life: 2.8,
                        maxLife: 2.8,
                        hitIds: new Set(),
                      });
                    }
                  }
                }
              } else {
                e.x += nx * e.speed * dt;
                e.y += ny * e.speed * dt;
                if (e.aiTimer <= 0 && dist < 240) {
                  e.chargeState = 'telegraph';
                  e.chargeDirX = nx;
                  e.chargeDirY = ny;
                  e.aiTimer = e.kind === 'boss' ? 0.65 : 0.55;
                }
              }
            } else if (e.kind === 'spitter') {
              if (dist > 145) {
                e.x += nx * e.speed * dt;
                e.y += ny * e.speed * dt;
              }
              e.aiTimer -= dt;
              if (e.aiTimer <= 0 && dist < 260) {
                e.aiTimer = Math.max(1.5, 2.5 - clampedLevel * 0.08);
                st.bullets.push({
                  x: e.x,
                  y: e.y,
                  vx: nx * 165,
                  vy: ny * 165,
                  r: 5.5,
                  dmg: Math.round(11 * diffMult),
                  pierce: 1,
                  color: '#E879F9',
                  kind: 'enemy',
                  life: 2.4,
                  maxLife: 2.4,
                  hitIds: new Set(),
                });
              }
            } else {
              e.x += nx * e.speed * dt;
              e.y += ny * e.speed * dt;
            }

            // Soft separation from other enemies
            for (let j = i - 1; j >= 0; j--) {
              const o = st.enemies[j];
              const sdx = e.x - o.x;
              const sdy = e.y - o.y;
              const sd = Math.hypot(sdx, sdy);
              const minD = e.r + o.r;
              if (sd > 0.1 && sd < minD) {
                const push = (minD - sd) * 0.3;
                e.x += (sdx / sd) * push;
                e.y += (sdy / sd) * push;
              }
            }

            // Player graze / collision
            const pDist = Math.hypot(e.x - st.px, e.y - st.py);
            if (st.dashTimer > 0 && !e.grazed && pDist < e.r + 34) {
              e.grazed = true;
              triggerGraze(e.x, e.y);
            } else if (pDist < e.r + 12 && st.invuln <= 0) {
              const contactDmg = Math.round((e.kind === 'boss' ? 22 : 12) * diffMult);
              st.hp -= contactDmg;
              st.invuln = 0.65;
              st.styleCombo = 1;
              st.effects.addShake(9);
              audio.playGateNegative();
              st.effects.popup(GAME_W / 2, GAME_H / 2 - 26, `-${contactDmg} HP`, '#FB7185', 1.0);
            }
          }

          // Collect XP gems
          const pickupR = (68 + st.weapons.magnet * 28) * (1 + magnetLv * 0.35);
          const xpMult = 1 + magnetLv * 0.15;
          for (let i = st.gems.length - 1; i >= 0; i--) {
            const g = st.gems[i];
            const dx = st.px - g.x;
            const dy = st.py - g.y;
            const d = Math.hypot(dx, dy);
            if (d < pickupR) {
              const pull = Math.min(460, 180 + (pickupR - d) * 3);
              g.x += (dx / (d || 1)) * pull * dt;
              g.y += (dy / (d || 1)) * pull * dt;
            }
            if (d < 18) {
              if (g.value >= 900) {
                st.hp = Math.min(st.maxHp, st.hp + 30);
                st.xp = st.xpNeed; // Instant Supply Chest Draft!
                st.score += 350;
                audio.playJackpot();
                st.effects.popup(GAME_W / 2, GAME_H / 2 - 48, '🎁 SUPPLY CHEST! FREE UPGRADE!', '#FDE047', 1.2);
              } else if (g.isHeal) {
                st.hp = Math.min(st.maxHp, st.hp + 24);
                st.effects.popup(GAME_W / 2, GAME_H / 2 - 34, '+24 HP!', '#4ADE80', 0.95);
                audio.playCoin();
              } else if (g.isMagnet) {
                // Vacuum every gem on screen!
                for (const og of st.gems) {
                  st.xp += og.value * xpMult;
                }
                st.gems = [];
                st.effects.popup(GAME_W / 2, GAME_H / 2 - 44, '🧲 MEGA MAGNET!', '#FACC15', 1.15);
                audio.playGatePositive();
                break;
              } else {
                st.xp += g.value * xpMult;
                st.score += 15;
              }
              st.gems.splice(i, 1);
            }
          }

          // Level-up check
          if (st.xp >= st.xpNeed) {
            st.xp -= st.xpNeed;
            st.heroLevel++;
            st.xpNeed = Math.round(st.xpNeed * 1.38 + 14);
            openDraft();
          }

          // Update bolts, novas, orbitals
          for (let i = st.bolts.length - 1; i >= 0; i--) {
            st.bolts[i].life -= dt;
            if (st.bolts[i].life <= 0) st.bolts.splice(i, 1);
          }
          for (let i = st.novas.length - 1; i >= 0; i--) {
            const n = st.novas[i];
            n.life -= dt;
            n.r = n.maxR * (1 - n.life / 0.45);
            if (n.life <= 0) st.novas.splice(i, 1);
          }
          for (let i = st.orbitals.length - 1; i >= 0; i--) {
            st.orbitals[i].life -= dt;
            if (st.orbitals[i].life <= 0) st.orbitals.splice(i, 1);
          }

          // Check defeat
          if (st.hp <= 0) {
            st.hp = 0;
            st.phase = 'lost';
            audio.playLose();
            onLoseRef.current(`Overwhelmed on ${stage.name}! (${st.kills} kills • ${st.grazeCount} clutch grazes)`);
            syncHud();
          }

          st.effects.update(dt);
          st.hudAcc += dt;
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

      // Background gradient
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, stage.bgTop);
      bg.addColorStop(1, stage.bgBot);
      ctx.fillStyle = bg;
      ctx.fillRect(-10, -10, GAME_W + 20, GAME_H + 20);

      // Scrolling neon arena grid
      const gridStep = 44;
      const ox = ((-st.px % gridStep) + gridStep) % gridStep;
      const oy = ((-st.py % gridStep) + gridStep) % gridStep;
      ctx.strokeStyle = stage.gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = ox; x < GAME_W; x += gridStep) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, GAME_H);
      }
      for (let y = oy; y < GAME_H; y += gridStep) {
        ctx.moveTo(0, y);
        ctx.lineTo(GAME_W, y);
      }
      ctx.stroke();

      const camX = GAME_W / 2 - st.px;
      const camY = GAME_H / 2 - st.py;

      // XP Gems
      for (const g of st.gems) {
        const sx = g.x + camX;
        const sy = g.y + camY;
        if (sx < -20 || sx > GAME_W + 20 || sy < -20 || sy > GAME_H + 20) continue;
        ctx.save();
        ctx.translate(sx, sy);
        if (g.isHeal) {
          ctx.fillStyle = '#4ADE80';
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-4, -1.5, 8, 3);
          ctx.fillRect(-1.5, -4, 3, 8);
        } else if (g.isMagnet) {
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(0, 0, 8, 0, Math.PI * 2);
          ctx.fill();
          drawOutlinedText(ctx, '🧲', 0, 1, 10, '#FFFFFF', '#0F172A', 2);
        } else {
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = g.color;
          ctx.fillRect(-4.5, -4.5, 9, 9);
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.fillRect(-2.5, -2.5, 3, 3);
        }
        ctx.restore();
      }

      // Novas
      for (const n of st.novas) {
        const sx = n.x + camX;
        const sy = n.y + camY;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, n.life * 2.2));
        ctx.strokeStyle = n.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(4, n.r), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Orbital Ion Beams
      for (const ob of st.orbitals) {
        const sx = ob.x + camX;
        const sy = ob.y + camY;
        const alpha = ob.life / ob.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        const beamW = 86 * alpha + 18;
        const grad = ctx.createLinearGradient(sx - beamW / 2, 0, sx + beamW / 2, 0);
        grad.addColorStop(0, 'rgba(34,211,238,0)');
        grad.addColorStop(0.5, 'rgba(224,242,254,0.95)');
        grad.addColorStop(1, 'rgba(34,211,238,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - beamW / 2, 0, beamW, sy);
        ctx.fillStyle = 'rgba(34,211,238,0.35)';
        ctx.beginPath();
        ctx.arc(sx, sy, 120 * (1.2 - alpha * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Charger telegraphs (red danger lanes!)
      for (const e of st.enemies) {
        if (e.chargeState === 'telegraph' && e.chargeDirX !== undefined && e.chargeDirY !== undefined) {
          const sx = e.x + camX;
          const sy = e.y + camY;
          ctx.save();
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
          ctx.lineWidth = e.r * 1.4;
          ctx.lineCap = 'round';
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + e.chargeDirX * 220, sy + e.chargeDirY * 220);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Enemies
      for (const e of st.enemies) {
        const sx = e.x + camX;
        const sy = e.y + camY;
        if (sx < -50 || sx > GAME_W + 50 || sy < -50 || sy > GAME_H + 50) continue;

        ctx.save();
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + e.r * 0.75, e.r * 0.9, e.r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Body
        ctx.fillStyle = e.hitFlash > 0 ? '#FFFFFF' : e.color;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = e.kind === 'boss' ? 3.5 : 2.2;
        ctx.beginPath();
        ctx.arc(sx, sy, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Angry eyes
        ctx.fillStyle = e.kind === 'boss' ? '#FEF08A' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx - e.r * 0.32, sy - e.r * 0.15, e.r * 0.22, 0, Math.PI * 2);
        ctx.arc(sx + e.r * 0.32, sy - e.r * 0.15, e.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(sx - e.r * 0.3, sy - e.r * 0.15, e.r * 0.1, 0, Math.PI * 2);
        ctx.arc(sx + e.r * 0.3, sy - e.r * 0.15, e.r * 0.1, 0, Math.PI * 2);
        ctx.fill();

        if (e.kind === 'boss') {
          drawOutlinedText(ctx, '👑', sx, sy - e.r - 12, 18, '#FACC15', '#0F172A', 3);
        }

        // HP bar if damaged
        if (e.hp < e.maxHp) {
          const bw = e.kind === 'boss' ? 76 : e.r * 1.9;
          const bh = e.kind === 'boss' ? 7 : 4;
          ctx.fillStyle = 'rgba(15,23,42,0.85)';
          ctx.fillRect(sx - bw / 2, sy - e.r - 11, bw, bh);
          ctx.fillStyle = e.kind === 'boss' ? '#F43F5E' : '#4ADE80';
          ctx.fillRect(sx - bw / 2, sy - e.r - 11, bw * Math.max(0, e.hp / e.maxHp), bh);
        }
        ctx.restore();
      }

      // Orbiting Sawblades
      if (st.weapons.blades > 0) {
        const lv = st.weapons.blades;
        const evolved = lv >= 4;
        const count = evolved ? 6 : lv + 1;
        const orbitR = evolved ? 72 : 58 + lv * 4;
        for (let i = 0; i < count; i++) {
          const ang = st.bladeAngle + (i * Math.PI * 2) / count;
          const bx = GAME_W / 2 + Math.cos(ang) * orbitR;
          const by = GAME_H / 2 + Math.sin(ang) * orbitR;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(st.elapsed * 14);
          ctx.fillStyle = evolved ? '#F43F5E' : '#E2E8F0';
          ctx.strokeStyle = evolved ? '#FDE047' : '#0F172A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let t = 0; t < 8; t++) {
            const a = (t * Math.PI) / 4;
            const r = t % 2 === 0 ? 13 : 7;
            if (t === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Bullets
      for (const b of st.bullets) {
        const sx = b.x + camX;
        const sy = b.y + camY;
        ctx.save();
        ctx.translate(sx, sy);
        if (b.kind === 'kunai') {
          ctx.rotate(Math.atan2(b.vy, b.vx));
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(-6, -4.5);
          ctx.lineTo(-3, 0);
          ctx.lineTo(-6, 4.5);
          ctx.closePath();
          ctx.fill();
        } else if (b.kind === 'axe') {
          ctx.rotate(st.elapsed * 16);
          ctx.fillStyle = '#FB923C';
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, b.r, -0.7, 0.9);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = b.color;
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(0, 0, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Chain Lightning Bolts
      for (const bolt of st.bolts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, bolt.life * 4);
        ctx.strokeStyle = '#FEF08A';
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        bolt.pts.forEach((pt, idx) => {
          const sx = pt.x + camX;
          const sy = pt.y + camY;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Dash Ghost Afterimages
      const skin = loadoutRef.current?.unitSkin || getUnitSkin();
      for (const gh of st.ghosts) {
        ctx.save();
        ctx.globalAlpha = gh.life * 2.2;
        ctx.fillStyle = skin.glow;
        ctx.beginPath();
        ctx.arc(gh.x + camX, gh.y + camY, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Player Hero (centered at GAME_W/2, GAME_H/2)
      ctx.save();
      const px = GAME_W / 2;
      const py = GAME_H / 2;
      if (st.invuln > 0 && Math.floor(st.elapsed * 24) % 2 === 0 && st.dashTimer <= 0) {
        ctx.globalAlpha = 0.55;
      }
      // Subtle aura ring
      ctx.strokeStyle = st.dashTimer > 0 ? '#FDE047' : skin.glow;
      ctx.lineWidth = st.dashTimer > 0 ? 3.5 : 2;
      ctx.globalAlpha *= 0.65;
      ctx.beginPath();
      ctx.arc(px, py, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Cape
      ctx.fillStyle = skin.cape;
      ctx.beginPath();
      ctx.ellipse(px - st.facingX * 9, py - st.facingY * 9, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Armored Hero Body
      const hGrad = ctx.createRadialGradient(px - 4, py - 5, 2, px, py, 16);
      hGrad.addColorStop(0, skin.glow);
      hGrad.addColorStop(0.5, skin.body);
      hGrad.addColorStop(1, skin.dark);
      ctx.fillStyle = hGrad;
      ctx.strokeStyle = skin.helmetTrim;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Visor
      ctx.fillStyle = skin.accent;
      ctx.beginPath();
      ctx.arc(px + st.facingX * 5, py + st.facingY * 5, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Player HP bar below hero
      const hpW = 44;
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      roundRectPath(ctx, px - hpW / 2, py + 21, hpW, 6, 3);
      ctx.fill();
      ctx.fillStyle = st.hp / st.maxHp > 0.35 ? '#4ADE80' : '#F43F5E';
      roundRectPath(ctx, px - hpW / 2, py + 21, hpW * Math.max(0, st.hp / st.maxHp), 6, 3);
      ctx.fill();
      ctx.restore();

      // Virtual Joystick indicator
      if (st.joyActive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(st.joyOriginX, st.joyOriginY, 40, 0, Math.PI * 2);
        ctx.stroke();
        const dx = st.joyCurX - st.joyOriginX;
        const dy = st.joyCurY - st.joyOriginY;
        const d = Math.hypot(dx, dy);
        const clamped = Math.min(36, d);
        const kx = st.joyOriginX + (d > 0 ? (dx / d) * clamped : 0);
        const ky = st.joyOriginY + (d > 0 ? (dy / d) * clamped : 0);
        ctx.fillStyle = 'rgba(56,189,248,0.65)';
        ctx.beginPath();
        ctx.arc(kx, ky, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Top XP Bar & Weapons Strip
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      roundRectPath(ctx, 14, 10, GAME_W - 28, 22, 11);
      ctx.fill();
      const xpRatio = Math.min(1, st.xp / st.xpNeed);
      const xpGrad = ctx.createLinearGradient(14, 10, GAME_W - 14, 10);
      xpGrad.addColorStop(0, '#38BDF8');
      xpGrad.addColorStop(1, '#A855F7');
      ctx.fillStyle = xpGrad;
      roundRectPath(ctx, 16, 12, Math.max(10, (GAME_W - 32) * xpRatio), 18, 9);
      ctx.fill();
      drawOutlinedText(
        ctx,
        `LV.${st.heroLevel}  •  HP ${Math.ceil(st.hp)}/${st.maxHp}  •  KILLS ${st.kills}`,
        GAME_W / 2,
        21,
        11,
        '#FFFFFF',
        '#0F172A',
        3
      );

      // Active Weapons Mini Icons
      let wx = 18;
      (Object.keys(st.weapons) as UpgradeKey[]).forEach((k) => {
        if (st.weapons[k] > 0) {
          ctx.fillStyle = 'rgba(15,23,42,0.78)';
          roundRectPath(ctx, wx, 38, 42, 22, 8);
          ctx.fill();
          drawOutlinedText(ctx, `${UPGRADE_META[k].icon}${st.weapons[k]}`, wx + 21, 50, 10.5, '#FDE047', '#0F172A', 2.5);
          wx += 46;
        }
      });
      ctx.restore();

      // Boss warning banner
      if (st.bossWarnTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(185, 28, 28, 0.85)';
        roundRectPath(ctx, 30, 82, GAME_W - 60, 42, 14);
        ctx.fill();
        drawOutlinedText(ctx, `⚠️ BOSS: ${stage.bossName} ⚠️`, GAME_W / 2, 103, 16, '#FEF08A', '#450A0A', 4);
        ctx.restore();
      }

      // Bottom Active Skill Buttons (DASH & ORBITAL)
      const dashReady = st.dashCd <= 0;
      drawGlossyPill(
        ctx,
        DASH_BTN.x,
        DASH_BTN.y,
        DASH_BTN.w,
        DASH_BTN.h,
        15,
        dashReady ? '#38BDF8' : '#334155',
        dashReady ? '#0284C7' : '#1E293B',
        dashReady ? '#BAE6FD' : 'rgba(255,255,255,0.2)'
      );
      drawOutlinedText(
        ctx,
        dashReady ? '⚡ DASH [SPACE]' : `DASH ${st.dashCd.toFixed(1)}s`,
        DASH_BTN.x + DASH_BTN.w / 2,
        DASH_BTN.y + DASH_BTN.h / 2 + 1,
        13.5,
        '#FFFFFF',
        '#0F172A',
        3.5
      );

      const orbCount = loadoutRef.current?.consumables['hs-orbital'] || 0;
      drawGlossyPill(
        ctx,
        ORBITAL_BTN.x,
        ORBITAL_BTN.y,
        ORBITAL_BTN.w,
        ORBITAL_BTN.h,
        15,
        orbCount > 0 ? '#A855F7' : '#334155',
        orbCount > 0 ? '#6D28D9' : '#1E293B',
        orbCount > 0 ? '#E9D5FF' : 'rgba(255,255,255,0.2)'
      );
      drawOutlinedText(
        ctx,
        `🛰️ ORBITAL (${orbCount})`,
        ORBITAL_BTN.x + ORBITAL_BTN.w / 2,
        ORBITAL_BTN.y + ORBITAL_BTN.h / 2 + 1,
        13.5,
        '#FFFFFF',
        '#0F172A',
        3.5
      );

      // Effects
      st.effects.draw(ctx);

      // Roguelite Level-Up Draft Overlay!
      if (st.drafting) {
        ctx.save();
        ctx.fillStyle = 'rgba(5, 8, 22, 0.82)';
        ctx.fillRect(0, 0, GAME_W, GAME_H);
        drawOutlinedText(ctx, `⚡ LEVEL ${st.heroLevel} UPGRADE!`, GAME_W / 2, 148, 24, '#FDE047', '#0F172A', 5);
        drawOutlinedText(ctx, 'Pick 1 skill (or press 1 / 2 / 3)', GAME_W / 2, 180, 12.5, '#CBD5E1', '#0F172A', 3);

        st.draftChoices.forEach((opt, i) => {
          const r = getDraftCardRect(i);
          drawGlossyPill(ctx, r.x, r.y, r.w, r.h, 18, '#1E293B', '#0F172A', opt.color);
          // Icon badge
          ctx.fillStyle = opt.color;
          roundRectPath(ctx, r.x + 14, r.y + 18, 66, 66, 16);
          ctx.fill();
          drawOutlinedText(ctx, opt.icon, r.x + 47, r.y + 53, 30, '#FFFFFF', '#0F172A', 3);

          ctx.textAlign = 'left';
          ctx.font = '900 17px "Fredoka", sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(`${opt.title}  LV.${opt.nextLv}`, r.x + 96, r.y + 40);

          ctx.font = '700 12.5px "Nunito", sans-serif';
          ctx.fillStyle = '#CBD5E1';
          ctx.fillText(opt.desc, r.x + 96, r.y + 66);

          ctx.font = '800 10.5px "Fredoka", sans-serif';
          ctx.fillStyle = opt.color;
          ctx.fillText(opt.nextLv >= 4 ? '★ EVOLUTION TIER ★' : `TAP OR PRESS [${i + 1}]`, r.x + 96, r.y + 88);
        });
        ctx.restore();
      }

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

export default HordeSurvivor;
