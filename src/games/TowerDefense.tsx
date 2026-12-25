import React, { useEffect, useRef } from 'react';
import {
  GAME_H,
  GAME_W,
  GameComponentProps,
  GameHudState,
  GamePhase,
  PlayerLoadout,
  difficultyMultiplier,
  difficultyRewardMult,
} from '../engine/types';
import { audio } from '../engine/audio';
import { EffectsManager } from '../engine/particles';
import {
  clientToLogical,
  drawGlossyPill,
  drawOutlinedText,
  roundRectPath,
  setupHiDpiCanvas,
} from '../engine/draw';
import {
  TrailSkinPalette,
  UnitSkinPalette,
  getTrailSkin,
  getUnitSkin,
} from '../engine/shop';
import {
  EnemyKind,
  Point,
  TDMapDef,
  TargetMode,
  TowerKind,
} from './td/tdTypes';
import { ENEMIES, TD_MAPS, TOWERS, TOWER_ORDER } from './td/tdData';
import {
  drawBtdEnemy,
  drawBtdPad,
  drawBtdTerrain,
  drawBtdTower,
  drawBtdTowerIcon,
} from './td/tdArt';

// Layout constants (GAME_W = 420, GAME_H = 740)
const TOP_BAR_H = 52;
const ARENA_TOP = 54;
const ARENA_BOTTOM = 574;
const DOCK_TOP = 576;

const METEOR_COOLDOWN = 22;
const METEOR_RADIUS = 72;
const BLIZZARD_COOLDOWN = 28;
const BLIZZARD_DURATION = 3.5;

const PAD_HIT_RADIUS = 25;

// Hitbox rects
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SPEED_BTN_RECT: Rect = { x: 256, y: 8, w: 50, h: 36 };
const WAVE_BTN_RECT: Rect = { x: 311, y: 8, w: 103, h: 36 };
const READY_START_BTN: Rect = { x: 282, y: 57, w: 126, h: 28 };

// 3 Commander Skill buttons side-by-side in bottom dock (y = 666..730)
const METEOR_BTN_RECT: Rect = { x: 10, y: 666, w: 130, h: 64 };
const BLIZZARD_BTN_RECT: Rect = { x: 146, y: 666, w: 130, h: 64 };
const NUKE_BTN_RECT: Rect = { x: 282, y: 666, w: 128, h: 64 };

const INSP_UPGRADE_RECT: Rect = { x: 8, y: 660, w: 132, h: 68 };
const INSP_TARGET_RECT: Rect = { x: 146, y: 660, w: 116, h: 68 };
const INSP_SELL_RECT: Rect = { x: 268, y: 660, w: 88, h: 68 };
const INSP_CLOSE_RECT: Rect = { x: 362, y: 660, w: 50, h: 68 };

function getTowerCardRect(index: number): Rect {
  const gap = 5;
  const cardW = 63;
  const totalW = TOWER_ORDER.length * cardW + (TOWER_ORDER.length - 1) * gap;
  const startX = (GAME_W - totalW) / 2;
  return {
    x: startX + index * (cardW + gap),
    y: 581,
    w: cardW,
    h: 70,
  };
}

function hitRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

// Path geometry helpers
interface PathSegment {
  p0: Point;
  p1: Point;
  len: number;
  cumStart: number;
  angle: number;
}

interface CompiledPath {
  points: Point[];
  segments: PathSegment[];
  totalLen: number;
}

function compilePath(points: Point[]): CompiledPath {
  const segments: PathSegment[] = [];
  let cum = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.001) {
      segments.push({
        p0,
        p1,
        len,
        cumStart: cum,
        angle: Math.atan2(dy, dx),
      });
      cum += len;
    }
  }
  return { points, segments, totalLen: cum };
}

function samplePath(path: CompiledPath, dist: number): { x: number; y: number; angle: number } {
  if (path.segments.length === 0) {
    const p = path.points[0] || { x: 0, y: 0 };
    return { x: p.x, y: p.y, angle: 0 };
  }
  const clamped = Math.max(0, Math.min(path.totalLen, dist));
  for (let i = 0; i < path.segments.length; i++) {
    const seg = path.segments[i];
    if (clamped <= seg.cumStart + seg.len || i === path.segments.length - 1) {
      const t = seg.len > 0 ? (clamped - seg.cumStart) / seg.len : 0;
      return {
        x: seg.p0.x + (seg.p1.x - seg.p0.x) * t,
        y: seg.p0.y + (seg.p1.y - seg.p0.y) * t,
        angle: seg.angle,
      };
    }
  }
  const last = path.segments[path.segments.length - 1];
  return { x: last.p1.x, y: last.p1.y, angle: last.angle };
}

// Resolved loadout perks helper
interface ResolvedTDLoadout {
  unitSkin: UnitSkinPalette;
  trailSkin: TrailSkinPalette;
  startGoldBonus: number;
  maxLivesBonus: number;
  skillCdMult: number;
  goldTemple: boolean;
  rangeMult: number;
  nukesLeft: number;
}

function resolveLoadout(loadout?: PlayerLoadout): ResolvedTDLoadout {
  const upgrades = loadout?.upgrades ?? {};
  const consumables = loadout?.consumables ?? {};
  const startGoldLvl = upgrades['td-start-gold'] ?? 0;
  const maxLivesLvl = upgrades['td-max-lives'] ?? 0;
  const skillCdLvl = upgrades['td-skill-cd'] ?? 0;
  const goldTemple = (upgrades['td-gold-towers'] ?? 0) >= 1;

  return {
    unitSkin: loadout?.unitSkin ?? getUnitSkin(),
    trailSkin: loadout?.trailSkin ?? getTrailSkin(),
    startGoldBonus: startGoldLvl * 60,
    maxLivesBonus: maxLivesLvl * 5,
    skillCdMult: skillCdLvl >= 1 ? 0.75 : 1.0,
    goldTemple,
    rangeMult: goldTemple ? 1.1 : 1.0,
    nukesLeft: consumables['td-nuke'] ?? 0,
  };
}

// Simulation entities
interface TowerInstance {
  id: number;
  padIndex: number;
  x: number;
  y: number;
  kind: TowerKind;
  tier: 0 | 1 | 2;
  totalSpent: number;
  targetMode: TargetMode;
  angle: number;
  cooldown: number;
  recoil: number;
  animPhase: number;
  kills: number;
  buffMult: number; // 1.0 + strongest banner aura
  // Inferno continuous lock
  beamTargetId: number | null;
  beamLockTime: number;
  sizzleTimer: number;
}

interface EnemyInstance {
  id: number;
  kind: EnemyKind;
  waveIdx: number;
  pathIndex: number;
  dist: number;
  progress: number; // 0..1 along path
  x: number;
  y: number;
  angle: number;
  facingX: number; // 1 right, -1 left
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  reward: number;
  livesCost: number;
  radius: number;
  slowTimer: number;
  slowFactor: number;
  freezeTimer: number;
  burningTimer: number;
  hitFlash: number;
  healTimer: number;
  bobPhase: number;
  enraged?: boolean;
  dead: boolean;
}

interface Projectile {
  kind: 'arrow' | 'mortar' | 'frost';
  towerId: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetId: number | null;
  progress: number;
  duration: number;
  damage: number;
  armorPierce: number;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  isCrit: boolean;
  arcHeight: number;
  angle: number;
  smokeTimer: number;
  trail: Point[];
}

interface LightningBolt {
  points: Point[];
  life: number;
  maxLife: number;
  color: string;
}

interface FallingMeteor {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  damage: number;
  burnDps: number;
}

interface BurnZone {
  x: number;
  y: number;
  radius: number;
  dps: number;
  life: number;
  maxLife: number;
  tickTimer: number;
}

interface HealPulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

interface NukeShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  delay: number;
  color: string;
  lineWidth: number;
}

interface SpawnItem {
  waveIdx: number;
  enemy: EnemyKind;
  pathIndex: number;
  spawnAt: number; // relative to waveClock
}

interface WaveTracker {
  waveIdx: number;
  totalToSpawn: number;
  spawnedCount: number;
  aliveCount: number;
  cleared: boolean;
}

interface SnowFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
}

interface GameState {
  phase: GamePhase;
  level: number;
  map: TDMapDef;
  paths: CompiledPath[];

  gold: number;
  lives: number;
  maxLives: number;
  score: number;
  kills: number;

  speedMult: 1 | 2;
  simTime: number;
  realTime: number;

  currentWaveIdx: number; // -1 in ready state, 0..waves.length-1 once started
  waveClock: number;
  spawnQueue: SpawnItem[];
  waveTrackers: WaveTracker[];
  betweenWaveTimer: number; // countdown before auto-starting next wave

  towers: TowerInstance[];
  enemies: EnemyInstance[];
  projectiles: Projectile[];
  lightning: LightningBolt[];
  meteors: FallingMeteor[];
  burnZones: BurnZone[];
  healPulses: HealPulse[];
  nukeRings: NukeShockwave[];
  snowFlakes: SnowFlake[];

  nextEntityId: number;

  // Selection & UI state
  selectedPadIndex: number | null;
  placingTowerKind: TowerKind | null;
  meteorArmed: boolean;
  pointerX: number;
  pointerY: number;
  pointerInArena: boolean;

  // Commander skills
  meteorCd: number;
  blizzardCd: number;
  blizzardActiveTimer: number;

  // Juice / Banners / Nuke FX
  citadelFlash: number;
  nukeFlash: number;
  nukeCloudTimer: number;
  nukeCenterX: number;
  nukeCenterY: number;
  bossBannerTimer: number;
  bossBannerText: string;
  waveBannerTimer: number;
  waveBannerText: string;
  winDelayTimer: number;
  finished: boolean;

  effects: EffectsManager;
  lastHudPush: number;
  lastHudKey: string;
}

function createInitialState(level: number, loadout?: PlayerLoadout): GameState {
  const mapIndex = Math.max(0, Math.min(TD_MAPS.length - 1, level - 1));
  const map = TD_MAPS[mapIndex];
  const paths = map.paths.map(compilePath);
  const perks = resolveLoadout(loadout);
  const startGold = map.startGold + perks.startGoldBonus;
  const startLives = map.startLives + perks.maxLivesBonus;

  return {
    phase: 'ready',
    level,
    map,
    paths,

    gold: startGold,
    lives: startLives,
    maxLives: startLives,
    score: 0,
    kills: 0,

    speedMult: 1,
    simTime: 0,
    realTime: 0,

    currentWaveIdx: -1,
    waveClock: 0,
    spawnQueue: [],
    waveTrackers: [],
    betweenWaveTimer: 0,

    towers: [],
    enemies: [],
    projectiles: [],
    lightning: [],
    meteors: [],
    burnZones: [],
    healPulses: [],
    nukeRings: [],
    snowFlakes: [],

    nextEntityId: 1,

    selectedPadIndex: null,
    placingTowerKind: null,
    meteorArmed: false,
    pointerX: GAME_W / 2,
    pointerY: 300,
    pointerInArena: false,

    meteorCd: 0,
    blizzardCd: 0,
    blizzardActiveTimer: 0,

    citadelFlash: 0,
    nukeFlash: 0,
    nukeCloudTimer: 0,
    nukeCenterX: GAME_W / 2,
    nukeCenterY: (ARENA_TOP + ARENA_BOTTOM) / 2,
    bossBannerTimer: 0,
    bossBannerText: '',
    waveBannerTimer: 0,
    waveBannerText: '',
    winDelayTimer: -1,
    finished: false,

    effects: new EffectsManager(),
    lastHudPush: 0,
    lastHudKey: '',
  };
}

// ============================================================================
// MAIN REACT COMPONENT
// ============================================================================

export default function TowerDefense(props: GameComponentProps) {
  const {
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
  } = props;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState>(createInitialState(level, loadout));
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const callbacksRef = useRef({
    onHudChange,
    onWin,
    onLose,
    onConsumeItem,
    difficulty,
    loadout,
  });
  callbacksRef.current = {
    onHudChange,
    onWin,
    onLose,
    onConsumeItem,
    difficulty,
    loadout,
  };

  useEffect(() => {
    audio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // Reset on level / restartSignal / difficulty change (NOT when consumable count updates!)
  useEffect(() => {
    const next = createInitialState(level, callbacksRef.current.loadout);
    if (difficulty === 'nightmare') {
      next.gold = Math.round(next.gold * 0.88);
    }
    stateRef.current = next;
    const st = stateRef.current;
    callbacksRef.current.onHudChange({
      phase: 'ready',
      level: st.level,
      maxLevel: TD_MAPS.length,
      score: 0,
      coinsEarned: 0,
      headline: st.map.name,
      progress: 0,
    });
  }, [level, restartSignal, difficulty]);

  // Live sync permanent upgrades bought in the Shop while in ready phase (or gold temple range!)
  const startGoldLvl = loadout?.upgrades['td-start-gold'] ?? 0;
  const maxLivesLvl = loadout?.upgrades['td-max-lives'] ?? 0;
  const goldTempleLvl = loadout?.upgrades['td-gold-towers'] ?? 0;
  useEffect(() => {
    const st = stateRef.current;
    if (st.phase === 'ready' && st.towers.length === 0) {
      const baseGold = st.map.startGold + startGoldLvl * 60;
      st.gold = difficulty === 'nightmare' ? Math.round(baseGold * 0.88) : baseGold;
      const targetLives = st.map.startLives + maxLivesLvl * 5;
      st.lives = targetLives;
      st.maxLives = targetLives;
    }
    if (st.towers.length > 0) {
      recomputeBannerBuffs(st);
    }
  }, [startGoldLvl, maxLivesLvl, goldTempleLvl, difficulty]);

  // Helper functions operating on GameState
  const getPerks = (): ResolvedTDLoadout => resolveLoadout(callbacksRef.current.loadout);

  const pickTrailColor = (trail: TrailSkinPalette, index: number): string =>
    trail.colors[index % trail.colors.length] || trail.primary;

  const burstTrailColors = (
    st: GameState,
    x: number,
    y: number,
    trail: TrailSkinPalette,
    totalCount: number,
    speed: number,
    radius: number,
    gravity: number
  ) => {
    const colors = trail.colors.length > 0 ? trail.colors : [trail.primary];
    const perColor = Math.max(1, Math.round(totalCount / Math.min(3, colors.length)));
    const picks = Math.min(3, colors.length);
    for (let c = 0; c < picks; c++) {
      const col = colors[(c + Math.floor(st.realTime * 7)) % colors.length];
      st.effects.burst(x, y, col, perColor, speed, radius, gravity);
    }
  };

  const SYNERGY_DIST = 135;

  const getSynergyBetween = (
    a: TowerKind,
    b: TowerKind
  ): { bonus: number; label: string; color: string } | null => {
    const pair = [a, b].sort().join('+');
    if (pair === 'frost+tesla') return { bonus: 0.3, label: '⚡ SUPERCONDUCT +30%', color: '#22D3EE' };
    if (pair === 'inferno+mortar') return { bonus: 0.25, label: '🔥 NAPALM CORE +25%', color: '#FB923C' };
    if (pair === 'archer+frost') return { bonus: 0.2, label: '❄️ CRYO SHATTER +20%', color: '#7DD3FC' };
    return null;
  };

  const recomputeBannerBuffs = (st: GameState) => {
    const { rangeMult } = getPerks();
    for (const t of st.towers) {
      t.buffMult = 1;
    }
    for (const banner of st.towers) {
      if (banner.kind !== 'banner') continue;
      const tierStats = TOWERS.banner.tiers[banner.tier];
      const aura = tierStats.buffAura ?? 0.22;
      const effRange = tierStats.range * rangeMult;
      for (const other of st.towers) {
        if (other.id === banner.id || other.kind === 'banner') continue;
        if (Math.hypot(other.x - banner.x, other.y - banner.y) <= effRange) {
          other.buffMult = Math.max(other.buffMult, 1 + aura);
        }
      }
    }
    // Live Elemental Tower Synergies!
    for (let i = 0; i < st.towers.length; i++) {
      for (let j = i + 1; j < st.towers.length; j++) {
        const a = st.towers[i];
        const b = st.towers[j];
        const syn = getSynergyBetween(a.kind, b.kind);
        if (syn && Math.hypot(a.x - b.x, a.y - b.y) <= SYNERGY_DIST) {
          a.buffMult = Math.min(2.2, a.buffMult + syn.bonus);
          b.buffMult = Math.min(2.2, b.buffMult + syn.bonus);
        }
      }
    }
  };

  const spawnEnemy = (
    st: GameState,
    kind: EnemyKind,
    pathIndex: number,
    waveIdx: number,
    initialDist = 0
  ) => {
    const def = ENEMIES[kind];
    const path = st.paths[pathIndex] || st.paths[0];
    const diffMult = difficultyMultiplier(callbacksRef.current.difficulty);
    const speedScale = 1 + (diffMult - 1) * 0.22;
    const pos = samplePath(path, initialDist);
    const cosA = Math.cos(pos.angle);

    const hp = Math.round(def.hp * diffMult);
    const enemy: EnemyInstance = {
      id: st.nextEntityId++,
      kind,
      waveIdx,
      pathIndex,
      dist: initialDist,
      progress: path.totalLen > 0 ? initialDist / path.totalLen : 0,
      x: pos.x,
      y: pos.y,
      angle: pos.angle,
      facingX: cosA < -0.05 ? -1 : 1,
      hp,
      maxHp: hp,
      speed: def.speed * speedScale,
      armor: def.armor,
      reward: def.reward,
      livesCost: def.livesCost,
      radius: def.radius,
      slowTimer: 0,
      slowFactor: 0,
      freezeTimer: 0,
      burningTimer: 0,
      hitFlash: 0,
      healTimer: 2.0 + Math.random() * 1.2,
      bobPhase: Math.random() * Math.PI * 2,
      dead: false,
    };

    st.enemies.push(enemy);
    const tracker = st.waveTrackers.find((w) => w.waveIdx === waveIdx);
    if (tracker) {
      tracker.aliveCount++;
    }
  };

  const damageEnemy = (
    st: GameState,
    enemy: EnemyInstance,
    rawDmg: number,
    armorPierce: number,
    towerId: number | null,
    isCrit = false,
    suppressSplit = false
  ) => {
    if (enemy.dead) return;
    const { trailSkin } = getPerks();
    const effectiveArmor = enemy.armor * (1 - Math.max(0, Math.min(1, armorPierce)));
    const finalDmg = Math.max(0.5, rawDmg * (1 - effectiveArmor));
    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.09;

    if (isCrit) {
      st.effects.popup(enemy.x, enemy.y - enemy.radius - 10, 'CRIT!', '#FDE047', 0.85);
      st.effects.burst(enemy.x, enemy.y, '#FDE047', 5, 130, 3, 180);
      st.effects.burst(enemy.x, enemy.y, trailSkin.primary, 4, 145, 2.8, 140);
    }

    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = true;
      const def = ENEMIES[enemy.kind];
      st.gold += enemy.reward;
      st.kills += 1;
      st.score += enemy.reward * 10 + (def.isBoss ? 1200 : 0);

      if (towerId !== null) {
        const killer = st.towers.find((t) => t.id === towerId);
        if (killer) killer.kills += 1;
      }

      const tracker = st.waveTrackers.find((w) => w.waveIdx === enemy.waveIdx);
      if (tracker) {
        tracker.aliveCount = Math.max(0, tracker.aliveCount - 1);
      }

      // Juicy kill pop + equipped Universal Trail Skin kill sparkles!
      st.effects.burst(
        enemy.x,
        enemy.y,
        def.color,
        def.isBoss ? 22 : 8,
        def.isBoss ? 240 : 135,
        def.isBoss ? 5.2 : 3.4,
        240
      );
      burstTrailColors(
        st,
        enemy.x,
        enemy.y,
        trailSkin,
        def.isBoss ? 18 : 6,
        def.isBoss ? 220 : 155,
        def.isBoss ? 4.2 : 2.6,
        150
      );

      if (def.isBoss) {
        audio.playExplosion();
        st.effects.addShake(12);
        st.effects.ring(enemy.x, enemy.y, '#FACC15', 16);
        st.effects.ring(enemy.x, enemy.y, trailSkin.primary, 8);
        st.effects.popup(enemy.x, enemy.y - 20, `BOSS SLAIN +$${enemy.reward}!`, '#FDE047', 1.15);
      } else {
        audio.playPop(true);
        if (enemy.reward >= 10) {
          st.effects.popup(enemy.x, enemy.y - 10, `+$${enemy.reward}`, '#FACC15', 0.72);
        }
      }

      // Golem split on death (unless vaporized by Tactical Nuke!)
      if (def.splitsInto && !suppressSplit) {
        st.effects.burst(enemy.x, enemy.y, '#94A3B8', 14, 150, 4.5, 280, 'square');
        st.effects.popup(enemy.x, enemy.y - 14, 'SPLIT!', '#CBD5E1', 0.85);
        for (let i = 0; i < def.splitsInto.count; i++) {
          const offset = (i - (def.splitsInto.count - 1) / 2) * 12;
          spawnEnemy(
            st,
            def.splitsInto.kind,
            enemy.pathIndex,
            enemy.waveIdx,
            Math.max(0, enemy.dist + offset)
          );
        }
      }
    }
  };

  const getEarlyWaveInfo = (
    st: GameState
  ): { available: boolean; isStart: boolean; bonus: number; label: string } => {
    if (st.phase === 'won' || st.phase === 'lost') {
      return { available: false, isStart: false, bonus: 0, label: 'DONE' };
    }
    if (st.phase === 'ready') {
      return { available: true, isStart: true, bonus: 0, label: 'START W1 ▶' };
    }
    const nextIdx = st.currentWaveIdx + 1;
    if (nextIdx >= st.map.waves.length) {
      return { available: false, isStart: false, bonus: 0, label: 'FINAL WAVE' };
    }
    const currentTracker = st.waveTrackers.find((w) => w.waveIdx === st.currentWaveIdx);
    if (!currentTracker) {
      return { available: true, isStart: false, bonus: 12, label: 'NEXT +$12' };
    }
    const spawnRatio =
      currentTracker.totalToSpawn > 0
        ? currentTracker.spawnedCount / currentTracker.totalToSpawn
        : 1;

    if (st.betweenWaveTimer > 0) {
      const bonus = Math.max(8, Math.round(8 + st.betweenWaveTimer * 2.5));
      return { available: true, isStart: false, bonus, label: `NEXT +$${bonus}` };
    }
    if (spawnRatio >= 0.6) {
      const bonus = Math.max(10, Math.round(10 + (1 - spawnRatio) * 28));
      return { available: true, isStart: false, bonus, label: `NEXT +$${bonus}` };
    }
    return { available: false, isStart: false, bonus: 0, label: 'INCOMING' };
  };

  const startNextWave = (st: GameState, earlyBonus = 0) => {
    const nextIdx = st.currentWaveIdx + 1;
    if (nextIdx >= st.map.waves.length) return;

    if (st.phase === 'ready') {
      st.phase = 'playing';
    }

    st.currentWaveIdx = nextIdx;
    st.betweenWaveTimer = 0;

    if (earlyBonus > 0) {
      st.gold += earlyBonus;
      st.score += earlyBonus * 3;
      audio.playCoin();
      st.effects.popup(GAME_W - 60, TOP_BAR_H + 18, `+$${earlyBonus}`, '#FACC15', 0.95);
    } else {
      audio.playPop(true);
    }

    const wave = st.map.waves[nextIdx];
    let totalCount = 0;
    const baseTime = st.waveClock;

    for (const grp of wave.groups) {
      const pIdx = Math.max(0, Math.min(st.paths.length - 1, grp.pathIndex ?? 0));
      const delay = grp.delay ?? 0;
      for (let i = 0; i < grp.count; i++) {
        st.spawnQueue.push({
          waveIdx: nextIdx,
          enemy: grp.enemy,
          pathIndex: pIdx,
          spawnAt: baseTime + delay + i * grp.interval,
        });
        totalCount++;
      }
    }

    st.waveTrackers.push({
      waveIdx: nextIdx,
      totalToSpawn: totalCount,
      spawnedCount: 0,
      aliveCount: 0,
      cleared: false,
    });

    if (wave.bossWarning) {
      audio.playBossHorn();
      st.effects.addShake(9);
      st.bossBannerTimer = 3.2;
      st.bossBannerText = wave.title ? `⚠️ BOSS: ${wave.title.toUpperCase()}!` : '⚠️ BOSS APPROACHING!';
    } else {
      st.waveBannerTimer = 2.0;
      st.waveBannerText = wave.title
        ? `WAVE ${nextIdx + 1} • ${wave.title.toUpperCase()}`
        : `WAVE ${nextIdx + 1} / ${st.map.waves.length}`;
    }
  };

  const buildTowerOnPad = (st: GameState, padIndex: number, kind: TowerKind): boolean => {
    if (st.phase === 'won' || st.phase === 'lost') return false;
    if (padIndex < 0 || padIndex >= st.map.pads.length) return false;
    if (st.towers.some((t) => t.padIndex === padIndex)) return false;

    const def = TOWERS[kind];
    const cost = def.tiers[0].cost;
    const pad = st.map.pads[padIndex];

    if (st.gold < cost) {
      audio.playGateNegative();
      st.effects.popup(pad.x, pad.y - 16, `NEED $${cost}`, '#FB7185', 0.82);
      return false;
    }

    st.gold -= cost;
    const tower: TowerInstance = {
      id: st.nextEntityId++,
      padIndex,
      x: pad.x,
      y: pad.y,
      kind,
      tier: 0,
      totalSpent: cost,
      targetMode: 'first',
      angle: -Math.PI / 2,
      cooldown: 0,
      recoil: 0,
      animPhase: Math.random() * Math.PI * 2,
      kills: 0,
      buffMult: 1,
      beamTargetId: null,
      beamLockTime: 0,
      sizzleTimer: 0,
    };

    st.towers.push(tower);
    recomputeBannerBuffs(st);

    const { trailSkin } = getPerks();
    audio.playUpgrade();
    st.effects.burst(pad.x, pad.y, def.color, 10, 145, 4, 160);
    burstTrailColors(st, pad.x, pad.y, trailSkin, 10, 165, 3.4, 130);
    st.effects.ring(pad.x, pad.y, trailSkin.primary, 10);
    st.effects.popup(pad.x, pad.y - 18, def.shortName.toUpperCase(), '#FEF08A', 0.85);
    for (const other of st.towers) {
      if (other.id === tower.id) continue;
      const syn = getSynergyBetween(tower.kind, other.kind);
      if (syn && Math.hypot(tower.x - other.x, tower.y - other.y) <= SYNERGY_DIST) {
        audio.playCrit();
        st.effects.popup((tower.x + other.x) / 2, (tower.y + other.y) / 2 - 22, syn.label, syn.color, 0.95);
        break;
      }
    }
    return true;
  };

  const upgradeSelectedTower = (st: GameState) => {
    if (st.selectedPadIndex === null) return;
    const tower = st.towers.find((t) => t.padIndex === st.selectedPadIndex);
    if (!tower || tower.tier >= 2) return;

    const nextTier = (tower.tier + 1) as 1 | 2;
    const cost = TOWERS[tower.kind].tiers[nextTier].cost;
    if (st.gold < cost) {
      audio.playGateNegative();
      st.effects.popup(tower.x, tower.y - 20, `NEED $${cost}`, '#FB7185', 0.85);
      return;
    }

    st.gold -= cost;
    tower.tier = nextTier;
    tower.totalSpent += cost;
    recomputeBannerBuffs(st);

    const { trailSkin } = getPerks();
    audio.playUpgrade();
    st.effects.burst(tower.x, tower.y, '#FACC15', 14, 175, 4.5, 180);
    burstTrailColors(st, tower.x, tower.y, trailSkin, 14, 195, 3.8, 140);
    st.effects.ring(tower.x, tower.y, '#FEF08A', 12);
    st.effects.ring(tower.x, tower.y, trailSkin.primary, 6);
    st.effects.popup(tower.x, tower.y - 22, `LV.${nextTier + 1}!`, '#FDE047', 1.05);
  };

  const sellSelectedTower = (st: GameState) => {
    if (st.selectedPadIndex === null) return;
    const idx = st.towers.findIndex((t) => t.padIndex === st.selectedPadIndex);
    if (idx === -1) return;

    const tower = st.towers[idx];
    const refund = Math.round(tower.totalSpent * 0.7);
    st.gold += refund;
    st.towers.splice(idx, 1);
    st.selectedPadIndex = null;
    recomputeBannerBuffs(st);

    audio.playCoin();
    st.effects.burst(tower.x, tower.y, '#FACC15', 12, 130, 3.5, 220);
    st.effects.popup(tower.x, tower.y - 16, `+$${refund}`, '#4ADE80', 1.0);
  };

  const cycleTargetMode = (st: GameState) => {
    if (st.selectedPadIndex === null) return;
    const tower = st.towers.find((t) => t.padIndex === st.selectedPadIndex);
    if (!tower || tower.kind === 'banner') return;
    const order: TargetMode[] = ['first', 'strong', 'close'];
    const next = order[(order.indexOf(tower.targetMode) + 1) % order.length];
    tower.targetMode = next;
    audio.playPop(true);
  };

  const launchMeteor = (st: GameState, tx: number, ty: number) => {
    if (st.meteorCd > 0) return;
    const { skillCdMult } = getPerks();
    st.meteorCd = METEOR_COOLDOWN * skillCdMult;
    st.meteorArmed = false;

    const waveScale = Math.max(0, st.currentWaveIdx);
    const dmg = 260 + waveScale * 48;
    const burnDps = 28 + waveScale * 6;

    st.meteors.push({
      startX: tx + 115,
      startY: Math.max(10, ty - 250),
      targetX: tx,
      targetY: ty,
      progress: 0,
      duration: 0.42,
      damage: dmg,
      burnDps,
    });
    audio.playSlash();
  };

  const castBlizzard = (st: GameState) => {
    if (st.blizzardCd > 0 || st.phase === 'won' || st.phase === 'lost') return;
    const { skillCdMult } = getPerks();
    st.blizzardCd = BLIZZARD_COOLDOWN * skillCdMult;
    st.blizzardActiveTimer = BLIZZARD_DURATION;
    st.meteorArmed = false;

    audio.playFreeze();
    st.effects.addShake(6);

    const chillDmg = 24 + Math.max(0, st.currentWaveIdx) * 6;
    for (const e of [...st.enemies]) {
      if (e.dead) continue;
      e.freezeTimer = Math.max(e.freezeTimer, BLIZZARD_DURATION);
      e.slowTimer = Math.max(e.slowTimer, BLIZZARD_DURATION + 1.5);
      e.slowFactor = Math.max(e.slowFactor, 0.35);
      damageEnemy(st, e, chillDmg, 0.5, null, false);
      st.effects.burst(e.x, e.y, '#BAE6FD', 6, 95, 3, 120);
    }

    // Spawn swirling snowstorm flakes
    st.snowFlakes = [];
    for (let i = 0; i < 65; i++) {
      st.snowFlakes.push({
        x: Math.random() * GAME_W,
        y: ARENA_TOP + Math.random() * (ARENA_BOTTOM - ARENA_TOP),
        vx: -85 - Math.random() * 90,
        vy: 120 + Math.random() * 110,
        size: 1.8 + Math.random() * 2.8,
      });
    }

    st.effects.popup(GAME_W / 2, 220, '❄️ BLIZZARD! ❄️', '#7DD3FC', 1.25);
  };

  const launchTacticalNuke = (st: GameState) => {
    if (st.phase === 'won' || st.phase === 'lost') return;
    const { nukesLeft, trailSkin } = getPerks();

    if (nukesLeft <= 0) {
      audio.playGateNegative();
      st.effects.popup(GAME_W / 2, 535, 'BUY NUKES IN SHOP!', '#FACC15', 0.9);
      return;
    }

    if (st.phase !== 'playing' && st.enemies.length === 0) {
      audio.playGateNegative();
      st.effects.popup(GAME_W / 2, 535, 'START WAVE FIRST!', '#FDE047', 0.88);
      return;
    }

    // Consume 1 Tactical Nuke!
    callbacksRef.current.onConsumeItem?.('td-nuke');
    st.meteorArmed = false;

    // Dramatic audio + blinding screen flash + mega shake
    audio.playExplosion();
    audio.playBossHorn();
    st.nukeFlash = 1.0;
    st.nukeCloudTimer = 1.65;
    st.nukeCenterX = GAME_W / 2;
    st.nukeCenterY = (ARENA_TOP + ARENA_BOTTOM) / 2;
    st.effects.addShake(20);

    const cx = st.nukeCenterX;
    const cy = st.nukeCenterY;

    // Giant expanding radioactive shockwave rings
    st.nukeRings.push(
      {
        x: cx,
        y: cy,
        radius: 12,
        maxRadius: 360,
        life: 0.75,
        maxLife: 0.75,
        delay: 0,
        color: '#FFFFFF',
        lineWidth: 10,
      },
      {
        x: cx,
        y: cy,
        radius: 10,
        maxRadius: 390,
        life: 0.95,
        maxLife: 0.95,
        delay: 0.08,
        color: '#A3E635',
        lineWidth: 8,
      },
      {
        x: cx,
        y: cy,
        radius: 8,
        maxRadius: 340,
        life: 1.05,
        maxLife: 1.05,
        delay: 0.16,
        color: '#F97316',
        lineWidth: 6,
      }
    );

    // Mushroom cloud explosion bursts + radioactive fallout sparks
    st.effects.burst(cx, cy, '#FEF08A', 30, 290, 6, 80);
    st.effects.burst(cx, cy, '#A3E635', 26, 260, 5.5, 60);
    st.effects.burst(cx, cy - 28, '#FB923C', 28, 240, 6.5, -40);
    st.effects.burst(cx, cy + 20, '#EF4444', 18, 210, 5, 140);
    burstTrailColors(st, cx, cy, trailSkin, 18, 270, 4.5, 90);
    st.effects.ring(cx, cy, '#BEF264', 24);
    st.effects.popup(cx, 225, '☢️ TACTICAL NUKE! ☢️', '#BEF264', 1.32);

    // Vaporize all non-boss enemies (99999 dmg) & chunk every Boss for 40% maxHp + 4s burn!
    const snapshot = [...st.enemies];
    for (const e of snapshot) {
      if (e.dead) continue;
      const def = ENEMIES[e.kind];
      e.burningTimer = Math.max(e.burningTimer, 4.0);
      if (def.isBoss) {
        const chunkDmg = e.maxHp * 0.4;
        damageEnemy(st, e, chunkDmg, 1.0, null, false);
        st.effects.burst(e.x, e.y, '#A3E635', 14, 180, 4.5, 110);
        st.effects.popup(
          e.x,
          e.y - e.radius - 16,
          `-${Math.round(chunkDmg)} ☢️`,
          '#BEF264',
          1.05
        );
      } else {
        st.effects.burst(e.x, e.y, '#FB923C', 7, 150, 3.5, 90);
        damageEnemy(st, e, 99999, 1.0, null, false, true);
      }
    }
  };

  // Keyboard shortcuts (1-6, Space, F, M, B, N, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      const st = stateRef.current;
      if (st.phase === 'won' || st.phase === 'lost') return;

      if (e.key >= '1' && e.key <= '6') {
        audio.unlock();
        const idx = Number(e.key) - 1;
        const kind = TOWER_ORDER[idx];
        if (!kind) return;
        st.meteorArmed = false;

        if (
          st.selectedPadIndex !== null &&
          !st.towers.some((t) => t.padIndex === st.selectedPadIndex)
        ) {
          if (buildTowerOnPad(st, st.selectedPadIndex, kind)) {
            st.selectedPadIndex = null;
          }
        } else {
          st.selectedPadIndex = null;
          st.placingTowerKind = st.placingTowerKind === kind ? null : kind;
          audio.playPop(true);
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        audio.unlock();
        const info = getEarlyWaveInfo(st);
        if (info.available) {
          startNextWave(st, info.bonus);
        }
      } else if (e.key === 'f' || e.key === 'F') {
        audio.unlock();
        st.speedMult = st.speedMult === 1 ? 2 : 1;
        audio.playPop(true);
      } else if (e.key === 'm' || e.key === 'M') {
        audio.unlock();
        if (st.meteorCd <= 0) {
          st.meteorArmed = !st.meteorArmed;
          if (st.meteorArmed) {
            st.selectedPadIndex = null;
            st.placingTowerKind = null;
          }
          audio.playPop(true);
        } else {
          audio.playGateNegative();
        }
      } else if (e.key === 'b' || e.key === 'B') {
        audio.unlock();
        if (st.blizzardCd <= 0) {
          castBlizzard(st);
        } else {
          audio.playGateNegative();
        }
      } else if (e.key === 'n' || e.key === 'N') {
        audio.unlock();
        launchTacticalNuke(st);
      } else if (e.key === 'Escape') {
        st.selectedPadIndex = null;
        st.placingTowerKind = null;
        st.meteorArmed = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Main 60fps simulation + render loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const pickTarget = (
      st: GameState,
      tower: TowerInstance,
      range: number
    ): EnemyInstance | null => {
      let best: EnemyInstance | null = null;
      let bestMetric = -Infinity;

      for (const e of st.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - tower.x, e.y - tower.y);
        if (d > range + e.radius * 0.4) continue;

        let metric = 0;
        if (tower.targetMode === 'first') {
          metric = e.progress;
        } else if (tower.targetMode === 'strong') {
          metric = e.hp * 1000 + e.progress;
        } else {
          metric = -d;
        }

        if (metric > bestMetric) {
          bestMetric = metric;
          best = e;
        }
      }
      return best;
    };

    const makeJaggedBolt = (p0: Point, p1: Point): Point[] => {
      const pts: Point[] = [p0];
      const segs = 4;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const jitter = (Math.random() - 0.5) * Math.min(20, len * 0.25);
        pts.push({
          x: p0.x + dx * t + nx * jitter,
          y: p0.y + dy * t + ny * jitter,
        });
      }
      pts.push(p1);
      return pts;
    };

    const updateSim = (st: GameState, rawDt: number) => {
      const perks = getPerks();
      const { rangeMult, trailSkin } = perks;

      st.realTime += rawDt;

      // Update UI banners, nuke FX & particles on real time
      st.effects.update(rawDt);
      if (st.citadelFlash > 0) st.citadelFlash = Math.max(0, st.citadelFlash - rawDt * 2.8);
      if (st.nukeFlash > 0) st.nukeFlash = Math.max(0, st.nukeFlash - rawDt * 1.35);
      if (st.nukeCloudTimer > 0) st.nukeCloudTimer = Math.max(0, st.nukeCloudTimer - rawDt);
      if (st.bossBannerTimer > 0) st.bossBannerTimer = Math.max(0, st.bossBannerTimer - rawDt);
      if (st.waveBannerTimer > 0) st.waveBannerTimer = Math.max(0, st.waveBannerTimer - rawDt);

      // Update Nuke Shockwave Rings on real time
      for (let i = st.nukeRings.length - 1; i >= 0; i--) {
        const nr = st.nukeRings[i];
        if (nr.delay > 0) {
          nr.delay -= rawDt;
          continue;
        }
        nr.life -= rawDt;
        const pct = 1 - Math.max(0, nr.life / nr.maxLife);
        nr.radius = 10 + (nr.maxRadius - 10) * (1 - Math.pow(1 - pct, 2));
        if (nr.life <= 0) st.nukeRings.splice(i, 1);
      }

      // Handle delayed win callback after brief victory confetti
      if (st.winDelayTimer >= 0) {
        st.winDelayTimer -= rawDt;
        if (st.winDelayTimer <= 0 && !st.finished) {
          st.finished = true;
          const rewardMult = difficultyRewardMult(callbacksRef.current.difficulty);
          const coins = Math.round((55 + st.level * 28 + st.lives * 5) * rewardMult);
          const finalScore =
            st.score + st.lives * 150 + st.gold * 2 + st.map.waves.length * 200;
          callbacksRef.current.onWin(coins, finalScore);
        }
        return;
      }

      if (st.phase === 'won' || st.phase === 'lost') return;

      const dt = rawDt * (st.phase === 'playing' ? st.speedMult : 1);
      st.simTime += dt;

      // Idle animations on towers even during ready phase
      for (const t of st.towers) {
        t.animPhase += rawDt * (st.phase === 'playing' ? st.speedMult : 1);
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 6);
      }

      if (st.phase !== 'playing') return;

      // Skill cooldowns
      if (st.meteorCd > 0) st.meteorCd = Math.max(0, st.meteorCd - dt);
      if (st.blizzardCd > 0) st.blizzardCd = Math.max(0, st.blizzardCd - dt);
      if (st.blizzardActiveTimer > 0) {
        st.blizzardActiveTimer = Math.max(0, st.blizzardActiveTimer - dt);
        for (const f of st.snowFlakes) {
          f.x += f.vx * rawDt;
          f.y += f.vy * rawDt;
          if (f.x < -10) f.x = GAME_W + 10;
          if (f.y > ARENA_BOTTOM + 10) {
            f.y = ARENA_TOP - 5;
            f.x = Math.random() * GAME_W;
          }
        }
      }

      // Wave spawning
      st.waveClock += dt;
      for (let i = st.spawnQueue.length - 1; i >= 0; i--) {
        const item = st.spawnQueue[i];
        if (item.spawnAt <= st.waveClock) {
          spawnEnemy(st, item.enemy, item.pathIndex, item.waveIdx, 0);
          const tracker = st.waveTrackers.find((w) => w.waveIdx === item.waveIdx);
          if (tracker) tracker.spawnedCount++;
          st.spawnQueue.splice(i, 1);
        }
      }

      // Update Falling Meteors
      for (let i = st.meteors.length - 1; i >= 0; i--) {
        const m = st.meteors[i];
        m.progress += dt / m.duration;
        const cx = m.startX + (m.targetX - m.startX) * m.progress;
        const cy = m.startY + (m.targetY - m.startY) * m.progress;

        if (Math.random() < 0.75) {
          st.effects.burst(cx, cy, '#FB923C', 2, 55, 4, 40);
          st.effects.burst(cx, cy, trailSkin.primary, 1, 45, 2.8, 30);
        }

        if (m.progress >= 1) {
          // Impact!
          audio.playExplosion();
          st.effects.addShake(15);
          st.effects.burst(m.targetX, m.targetY, '#F97316', 26, 250, 5.5, 160);
          st.effects.burst(m.targetX, m.targetY, '#FEF08A', 14, 180, 3.8, 120);
          burstTrailColors(st, m.targetX, m.targetY, trailSkin, 10, 210, 3.5, 120);
          st.effects.ring(m.targetX, m.targetY, '#FB923C', 14);
          st.effects.ring(m.targetX, m.targetY, '#FEF08A', 4);
          st.effects.popup(m.targetX, m.targetY - 18, '☄️ METEOR!', '#FDE047', 1.15);

          for (const e of [...st.enemies]) {
            if (e.dead) continue;
            if (Math.hypot(e.x - m.targetX, e.y - m.targetY) <= METEOR_RADIUS + e.radius) {
              e.burningTimer = Math.max(e.burningTimer, 2.5);
              damageEnemy(st, e, m.damage, 0.6, null, false);
            }
          }

          st.burnZones.push({
            x: m.targetX,
            y: m.targetY,
            radius: METEOR_RADIUS * 0.85,
            dps: m.burnDps,
            life: 3.0,
            maxLife: 3.0,
            tickTimer: 0,
          });
          st.meteors.splice(i, 1);
        }
      }

      // Update Burning Ground Zones
      for (let i = st.burnZones.length - 1; i >= 0; i--) {
        const z = st.burnZones[i];
        z.life -= dt;
        z.tickTimer += dt;
        if (z.tickTimer >= 0.25) {
          z.tickTimer -= 0.25;
          for (const e of [...st.enemies]) {
            if (e.dead) continue;
            if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius * 0.5) {
              e.burningTimer = Math.max(e.burningTimer, 2.5);
              damageEnemy(st, e, z.dps * 0.25, 0.4, null, false);
            }
          }
          // Ember wisp
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * z.radius * 0.7;
          st.effects.burst(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, '#FB923C', 1, 40, 2.5, -60);
        }
        if (z.life <= 0) st.burnZones.splice(i, 1);
      }

      // Update Enemies
      for (let i = st.enemies.length - 1; i >= 0; i--) {
        const e = st.enemies[i];
        if (e.dead) {
          st.enemies.splice(i, 1);
          continue;
        }

        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - rawDt);
        if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
        if (e.burningTimer > 0) {
          e.burningTimer = Math.max(0, e.burningTimer - dt);
          damageEnemy(st, e, 16 * dt, 0.5, null, false);
          if (e.dead) {
            st.enemies.splice(i, 1);
            continue;
          }
        }
        if (e.slowTimer > 0) {
          e.slowTimer = Math.max(0, e.slowTimer - dt);
          if (e.slowTimer <= 0) e.slowFactor = 0;
        }

        // Boss Enrage at <= 35% HP: speed surge + crimson burst!
        const defCheck = ENEMIES[e.kind];
        if (defCheck.isBoss && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.35) {
          e.enraged = true;
          e.speed *= 1.32;
          e.hitFlash = 0.28;
          audio.playBossHorn();
          st.effects.addShake(9);
          st.effects.ring(e.x, e.y, '#EF4444', 24);
          st.effects.burst(e.x, e.y, '#F97316', 16, 190, 4.5, 120);
          st.effects.popup(e.x, e.y - e.radius - 18, '💢 BOSS ENRAGED!', '#FB7185', 1.15);
        }

        // Check if killed by freeze chill or burn
        if (e.hp <= 0) {
          damageEnemy(st, e, 1, 1, null, false);
          st.enemies.splice(i, 1);
          continue;
        }

        const speedFactor = e.freezeTimer > 0 ? 0 : Math.max(0.2, 1 - e.slowFactor);
        const moveDist = e.speed * speedFactor * dt;
        e.dist += moveDist;
        e.bobPhase += moveDist * 0.16;

        const path = st.paths[e.pathIndex] || st.paths[0];
        if (e.dist >= path.totalLen) {
          // Enemy leaked into Citadel!
          e.dead = true;
          const tracker = st.waveTrackers.find((w) => w.waveIdx === e.waveIdx);
          if (tracker) tracker.aliveCount = Math.max(0, tracker.aliveCount - 1);

          st.lives = Math.max(0, st.lives - e.livesCost);
          st.citadelFlash = 1.0;
          audio.playGateNegative();
          st.effects.addShake(11);
          st.effects.burst(e.x, e.y, '#EF4444', 16, 170, 4, 220);
          st.effects.popup(e.x, e.y - 18, `-${e.livesCost} ❤️`, '#FB7185', 1.1);
          st.enemies.splice(i, 1);

          if (st.lives <= 0 && !st.finished) {
            st.phase = 'lost';
            st.finished = true;
            audio.playLose();
            st.effects.addShake(16);
            callbacksRef.current.onLose('The Citadel gates were breached!');
            return;
          }
          continue;
        }

        const pos = samplePath(path, e.dist);
        e.x = pos.x;
        e.y = pos.y;
        e.angle = pos.angle;
        const dirX = Math.cos(pos.angle);
        if (Math.abs(dirX) > 0.15) {
          e.facingX = dirX >= 0 ? 1 : -1;
        }
        e.progress = path.totalLen > 0 ? e.dist / path.totalLen : 0;

        // Shaman periodic AoE heal
        const def = ENEMIES[e.kind];
        if (def.healsNearby && e.freezeTimer <= 0) {
          e.healTimer -= dt;
          if (e.healTimer <= 0) {
            e.healTimer = 3.4;
            const healRadius = 74;
            let healedAny = false;
            for (const ally of st.enemies) {
              if (ally.dead) continue;
              if (
                ally.hp < ally.maxHp &&
                Math.hypot(ally.x - e.x, ally.y - e.y) <= healRadius
              ) {
                const amt = ally.maxHp * 0.18;
                ally.hp = Math.min(ally.maxHp, ally.hp + amt);
                healedAny = true;
                st.effects.burst(ally.x, ally.y - 6, '#4ADE80', 4, 55, 2.5, -40);
              }
            }
            if (healedAny) {
              st.healPulses.push({
                x: e.x,
                y: e.y,
                radius: 8,
                maxRadius: healRadius,
                life: 0.45,
                maxLife: 0.45,
              });
            }
          }
        }
      }

      // Update Towers & Combat
      for (const tower of st.towers) {
        const tier = TOWERS[tower.kind].tiers[tower.tier];
        const effRange = tier.range * rangeMult;

        if (tower.kind === 'banner') {
          continue;
        }

        if (tower.kind === 'inferno') {
          // Continuous ramping laser beam
          let locked: EnemyInstance | null = null;
          if (tower.beamTargetId !== null) {
            const candidate = st.enemies.find((e) => e.id === tower.beamTargetId && !e.dead);
            if (
              candidate &&
              Math.hypot(candidate.x - tower.x, candidate.y - tower.y) <= effRange + 12
            ) {
              locked = candidate;
            }
          }
          if (!locked) {
            tower.beamLockTime = 0;
            locked = pickTarget(st, tower, effRange);
            tower.beamTargetId = locked ? locked.id : null;
          }

          if (locked) {
            tower.angle = Math.atan2(locked.y - tower.y, locked.x - tower.x);
            tower.beamLockTime = Math.min(4.0, tower.beamLockTime + dt);
            const rampMult = 1 + (tower.beamLockTime / 4.0) * 2.6; // 1.0x -> 3.6x
            const dps = tier.damage * tower.buffMult * rampMult;
            const pierce = tier.armorPierce ?? 0.75;
            locked.burningTimer = Math.max(locked.burningTimer, 0.35);
            damageEnemy(st, locked, dps * dt, pierce, tower.id, false);

            // Heat sparks at target
            if (Math.random() < 0.45) {
              const col =
                tower.beamLockTime > 2.4
                  ? '#FEF08A'
                  : Math.random() < 0.35
                  ? trailSkin.primary
                  : '#FB923C';
              st.effects.burst(locked.x, locked.y, col, 1, 75, 2.5, -30);
            }

            // Periodic sizzle SFX at high ramp
            tower.sizzleTimer -= dt;
            if (tower.sizzleTimer <= 0 && tower.beamLockTime > 1.2) {
              tower.sizzleTimer = 0.55;
              audio.playSizzle();
            }

            if (locked.dead) {
              tower.beamTargetId = null;
              tower.beamLockTime = 0;
            }
          } else {
            tower.beamLockTime = 0;
          }
          continue;
        }

        // Standard cooldown towers (archer, mortar, frost, tesla)
        if (tower.cooldown > 0) {
          tower.cooldown -= dt * tower.buffMult;
        }
        if (tower.cooldown > 0) continue;

        const target = pickTarget(st, tower, effRange);
        if (!target) continue;

        tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
        tower.cooldown = tier.fireRate > 0 ? 1 / tier.fireRate : 1;
        tower.recoil = 1;

        if (tower.kind === 'archer') {
          const isCrit = Math.random() < (tier.critChance ?? 0.15);
          const dmg = tier.damage * (isCrit ? 2.0 : 1.0);
          const dist = Math.hypot(target.x - tower.x, target.y - tower.y);
          st.projectiles.push({
            kind: 'arrow',
            towerId: tower.id,
            x: tower.x,
            y: tower.y,
            startX: tower.x,
            startY: tower.y,
            targetX: target.x,
            targetY: target.y,
            targetId: target.id,
            progress: 0,
            duration: Math.max(0.08, dist / 520),
            damage: dmg,
            armorPierce: tier.armorPierce ?? 0,
            splashRadius: 0,
            slowFactor: 0,
            slowDuration: 0,
            isCrit,
            arcHeight: 6,
            angle: tower.angle,
            smokeTimer: 0,
            trail: [{ x: tower.x, y: tower.y }],
          });
          audio.playShoot(isCrit ? 1.55 : 1.3);
        } else if (tower.kind === 'mortar') {
          // Lead target slightly along path
          const path = st.paths[target.pathIndex] || st.paths[0];
          const flightTime = 0.56;
          const speedFactor = target.freezeTimer > 0 ? 0 : Math.max(0.2, 1 - target.slowFactor);
          const predDist = Math.min(
            path.totalLen - 4,
            target.dist + target.speed * speedFactor * flightTime * 0.72
          );
          const predPos = samplePath(path, predDist);

          st.projectiles.push({
            kind: 'mortar',
            towerId: tower.id,
            x: tower.x,
            y: tower.y,
            startX: tower.x,
            startY: tower.y,
            targetX: predPos.x,
            targetY: predPos.y,
            targetId: null,
            progress: 0,
            duration: flightTime,
            damage: tier.damage,
            armorPierce: tier.armorPierce ?? 0.15,
            splashRadius: tier.splashRadius ?? 52,
            slowFactor: 0,
            slowDuration: 0,
            isCrit: false,
            arcHeight: 58,
            angle: tower.angle,
            smokeTimer: 0,
            trail: [{ x: tower.x, y: tower.y }],
          });
          audio.playShoot(0.55);
          st.effects.burst(
            tower.x + Math.cos(tower.angle) * 14,
            tower.y + Math.sin(tower.angle) * 14,
            '#CBD5E1',
            5,
            70,
            3.5,
            -30
          );
        } else if (tower.kind === 'frost') {
          const dist = Math.hypot(target.x - tower.x, target.y - tower.y);
          st.projectiles.push({
            kind: 'frost',
            towerId: tower.id,
            x: tower.x,
            y: tower.y,
            startX: tower.x,
            startY: tower.y,
            targetX: target.x,
            targetY: target.y,
            targetId: target.id,
            progress: 0,
            duration: Math.max(0.1, dist / 390),
            damage: tier.damage,
            armorPierce: tier.armorPierce ?? 0.2,
            splashRadius: tier.splashRadius ?? (tower.tier >= 1 ? 30 : 0),
            slowFactor: tier.slowFactor ?? 0.38,
            slowDuration: tier.slowDuration ?? 2.4,
            isCrit: false,
            arcHeight: 4,
            angle: tower.angle,
            smokeTimer: 0,
            trail: [{ x: tower.x, y: tower.y }],
          });
          audio.playShoot(1.85);
        } else if (tower.kind === 'tesla') {
          // Instant multi-jump chain lightning piercing armor!
          const maxJumps = tier.chainCount ?? 3;
          const pierce = tier.armorPierce ?? 1.0;
          const hitIds = new Set<number>();
          let currOrigin: Point = { x: tower.x, y: tower.y - 10 };
          let currTarget: EnemyInstance | null = target;

          for (let j = 0; j < maxJumps && currTarget; j++) {
            hitIds.add(currTarget.id);
            const jumpDmg = tier.damage * Math.pow(0.86, j);
            damageEnemy(st, currTarget, jumpDmg, pierce, tower.id, false);
            st.effects.burst(currTarget.x, currTarget.y, '#67E8F9', 4, 110, 2.5, 60);
            st.effects.burst(currTarget.x, currTarget.y, pickTrailColor(trailSkin, j), 2, 95, 2.2, 50);

            st.lightning.push({
              points: makeJaggedBolt(currOrigin, { x: currTarget.x, y: currTarget.y }),
              life: 0.22,
              maxLife: 0.22,
              color: j === 0 ? '#38BDF8' : '#A5F3FC',
            });

            currOrigin = { x: currTarget.x, y: currTarget.y };
            // Find next unhit enemy within 88px
            let nextEnemy: EnemyInstance | null = null;
            let bestDist = 88;
            for (const cand of st.enemies) {
              if (cand.dead || hitIds.has(cand.id)) continue;
              const d = Math.hypot(cand.x - currOrigin.x, cand.y - currOrigin.y);
              if (d < bestDist) {
                bestDist = d;
                nextEnemy = cand;
              }
            }
            currTarget = nextEnemy;
          }
          audio.playZap();
        }
      }

      // Update Projectiles
      for (let i = st.projectiles.length - 1; i >= 0; i--) {
        const p = st.projectiles[i];
        p.progress += dt / p.duration;

        // Track homing target for arrow & frost
        if (p.targetId !== null) {
          const tgt = st.enemies.find((e) => e.id === p.targetId && !e.dead);
          if (tgt) {
            p.targetX = tgt.x;
            p.targetY = tgt.y;
          }
        }

        const t = Math.min(1, p.progress);
        const nx = p.startX + (p.targetX - p.startX) * t;
        const ny =
          p.startY + (p.targetY - p.startY) * t - Math.sin(t * Math.PI) * p.arcHeight;
        p.angle = Math.atan2(ny - p.y, nx - p.x);
        p.x = nx;
        p.y = ny;

        // Record trail history for Universal Trail Skins
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > (p.kind === 'mortar' ? 8 : 6)) {
          p.trail.shift();
        }

        if (p.kind === 'mortar') {
          p.smokeTimer += dt;
          if (p.smokeTimer >= 0.04) {
            p.smokeTimer = 0;
            const sparkCol = pickTrailColor(trailSkin, Math.floor(st.realTime * 15) + i);
            st.effects.burst(p.x, p.y, sparkCol, 1, 30, 2.8, -20);
          }
        }

        if (p.progress >= 1) {
          if (p.kind === 'mortar') {
            audio.playExplosion();
            st.effects.addShake(4.2);
            st.effects.burst(p.targetX, p.targetY, '#F97316', 14, 170, 4.5, 180);
            st.effects.burst(p.targetX, p.targetY, '#FDE047', 7, 120, 3, 140);
            burstTrailColors(st, p.targetX, p.targetY, trailSkin, 6, 150, 3.2, 130);
            st.effects.ring(p.targetX, p.targetY, trailSkin.primary, 10);

            for (const e of [...st.enemies]) {
              if (e.dead) continue;
              const d = Math.hypot(e.x - p.targetX, e.y - p.targetY);
              if (d <= p.splashRadius + e.radius) {
                const falloff = d < p.splashRadius * 0.45 ? 1 : 0.78;
                damageEnemy(st, e, p.damage * falloff, p.armorPierce, p.towerId, false);
              }
            }
          } else if (p.kind === 'frost') {
            st.effects.burst(p.targetX, p.targetY, '#7DD3FC', 7, 100, 3, 90);
            st.effects.burst(p.targetX, p.targetY, trailSkin.primary, 3, 90, 2.4, 80);
            if (p.splashRadius > 0) {
              st.effects.ring(p.targetX, p.targetY, '#38BDF8', 6);
              for (const e of [...st.enemies]) {
                if (e.dead) continue;
                if (Math.hypot(e.x - p.targetX, e.y - p.targetY) <= p.splashRadius + e.radius) {
                  e.slowFactor = Math.max(e.slowFactor, p.slowFactor);
                  e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
                  damageEnemy(st, e, p.damage, p.armorPierce, p.towerId, false);
                }
              }
            } else {
              const tgt = st.enemies.find((e) => e.id === p.targetId && !e.dead);
              if (tgt) {
                tgt.slowFactor = Math.max(tgt.slowFactor, p.slowFactor);
                tgt.slowTimer = Math.max(tgt.slowTimer, p.slowDuration);
                damageEnemy(st, tgt, p.damage, p.armorPierce, p.towerId, false);
              }
            }
          } else {
            // Arrow direct hit
            const tgt = st.enemies.find((e) => e.id === p.targetId && !e.dead);
            if (tgt) {
              st.effects.burst(p.targetX, p.targetY, trailSkin.primary, 2, 75, 2, 90);
              damageEnemy(st, tgt, p.damage, p.armorPierce, p.towerId, p.isCrit);
            }
          }

          st.projectiles.splice(i, 1);
        }
      }

      // Update Lightning Bolts
      for (let i = st.lightning.length - 1; i >= 0; i--) {
        st.lightning[i].life -= rawDt;
        if (st.lightning[i].life <= 0) st.lightning.splice(i, 1);
      }

      // Update Heal Pulses
      for (let i = st.healPulses.length - 1; i >= 0; i--) {
        const hp = st.healPulses[i];
        hp.life -= dt;
        const pct = 1 - Math.max(0, hp.life / hp.maxLife);
        hp.radius = 8 + (hp.maxRadius - 8) * pct;
        if (hp.life <= 0) st.healPulses.splice(i, 1);
      }

      // Check Wave Clear Payouts (clearBonus + War Forge goldPerWave)
      for (const tracker of st.waveTrackers) {
        if (
          !tracker.cleared &&
          tracker.spawnedCount >= tracker.totalToSpawn &&
          tracker.aliveCount <= 0
        ) {
          tracker.cleared = true;
          const waveDef = st.map.waves[tracker.waveIdx];
          if (waveDef.clearBonus > 0) {
            st.gold += waveDef.clearBonus;
            st.score += waveDef.clearBonus * 5;
            st.effects.popup(
              GAME_W / 2,
              132,
              `WAVE ${tracker.waveIdx + 1} CLEAR +$${waveDef.clearBonus}`,
              '#4ADE80',
              0.92
            );
          }

          // War Forge passive gold per wave
          let anyBannerPaid = false;
          for (const t of st.towers) {
            if (t.kind !== 'banner') continue;
            const gpw = TOWERS.banner.tiers[t.tier].goldPerWave ?? 25;
            st.gold += gpw;
            st.effects.burst(t.x, t.y - 8, '#FACC15', 9, 110, 3, 180);
            st.effects.popup(t.x, t.y - 22, `+$${gpw}`, '#FDE047', 0.92);
            anyBannerPaid = true;
          }
          if (anyBannerPaid || waveDef.clearBonus > 0) {
            audio.playCoin();
          }
        }
      }

      // Check All-Clear Victory or Inter-Wave Countdown
      const isLastWave = st.currentWaveIdx >= st.map.waves.length - 1;
      const allSpawned = st.spawnQueue.length === 0;
      const allDead = st.enemies.length === 0;

      if (allSpawned && allDead) {
        if (isLastWave) {
          if (st.phase === 'playing') {
            st.phase = 'won';
            st.winDelayTimer = 0.65;
            audio.playWin();
            st.effects.confetti(GAME_W * 0.3, 240, 26);
            st.effects.confetti(GAME_W * 0.7, 240, 26);
            st.effects.popup(GAME_W / 2, 260, 'CITADEL DEFENDED!', '#FDE047', 1.25);
          }
        } else {
          if (st.betweenWaveTimer <= 0) {
            st.betweenWaveTimer = 6.0;
          } else {
            st.betweenWaveTimer -= dt;
            if (st.betweenWaveTimer <= 0) {
              startNextWave(st, 0);
            }
          }
        }
      }
    };

    // ========================================================================
    // CANVAS RENDERING (BTD6 ART ENGINE + UNIVERSAL SKINS + NUKE SPECTACLE)
    // ========================================================================

    const drawPadsAndRanges = (
      ctx: CanvasRenderingContext2D,
      st: GameState,
      perks: ResolvedTDLoadout
    ) => {
      const { unitSkin, goldTemple, rangeMult } = perks;
      const placingCost = st.placingTowerKind ? TOWERS[st.placingTowerKind].tiers[0].cost : 0;
      const canAffordPlacing = st.gold >= placingCost;

      // 1. Draw empty BTD6-style pads
      for (let i = 0; i < st.map.pads.length; i++) {
        const pad = st.map.pads[i];
        const occupied = st.towers.some((t) => t.padIndex === i);
        if (occupied) continue;

        const isSelected = st.selectedPadIndex === i;
        const isHovered =
          st.pointerInArena &&
          Math.hypot(st.pointerX - pad.x, st.pointerY - pad.y) <= PAD_HIT_RADIUS;

        drawBtdPad(
          ctx,
          pad.x,
          pad.y,
          isSelected,
          st.placingTowerKind !== null,
          st.placingTowerKind !== null ? canAffordPlacing : true,
          st.realTime
        );

        // Hover preview ghost & range circle in Place Mode
        if (st.placingTowerKind && isHovered) {
          const previewRange = TOWERS[st.placingTowerKind].tiers[0].range * rangeMult;
          ctx.save();
          ctx.fillStyle = canAffordPlacing
            ? 'rgba(74, 222, 128, 0.14)'
            : 'rgba(248, 113, 113, 0.14)';
          ctx.strokeStyle = canAffordPlacing
            ? 'rgba(74, 222, 128, 0.8)'
            : 'rgba(248, 113, 113, 0.8)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, previewRange, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.globalAlpha = 0.72;
          drawBtdTower(
            ctx,
            st.placingTowerKind,
            0,
            pad.x,
            pad.y,
            -Math.PI / 2,
            0,
            st.realTime,
            {
              skin: unitSkin,
              goldTemple,
              buffed: false,
              lockedHeat: 0,
            }
          );
          ctx.restore();
        }
      }

      // 2. Selected existing tower range circle & War Forge aura tethers
      if (st.selectedPadIndex !== null) {
        const selTower = st.towers.find((t) => t.padIndex === st.selectedPadIndex);
        if (selTower) {
          const tier = TOWERS[selTower.kind].tiers[selTower.tier];
          const effRange = tier.range * rangeMult;
          const isBanner = selTower.kind === 'banner';

          ctx.save();
          ctx.fillStyle =
            isBanner || goldTemple
              ? 'rgba(250, 204, 21, 0.15)'
              : 'rgba(56, 189, 248, 0.14)';
          ctx.strokeStyle =
            isBanner || goldTemple
              ? 'rgba(250, 204, 21, 0.88)'
              : 'rgba(125, 211, 252, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(selTower.x, selTower.y, effRange, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Rotating dashed outer accent
          ctx.translate(selTower.x, selTower.y);
          ctx.rotate(st.realTime * 0.4);
          ctx.setLineDash([8, 6]);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, effRange - 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // If War Forge, draw glowing golden tethers to buffed towers
          if (isBanner) {
            ctx.save();
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
            ctx.lineWidth = 2.2;
            ctx.setLineDash([5, 5]);
            for (const other of st.towers) {
              if (other.id === selTower.id || other.kind === 'banner') continue;
              if (Math.hypot(other.x - selTower.x, other.y - selTower.y) <= effRange) {
                ctx.beginPath();
                ctx.moveTo(selTower.x, selTower.y);
                ctx.lineTo(other.x, other.y);
                ctx.stroke();
              }
            }
            ctx.setLineDash([]);
            ctx.restore();
          }
        }
      }
    };

    const drawCombatEffects = (
      ctx: CanvasRenderingContext2D,
      st: GameState,
      perks: ResolvedTDLoadout
    ) => {
      const { unitSkin, trailSkin, goldTemple, rangeMult } = perks;

      // Burning ground zones (from Meteor)
      for (const z of st.burnZones) {
        const alpha = Math.min(1, z.life / 0.8) * 0.55;
        ctx.save();
        const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.radius);
        grad.addColorStop(0, `rgba(254, 240, 138, ${alpha})`);
        grad.addColorStop(0.45, `rgba(249, 115, 22, ${alpha * 0.85})`);
        grad.addColorStop(0.85, `rgba(124, 45, 18, ${alpha * 0.6})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Shaman heal pulses
      for (const hp of st.healPulses) {
        const alpha = Math.max(0, hp.life / hp.maxLife);
        ctx.save();
        ctx.strokeStyle = `rgba(74, 222, 128, ${alpha * 0.85})`;
        ctx.fillStyle = `rgba(74, 222, 128, ${alpha * 0.14})`;
        ctx.lineWidth = 3 * alpha + 1;
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, hp.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // War Forge subtle ambient pulse rings
      for (const t of st.towers) {
        if (t.kind !== 'banner') continue;
        const cycle = (st.realTime * 0.5 + t.animPhase * 0.1) % 1;
        const r = TOWERS.banner.tiers[t.tier].range * rangeMult * cycle;
        ctx.save();
        ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - cycle) * 0.3})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Live Elemental Synergy Energy Tethers!
      for (let i = 0; i < st.towers.length; i++) {
        for (let j = i + 1; j < st.towers.length; j++) {
          const a = st.towers[i];
          const b = st.towers[j];
          const syn = getSynergyBetween(a.kind, b.kind);
          if (syn && Math.hypot(a.x - b.x, a.y - b.y) <= SYNERGY_DIST) {
            ctx.save();
            ctx.strokeStyle = syn.color;
            ctx.globalAlpha = 0.55 + Math.sin(st.realTime * 7 + i) * 0.25;
            ctx.lineWidth = 2.6;
            ctx.setLineDash([7, 5]);
            ctx.lineDashOffset = -st.realTime * 28;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Draw BTD6 Towers
      for (const t of st.towers) {
        const isSel = st.selectedPadIndex === t.padIndex;
        if (isSel) {
          ctx.save();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(t.x, t.y, 22 + Math.sin(st.realTime * 7) * 1.6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        const lockedHeat =
          t.kind === 'inferno' && t.beamTargetId !== null
            ? Math.min(1, t.beamLockTime / 4.0)
            : 0;
        drawBtdTower(ctx, t.kind, t.tier, t.x, t.y, t.angle, t.recoil, t.animPhase, {
          skin: unitSkin,
          goldTemple,
          buffed: t.buffMult > 1.001,
          lockedHeat,
        });
      }

      // Draw BTD6 Enemies (sorted by y for crisp 2.5D overlap)
      const sortedEnemies = [...st.enemies].sort((a, b) => a.y - b.y);
      for (const e of sortedEnemies) {
        const def = ENEMIES[e.kind];
        const hpRatio = Math.max(0, Math.min(1, e.hp / e.maxHp));
        drawBtdEnemy(ctx, e.kind, e.x, e.y, e.radius, hpRatio, st.realTime, {
          frozen: e.freezeTimer > 0,
          slowed: e.slowTimer > 0 && e.freezeTimer <= 0,
          burning: e.burningTimer > 0,
          hitFlash: e.hitFlash > 0,
          facingX: e.facingX,
        });

        // Crisp overhead HP bar (when damaged or boss)
        if (hpRatio < 0.999 || def.isBoss) {
          const barW = def.isBoss ? 44 : Math.max(22, e.radius * 2.1);
          const barH = def.isBoss ? 6 : 4.5;
          const bx = e.x - barW / 2;
          const by = e.y - e.radius * 1.48 - 7;

          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          roundRectPath(ctx, bx - 1.2, by - 1.2, barW + 2.4, barH + 2.4, 2.8);
          ctx.fill();

          ctx.fillStyle =
            hpRatio > 0.5 ? '#4ADE80' : hpRatio > 0.25 ? '#FACC15' : '#F43F5E';
          if (hpRatio > 0) {
            roundRectPath(ctx, bx, by, Math.max(2, barW * hpRatio), barH, 2);
            ctx.fill();
          }

          if (e.armor > 0) {
            ctx.fillStyle = '#CBD5E1';
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(bx - 4.5, by + barH / 2, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Draw Inferno Ramping Laser Beams
      for (const t of st.towers) {
        if (t.kind !== 'inferno' || t.beamTargetId === null) continue;
        const tgt = st.enemies.find((e) => e.id === t.beamTargetId && !e.dead);
        if (!tgt) continue;

        const heat = Math.min(1, t.beamLockTime / 4.0);
        const startX = t.x;
        const startY = t.y - 6;
        const wobble = Math.sin(st.realTime * 42) * (1.2 + heat * 2);

        ctx.save();
        ctx.lineCap = 'round';
        // Outer molten glow
        ctx.strokeStyle =
          heat > 0.65
            ? 'rgba(254, 240, 138, 0.55)'
            : 'rgba(249, 115, 22, 0.48)';
        ctx.lineWidth = 7 + heat * 11 + wobble * 0.4;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(tgt.x, tgt.y);
        ctx.stroke();

        // Mid flame beam
        ctx.strokeStyle = heat > 0.55 ? '#FACC15' : '#FB923C';
        ctx.lineWidth = 3.5 + heat * 5.5;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(tgt.x, tgt.y);
        ctx.stroke();

        // White-hot inner core
        ctx.strokeStyle = heat > 0.3 ? '#FFFFFF' : '#FEF08A';
        ctx.lineWidth = 1.5 + heat * 2.8;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(tgt.x, tgt.y);
        ctx.stroke();

        // Target flare
        const flareR = 7 + heat * 9 + Math.sin(st.realTime * 30) * 2;
        const fGrad = ctx.createRadialGradient(tgt.x, tgt.y, 1, tgt.x, tgt.y, flareR);
        fGrad.addColorStop(0, '#FFFFFF');
        fGrad.addColorStop(0.45, heat > 0.5 ? '#FEF08A' : '#FB923C');
        fGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(tgt.x, tgt.y, flareR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Tesla Chain Lightning Bolts
      for (const bolt of st.lightning) {
        const alpha = Math.max(0, bolt.life / bolt.maxLife);
        if (bolt.points.length < 2) continue;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.strokeStyle = bolt.color;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(bolt.points[0].x, bolt.points[0].y);
        for (let i = 1; i < bolt.points.length; i++) {
          ctx.lineTo(bolt.points[i].x, bolt.points[i].y);
        }
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // Draw Projectiles + Universal Trail Skin Ribbons & Glints!
      for (let pi = 0; pi < st.projectiles.length; pi++) {
        const p = st.projectiles[pi];

        // Ribbon trail rendered in equipped trailSkin colors
        if (p.trail.length >= 2) {
          ctx.save();
          ctx.lineCap = 'round';
          for (let ti = 1; ti < p.trail.length; ti++) {
            const frac = ti / (p.trail.length - 1);
            const col = pickTrailColor(trailSkin, ti + pi);
            ctx.globalAlpha = frac * (p.kind === 'mortar' ? 0.72 : 0.62);
            ctx.strokeStyle = col;
            ctx.lineWidth =
              p.kind === 'mortar'
                ? 2.2 + frac * 4.2
                : p.isCrit
                ? 2.2 + frac * 3.4
                : 1.4 + frac * 2.4;
            ctx.beginPath();
            ctx.moveTo(p.trail[ti - 1].x, p.trail[ti - 1].y);
            ctx.lineTo(p.trail[ti].x, p.trail[ti].y);
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.save();
        if (p.kind === 'mortar') {
          // Ground shadow directly beneath parabolic path
          const t = Math.min(1, p.progress);
          const gx = p.startX + (p.targetX - p.startX) * t;
          const gy = p.startY + (p.targetY - p.startY) * t;
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath();
          ctx.ellipse(gx, gy + 4, 6.5, 3.8, 0, 0, Math.PI * 2);
          ctx.fill();

          // Cannonball
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Glowing fuse spark tinted with trailSkin.primary
          ctx.fillStyle = trailSkin.primary;
          ctx.beginPath();
          ctx.arc(p.x - 2, p.y - 4, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF9C3';
          ctx.beginPath();
          ctx.arc(p.x - 2, p.y - 4, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'frost') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = '#BAE6FD';
          ctx.strokeStyle = '#0284C7';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(7.5, 0);
          ctx.lineTo(0, -4);
          ctx.lineTo(-6.5, 0);
          ctx.lineTo(0, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Trail prism glint
          ctx.fillStyle = trailSkin.primary;
          ctx.beginPath();
          ctx.arc(-1, 0, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Arrow with equipped trail glint
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);

          // Fletching feathers in trailSkin.primary
          ctx.strokeStyle = trailSkin.primary;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-7, 0);
          ctx.lineTo(-10, -3);
          ctx.moveTo(-7, 0);
          ctx.lineTo(-10, 3);
          ctx.stroke();

          ctx.strokeStyle = p.isCrit ? '#FDE047' : '#FEF3C7';
          ctx.lineWidth = p.isCrit ? 2.6 : 2;
          ctx.beginPath();
          ctx.moveTo(-7, 0);
          ctx.lineTo(6, 0);
          ctx.stroke();

          ctx.fillStyle = p.isCrit ? '#FACC15' : trailSkin.primary;
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(4, -3);
          ctx.lineTo(4, 3);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw Falling Meteors
      for (const m of st.meteors) {
        const t = Math.min(1, m.progress);
        const mx = m.startX + (m.targetX - m.startX) * t;
        const my = m.startY + (m.targetY - m.startY) * t;

        ctx.save();
        // Expanding ground danger circle
        ctx.strokeStyle = `rgba(249, 115, 22, ${0.4 + t * 0.6})`;
        ctx.fillStyle = `rgba(239, 68, 68, ${0.08 + t * 0.16})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(m.targetX, m.targetY, METEOR_RADIUS * (0.4 + 0.6 * t), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Fireball tail
        const tailGrad = ctx.createLinearGradient(mx, my, mx + 36, my - 72);
        tailGrad.addColorStop(0, '#FEF08A');
        tailGrad.addColorStop(0.4, '#F97316');
        tailGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = 18;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + 34, my - 68);
        ctx.stroke();

        // Blazing meteor rock
        ctx.fillStyle = '#7C2D12';
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(mx, my, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw Tactical Nuke Expanding Radioactive Shockwave Rings & Mushroom Cloud!
      for (const nr of st.nukeRings) {
        if (nr.delay > 0) continue;
        const alpha = Math.max(0, nr.life / nr.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = nr.color;
        ctx.lineWidth = Math.max(2, nr.lineWidth * alpha);
        ctx.beginPath();
        ctx.arc(nr.x, nr.y, nr.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (st.nukeCloudTimer > 0) {
        const lifeFrac = st.nukeCloudTimer / 1.65; // 1 -> 0
        const grow = 1 - lifeFrac;
        const alpha = Math.min(1, lifeFrac * 1.45);
        const cx = st.nukeCenterX;
        const cy = st.nukeCenterY;
        const capY = cy - 22 - grow * 54;
        const capRx = 34 + grow * 62;
        const capRy = 22 + grow * 34;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Radioactive ground blast halo
        const baseGlow = ctx.createRadialGradient(cx, cy + 28, 8, cx, cy + 28, 70 + grow * 85);
        baseGlow.addColorStop(0, 'rgba(190, 242, 100, 0.72)');
        baseGlow.addColorStop(0.5, 'rgba(249, 115, 22, 0.35)');
        baseGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = baseGlow;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 28, 70 + grow * 85, 34 + grow * 36, 0, 0, Math.PI * 2);
        ctx.fill();

        // Mushroom stem
        const stemGrad = ctx.createLinearGradient(cx - 24, cy + 28, cx + 24, capY);
        stemGrad.addColorStop(0, '#EA580C');
        stemGrad.addColorStop(0.5, '#FACC15');
        stemGrad.addColorStop(1, '#FEF08A');
        ctx.fillStyle = stemGrad;
        ctx.beginPath();
        ctx.moveTo(cx - 22 - grow * 10, cy + 28);
        ctx.quadraticCurveTo(cx - 10, (cy + capY) * 0.5, cx - 16 - grow * 8, capY + 8);
        ctx.lineTo(cx + 16 + grow * 8, capY + 8);
        ctx.quadraticCurveTo(cx + 10, (cy + capY) * 0.5, cx + 22 + grow * 10, cy + 28);
        ctx.closePath();
        ctx.fill();

        // Stem mid-collar ring
        ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)';
        ctx.lineWidth = 5 * alpha;
        ctx.beginPath();
        ctx.ellipse(cx, (cy + capY) * 0.5 + 8, 22 + grow * 24, 7 + grow * 5, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Billowing glowing mushroom cap
        const capGrad = ctx.createRadialGradient(cx, capY - 8, 6, cx, capY, capRx);
        capGrad.addColorStop(0, '#FFFFFF');
        capGrad.addColorStop(0.32, '#FEF08A');
        capGrad.addColorStop(0.65, '#FB923C');
        capGrad.addColorStop(1, '#DC2626');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.ellipse(cx, capY, capRx, capRy, 0, 0, Math.PI * 2);
        ctx.fill();

        // Radioactive lime crown highlight
        ctx.strokeStyle = 'rgba(190, 242, 100, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, capY, capRx * 0.72, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();

        ctx.restore();
      }

      // Blizzard snowstorm overlay
      if (st.blizzardActiveTimer > 0) {
        const alpha = Math.min(1, st.blizzardActiveTimer / 0.7);
        ctx.save();
        ctx.fillStyle = `rgba(186, 230, 253, ${0.14 * alpha})`;
        ctx.fillRect(0, ARENA_TOP, GAME_W, ARENA_BOTTOM - ARENA_TOP);

        ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * alpha})`;
        for (const f of st.snowFlakes) {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Meteor Armed Reticle
      if (st.meteorArmed && st.pointerInArena) {
        const pulse = 1 + Math.sin(st.realTime * 10) * 0.05;
        ctx.save();
        ctx.translate(st.pointerX, st.pointerY);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.2)';
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, METEOR_RADIUS * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Crosshair
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(14, 0);
        ctx.moveTo(0, -14);
        ctx.lineTo(0, 14);
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawArenaOverlays = (ctx: CanvasRenderingContext2D, st: GameState) => {
      // 0. Blinding White-Orange Tactical Nuke Screen Flash
      if (st.nukeFlash > 0) {
        ctx.save();
        const f = st.nukeFlash;
        const flashGrad = ctx.createRadialGradient(
          st.nukeCenterX,
          st.nukeCenterY,
          20,
          st.nukeCenterX,
          st.nukeCenterY,
          420
        );
        flashGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, f * 1.15)})`);
        flashGrad.addColorStop(0.5, `rgba(254, 240, 138, ${f * 0.85})`);
        flashGrad.addColorStop(1, `rgba(249, 115, 22, ${f * 0.72})`);
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, ARENA_TOP, GAME_W, ARENA_BOTTOM - ARENA_TOP);
        ctx.restore();
      }

      // 1. Active Boss HP Banner(s) (top of arena — supports Twin Boss waves!)
      const activeBosses = st.enemies
        .filter((e) => !e.dead && ENEMIES[e.kind].isBoss)
        .sort((a, b) => b.progress - a.progress)
        .slice(0, 2);

      for (let bi = 0; bi < activeBosses.length; bi++) {
        const activeBoss = activeBosses[bi];
        const bDef = ENEMIES[activeBoss.kind];
        const ratio = Math.max(0, Math.min(1, activeBoss.hp / activeBoss.maxHp));
        const bx = 22;
        const by = ARENA_TOP + 6 + bi * 28;
        const bw = GAME_W - 44;
        const bh = 24;

        ctx.save();
        drawGlossyPill(ctx, bx, by, bw, bh, 9, '#450A0A', '#1E0808', '#FACC15');
        const fillW = Math.max(0, (bw - 8) * ratio);
        if (fillW > 2) {
          const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
          grad.addColorStop(0, '#DC2626');
          grad.addColorStop(0.5, '#EF4444');
          grad.addColorStop(1, '#F97316');
          ctx.fillStyle = grad;
          roundRectPath(ctx, bx + 4, by + 3.5, fillW, bh - 7, 6);
          ctx.fill();
        }
        drawOutlinedText(
          ctx,
          `👑 ${bDef.name.toUpperCase()}  ${Math.ceil(activeBoss.hp)}/${activeBoss.maxHp}`,
          GAME_W / 2,
          by + bh / 2 + 0.5,
          11.5,
          '#FEF9C3',
          '#0F172A',
          3.2
        );
        ctx.restore();
      }

      // 2. Dramatic Boss Approaching Banner
      if (st.bossBannerTimer > 0) {
        const alpha = Math.min(1, st.bossBannerTimer * 1.5);
        const pulse = 1 + Math.sin(st.realTime * 14) * 0.04;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(GAME_W / 2, 134);
        ctx.scale(pulse, pulse);
        drawGlossyPill(ctx, -172, -22, 344, 44, 14, '#DC2626', '#7F1D1D', '#FDE047');
        drawOutlinedText(ctx, st.bossBannerText, 0, 1, 16, '#FEF08A', '#0F172A', 4);
        ctx.restore();
      } else if (st.waveBannerTimer > 0 && activeBosses.length === 0) {
        const alpha = Math.min(1, st.waveBannerTimer * 1.4);
        ctx.save();
        ctx.globalAlpha = alpha;
        drawGlossyPill(ctx, 74, ARENA_TOP + 10, GAME_W - 148, 28, 11, '#1E293B', '#0F172A', '#38BDF8');
        drawOutlinedText(ctx, st.waveBannerText, GAME_W / 2, ARENA_TOP + 24.5, 12.5, '#F8FAFC', '#0F172A', 3.5);
        ctx.restore();
      }

      // 3. Meteor Armed Prompt
      if (st.meteorArmed) {
        drawGlossyPill(ctx, 48, ARENA_TOP + 10, GAME_W - 96, 30, 12, '#EA580C', '#9A3412', '#FDE047');
        drawOutlinedText(ctx, '☄️ TAP MAP TO DROP METEOR!', GAME_W / 2, ARENA_TOP + 25, 13, '#FEF9C3', '#0F172A', 3.5);
      }

      // 4. Ready Phase "PREPARE DEFENSES" bar + Start Wave 1 pill
      if (st.phase === 'ready') {
        drawGlossyPill(ctx, 10, 57, 266, 28, 10, '#1E293B', '#0F172A', 'rgba(250,204,21,0.75)');
        drawOutlinedText(
          ctx,
          `⚔️ ${st.map.name.toUpperCase()} • BUILD!`,
          143,
          71.5,
          11.2,
          '#FEF08A',
          '#0F172A',
          3
        );

        const pulse = 1 + Math.sin(st.realTime * 6) * 0.03;
        ctx.save();
        ctx.translate(
          READY_START_BTN.x + READY_START_BTN.w / 2,
          READY_START_BTN.y + READY_START_BTN.h / 2
        );
        ctx.scale(pulse, pulse);
        drawGlossyPill(
          ctx,
          -READY_START_BTN.w / 2,
          -READY_START_BTN.h / 2,
          READY_START_BTN.w,
          READY_START_BTN.h,
          10,
          '#22C55E',
          '#15803D',
          '#FEF08A'
        );
        drawOutlinedText(ctx, 'START WAVE 1 ▶', 0, 0.5, 11.5, '#FFFFFF', '#052E16', 3.2);
        ctx.restore();
      }
    };

    const drawTopBar = (ctx: CanvasRenderingContext2D, st: GameState) => {
      // Dark slate top tactical bar
      const barGrad = ctx.createLinearGradient(0, 0, 0, TOP_BAR_H);
      barGrad.addColorStop(0, '#0F172A');
      barGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = barGrad;
      ctx.fillRect(0, 0, GAME_W, TOP_BAR_H);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(0, TOP_BAR_H, GAME_W, 2);

      // 1. Gold Pill
      drawGlossyPill(ctx, 6, 8, 82, 36, 10, '#334155', '#1E293B', 'rgba(250,204,21,0.55)');
      drawOutlinedText(ctx, `🪙$${st.gold}`, 47, 26.5, 13.5, '#FDE047', '#0F172A', 3.5);

      // 2. Lives Pill
      const lowLives = st.lives <= 5;
      drawGlossyPill(
        ctx,
        93,
        8,
        66,
        36,
        10,
        lowLives ? '#7F1D1D' : '#334155',
        lowLives ? '#450A0A' : '#1E293B',
        lowLives ? '#FB7185' : 'rgba(248,113,113,0.55)'
      );
      drawOutlinedText(ctx, `❤️${st.lives}`, 126, 26.5, 13.5, '#FCA5A5', '#0F172A', 3.5);

      // 3. Wave Progress Pill
      const displayWave = Math.max(1, st.currentWaveIdx + 1);
      drawGlossyPill(ctx, 164, 8, 87, 36, 10, '#334155', '#1E293B', 'rgba(56,189,248,0.5)');
      drawOutlinedText(
        ctx,
        `W ${displayWave}/${st.map.waves.length}`,
        207.5,
        26.5,
        13.5,
        '#E0F2FE',
        '#0F172A',
        3.5
      );

      // 4. 1x / 2x Speed Button
      const isFast = st.speedMult === 2;
      drawGlossyPill(
        ctx,
        SPEED_BTN_RECT.x,
        SPEED_BTN_RECT.y,
        SPEED_BTN_RECT.w,
        SPEED_BTN_RECT.h,
        10,
        isFast ? '#F59E0B' : '#3B82F6',
        isFast ? '#B45309' : '#1D4ED8',
        isFast ? '#FEF08A' : 'rgba(191,219,254,0.65)'
      );
      drawOutlinedText(
        ctx,
        isFast ? '2×⚡' : '1×',
        SPEED_BTN_RECT.x + SPEED_BTN_RECT.w / 2,
        SPEED_BTN_RECT.y + SPEED_BTN_RECT.h / 2 + 0.5,
        13.5,
        '#FFFFFF',
        '#0F172A',
        3.5
      );

      // 5. Start / Early-Wave NEXT +$ Button
      const waveInfo = getEarlyWaveInfo(st);
      const pulseGlow = waveInfo.available && Math.sin(st.realTime * 7) > 0;
      drawGlossyPill(
        ctx,
        WAVE_BTN_RECT.x,
        WAVE_BTN_RECT.y,
        WAVE_BTN_RECT.w,
        WAVE_BTN_RECT.h,
        10,
        waveInfo.available ? (pulseGlow ? '#22C55E' : '#16A34A') : '#334155',
        waveInfo.available ? '#15803D' : '#1E293B',
        waveInfo.available ? '#FEF08A' : 'rgba(148,163,184,0.3)'
      );
      drawOutlinedText(
        ctx,
        waveInfo.label,
        WAVE_BTN_RECT.x + WAVE_BTN_RECT.w / 2,
        WAVE_BTN_RECT.y + WAVE_BTN_RECT.h / 2 + 0.5,
        12,
        waveInfo.available ? '#FFFFFF' : '#94A3B8',
        '#0F172A',
        3
      );
    };

    const drawBottomDock = (
      ctx: CanvasRenderingContext2D,
      st: GameState,
      perks: ResolvedTDLoadout
    ) => {
      const { unitSkin, goldTemple, rangeMult, skillCdMult, nukesLeft } = perks;

      // Dock chassis
      const dockGrad = ctx.createLinearGradient(0, DOCK_TOP, 0, GAME_H);
      dockGrad.addColorStop(0, '#1E293B');
      dockGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = dockGrad;
      ctx.fillRect(0, DOCK_TOP, GAME_W, GAME_H - DOCK_TOP);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
      ctx.fillRect(0, DOCK_TOP, GAME_W, 2);

      // Check if an existing tower is selected -> Mode B: Inspector
      const selectedTower =
        st.selectedPadIndex !== null
          ? st.towers.find((t) => t.padIndex === st.selectedPadIndex) ?? null
          : null;

      if (selectedTower) {
        const def = TOWERS[selectedTower.kind];
        const tier = def.tiers[selectedTower.tier];
        const isMax = selectedTower.tier >= 2;
        const nextTier = !isMax ? def.tiers[(selectedTower.tier + 1) as 1 | 2] : null;
        const canAffordUpgrade = nextTier ? st.gold >= nextTier.cost : false;
        const refund = Math.round(selectedTower.totalSpent * 0.7);
        const effRange = Math.round(tier.range * rangeMult);

        // Inspector Header Card
        drawGlossyPill(
          ctx,
          8,
          582,
          GAME_W - 16,
          70,
          12,
          '#273449',
          '#162032',
          goldTemple ? 'rgba(250,204,21,0.65)' : 'rgba(148,163,184,0.45)'
        );

        // Mini BTD6 turret portrait box
        ctx.fillStyle = 'rgba(15,23,42,0.75)';
        roundRectPath(ctx, 16, 591, 52, 52, 10);
        ctx.fill();
        ctx.strokeStyle = goldTemple ? '#FACC15' : def.color;
        ctx.lineWidth = 2;
        ctx.stroke();

        drawBtdTowerIcon(ctx, selectedTower.kind, 42, 616, 1.05, unitSkin, goldTemple);

        // Tier pips inside portrait box
        const pipCount = selectedTower.tier + 1;
        for (let p = 0; p < pipCount; p++) {
          const px = 42 + (p - (pipCount - 1) / 2) * 8;
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(px, 637, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Name + Level + Buff badge
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = '900 15px "Fredoka", "Nunito", sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(def.name.toUpperCase(), 78, 603);

        // Level chip
        const lvText = isMax ? 'LV.3 MAX ★' : `LV.${selectedTower.tier + 1}`;
        const lvX = 248;
        drawGlossyPill(
          ctx,
          lvX,
          591,
          76,
          22,
          7,
          isMax ? '#EAB308' : '#3B82F6',
          isMax ? '#A16207' : '#1D4ED8',
          '#FEF9C3'
        );
        drawOutlinedText(ctx, lvText, lvX + 38, 602.5, 11, '#FFFFFF', '#0F172A', 2.8);

        // Kills badge
        drawGlossyPill(ctx, 330, 591, 74, 22, 7, '#334155', '#1E293B', 'rgba(248,113,113,0.45)');
        drawOutlinedText(ctx, `☠ ${selectedTower.kills}`, 367, 602.5, 11, '#FCA5A5', '#0F172A', 2.5);

        // Stats row
        let stat1 = `DMG ${tier.damage}`;
        const stat2 = goldTemple ? `RNG ${effRange}👑` : `RNG ${effRange}`;
        let stat3 = '';
        if (selectedTower.kind === 'archer') {
          stat3 = `CRIT ${Math.round((tier.critChance ?? 0.15) * 100)}%`;
        } else if (selectedTower.kind === 'mortar') {
          stat3 = `SPLASH ${tier.splashRadius ?? 52}`;
        } else if (selectedTower.kind === 'frost') {
          stat3 = `SLOW ${Math.round((tier.slowFactor ?? 0.38) * 100)}%`;
        } else if (selectedTower.kind === 'tesla') {
          stat3 = `CHAIN ×${tier.chainCount ?? 3}`;
        } else if (selectedTower.kind === 'inferno') {
          stat1 = `DPS ${tier.damage}→${Math.round(tier.damage * 3.6)}`;
          stat3 = 'RAMP 3.6×';
        } else if (selectedTower.kind === 'banner') {
          stat1 = `AURA +${Math.round((tier.buffAura ?? 0.22) * 100)}%`;
          stat3 = `+$${tier.goldPerWave ?? 25}/W`;
        }

        ctx.font = '800 12px "Fredoka", "Nunito", sans-serif';
        ctx.fillStyle = '#93C5FD';
        ctx.fillText(stat1, 78, 625);
        ctx.fillStyle = goldTemple ? '#FDE047' : '#A7F3D0';
        ctx.fillText(stat2, 180, 625);
        ctx.fillStyle = '#FDE047';
        ctx.fillText(stat3, 264, 625);

        if (selectedTower.buffMult > 1.001) {
          ctx.fillStyle = '#FACC15';
          ctx.font = '800 10.5px "Fredoka", "Nunito", sans-serif';
          ctx.fillText(
            `⚡ FORGE BUFF +${Math.round((selectedTower.buffMult - 1) * 100)}% SPD`,
            78,
            642,
            326
          );
        } else {
          ctx.fillStyle = '#94A3B8';
          ctx.font = '700 10.5px "Fredoka", "Nunito", sans-serif';
          ctx.fillText(def.description, 78, 642, 326);
        }
        ctx.restore();

        // Button 1: UPGRADE
        drawGlossyPill(
          ctx,
          INSP_UPGRADE_RECT.x,
          INSP_UPGRADE_RECT.y,
          INSP_UPGRADE_RECT.w,
          INSP_UPGRADE_RECT.h,
          12,
          isMax ? '#CA8A04' : canAffordUpgrade ? '#22C55E' : '#334155',
          isMax ? '#854D0E' : canAffordUpgrade ? '#15803D' : '#1E293B',
          isMax ? '#FEF08A' : canAffordUpgrade ? '#BBF7D0' : 'rgba(148,163,184,0.35)'
        );
        if (isMax) {
          drawOutlinedText(
            ctx,
            'MAXED ★',
            INSP_UPGRADE_RECT.x + INSP_UPGRADE_RECT.w / 2,
            INSP_UPGRADE_RECT.y + 34,
            15,
            '#FEF08A',
            '#0F172A',
            3.5
          );
        } else if (nextTier) {
          drawOutlinedText(
            ctx,
            '⬆ UPGRADE',
            INSP_UPGRADE_RECT.x + INSP_UPGRADE_RECT.w / 2,
            INSP_UPGRADE_RECT.y + 23,
            13.5,
            canAffordUpgrade ? '#FFFFFF' : '#94A3B8',
            '#0F172A',
            3.2
          );
          drawOutlinedText(
            ctx,
            `$${nextTier.cost}`,
            INSP_UPGRADE_RECT.x + INSP_UPGRADE_RECT.w / 2,
            INSP_UPGRADE_RECT.y + 46,
            15,
            canAffordUpgrade ? '#FEF08A' : '#FB7185',
            '#0F172A',
            3.2
          );
        }

        // Button 2: TARGET MODE
        const isBanner = selectedTower.kind === 'banner';
        drawGlossyPill(
          ctx,
          INSP_TARGET_RECT.x,
          INSP_TARGET_RECT.y,
          INSP_TARGET_RECT.w,
          INSP_TARGET_RECT.h,
          12,
          isBanner ? '#334155' : '#3B82F6',
          isBanner ? '#1E293B' : '#1D4ED8',
          isBanner ? 'rgba(148,163,184,0.3)' : '#BFDBFE'
        );
        drawOutlinedText(
          ctx,
          isBanner ? '🛡️ AURA' : '🎯 TARGET',
          INSP_TARGET_RECT.x + INSP_TARGET_RECT.w / 2,
          INSP_TARGET_RECT.y + 23,
          12,
          isBanner ? '#94A3B8' : '#E0F2FE',
          '#0F172A',
          3
        );
        drawOutlinedText(
          ctx,
          isBanner ? 'PASSIVE' : selectedTower.targetMode.toUpperCase(),
          INSP_TARGET_RECT.x + INSP_TARGET_RECT.w / 2,
          INSP_TARGET_RECT.y + 46,
          14.5,
          isBanner ? '#FDE047' : '#FFFFFF',
          '#0F172A',
          3.2
        );

        // Button 3: SELL
        drawGlossyPill(
          ctx,
          INSP_SELL_RECT.x,
          INSP_SELL_RECT.y,
          INSP_SELL_RECT.w,
          INSP_SELL_RECT.h,
          12,
          '#EF4444',
          '#B91C1C',
          '#FECACA'
        );
        drawOutlinedText(
          ctx,
          '💰 SELL',
          INSP_SELL_RECT.x + INSP_SELL_RECT.w / 2,
          INSP_SELL_RECT.y + 23,
          12.5,
          '#FFFFFF',
          '#0F172A',
          3
        );
        drawOutlinedText(
          ctx,
          `+$${refund}`,
          INSP_SELL_RECT.x + INSP_SELL_RECT.w / 2,
          INSP_SELL_RECT.y + 46,
          14,
          '#FEF08A',
          '#0F172A',
          3.2
        );

        // Button 4: CLOSE
        drawGlossyPill(
          ctx,
          INSP_CLOSE_RECT.x,
          INSP_CLOSE_RECT.y,
          INSP_CLOSE_RECT.w,
          INSP_CLOSE_RECT.h,
          12,
          '#475569',
          '#334155',
          'rgba(226,232,240,0.45)'
        );
        drawOutlinedText(
          ctx,
          '✕',
          INSP_CLOSE_RECT.x + INSP_CLOSE_RECT.w / 2,
          INSP_CLOSE_RECT.y + 34,
          20,
          '#FFFFFF',
          '#0F172A',
          3.5
        );
        return;
      }

      // Mode A: Build & Commander Skills Dock
      const emptyPadSelected = st.selectedPadIndex !== null;

      // Top Row: 6 Glossy BTD6 Tower Cards
      for (let i = 0; i < TOWER_ORDER.length; i++) {
        const kind = TOWER_ORDER[i];
        const def = TOWERS[kind];
        const cost = def.tiers[0].cost;
        const affordable = st.gold >= cost;
        const isPlacing = st.placingTowerKind === kind;
        const rect = getTowerCardRect(i);

        ctx.save();
        if (!affordable) ctx.globalAlpha = 0.56;

        const borderColor = isPlacing
          ? '#FEF08A'
          : emptyPadSelected && affordable
          ? '#4ADE80'
          : goldTemple && affordable
          ? 'rgba(250, 204, 21, 0.65)'
          : affordable
          ? 'rgba(226, 232, 240, 0.5)'
          : 'rgba(148, 163, 184, 0.25)';

        drawGlossyPill(
          ctx,
          rect.x,
          rect.y,
          rect.w,
          rect.h,
          10,
          isPlacing ? def.color : '#2B3A52',
          isPlacing ? '#1E293B' : '#162032',
          borderColor
        );

        // Glowing outline when selected
        if (isPlacing) {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.6;
          roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10);
          ctx.stroke();
        }

        // Hotkey corner number
        ctx.font = '800 9.5px "Fredoka", "Nunito", sans-serif';
        ctx.fillStyle = 'rgba(226,232,240,0.68)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(i + 1), rect.x + 5, rect.y + 4);

        // Mini BTD6 Tower Icon
        drawBtdTowerIcon(
          ctx,
          kind,
          rect.x + rect.w / 2,
          rect.y + 24,
          0.76,
          unitSkin,
          goldTemple
        );

        // Short name
        drawOutlinedText(
          ctx,
          def.shortName,
          rect.x + rect.w / 2,
          rect.y + 45.5,
          10,
          '#FFFFFF',
          '#0F172A',
          2.6
        );

        // Cost
        drawOutlinedText(
          ctx,
          `$${cost}`,
          rect.x + rect.w / 2,
          rect.y + 59.5,
          11.2,
          affordable ? '#FDE047' : '#FCA5A5',
          '#0F172A',
          2.8
        );

        ctx.restore();
      }

      // Middle helper status strip (y = 651..665)
      if (emptyPadSelected) {
        drawOutlinedText(
          ctx,
          '▲ TAP A TOWER TO BUILD ON SELECTED PAD ▲',
          GAME_W / 2,
          658.5,
          10,
          '#FDE047',
          '#0F172A',
          2.8
        );
      } else if (st.placingTowerKind) {
        const def = TOWERS[st.placingTowerKind];
        drawOutlinedText(
          ctx,
          `TAP PAD TO BUILD ${def.shortName.toUpperCase()} • [ESC] CANCEL`,
          GAME_W / 2,
          658.5,
          10,
          '#4ADE80',
          '#0F172A',
          2.8
        );
      } else {
        drawOutlinedText(
          ctx,
          'COMMANDER SKILLS  •  [M] METEOR  [B] BLIZZARD  [N] NUKE',
          GAME_W / 2,
          658.5,
          9.4,
          '#94A3B8',
          '#0F172A',
          2.4
        );
      }

      // Bottom Row (y = 666..730): 3 Glossy Commander Skill Buttons
      // 1. METEOR (x: 10..140)
      const effMeteorCd = METEOR_COOLDOWN * skillCdMult;
      const meteorReady = st.meteorCd <= 0;
      drawGlossyPill(
        ctx,
        METEOR_BTN_RECT.x,
        METEOR_BTN_RECT.y,
        METEOR_BTN_RECT.w,
        METEOR_BTN_RECT.h,
        12,
        st.meteorArmed ? '#F59E0B' : meteorReady ? '#EA580C' : '#334155',
        st.meteorArmed ? '#B45309' : meteorReady ? '#9A3412' : '#1E293B',
        st.meteorArmed ? '#FEF08A' : meteorReady ? '#FDBA74' : 'rgba(148,163,184,0.3)'
      );
      if (!meteorReady) {
        const pct = Math.max(0, Math.min(1, 1 - st.meteorCd / effMeteorCd));
        ctx.fillStyle = 'rgba(249, 115, 22, 0.3)';
        roundRectPath(
          ctx,
          METEOR_BTN_RECT.x + 2,
          METEOR_BTN_RECT.y + 2,
          Math.max(4, (METEOR_BTN_RECT.w - 4) * pct),
          METEOR_BTN_RECT.h - 4,
          10
        );
        ctx.fill();
      }
      drawOutlinedText(
        ctx,
        st.meteorArmed
          ? '☄️ TAP MAP!'
          : meteorReady
          ? '☄️ METEOR'
          : `☄️ ${Math.ceil(st.meteorCd)}s`,
        METEOR_BTN_RECT.x + METEOR_BTN_RECT.w / 2,
        METEOR_BTN_RECT.y + 24,
        13.5,
        meteorReady ? '#FFFFFF' : '#CBD5E1',
        '#0F172A',
        3.2
      );
      drawOutlinedText(
        ctx,
        st.meteorArmed ? '72px BLAST [ESC]' : 'AoE + BURN [M]',
        METEOR_BTN_RECT.x + METEOR_BTN_RECT.w / 2,
        METEOR_BTN_RECT.y + 46,
        9.6,
        meteorReady ? '#FEF08A' : '#94A3B8',
        '#0F172A',
        2.4
      );

      // 2. BLIZZARD (x: 146..276)
      const effBlizzardCd = BLIZZARD_COOLDOWN * skillCdMult;
      const blizzardReady = st.blizzardCd <= 0;
      drawGlossyPill(
        ctx,
        BLIZZARD_BTN_RECT.x,
        BLIZZARD_BTN_RECT.y,
        BLIZZARD_BTN_RECT.w,
        BLIZZARD_BTN_RECT.h,
        12,
        blizzardReady ? '#0284C7' : '#334155',
        blizzardReady ? '#0369A1' : '#1E293B',
        blizzardReady ? '#BAE6FD' : 'rgba(148,163,184,0.3)'
      );
      if (!blizzardReady) {
        const pct = Math.max(0, Math.min(1, 1 - st.blizzardCd / effBlizzardCd));
        ctx.fillStyle = 'rgba(56, 189, 248, 0.3)';
        roundRectPath(
          ctx,
          BLIZZARD_BTN_RECT.x + 2,
          BLIZZARD_BTN_RECT.y + 2,
          Math.max(4, (BLIZZARD_BTN_RECT.w - 4) * pct),
          BLIZZARD_BTN_RECT.h - 4,
          10
        );
        ctx.fill();
      }
      drawOutlinedText(
        ctx,
        blizzardReady ? '❄️ BLIZZARD' : `❄️ ${Math.ceil(st.blizzardCd)}s`,
        BLIZZARD_BTN_RECT.x + BLIZZARD_BTN_RECT.w / 2,
        BLIZZARD_BTN_RECT.y + 24,
        13.5,
        blizzardReady ? '#FFFFFF' : '#CBD5E1',
        '#0F172A',
        3.2
      );
      drawOutlinedText(
        ctx,
        'FREEZE ALL [B]',
        BLIZZARD_BTN_RECT.x + BLIZZARD_BTN_RECT.w / 2,
        BLIZZARD_BTN_RECT.y + 46,
        9.6,
        blizzardReady ? '#E0F2FE' : '#94A3B8',
        '#0F172A',
        2.4
      );

      // 3. TACTICAL NUKE CONSUMABLE (x: 282..410)
      const hasNukes = nukesLeft > 0;
      const nukeHot = hasNukes && st.phase === 'playing';
      const nukePulse = nukeHot ? 0.5 + 0.5 * Math.sin(st.realTime * 6.5) : 0;

      ctx.save();
      if (nukeHot) {
        // Subtle glowing lime/amber radioactive outer aura
        ctx.strokeStyle = `rgba(163, 230, 53, ${0.42 + nukePulse * 0.45})`;
        ctx.lineWidth = 3.5;
        roundRectPath(
          ctx,
          NUKE_BTN_RECT.x - 1.5,
          NUKE_BTN_RECT.y - 1.5,
          NUKE_BTN_RECT.w + 3,
          NUKE_BTN_RECT.h + 3,
          13
        );
        ctx.stroke();
      }

      drawGlossyPill(
        ctx,
        NUKE_BTN_RECT.x,
        NUKE_BTN_RECT.y,
        NUKE_BTN_RECT.w,
        NUKE_BTN_RECT.h,
        12,
        nukeHot
          ? nukePulse > 0.5
            ? '#84CC16'
            : '#CA8A04'
          : hasNukes
          ? '#65A30D'
          : '#334155',
        nukeHot ? '#3F6212' : hasNukes ? '#365314' : '#1E293B',
        nukeHot ? '#FEF08A' : hasNukes ? '#BEF264' : 'rgba(148,163,184,0.28)'
      );

      if (!hasNukes) {
        ctx.globalAlpha = 0.72;
      }
      drawOutlinedText(
        ctx,
        `☢️ NUKE ×${nukesLeft}`,
        NUKE_BTN_RECT.x + NUKE_BTN_RECT.w / 2,
        NUKE_BTN_RECT.y + 24,
        13.2,
        hasNukes ? '#FEF9C3' : '#94A3B8',
        '#0F172A',
        3.2
      );
      drawOutlinedText(
        ctx,
        !hasNukes
          ? 'BUY IN SHOP'
          : st.phase === 'playing'
          ? 'OBLITERATE [N]'
          : 'ARMED [N]',
        NUKE_BTN_RECT.x + NUKE_BTN_RECT.w / 2,
        NUKE_BTN_RECT.y + 46,
        9.4,
        nukeHot ? '#D9F99D' : hasNukes ? '#FEF08A' : '#64748B',
        '#0F172A',
        2.4
      );
      ctx.restore();
    };

    const pushHudIfNeeded = (st: GameState, now: number) => {
      if (now - st.lastHudPush < 110) return;
      const clearedWaves = st.waveTrackers.filter((w) => w.cleared).length;
      const progress = st.map.waves.length > 0 ? clearedWaves / st.map.waves.length : 0;
      const key = `${st.phase}|${st.currentWaveIdx}|${clearedWaves}|${st.score}|${st.lives}`;
      if (key === st.lastHudKey) return;

      st.lastHudPush = now;
      st.lastHudKey = key;

      const hud: GameHudState = {
        phase: st.phase,
        level: st.level,
        maxLevel: TD_MAPS.length,
        score: st.score,
        coinsEarned: 0,
        headline: st.map.name,
        progress,
      };
      callbacksRef.current.onHudChange(hud);
    };

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const st = stateRef.current;
      if (!pausedRef.current) {
        updateSim(st, rawDt);
        pushHudIfNeeded(st, now);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = setupHiDpiCanvas(canvas, GAME_W, GAME_H);
        if (ctx) {
          const perks = getPerks();
          ctx.clearRect(0, 0, GAME_W, GAME_H);

          // Clipped Arena Pass (with screen shake!)
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, ARENA_TOP, GAME_W, ARENA_BOTTOM - ARENA_TOP);
          ctx.clip();
          st.effects.applyShake(ctx);

          drawBtdTerrain(ctx, st.map, st.realTime, st.citadelFlash, perks.unitSkin);
          drawPadsAndRanges(ctx, st, perks);
          drawCombatEffects(ctx, st, perks);
          st.effects.draw(ctx);

          ctx.restore();

          // Crisp UI layers (unshaken)
          drawArenaOverlays(ctx, st);
          drawTopBar(ctx, st);
          drawBottomDock(ctx, st, perks);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // ==========================================================================
  // POINTER HANDLERS (Mouse & Touch)
  // ==========================================================================

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pausedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    audio.unlock();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer errors
    }

    const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
    const st = stateRef.current;
    st.pointerX = pt.x;
    st.pointerY = pt.y;
    st.pointerInArena = pt.y >= ARENA_TOP && pt.y <= ARENA_BOTTOM;

    if (st.phase === 'won' || st.phase === 'lost') return;

    // 1. Top Tactical Bar clicks
    if (pt.y <= TOP_BAR_H) {
      if (hitRect(pt.x, pt.y, SPEED_BTN_RECT)) {
        st.speedMult = st.speedMult === 1 ? 2 : 1;
        audio.playPop(true);
        return;
      }
      if (hitRect(pt.x, pt.y, WAVE_BTN_RECT)) {
        const info = getEarlyWaveInfo(st);
        if (info.available) {
          startNextWave(st, info.bonus);
        }
        return;
      }
      return;
    }

    // 2. Bottom Tactical Dock clicks
    if (pt.y >= DOCK_TOP) {
      const selectedTower =
        st.selectedPadIndex !== null
          ? st.towers.find((t) => t.padIndex === st.selectedPadIndex) ?? null
          : null;

      if (selectedTower) {
        if (hitRect(pt.x, pt.y, INSP_UPGRADE_RECT)) {
          upgradeSelectedTower(st);
          return;
        }
        if (hitRect(pt.x, pt.y, INSP_TARGET_RECT)) {
          cycleTargetMode(st);
          return;
        }
        if (hitRect(pt.x, pt.y, INSP_SELL_RECT)) {
          sellSelectedTower(st);
          return;
        }
        if (hitRect(pt.x, pt.y, INSP_CLOSE_RECT)) {
          st.selectedPadIndex = null;
          audio.playPop(false);
          return;
        }
        return;
      }

      // Mode A: Check 6 tower cards
      for (let i = 0; i < TOWER_ORDER.length; i++) {
        if (hitRect(pt.x, pt.y, getTowerCardRect(i))) {
          const kind = TOWER_ORDER[i];
          st.meteorArmed = false;

          if (
            st.selectedPadIndex !== null &&
            !st.towers.some((t) => t.padIndex === st.selectedPadIndex)
          ) {
            // Pad was selected first -> build immediately!
            if (buildTowerOnPad(st, st.selectedPadIndex, kind)) {
              st.selectedPadIndex = null;
            }
          } else {
            // Toggle Place Mode
            st.placingTowerKind = st.placingTowerKind === kind ? null : kind;
            audio.playPop(true);
          }
          return;
        }
      }

      // Commander Skills (Meteor, Blizzard, Tactical Nuke)
      if (hitRect(pt.x, pt.y, METEOR_BTN_RECT)) {
        if (st.meteorCd <= 0) {
          st.meteorArmed = !st.meteorArmed;
          if (st.meteorArmed) {
            st.selectedPadIndex = null;
            st.placingTowerKind = null;
          }
          audio.playPop(true);
        } else {
          audio.playGateNegative();
          st.effects.popup(GAME_W / 2, 540, `METEOR ${Math.ceil(st.meteorCd)}s`, '#FB923C', 0.85);
        }
        return;
      }

      if (hitRect(pt.x, pt.y, BLIZZARD_BTN_RECT)) {
        if (st.blizzardCd <= 0) {
          castBlizzard(st);
        } else {
          audio.playGateNegative();
          st.effects.popup(GAME_W / 2, 540, `BLIZZARD ${Math.ceil(st.blizzardCd)}s`, '#7DD3FC', 0.85);
        }
        return;
      }

      if (hitRect(pt.x, pt.y, NUKE_BTN_RECT)) {
        launchTacticalNuke(st);
        return;
      }
      return;
    }

    // 3. Playfield Arena clicks (y = 54..574)
    if (st.meteorArmed) {
      launchMeteor(st, pt.x, pt.y);
      return;
    }

    if (st.phase === 'ready' && hitRect(pt.x, pt.y, READY_START_BTN)) {
      startNextWave(st, 0);
      return;
    }

    // Check Build Pads (nearest within PAD_HIT_RADIUS)
    let hitPadIdx = -1;
    let bestPadDist = PAD_HIT_RADIUS;
    for (let i = 0; i < st.map.pads.length; i++) {
      const pad = st.map.pads[i];
      const d = Math.hypot(pt.x - pad.x, pt.y - pad.y);
      if (d <= bestPadDist) {
        bestPadDist = d;
        hitPadIdx = i;
      }
    }

    if (hitPadIdx !== -1) {
      const existing = st.towers.find((t) => t.padIndex === hitPadIdx);
      if (existing) {
        // Select existing tower -> Inspector
        st.selectedPadIndex = hitPadIdx;
        st.placingTowerKind = null;
        audio.playPop(true);
      } else {
        // Empty pad tapped
        if (st.placingTowerKind !== null) {
          if (buildTowerOnPad(st, hitPadIdx, st.placingTowerKind)) {
            st.placingTowerKind = null;
            st.selectedPadIndex = null;
          }
        } else {
          st.selectedPadIndex = st.selectedPadIndex === hitPadIdx ? null : hitPadIdx;
          audio.playPop(true);
        }
      }
      return;
    }

    // Clicked empty arena terrain -> deselect
    st.selectedPadIndex = null;
    st.placingTowerKind = null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
    const st = stateRef.current;
    st.pointerX = pt.x;
    st.pointerY = pt.y;
    st.pointerInArena = pt.y >= ARENA_TOP && pt.y <= ARENA_BOTTOM;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const handlePointerLeave = () => {
    stateRef.current.pointerInArena = false;
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'pointer' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
    />
  );
}
