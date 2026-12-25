import React, { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../engine/audio';
import { getTrailSkin, getUnitSkin } from '../engine/shop';
import {
  difficultyMultiplier,
  difficultyRewardMult,
  GameComponentProps,
  GamePhase,
} from '../engine/types';
import {
  ALTAR_DEFS,
  ALTAR_MAX_LEVEL,
  ALTAR_UPGRADE_COSTS,
  BARRACKS_BRANCHES,
  BARRACKS_MAX_LEVEL,
  BARRACKS_MAX_SOLDIERS,
  BARRACKS_UPGRADE_COSTS,
  BIOMES,
  BOSS_TITLES,
  CHAPTERS,
  generateEndlessWave,
  getBiomeForChapter,
  getChapterById,
  getEndlessStatScale,
  getSpecsForBranch,
  HERO_DEFS,
  HERO_ORDER,
  MINE_INCOME_PER_TICK,
  MINE_MAX_LEVEL,
  MINE_TICK_INTERVAL,
  MINE_UPGRADE_COSTS,
  REBEL_STATS,
  ROYAL_DECREE_MAP,
  rollRoyalDecrees,
  STRONGHOLD_HERO_SLOTS,
  STRONGHOLD_LEVEL_HP_BONUS,
  STRONGHOLD_MAX_LEVEL,
  STRONGHOLD_UPGRADE_COSTS,
  TOWER_BRANCHES,
  TOWER_LEVEL_DMG_MULT,
  TOWER_LEVEL_RANGE_BONUS,
  TOWER_MAX_LEVEL,
  TOWER_SPECS,
  TOWER_UPGRADE_COSTS,
} from './kingshot/ksData';
import type {
  AllyUnit,
  AltarKind,
  BarracksBranch,
  BossHudInfo,
  BossRebelKind,
  Chapter3DDef,
  ChoiceModalState,
  ChoiceOption3D,
  CoinArc3D,
  FloatingPop3D,
  FloatingPopKind,
  GovernorRuntime,
  GroundCoin3D,
  HeroId,
  HeroUnit,
  HudSnapshot,
  Ks3DSnapshot,
  Meteor3D,
  PlotRuntime,
  Projectile3D,
  ProjectileKind,
  RebelKind,
  RebelUnit,
  RoyalDecreeId,
  Shockwave3D,
  ShockwaveKind,
  StrongholdRuntime,
  TowerBranch,
  TowerSpec,
  WaveGroup3D,
  WorldPos3D,
} from './kingshot/ks3dTypes';
import {
  PLAYABLE_MAX_X,
  PLAYABLE_MAX_Z,
  PLAYABLE_MIN_X,
  PLAYABLE_MIN_Z,
} from './kingshot/ks3dTypes';
import {
  JoystickOverlayState,
  KsHud,
  ProjectedPlotTag,
  ProjectedPop,
  ProjectedShout,
  ProjectedUnitBar,
} from './kingshot/ksHud';
import { Kingshot3DScene } from './kingshot/ksScene3d';

const MAX_CHAPTERS = CHAPTERS.length;

interface SpawnQueueItem {
  routeIdx: number;
  kind: RebelKind;
  delay: number;
}

interface SimProjectile extends Projectile3D {
  dmg: number;
  splashRadius: number;
  slowDuration: number;
  burnDps: number;
  burnDuration: number;
  targetRebelId?: number;
  targetAllyId?: number;
  targetHeroId?: number;
  hitsGovernor?: boolean;
  hitsStronghold?: boolean;
  armorPierce: number;
  isCrit: boolean;
  speed: number;
  impacted: boolean;
}

interface SimMeteor extends Meteor3D {
  startX: number;
  startY: number;
  startZ: number;
  dmg: number;
  slowDuration: number;
  burnDuration: number;
  detonated: boolean;
}

interface SimPlot extends PlotRuntime {
  mineTimer: number;
  slowedTimer: number;
  altarAutoCd: number;
}

interface SimRebel extends RebelUnit {
  dmg: number;
  gold: number;
  scoreValue: number;
  burnDps: number;
  range: number;
  atkCooldown: number;
  ranged: boolean;
  antiBuilding: boolean;
  burnOnHit: boolean;
  bossSkill?: 'captain' | 'alchemist' | 'annihilator' | 'cesares';
}

interface SimState {
  phase: GamePhase;
  chapter: Chapter3DDef;
  elapsed: number;
  score: number;
  gold: number;
  kills: number;

  // Waves & Endless Mode
  endlessMode: boolean;
  endlessWave: number;
  waveIdx: number;
  inWave: boolean;
  betweenWaveTimer: number;
  spawnQueue: SpawnQueueItem[];
  nightFactor: number;

  // Camera & Feel
  cameraShake: number;
  cameraZoom: number;
  gameSpeed: 1 | 1.5 | 2;

  // Stronghold
  stronghold: StrongholdRuntime;
  sovereignAuraUnlocked: boolean;

  // Governor
  governor: GovernorRuntime;
  govBowCd: number;
  rapidFireUnlocked: boolean;
  rapidFireCd: number;
  rapidFireMaxCd: number;
  secondWindUnlocked: boolean;
  secondWindCd: number;
  stompUnlocked: boolean;
  stompCd: number;
  stompMaxCd: number;
  altarCd: number;
  altarMaxCd: number;
  aegisCd: number;
  aegisMaxCd: number;
  emoteCd: number;
  emoteMaxCd: number;

  // Construction & Modals
  pourAcc: number;
  modalDismissCd: number;
  selectedPlotId: string | null;
  pendingInstantBuildPlotId: string | null;
  modal: ChoiceModalState | null;
  modalQueue: ChoiceModalState[];
  activeDecrees: Partial<Record<RoyalDecreeId, number>>;

  // Banner
  bannerText: string;
  bannerTimer: number;

  // Entities
  nextId: number;
  plots: SimPlot[];
  heroes: HeroUnit[];
  allies: AllyUnit[];
  rebels: SimRebel[];
  projectiles: SimProjectile[];
  groundCoins: GroundCoin3D[];
  coinArcs: CoinArc3D[];
  meteors: SimMeteor[];
  shockwaves: Shockwave3D[];
  floatingPops: FloatingPop3D[];

  // Controls
  keys: Set<string>;
  joyActive: boolean;
  joyPointerId: number | null;
  joyOriginX: number;
  joyOriginY: number;
  joyCurX: number;
  joyCurY: number;
  joyStartTime: number;
  joyMoved: boolean;

  // Sync timers
  hudAcc: number;
  uiAcc: number;
  webglLost: boolean;
}

interface DecreeTotals {
  towerDmgPct: number;
  govDmgPct: number;
  fireDotDps: number;
  slowPct: number;
  goldDropPct: number;
  extraVolleyArrows: number;
  barracksSpawnRatePct: number;
  splashRadiusPct: number;
  heroDmgPct: number;
  heroHpPct: number;
  skillCdReductionPct: number;
  meteorDmgPct: number;
  secondWindHealPct: number;
  mineIncomePct: number;
}

interface UiFrameState {
  hud: HudSnapshot;
  plotTags: ProjectedPlotTag[];
  unitBars: ProjectedUnitBar[];
  pops: ProjectedPop[];
  shout: ProjectedShout | null;
  joystick: JoystickOverlayState;
  strongholdShieldActive: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function distXZ(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

function yawTo(dx: number, dz: number): number {
  return Math.atan2(dx, dz);
}

function computeDecreeTotals(
  stacks: Partial<Record<RoyalDecreeId, number>>
): DecreeTotals {
  const t: DecreeTotals = {
    towerDmgPct: 0,
    govDmgPct: 0,
    fireDotDps: 0,
    slowPct: 0,
    goldDropPct: 0,
    extraVolleyArrows: 0,
    barracksSpawnRatePct: 0,
    splashRadiusPct: 0,
    heroDmgPct: 0,
    heroHpPct: 0,
    skillCdReductionPct: 0,
    meteorDmgPct: 0,
    secondWindHealPct: 0,
    mineIncomePct: 0,
  };
  for (const [id, count] of Object.entries(stacks) as Array<[RoyalDecreeId, number]>) {
    if (!count) continue;
    const def = ROYAL_DECREE_MAP[id];
    if (!def) continue;
    const e = def.effect;
    if (e.towerDmgPct) t.towerDmgPct += e.towerDmgPct * count;
    if (e.govDmgPct) t.govDmgPct += e.govDmgPct * count;
    if (e.fireDotDps) t.fireDotDps += e.fireDotDps * count;
    if (e.slowPct) t.slowPct += e.slowPct * count;
    if (e.goldDropPct) t.goldDropPct += e.goldDropPct * count;
    if (e.extraVolleyArrows) t.extraVolleyArrows += e.extraVolleyArrows * count;
    if (e.barracksSpawnRatePct) t.barracksSpawnRatePct += e.barracksSpawnRatePct * count;
    if (e.splashRadiusPct) t.splashRadiusPct += e.splashRadiusPct * count;
    if (e.heroDmgPct) t.heroDmgPct += e.heroDmgPct * count;
    if (e.heroHpPct) t.heroHpPct += e.heroHpPct * count;
    if (e.skillCdReductionPct) t.skillCdReductionPct += e.skillCdReductionPct * count;
    if (e.meteorDmgPct) t.meteorDmgPct += e.meteorDmgPct * count;
    if (e.secondWindHealPct) t.secondWindHealPct += e.secondWindHealPct * count;
    if (e.mineIncomePct) t.mineIncomePct += e.mineIncomePct * count;
  }
  return t;
}

function getPlotMaxLevel(category: PlotRuntime['category']): number {
  if (category === 'tower') return TOWER_MAX_LEVEL;
  if (category === 'barracks') return BARRACKS_MAX_LEVEL;
  if (category === 'mine') return MINE_MAX_LEVEL;
  return ALTAR_MAX_LEVEL;
}

function getPlotUpgradeCost(category: PlotRuntime['category'], level: number): number {
  if (category === 'tower') return TOWER_UPGRADE_COSTS[level] ?? 0;
  if (category === 'barracks') return BARRACKS_UPGRADE_COSTS[level] ?? 0;
  if (category === 'mine') return MINE_UPGRADE_COSTS[level] ?? 0;
  return ALTAR_UPGRADE_COSTS[level] ?? 0;
}

function createInitialPlots(chapter: Chapter3DDef): SimPlot[] {
  return chapter.plots.map((tpl, idx) => {
    const maxLevel = getPlotMaxLevel(tpl.category);
    const nextCost = getPlotUpgradeCost(tpl.category, 0);
    // Compute sensible default rally point pulled slightly toward nearest route
    let rallyX = tpl.x + (tpl.rallyOffset?.x ?? 0);
    let rallyZ = tpl.z + (tpl.rallyOffset?.z ?? -1.9);
    if (!tpl.rallyOffset && chapter.routes.length > 0) {
      let bestDist = Infinity;
      let bestPt = { x: tpl.x, z: tpl.z - 1.8 };
      for (const route of chapter.routes) {
        for (const wp of route) {
          const d = distXZ(tpl.x, tpl.z, wp.x, wp.z);
          if (d < bestDist) {
            bestDist = d;
            bestPt = { x: wp.x, z: wp.z };
          }
        }
      }
      if (bestDist > 0.1 && bestDist < 8) {
        const pull = Math.min(2.4, bestDist * 0.65);
        rallyX = tpl.x + ((bestPt.x - tpl.x) / bestDist) * pull;
        rallyZ = tpl.z + ((bestPt.z - tpl.z) / bestDist) * pull;
      }
    }
    return {
      id: tpl.id,
      category: tpl.category,
      x: tpl.x,
      y: tpl.y ?? 0,
      z: tpl.z,
      level: 0,
      maxLevel,
      towerBranch: 'none',
      towerSpec: 'none',
      barracksBranch: 'none',
      altarKind: tpl.altarKind,
      invested: 0,
      nextCost,
      pourProgress: 0,
      isGovernorStanding: false,
      isSelected: false,
      turretYaw: Math.PI,
      recoil: 0,
      atkCd: 0,
      spawnCd: 0.5,
      pulsePhase: idx * 0.9,
      rallyX: clamp(rallyX, PLAYABLE_MIN_X, PLAYABLE_MAX_X),
      rallyZ: clamp(rallyZ, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z),
      label: tpl.label,
      mineTimer: MINE_TICK_INTERVAL * 0.6,
      slowedTimer: 0,
      altarAutoCd: 3.5,
    };
  });
}

function buildTowerBranchModal(plotId: string, cost: number): ChoiceModalState {
  const order: Array<Exclude<TowerBranch, 'none'>> = [
    'arrow',
    'cannon',
    'tesla',
    'frost_obelisk',
  ];
  return {
    kind: 'tower_branch',
    plotId,
    title: 'CONSTRUCT DEFENSE TOWER',
    subtitle: 'Pick one of 4 medieval-arcane tower families',
    options: order.map((branch) => {
      const def = TOWER_BRANCHES[branch];
      return {
        id: branch,
        title: def.name,
        subtitle: def.desc,
        badge: def.role,
        icon: def.icon,
        accent: def.accent,
        cost,
      };
    }),
  };
}

function buildTowerSpecModal(plot: SimPlot): ChoiceModalState {
  const specs = getSpecsForBranch(plot.towerBranch);
  return {
    kind: 'tower_spec',
    plotId: plot.id,
    title: 'LV.4 TOWER SPECIALIZATION',
    subtitle: 'Evolve your tower for devastating late-wave power',
    options: specs.map((s) => ({
      id: s.spec,
      title: s.name,
      subtitle: s.desc,
      badge: 'LV.4 SPEC',
      icon: s.icon,
      accent: s.accent,
    })),
  };
}

function buildBarracksBranchModal(plotId: string, cost: number): ChoiceModalState {
  const order: Array<Exclude<BarracksBranch, 'none'>> = ['infantry', 'cavalry'];
  return {
    kind: 'barracks_branch',
    plotId,
    title: 'ESTABLISH GARRISON',
    subtitle: 'Choose defenders to hold lanes & intercept raiders',
    options: order.map((branch) => {
      const def = BARRACKS_BRANCHES[branch];
      return {
        id: branch,
        title: def.name,
        subtitle: def.desc,
        badge: def.role,
        icon: def.icon,
        accent: def.accent,
        cost,
      };
    }),
  };
}

function buildAltarKindModal(plotId: string, cost: number): ChoiceModalState {
  const order: AltarKind[] = ['flame', 'frost', 'healing'];
  return {
    kind: 'altar_kind',
    plotId,
    title: 'CONSECRATE ANCIENT ALTAR',
    subtitle: 'Channel celestial strikes or sanctuary restoration',
    options: order.map((kind) => {
      const def = ALTAR_DEFS[kind];
      return {
        id: kind,
        title: def.name,
        subtitle: def.desc,
        badge: kind.toUpperCase(),
        icon: def.icon,
        accent: def.accent,
        cost,
      };
    }),
  };
}

function buildHeroRecruitModal(recruited: HeroId[]): ChoiceModalState {
  const available = HERO_ORDER.filter((id) => !recruited.includes(id)).slice(0, 4);
  return {
    kind: 'hero_recruit',
    title: 'RECRUIT KINGSHOT CHAMPION',
    subtitle: 'Stronghold upgrade unlocked a Hero command slot!',
    options: available.map((id) => {
      const def = HERO_DEFS[id];
      return {
        id,
        title: `${def.name} — ${def.title}`,
        subtitle: def.desc,
        badge: def.role,
        icon: def.icon,
        accent: def.accent,
      };
    }),
  };
}

function buildStrongholdSkillModal(): ChoiceModalState {
  const options: ChoiceOption3D[] = [
    {
      id: 'multi_shot',
      title: 'TRIPLE MULTI-SHOT',
      subtitle: 'Upgrades [SPACE] into rapid 3-arrow fan volleys for 5.5s!',
      badge: 'OFFENSE',
      icon: '🏹',
      accent: '#FACC15',
    },
    {
      id: 'second_wind',
      title: 'SECOND WIND',
      subtitle: 'Auto-heals Governor 50% HP at low health & +180 Base Max HP!',
      badge: 'SURVIVAL',
      icon: '💚',
      accent: '#10B981',
    },
  ];
  return {
    kind: 'stronghold_skill',
    title: 'STRONGHOLD LV.3 ROYAL BOON',
    subtitle: 'Choose your Governor mastery upgrade',
    options,
  };
}

function buildRoyalDecreeModal(
  activeStacks: Partial<Record<RoyalDecreeId, number>>,
  waveClearedLabel: string
): ChoiceModalState | null {
  const cards = rollRoyalDecrees(activeStacks, 3);
  if (cards.length === 0) return null;
  return {
    kind: 'royal_decree',
    title: 'DAWN ROYAL DECREE',
    subtitle: `${waveClearedLabel} — Choose 1 permanent blessing`,
    options: cards.map((c) => {
      const stacks = activeStacks[c.id] ?? 0;
      return {
        id: c.id,
        title: stacks > 0 ? `${c.name} (Lv.${stacks + 1})` : c.name,
        subtitle: c.desc,
        badge: c.rarity.toUpperCase(),
        icon: c.icon,
        accent: c.accent,
        rarity: c.rarity,
      };
    }),
  };
}

function resolveGovernorSpawn(chapter: Chapter3DDef): { x: number; y: number; z: number } {
  const sh = chapter.stronghold;
  const raw = chapter.governorSpawn;
  const y = raw.y ?? 0;
  if (distXZ(raw.x, raw.z, sh.x, sh.z) < 4.3) {
    return {
      x: clamp(sh.x, PLAYABLE_MIN_X, PLAYABLE_MAX_X),
      y,
      z: clamp(sh.z - 4.5, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z),
    };
  }
  return {
    x: clamp(raw.x, PLAYABLE_MIN_X, PLAYABLE_MAX_X),
    y,
    z: clamp(raw.z, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z),
  };
}

function createInitialSimState(
  chapter: Chapter3DDef,
  loadout?: GameComponentProps['loadout']
): SimState {
  const upgrades = loadout?.upgrades ?? {};
  const goldLv = upgrades['ks-gold'] ?? 0;
  const masonryLv = upgrades['ks-masonry'] ?? 0;
  const heroCustom = loadout?.heroCustom;

  const baseMaxHp = chapter.baseHp + masonryLv * 120;
  const govMaxHp = 210 + (heroCustom?.hpBonus ?? 0) + masonryLv * 18;
  const startGold = chapter.startGold + goldLv * 25;

  const shY = chapter.stronghold.y ?? 0;
  const govSpawn = resolveGovernorSpawn(chapter);

  return {
    phase: 'playing',
    chapter,
    elapsed: 0,
    score: 0,
    gold: startGold,
    kills: 0,

    endlessMode: false,
    endlessWave: 0,
    waveIdx: 0,
    inWave: false,
    betweenWaveTimer: 8.5,
    spawnQueue: [],
    nightFactor: 0,

    cameraShake: 0,
    cameraZoom: 1.0,
    gameSpeed: 1,

    stronghold: {
      x: chapter.stronghold.x,
      y: shY,
      z: chapter.stronghold.z,
      level: 1,
      maxLevel: STRONGHOLD_MAX_LEVEL,
      hp: baseMaxHp,
      maxHp: baseMaxHp,
      invested: 0,
      nextCost: STRONGHOLD_UPGRADE_COSTS[1],
      pourProgress: 0,
      isGovernorStanding: false,
      bounce: 0,
      hitFlash: 0,
      shieldTimer: 0,
    },
    sovereignAuraUnlocked: false,

    governor: {
      x: govSpawn.x,
      y: govSpawn.y,
      z: govSpawn.z,
      vx: 0,
      vz: 0,
      rotY: Math.PI,
      moving: false,
      speedRatio: 0,
      walkPhase: 0,
      hp: govMaxHp,
      maxHp: govMaxHp,
      alive: true,
      respawnTimer: 0,
      atkAnim: 0,
      hitFlash: 0,
      rapidFireActive: 0,
      stompAnim: 0,
      aegisTimer: 0,
      emoteTimer: 0,
      emoteMoraleTimer: 0,
      emoteShout: heroCustom?.emote.shout ?? 'FOR THE CROWN!',
      emoteIcon: heroCustom?.emote.icon ?? '👑',
      rallyMode: 'guard',
      blockedCount: 0,
    },
    govBowCd: 0,
    rapidFireUnlocked: false,
    rapidFireCd: 0,
    rapidFireMaxCd: 11,
    secondWindUnlocked: false,
    secondWindCd: 0,
    stompUnlocked: false,
    stompCd: 0,
    stompMaxCd: 12,
    altarCd: 0,
    altarMaxCd: 11,
    aegisCd: 0,
    aegisMaxCd: 14,
    emoteCd: 0,
    emoteMaxCd: 12,

    pourAcc: 0,
    modalDismissCd: 0,
    selectedPlotId: null,
    pendingInstantBuildPlotId: null,
    modal: null,
    modalQueue: [],
    activeDecrees: {},

    bannerText: `CH.${chapter.id}: ${chapter.name.toUpperCase()} — BUILD & DEFEND!`,
    bannerTimer: 3.4,

    nextId: 1,
    plots: createInitialPlots(chapter),
    heroes: [],
    allies: [],
    rebels: [],
    projectiles: [],
    groundCoins: [],
    coinArcs: [],
    meteors: [],
    shockwaves: [],
    floatingPops: [],

    keys: new Set<string>(),
    joyActive: false,
    joyPointerId: null,
    joyOriginX: 0,
    joyOriginY: 0,
    joyCurX: 0,
    joyCurY: 0,
    joyStartTime: 0,
    joyMoved: false,

    hudAcc: 0,
    uiAcc: 0,
    webglLost: false,
  };
}

function buildHudSnapshot(
  state: SimState,
  difficulty: GameComponentProps['difficulty'],
  loadout: GameComponentProps['loadout']
): HudSnapshot {
  const sh = state.stronghold;
  const gov = state.governor;
  const barrageCount = loadout?.consumables['ks-barrage'] ?? 0;
  const aegisCount = loadout?.consumables['ks-aegis'] ?? 0;

  const builtAltar = state.plots.find((p) => p.category === 'altar' && p.level > 0);
  const meteorUnlocked = Boolean(builtAltar) || barrageCount > 0;
  const meteorReady = Boolean(builtAltar && state.altarCd <= 0) || barrageCount > 0;
  const meteorLabel = builtAltar
    ? builtAltar.altarKind === 'frost'
      ? 'Frost'
      : builtAltar.altarKind === 'healing'
        ? 'Mend'
        : 'Meteor'
    : 'Barrage';
  const meteorIcon = builtAltar
    ? ALTAR_DEFS[builtAltar.altarKind ?? 'flame'].icon
    : '☄️';

  const activeBossUnit = state.rebels.find((r) => r.isBoss);
  const activeBoss: BossHudInfo | null = activeBossUnit
    ? {
        name: REBEL_STATS[activeBossUnit.kind].name,
        title:
          BOSS_TITLES[activeBossUnit.kind as BossRebelKind] ??
          state.chapter.bossTitle,
        kind: activeBossUnit.kind,
        hp: activeBossUnit.hp,
        maxHp: activeBossUnit.maxHp,
        phase: activeBossUnit.bossPhase,
      }
    : null;

  const selectedPlot =
    state.selectedPlotId
      ? state.plots.find((p) => p.id === state.selectedPlotId) ?? null
      : null;

  const activeDecrees = (Object.entries(state.activeDecrees) as Array<[RoyalDecreeId, number]>)
    .filter(([, count]) => count > 0)
    .map(([id, stacks]) => {
      const d = ROYAL_DECREE_MAP[id];
      return {
        id,
        name: d?.name ?? id,
        icon: d?.icon ?? '⚜️',
        stacks,
      };
    });

  const canCallWaveEarly =
    !state.inWave &&
    state.phase === 'playing' &&
    !state.modal &&
    (state.endlessMode || state.waveIdx < state.chapter.waves.length);

  const earlyCallBonus = canCallWaveEarly
    ? Math.max(8, Math.round(state.betweenWaveTimer * 2.4))
    : 0;

  // Upcoming wave threat preview
  let hasAirborneWarning = state.chapter.hasAirborne;
  let hasSiegeWarning = state.chapter.hasSiege;
  const nextWaveGroups = state.endlessMode
    ? generateEndlessWave(state.endlessWave + 1, state.chapter)
    : state.chapter.waves[state.waveIdx];
  if (nextWaveGroups) {
    hasAirborneWarning = nextWaveGroups.some((g) => REBEL_STATS[g.kind].flying);
    hasSiegeWarning = nextWaveGroups.some((g) => REBEL_STATS[g.kind].antiBuilding);
  }

  return {
    phase: state.phase,
    chapterId: state.chapter.id,
    chapterName: state.chapter.name,
    chapterSubtitle: state.chapter.subtitle,
    biomeId: state.chapter.biomeId,
    difficulty: difficulty ?? 'normal',
    endlessMode: state.endlessMode,
    endlessWave: state.endlessWave,
    waveNumber: state.inWave ? state.waveIdx + 1 : state.waveIdx,
    totalWaves: state.chapter.waves.length,
    inWave: state.inWave,
    betweenWaveTimer: state.betweenWaveTimer,
    canCallWaveEarly,
    earlyCallBonus,
    gold: state.gold,
    score: state.score,
    kills: state.kills,
    baseHp: sh.hp,
    baseMaxHp: sh.maxHp,
    baseLevel: sh.level,
    govHp: gov.hp,
    govMaxHp: gov.maxHp,
    govAlive: gov.alive,
    govRespawnTimer: gov.respawnTimer,
    govBlockedCount: gov.blockedCount,
    hasAirborneWarning,
    hasSiegeWarning,
    threatSummary: state.chapter.threatSummary,
    activeBoss,
    recruitedHeroes: state.heroes.map((h) => {
      const def = HERO_DEFS[h.heroId];
      return {
        heroId: h.heroId,
        name: def.name,
        accent: def.accent,
        hpPct: h.maxHp > 0 ? h.hp / h.maxHp : 0,
        alive: h.alive,
      };
    }),
    maxHeroes: STRONGHOLD_HERO_SLOTS[sh.level] ?? 3,
    activeDecrees,
    rallyMode: gov.rallyMode,
    gameSpeed: state.gameSpeed,
    cameraZoom: state.cameraZoom,
    skills: {
      multiShot: {
        unlocked: true,
        cd: state.rapidFireCd,
        maxCd: state.rapidFireMaxCd,
        activeTimer: gov.rapidFireActive,
        label: state.rapidFireUnlocked ? 'Multi-Shot' : 'Rapid Fire',
        hotkey: 'SPACE',
        icon: '🏹',
        ready: state.rapidFireCd <= 0 && gov.alive,
      },
      stomp: {
        unlocked: true,
        cd: state.stompCd,
        maxCd: state.stompMaxCd,
        label: state.stompUnlocked ? 'Royal Stomp' : 'War Slam',
        hotkey: 'F',
        icon: '💥',
        ready: state.stompCd <= 0 && gov.alive,
      },
      meteor: {
        unlocked: meteorUnlocked,
        cd: builtAltar ? state.altarCd : 0,
        maxCd: state.altarMaxCd,
        charges: barrageCount > 0 ? barrageCount : undefined,
        label: meteorLabel,
        hotkey: 'Q',
        icon: meteorIcon,
        ready: meteorReady,
      },
      aegis: {
        unlocked: aegisCount > 0 || sh.shieldTimer > 0,
        cd: state.aegisCd,
        maxCd: state.aegisMaxCd,
        activeTimer: sh.shieldTimer,
        charges: aegisCount > 0 ? aegisCount : undefined,
        label: 'Aegis',
        hotkey: 'G',
        icon: '🛡️',
        ready: aegisCount > 0 && state.aegisCd <= 0,
      },
    },
    emote: {
      ready: state.emoteCd <= 0 && gov.alive,
      cd: state.emoteCd,
      maxCd: state.emoteMaxCd,
      activeTimer: gov.emoteMoraleTimer,
      icon: loadout?.heroCustom?.emote.icon ?? gov.emoteIcon,
      shout: loadout?.heroCustom?.emote.shout ?? gov.emoteShout,
    },
    bannerText: state.bannerText,
    bannerTimer: state.bannerTimer,
    modal: state.modal,
    selectedPlot,
    webglLost: state.webglLost,
  };
}

function formatShortPlotTag(plot: SimPlot, remainingCost: number): { label: string; sublabel?: string } {
  const maxed = plot.level >= plot.maxLevel;
  if (plot.level === 0) {
    const icon =
      plot.category === 'tower'
        ? '🏹'
        : plot.category === 'barracks'
          ? '🛡️'
          : plot.category === 'mine'
            ? '⛏️'
            : '☄️';
    const name =
      plot.category === 'tower'
        ? plot.towerBranch !== 'none'
          ? TOWER_BRANCHES[plot.towerBranch].shortName.toUpperCase()
          : 'TOWER'
        : plot.category === 'barracks'
          ? plot.barracksBranch !== 'none'
            ? plot.barracksBranch === 'cavalry'
              ? 'CAVALRY'
              : 'INFANTRY'
            : 'CAMP'
          : plot.category === 'mine'
            ? 'MINE'
            : plot.altarKind
              ? plot.altarKind.toUpperCase()
              : 'ALTAR';
    return { label: `${icon} ${name} 🪙${remainingCost}` };
  }

  if (plot.category === 'tower' && plot.towerBranch !== 'none') {
    const def = TOWER_BRANCHES[plot.towerBranch];
    const specName =
      plot.towerSpec !== 'none' ? TOWER_SPECS[plot.towerSpec].name.split(' ')[0] : def.shortName;
    return {
      label: maxed ? `${def.icon} Lv.${plot.level} ★` : `${def.icon} Lv.${plot.level} 🪙${remainingCost}`,
      sublabel: specName,
    };
  }
  if (plot.category === 'barracks') {
    const icon = plot.barracksBranch === 'cavalry' ? '🐎' : '🛡️';
    return {
      label: maxed ? `${icon} Lv.${plot.level} ★` : `${icon} Lv.${plot.level} 🪙${remainingCost}`,
    };
  }
  if (plot.category === 'mine') {
    return {
      label: maxed ? `⛏️ Lv.${plot.level} ★` : `⛏️ Lv.${plot.level} 🪙${remainingCost}`,
    };
  }
  const altarDef = ALTAR_DEFS[plot.altarKind ?? 'flame'];
  return {
    label: maxed ? `${altarDef.icon} Lv.${plot.level} ★` : `${altarDef.icon} Lv.${plot.level} 🪙${remainingCost}`,
  };
}

const Kingshot: React.FC<GameComponentProps> = ({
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
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<Kingshot3DScene | null>(null);
  const stateRef = useRef<SimState | null>(null);
  const viewportRef = useRef<{ w: number; h: number }>({ w: 420, h: 740 });

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;
  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  const onConsumeRef = useRef(onConsumeItem);
  onConsumeRef.current = onConsumeItem;
  const onHudRef = useRef(onHudChange);
  onHudRef.current = onHudChange;
  const onWinRef = useRef(onWin);
  onWinRef.current = onWin;
  const onLoseRef = useRef(onLose);
  onLoseRef.current = onLose;

  // Nonce incremented on manual WebGL recovery to mount a fresh canvas while preserving stateRef
  const [webglRecoveryNonce, setWebglRecoveryNonce] = useState(0);

  const initialChapter = getChapterById(level);
  const [uiFrame, setUiFrame] = useState<UiFrameState>(() => {
    const boot = createInitialSimState(initialChapter, loadout);
    return {
      hud: buildHudSnapshot(boot, difficulty, loadout),
      plotTags: [],
      unitBars: [],
      pops: [],
      shout: null,
      joystick: { active: false, originX: 0, originY: 0, dx: 0, dy: 0 },
      strongholdShieldActive: false,
    };
  });

  // Action callback refs exposed from simulation effect so KsHud handlers stay stable
  const actionsRef = useRef<{
    toggleEndless: () => void;
    triggerEmote: () => void;
    toggleRally: () => void;
    toggleZoom: () => void;
    toggleSpeed: () => void;
    callWaveEarly: () => void;
    triggerSkill: (skill: 'multiShot' | 'stomp' | 'meteor' | 'aegis') => void;
    selectPlotTag: (plotId: string) => void;
    actionSelectedPlot: () => void;
    clearSelectedPlot: () => void;
    selectModalOption: (optionId: string) => void;
    dismissModal: () => void;
    syncUiNow: () => void;
  }>({
    toggleEndless: () => {},
    triggerEmote: () => {},
    toggleRally: () => {},
    toggleZoom: () => {},
    toggleSpeed: () => {},
    callWaveEarly: () => {},
    triggerSkill: () => {},
    selectPlotTag: () => {},
    actionSelectedPlot: () => {},
    clearSelectedPlot: () => {},
    selectModalOption: () => {},
    dismissModal: () => {},
    syncUiNow: () => {},
  });

  useEffect(() => {
    audio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const ctxCleanupRef = useRef<(() => void) | null>(null);

  // Helper to mount/remount Three.js scene onto the active canvas
  const mountScene = useCallback((chapter: Chapter3DDef) => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas) return null;

    if (ctxCleanupRef.current) {
      ctxCleanupRef.current();
      ctxCleanupRef.current = null;
    }

    if (sceneRef.current) {
      sceneRef.current.dispose();
      sceneRef.current = null;
    }

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      if (stateRef.current) {
        stateRef.current.webglLost = true;
      }
      actionsRef.current.syncUiNow();
    };
    const onContextRestored = () => {
      if (stateRef.current) {
        stateRef.current.webglLost = false;
        mountScene(stateRef.current.chapter);
      }
      actionsRef.current.syncUiNow();
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);
    ctxCleanupRef.current = () => {
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
    };

    const rect = stage?.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect?.width || viewportRef.current.w || 420));
    const h = Math.max(300, Math.round(rect?.height || viewportRef.current.h || 740));
    viewportRef.current = { w, h };

    try {
      const scene = new Kingshot3DScene(canvas, w, h);
      const biome = getBiomeForChapter(chapter) ?? BIOMES.meadow;
      scene.loadChapter(chapter, biome);
      if (stateRef.current) {
        scene.setZoom(stateRef.current.cameraZoom);
        stateRef.current.webglLost = false;
      }
      sceneRef.current = scene;
      return scene;
    } catch {
      if (stateRef.current) {
        stateRef.current.webglLost = true;
      }
      return null;
    }
  }, []);

  // Re-attach scene when webglRecoveryNonce increments (fresh canvas element)
  useEffect(() => {
    if (webglRecoveryNonce === 0) return;
    const st = stateRef.current;
    if (!st) return;
    mountScene(st.chapter);
    actionsRef.current.syncUiNow();
  }, [webglRecoveryNonce, mountScene]);

  // =========================================================================
  // MAIN SIMULATION & 3D RENDER LOOP
  // =========================================================================
  useEffect(() => {
    const chapter = getChapterById(level);
    const diffMult = difficultyMultiplier(difficulty);
    const rewardMult = difficultyRewardMult(difficulty);

    const state = createInitialSimState(chapter, loadoutRef.current);
    stateRef.current = state;

    mountScene(chapter);

    // ResizeObserver for crisp responsive viewport & 3D projection alignment
    const stageEl = stageRef.current;
    let resizeObserver: ResizeObserver | null = null;
    if (stageEl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(120, Math.round(entry.contentRect.width));
        const h = Math.max(180, Math.round(entry.contentRect.height));
        if (w !== viewportRef.current.w || h !== viewportRef.current.h) {
          viewportRef.current = { w, h };
          sceneRef.current?.resize(w, h);
        }
      });
      resizeObserver.observe(stageEl);
    }

    // =====================================================================
    // HELPERS
    // =====================================================================
    const getUpgradeLv = (id: string) => loadoutRef.current?.upgrades[id] ?? 0;

    const getCdMult = () => {
      const bowLv = getUpgradeLv('ks-bow');
      const dec = computeDecreeTotals(state.activeDecrees);
      return Math.max(0.45, (1 - bowLv * 0.06) * (1 - dec.skillCdReductionPct));
    };

    const getCritChance = (extra = 0) => {
      const masteryLv = getUpgradeLv('ks-mastery');
      const heroCrit = (loadoutRef.current?.heroCustom?.critBonusPct ?? 0) / 100;
      return clamp(0.08 + masteryLv * 0.08 + heroCrit + extra, 0, 0.85);
    };

    const getGoldDropMult = () => {
      const masteryLv = getUpgradeLv('ks-mastery');
      const dec = computeDecreeTotals(state.activeDecrees);
      return 1 + masteryLv * 0.1 + dec.goldDropPct;
    };

    const getHeroStatMult = () => {
      const heroLv = getUpgradeLv('ks-heroes');
      const dec = computeDecreeTotals(state.activeDecrees);
      const sov = state.sovereignAuraUnlocked ? 0.25 : 0;
      return {
        dmg: (1 + heroLv * 0.18 + dec.heroDmgPct + sov),
        hp: (1 + heroLv * 0.18 + dec.heroHpPct),
      };
    };

    const pushPop = (
      x: number,
      y: number,
      z: number,
      text: string,
      color: string,
      kind: FloatingPopKind,
      scale = 1
    ) => {
      if (state.floatingPops.length > 34) {
        state.floatingPops.shift();
      }
      state.floatingPops.push({
        id: state.nextId++,
        x,
        y,
        z,
        text,
        color,
        scale,
        age: 0,
        maxAge: kind === 'crit' || kind === 'shout' ? 1.15 : 0.85,
        kind,
      });
    };

    const pushShockwave = (
      kind: ShockwaveKind,
      x: number,
      y: number,
      z: number,
      maxRadius: number,
      color: string
    ) => {
      state.shockwaves.push({
        id: state.nextId++,
        kind,
        x,
        y: Math.max(0.12, y),
        z,
        radius: 0.35,
        maxRadius,
        progress: 0,
        color,
      });
    };

    const pushCoinArc = (
      sx: number,
      sy: number,
      sz: number,
      ex: number,
      ey: number,
      ez: number,
      arcHeight = 2.6
    ) => {
      if (state.coinArcs.length > 42) state.coinArcs.shift();
      state.coinArcs.push({
        id: state.nextId++,
        startX: sx,
        startY: sy,
        startZ: sz,
        endX: ex,
        endY: ey,
        endZ: ez,
        progress: 0,
        arcHeight,
      });
    };

    const openOrQueueModal = (m: ChoiceModalState) => {
      if (!state.modal) {
        state.modal = m;
      } else {
        state.modalQueue.push(m);
      }
      syncUiNow();
    };

    const publishArcadeHud = () => {
      const sh = state.stronghold;
      const hpPct = Math.round((sh.hp / Math.max(1, sh.maxHp)) * 100);
      const chests = hpPct >= 80 ? '🏆🏆🏆' : hpPct >= 40 ? '🏆🏆' : '🏆';
      const progress = state.endlessMode
        ? Math.min(1, (state.endlessWave % 10) / 10)
        : (state.waveIdx + (state.inWave ? 0.5 : 0)) / Math.max(1, chapter.waves.length);
      onHudRef.current({
        phase: state.phase,
        level,
        maxLevel: MAX_CHAPTERS,
        score: Math.round(state.score),
        coinsEarned: 0,
        headline: state.endlessMode
          ? `∞ Endless W${Math.max(1, state.endlessWave)} • ${chapter.name}`
          : `Ch.${chapter.id} ${chapter.name}`,
        progress,
        badge: `${chests} ${hpPct}%`,
      });
    };

    const syncUiNow = () => {
      const scene = sceneRef.current;
      const { w: vw, h: vh } = viewportRef.current;
      const hud = buildHudSnapshot(state, difficultyRef.current, loadoutRef.current);

      const plotTags: ProjectedPlotTag[] = [];
      const unitBars: ProjectedUnitBar[] = [];
      const pops: ProjectedPop[] = [];
      let shout: ProjectedShout | null = null;

      if (scene && !state.webglLost) {
        // 1. Stronghold tag
        const sh = state.stronghold;
        const shMaxed = sh.level >= sh.maxLevel;
        const shRem = Math.max(0, sh.nextCost - sh.invested);
        const shProj = scene.worldToScreen(sh.x, sh.y + 3.9, sh.z);
        if (shProj.visible && shProj.x > -24 && shProj.x < vw + 24 && shProj.y > 46 && shProj.y < vh - 86) {
          plotTags.push({
            id: 'stronghold',
            x: clamp(shProj.x, 54, vw - 54),
            y: shProj.y,
            label: shMaxed
              ? `🏰 LV.${sh.level} MAX`
              : `🏰 LV.${sh.level}→${sh.level + 1} 🪙${shRem}`,
            isStronghold: true,
            affordable: !shMaxed && state.gold >= shRem,
            maxed: shMaxed,
            selected: false,
            pourProgress: sh.pourProgress,
          });
        }

        // 2. Building plot tags
        for (const plot of state.plots) {
          const maxed = plot.level >= plot.maxLevel;
          const rem = Math.max(0, plot.nextCost - plot.invested);
          const tagY = plot.y + (plot.level === 0 ? 1.45 : 2.95);
          const proj = scene.worldToScreen(plot.x, tagY, plot.z);
          if (!proj.visible || proj.x < -20 || proj.x > vw + 20 || proj.y < 46 || proj.y > vh - 86) {
            continue;
          }
          const formatted = formatShortPlotTag(plot, rem);
          plotTags.push({
            id: plot.id,
            x: clamp(proj.x, 46, vw - 46),
            y: proj.y,
            label: formatted.label,
            sublabel: formatted.sublabel,
            affordable: !maxed && state.gold >= rem,
            maxed,
            selected: state.selectedPlotId === plot.id,
            pourProgress: plot.pourProgress,
          });
        }

        // 3. Unit HP bars (damaged rebels, bosses, damaged heroes)
        for (const r of state.rebels) {
          if (!r.isBoss && r.hp >= r.maxHp * 0.995) continue;
          const barY = (r.flying ? Math.max(2.35, r.y) : r.y) + (r.isBoss ? 3.2 : 1.9);
          const proj = scene.worldToScreen(r.x, barY, r.z);
          if (!proj.visible || proj.x < 8 || proj.x > vw - 8 || proj.y < 44 || proj.y > vh - 76) {
            continue;
          }
          unitBars.push({
            id: `r-${r.id}`,
            x: proj.x,
            y: proj.y,
            hpPct: clamp(r.hp / Math.max(1, r.maxHp), 0, 1),
            color: r.isBoss ? '#F43F5E' : '#EF4444',
            variant: r.isBoss ? 'boss' : 'rebel',
          });
        }
        for (const h of state.heroes) {
          if (!h.alive || h.hp >= h.maxHp * 0.995) continue;
          const proj = scene.worldToScreen(h.x, h.y + 2.35, h.z);
          if (!proj.visible || proj.x < 8 || proj.x > vw - 8 || proj.y < 44 || proj.y > vh - 76) {
            continue;
          }
          unitBars.push({
            id: `h-${h.id}`,
            x: proj.x,
            y: proj.y,
            hpPct: clamp(h.hp / Math.max(1, h.maxHp), 0, 1),
            color: '#22C55E',
            variant: 'hero',
          });
        }

        // 4. Floating damage / crit / gold pops
        for (const p of state.floatingPops) {
          const frac = clamp(p.age / Math.max(0.01, p.maxAge), 0, 1);
          const proj = scene.worldToScreen(p.x, p.y + frac * 1.9, p.z);
          if (!proj.visible || proj.x < 6 || proj.x > vw - 6 || proj.y < 36 || proj.y > vh - 56) {
            continue;
          }
          pops.push({
            id: p.id,
            x: proj.x,
            y: proj.y,
            text: p.text,
            color: p.color,
            scale: p.scale * (1 + Math.sin(frac * Math.PI) * 0.14),
            opacity: frac < 0.7 ? 1 : clamp((1 - frac) / 0.3, 0, 1),
            kind: p.kind,
          });
        }

        // 5. Projected Emote shout bubble above Governor
        const gov = state.governor;
        if (gov.alive && gov.emoteTimer > 0) {
          const proj = scene.worldToScreen(gov.x, gov.y + 3.4, gov.z);
          if (proj.visible) {
            shout = {
              x: clamp(proj.x, 70, vw - 70),
              y: clamp(proj.y, 70, vh - 120),
              icon: loadoutRef.current?.heroCustom?.emote.icon ?? gov.emoteIcon,
              shout: loadoutRef.current?.heroCustom?.emote.shout ?? gov.emoteShout,
            };
          }
        }
      }

      // 6. Virtual joystick overlay state
      let jdx = 0;
      let jdy = 0;
      if (state.joyActive && state.joyMoved) {
        const rawDx = state.joyCurX - state.joyOriginX;
        const rawDy = state.joyCurY - state.joyOriginY;
        const mag = Math.hypot(rawDx, rawDy);
        const clampedMag = Math.min(28, mag);
        if (mag > 0.1) {
          jdx = (rawDx / mag) * clampedMag;
          jdy = (rawDy / mag) * clampedMag;
        }
      }

      setUiFrame({
        hud,
        plotTags,
        unitBars,
        pops,
        shout,
        joystick: {
          active: state.joyActive && state.joyMoved && !state.modal,
          originX: state.joyOriginX,
          originY: state.joyOriginY,
          dx: jdx,
          dy: jdy,
        },
        strongholdShieldActive: state.stronghold.shieldTimer > 0,
      });
    };

    // =====================================================================
    // WAVE & SPAWN MANAGEMENT
    // =====================================================================
    const queueWaveGroups = (groups: WaveGroup3D[]) => {
      state.spawnQueue = [];
      for (const grp of groups) {
        const startDelay = grp.startDelay ?? 0;
        for (let i = 0; i < grp.count; i++) {
          state.spawnQueue.push({
            routeIdx: grp.routeIdx % Math.max(1, chapter.routes.length),
            kind: grp.kind,
            delay: startDelay + i * grp.interval,
          });
        }
      }
      state.spawnQueue.sort((a, b) => a.delay - b.delay);
    };

    const startWave = (calledEarly: boolean) => {
      if (state.inWave || state.phase !== 'playing') return;
      if (!state.endlessMode && state.waveIdx >= chapter.waves.length) return;

      if (calledEarly && state.betweenWaveTimer > 0.4) {
        const bonus = Math.max(8, Math.round(state.betweenWaveTimer * 2.4));
        state.gold += bonus;
        state.score += bonus * 2;
        audio.playCoin();
        pushPop(
          state.governor.x,
          state.governor.y + 2.4,
          state.governor.z,
          `+${bonus}🪙 EARLY CALL!`,
          '#FACC15',
          'gold',
          1.15
        );
      }

      state.inWave = true;
      state.betweenWaveTimer = 0;

      if (state.endlessMode) {
        state.endlessWave += 1;
        const groups = generateEndlessWave(state.endlessWave, chapter);
        queueWaveGroups(groups);
        const hasBoss = groups.some((g) => REBEL_STATS[g.kind].isBoss);
        if (hasBoss) {
          audio.playBossHorn();
          state.bannerText = `∞ ENDLESS WAVE ${state.endlessWave} — BOSS INVASION!`;
        } else {
          audio.playGatePositive();
          state.bannerText = `∞ ENDLESS WAVE ${state.endlessWave} INCOMING!`;
        }
        state.bannerTimer = 2.6;
      } else {
        const groups = chapter.waves[state.waveIdx];
        queueWaveGroups(groups);
        const isFinal = state.waveIdx === chapter.waves.length - 1;
        const hasBoss = groups.some((g) => REBEL_STATS[g.kind].isBoss);
        if (isFinal || hasBoss) {
          audio.playBossHorn();
          state.bannerText = `BOSS WAVE: ${chapter.bossName} APPROACHES!`;
        } else {
          audio.playGatePositive();
          state.bannerText = `WAVE ${state.waveIdx + 1}/${chapter.waves.length} — HOLD THE LINE!`;
        }
        state.bannerTimer = 2.6;
      }

      publishArcadeHud();
      syncUiNow();
    };

    const spawnRebel = (routeIdx: number, kind: RebelKind) => {
      const route = chapter.routes[routeIdx] ?? chapter.routes[0];
      if (!route || route.length === 0) return;
      const stats = REBEL_STATS[kind];
      const p0 = route[0];
      const p1 = route[1] ?? chapter.stronghold;

      const endlessScale = state.endlessMode
        ? getEndlessStatScale(Math.max(1, state.endlessWave))
        : { hpMult: 1, dmgMult: 1, goldMult: 1 };

      // Gentle chapter progression scale so Chapters 1..20 stay balanced with shop upgrades
      const chapterScale = 1 + (chapter.id - 1) * 0.04;
      const hp = Math.round(stats.hp * diffMult * chapterScale * endlessScale.hpMult);
      const dmg = Math.round(stats.dmg * (0.85 + diffMult * 0.25) * endlessScale.dmgMult);
      const gold = Math.max(2, Math.round(stats.gold * endlessScale.goldMult));

      const jitterX = (Math.random() - 0.5) * 0.9;
      const jitterZ = (Math.random() - 0.5) * 0.9;

      state.rebels.push({
        id: state.nextId++,
        kind,
        routeIdx,
        waypointIdx: 1,
        x: clamp(p0.x + jitterX, -15.5, 15.5),
        y: stats.flying ? stats.flightAltitude : p0.y ?? 0,
        z: clamp(p0.z + jitterZ, -21.5, 21.5),
        rotY: yawTo(p1.x - p0.x, p1.z - p0.z),
        walkPhase: Math.random() * Math.PI * 2,
        wingPhase: Math.random() * Math.PI * 2,
        hp,
        maxHp: hp,
        speed: stats.speed,
        radius: stats.radius,
        flying: stats.flying,
        isBoss: Boolean(stats.isBoss),
        armor: stats.armor,
        atkCd: 0.4,
        atkAnim: 0,
        hitFlash: 0,
        slowTimer: 0,
        burnTimer: 0,
        stunTimer: 0,
        bossSkillCd: stats.isBoss ? 5.5 : 99,
        bossPhase: 1,
        blockedBy: 'none',
        blockerId: null,
        dmg,
        gold,
        scoreValue: stats.scoreValue,
        burnDps: 0,
        range: stats.range,
        atkCooldown: stats.atkCooldown,
        ranged: stats.ranged,
        antiBuilding: stats.antiBuilding,
        burnOnHit: Boolean(stats.burnOnHit),
        bossSkill: stats.bossSkill,
      });
    };

    // =====================================================================
    // DAMAGE & KILL PIPELINE
    // =====================================================================
    const damageRebel = (
      rebel: SimRebel,
      rawDmg: number,
      opts?: {
        armorPierce?: number;
        isCrit?: boolean;
        slowDuration?: number;
        burnDps?: number;
        burnDuration?: number;
        stunDuration?: number;
        showPop?: boolean;
      }
    ) => {
      if (rebel.hp <= 0) return;
      const pierce = clamp(opts?.armorPierce ?? 0, 0, 1);
      const effArmor = rebel.armor * (1 - pierce);
      const finalDmg = Math.max(1, rawDmg * (1 - effArmor));

      rebel.hp -= finalDmg;
      rebel.hitFlash = 0.22;
      if (opts?.slowDuration && opts.slowDuration > 0) {
        rebel.slowTimer = Math.max(rebel.slowTimer, opts.slowDuration);
      }
      if (opts?.burnDps && opts.burnDps > 0) {
        rebel.burnDps = Math.max(rebel.burnDps, opts.burnDps);
        rebel.burnTimer = Math.max(rebel.burnTimer, opts.burnDuration ?? 3.0);
      }
      if (opts?.stunDuration && opts.stunDuration > 0) {
        const mult = rebel.isBoss ? 0.35 : 1.0;
        rebel.stunTimer = Math.max(rebel.stunTimer, opts.stunDuration * mult);
      }

      if (opts?.isCrit) {
        audio.playCrit();
        pushPop(
          rebel.x,
          (rebel.flying ? rebel.y : 0) + 2.0,
          rebel.z,
          `CRIT! ${Math.round(finalDmg)}`,
          '#FDE047',
          'crit',
          1.22
        );
      } else if (opts?.showPop) {
        pushPop(
          rebel.x,
          (rebel.flying ? rebel.y : 0) + 1.6,
          rebel.z,
          `${Math.round(finalDmg)}`,
          '#FFFFFF',
          'dmg',
          0.9
        );
      }
    };

    const handleRebelDeath = (rebel: SimRebel) => {
      state.kills += 1;
      state.score += rebel.scoreValue;
      const goldVal = Math.max(2, Math.round(rebel.gold * getGoldDropMult()));

      // Drop gleaming 3D gold coins on the battlefield!
      const stacks = rebel.isBoss ? 3 : goldVal >= 10 ? 2 : 1;
      const dropCount = rebel.isBoss ? 4 : 1;
      const perCoin = Math.max(1, Math.round(goldVal / dropCount));
      for (let i = 0; i < dropCount; i++) {
        const ang = (i / dropCount) * Math.PI * 2 + Math.random();
        const rad = rebel.isBoss ? 1.2 + Math.random() * 0.9 : 0.35;
        state.groundCoins.push({
          id: state.nextId++,
          x: clamp(rebel.x + Math.cos(ang) * rad, PLAYABLE_MIN_X, PLAYABLE_MAX_X),
          y: 0,
          z: clamp(rebel.z + Math.sin(ang) * rad, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z),
          value: perCoin,
          age: 0,
          magnetized: false,
          stackSize: stacks,
        });
      }

      if (rebel.isBoss) {
        state.cameraShake = Math.max(state.cameraShake, 0.85);
        audio.playJackpot();
        pushShockwave('explosion', rebel.x, 0.2, rebel.z, 5.5, '#FACC15');
        pushPop(rebel.x, 2.8, rebel.z, `BOSS SLAIN! +${goldVal}🪙`, '#FDE047', 'crit', 1.35);
      } else {
        audio.playPop(false);
      }
    };

    const damageStronghold = (amount: number) => {
      const sh = state.stronghold;
      if (sh.shieldTimer > 0) {
        audio.playParry();
        pushPop(sh.x, sh.y + 3.2, sh.z, 'AEGIS BLOCKED!', '#FDE047', 'status', 1.0);
        return;
      }
      sh.hp = Math.max(0, sh.hp - amount);
      sh.hitFlash = 0.28;
      state.cameraShake = Math.max(state.cameraShake, 0.42);
      audio.playGateNegative();

      if (sh.hp <= 0 && state.phase === 'playing') {
        state.phase = 'lost';
        audio.playLose();
        publishArcadeHud();
        syncUiNow();
        const reason = state.endlessMode
          ? `Your Stronghold fell on Endless Wave ${state.endlessWave}!`
          : 'Your Stronghold fell to the Rebels!';
        onLoseRef.current(reason);
      }
    };

    const damageGovernor = (amount: number) => {
      const gov = state.governor;
      if (!gov.alive || gov.aegisTimer > 0) return;
      gov.hp -= amount;
      gov.hitFlash = 0.22;

      if (
        state.secondWindUnlocked &&
        state.secondWindCd <= 0 &&
        gov.hp > 0 &&
        gov.hp <= gov.maxHp * 0.3
      ) {
        state.secondWindCd = 24 * getCdMult();
        gov.hp = Math.min(gov.maxHp, gov.hp + gov.maxHp * 0.5);
        audio.playUpgrade();
        pushShockwave('heal', gov.x, gov.y + 0.15, gov.z, 3.6, '#34D399');
        pushPop(gov.x, gov.y + 2.6, gov.z, 'SECOND WIND +50% HP!', '#34D399', 'heal', 1.15);
      }

      if (gov.hp <= 0) {
        gov.hp = 0;
        gov.alive = false;
        gov.respawnTimer = 5.0;
        gov.blockedCount = 0;
        audio.playGateNegative();
        pushShockwave('explosion', gov.x, gov.y + 0.15, gov.z, 2.6, '#EF4444');
        pushPop(gov.x, gov.y + 2.2, gov.z, 'GOVERNOR DOWN (5s)', '#FCA5A5', 'status', 1.1);
      }
    };

    // =====================================================================
    // BARRACKS & HERO SPAWNING
    // =====================================================================
    const spawnSoldierForBarracks = (plot: SimPlot) => {
      if (plot.level <= 0 || plot.barracksBranch === 'none') return;
      const def = BARRACKS_BRANCHES[plot.barracksBranch];
      const maxUnits = BARRACKS_MAX_SOLDIERS[plot.level] ?? 2;
      const existing = state.allies.filter((a) => a.plotId === plot.id).length;
      if (existing >= maxUnits) return;

      const lvMult = 1 + (plot.level - 1) * 0.35;
      const angle = existing * 1.45 + Math.random() * 0.5;
      const rx = clamp(plot.rallyX + Math.cos(angle) * 0.95, PLAYABLE_MIN_X, PLAYABLE_MAX_X);
      const rz = clamp(plot.rallyZ + Math.sin(angle) * 0.95, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z);

      state.allies.push({
        id: state.nextId++,
        plotId: plot.id,
        kind: plot.barracksBranch,
        level: plot.level,
        x: plot.x,
        y: plot.y,
        z: plot.z,
        rotY: Math.PI,
        walkPhase: Math.random() * 6,
        hp: Math.round(def.hp * lvMult),
        maxHp: Math.round(def.hp * lvMult),
        atkCd: 0.2,
        atkAnim: 0,
        hitFlash: 0,
        engagedRebelId: null,
        rallyX: rx,
        rallyZ: rz,
      });
    };

    const topUpBarracksSoldiers = (plot: SimPlot) => {
      const maxUnits = BARRACKS_MAX_SOLDIERS[plot.level] ?? 2;
      while (state.allies.filter((a) => a.plotId === plot.id).length < maxUnits) {
        spawnSoldierForBarracks(plot);
      }
    };

    const spawnRecruitedHero = (heroId: HeroId) => {
      if (state.heroes.some((h) => h.heroId === heroId)) return;
      const def = HERO_DEFS[heroId];
      const mults = getHeroStatMult();
      const idx = state.heroes.length;
      const offsets = [
        { x: -2.4, z: -2.6 },
        { x: 2.4, z: -2.6 },
        { x: 0, z: -4.1 },
      ];
      const off = offsets[idx % offsets.length];
      const hx = clamp(state.stronghold.x + off.x, PLAYABLE_MIN_X, PLAYABLE_MAX_X);
      const hz = clamp(state.stronghold.z + off.z, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z);
      const maxHp = Math.round(def.hp * mults.hp);

      state.heroes.push({
        id: state.nextId++,
        heroId,
        x: hx,
        y: 0,
        z: hz,
        rotY: Math.PI,
        walkPhase: 0,
        hp: maxHp,
        maxHp,
        alive: true,
        respawnTimer: 0,
        atkCd: 0.2,
        atkAnim: 0,
        abilityCd: 3.0,
        abilityAnim: 0,
        hitFlash: 0,
        homeX: hx,
        homeZ: hz,
        auraActive: false,
      });
      audio.playLevelUp();
      pushShockwave('level_up', hx, 0.2, hz, 3.6, def.accent);
      state.bannerText = `${def.name.toUpperCase()} (${def.role}) JOINED THE DEFENSE!`;
      state.bannerTimer = 2.8;
    };

    // =====================================================================
    // ACTIVE SKILLS & TACTICAL CONTROLS
    // =====================================================================
    const triggerMultiShot = () => {
      if (state.phase !== 'playing' || !state.governor.alive || state.rapidFireCd > 0) return;
      state.rapidFireCd = state.rapidFireMaxCd * getCdMult();
      state.governor.rapidFireActive = state.rapidFireUnlocked ? 5.5 : 4.2;
      audio.playDash();
      pushShockwave(
        'level_up',
        state.governor.x,
        state.governor.y + 0.15,
        state.governor.z,
        3.2,
        '#FACC15'
      );
      pushPop(
        state.governor.x,
        state.governor.y + 2.6,
        state.governor.z,
        state.rapidFireUnlocked ? 'TRIPLE MULTI-SHOT!' : 'RAPID FIRE!',
        '#FDE047',
        'shout',
        1.2
      );
      syncUiNow();
    };

    const triggerRoyalStomp = () => {
      if (state.phase !== 'playing' || !state.governor.alive || state.stompCd > 0) return;
      const gov = state.governor;
      state.stompCd = state.stompMaxCd * getCdMult();
      gov.stompAnim = 1.0;

      const bowLv = getUpgradeLv('ks-bow');
      const dec = computeDecreeTotals(state.activeDecrees);
      const radius = (state.stompUnlocked ? 6.6 : 4.8) * (1 + dec.splashRadiusPct * 0.5);
      const baseDmg =
        (state.stompUnlocked ? 115 : 68) *
        (1 + bowLv * 0.25 + dec.govDmgPct + (loadoutRef.current?.heroCustom?.atkBonusPct ?? 0) / 100);
      const stunSec = state.stompUnlocked ? 2.6 : 1.6;

      audio.playExplosion();
      state.cameraShake = Math.max(state.cameraShake, state.stompUnlocked ? 0.72 : 0.48);
      pushShockwave('stomp', gov.x, gov.y + 0.15, gov.z, radius, '#38BDF8');

      let hits = 0;
      for (const r of state.rebels) {
        if (r.flying && !state.stompUnlocked) continue;
        const d = distXZ(gov.x, gov.z, r.x, r.z);
        if (d <= radius) {
          hits++;
          const isCrit = Math.random() < getCritChance(0.1);
          damageRebel(r, isCrit ? baseDmg * 1.65 : baseDmg, {
            armorPierce: 0.45,
            isCrit,
            stunDuration: stunSec,
          });
          // Knockback away from Governor
          if (d > 0.05 && !r.isBoss) {
            const push = Math.min(2.2, (radius - d) * 0.45);
            r.x = clamp(r.x + ((r.x - gov.x) / d) * push, PLAYABLE_MIN_X, PLAYABLE_MAX_X);
            r.z = clamp(r.z + ((r.z - gov.z) / d) * push, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z);
          }
        }
      }

      pushPop(
        gov.x,
        gov.y + 2.8,
        gov.z,
        state.stompUnlocked ? `ROYAL STOMP! (${hits})` : `WAR SLAM! (${hits})`,
        '#7DD3FC',
        'shout',
        1.25
      );
      syncUiNow();
    };

    const spawnMeteorStrike = (
      kind: 'flame' | 'frost' | 'arcane',
      tx: number,
      tz: number,
      dmg: number,
      radius: number,
      delayOffset = 0
    ) => {
      const startX = tx - 3.6 + (Math.random() - 0.5) * 2.0;
      const startZ = tz - 2.6 + (Math.random() - 0.5) * 1.6;
      const startY = 22 + delayOffset * 14;
      state.meteors.push({
        id: state.nextId++,
        kind,
        x: startX,
        y: startY,
        z: startZ,
        startX,
        startY,
        startZ,
        targetX: tx,
        targetY: 0.15,
        targetZ: tz,
        progress: -delayOffset,
        radius,
        dmg,
        slowDuration: kind === 'frost' ? 4.8 : 0,
        burnDuration: kind === 'flame' ? 3.5 : 0,
        detonated: false,
      });
    };

    const fireAltarPulse = (altarPlot: SimPlot) => {
      const kind = altarPlot.altarKind ?? 'flame';
      const def = ALTAR_DEFS[kind];
      const dec = computeDecreeTotals(state.activeDecrees);
      const lvMult = 1 + (altarPlot.level - 1) * 0.45;
      const power = def.power * lvMult * (1 + dec.meteorDmgPct);
      const radius = def.radius * (1 + dec.splashRadiusPct * 0.4);

      if (kind === 'healing') {
        const sh = state.stronghold;
        const healBase = Math.round(power * 1.15);
        sh.hp = Math.min(sh.maxHp, sh.hp + healBase);
        if (state.governor.alive) {
          state.governor.hp = Math.min(state.governor.maxHp, state.governor.hp + Math.round(power * 0.8));
        }
        for (const h of state.heroes) {
          if (h.alive) h.hp = Math.min(h.maxHp, h.hp + Math.round(power * 0.9));
        }
        for (const a of state.allies) {
          a.hp = Math.min(a.maxHp, a.hp + Math.round(power * 0.9));
        }
        audio.playUpgrade();
        pushShockwave('heal', altarPlot.x, altarPlot.y + 0.18, altarPlot.z, radius, '#10B981');
        pushShockwave('heal', sh.x, sh.y + 0.2, sh.z, 4.5, '#34D399');
        pushPop(sh.x, sh.y + 3.2, sh.z, `+${healBase} SANCTUARY MEND`, '#34D399', 'heal', 1.15);
        return;
      }

      // Flame or Frost: drop 3 + level meteors targeting densest rebel clusters!
      const count = 2 + altarPlot.level;
      const sorted = [...state.rebels].sort((a, b) => b.z - a.z);
      for (let i = 0; i < count; i++) {
        const target = sorted[i % Math.max(1, sorted.length)];
        const tx = target
          ? clamp(target.x + (Math.random() - 0.5) * 1.4, PLAYABLE_MIN_X, PLAYABLE_MAX_X)
          : (Math.random() - 0.5) * 14;
        const tz = target
          ? clamp(target.z + (Math.random() - 0.5) * 1.4, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z)
          : -6 + Math.random() * 14;
        spawnMeteorStrike(kind, tx, tz, power, radius, i * 0.14);
      }
      audio.playDash();
      pushPop(
        altarPlot.x,
        altarPlot.y + 3.0,
        altarPlot.z,
        kind === 'frost' ? 'GLACIER STORM!' : 'METEOR STRIKE!',
        def.accent,
        'shout',
        1.15
      );
    };

    const triggerAltarOrBarrage = () => {
      if (state.phase !== 'playing') return;
      const builtAltars = state.plots.filter((p) => p.category === 'altar' && p.level > 0);
      if (builtAltars.length > 0 && state.altarCd <= 0) {
        const bestAltar = builtAltars.sort((a, b) => b.level - a.level)[0];
        const def = ALTAR_DEFS[bestAltar.altarKind ?? 'flame'];
        state.altarMaxCd = def.cooldown;
        state.altarCd = def.cooldown * getCdMult();
        fireAltarPulse(bestAltar);
        syncUiNow();
        return;
      }

      // Otherwise consume ks-barrage (16 flaming siege boulders!)
      const barrageCount = loadoutRef.current?.consumables['ks-barrage'] ?? 0;
      if (barrageCount > 0) {
        onConsumeRef.current?.('ks-barrage');
        const dec = computeDecreeTotals(state.activeDecrees);
        const dmg = 165 * (1 + dec.meteorDmgPct);
        const sorted = [...state.rebels].sort((a, b) => b.z - a.z);
        for (let i = 0; i < 16; i++) {
          const target = sorted.length > 0 ? sorted[i % sorted.length] : null;
          const tx = target
            ? clamp(target.x + (Math.random() - 0.5) * 3.8, PLAYABLE_MIN_X, PLAYABLE_MAX_X)
            : (Math.random() - 0.5) * 20;
          const tz = target
            ? clamp(target.z + (Math.random() - 0.5) * 3.8, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z)
            : -12 + Math.random() * 22;
          spawnMeteorStrike(i % 4 === 0 ? 'arcane' : 'flame', tx, tz, dmg, 4.0, i * 0.08);
        }
        audio.playBossHorn();
        state.cameraShake = Math.max(state.cameraShake, 0.75);
        state.bannerText = '☄️ ROYAL TREBUCHET BARRAGE — 16 SIEGE METEORS!';
        state.bannerTimer = 2.6;
        syncUiNow();
      }
    };

    const triggerGoldenAegis = () => {
      if (state.phase !== 'playing' || state.aegisCd > 0) return;
      const aegisCount = loadoutRef.current?.consumables['ks-aegis'] ?? 0;
      if (aegisCount <= 0) return;

      onConsumeRef.current?.('ks-aegis');
      state.aegisCd = state.aegisMaxCd * getCdMult();
      state.stronghold.shieldTimer = 6.0;
      state.stronghold.hp = Math.min(state.stronghold.maxHp, state.stronghold.hp + 200);
      state.governor.aegisTimer = 6.0;
      if (state.governor.alive) {
        state.governor.hp = state.governor.maxHp;
      }

      audio.playParry();
      audio.playUpgrade();
      pushShockwave('aegis', state.stronghold.x, 0.25, state.stronghold.z, 6.2, '#FACC15');
      if (state.governor.alive) {
        pushShockwave('aegis', state.governor.x, 0.25, state.governor.z, 3.6, '#FDE047');
      }
      pushPop(
        state.stronghold.x,
        state.stronghold.y + 3.6,
        state.stronghold.z,
        '🛡️ GOLDEN AEGIS (+200 HP • 6s)!',
        '#FDE047',
        'heal',
        1.25
      );
      state.bannerText = '🛡️ GOLDEN AEGIS — STRONGHOLD & GOVERNOR INVULNERABLE (6s)!';
      state.bannerTimer = 2.6;
      syncUiNow();
    };

    const triggerEmoteMorale = () => {
      if (state.phase !== 'playing' || !state.governor.alive || state.emoteCd > 0) return;
      const gov = state.governor;
      state.emoteCd = state.emoteMaxCd * getCdMult();
      gov.emoteTimer = 3.2;
      gov.emoteMoraleTimer = 3.6;
      gov.emoteIcon = loadoutRef.current?.heroCustom?.emote.icon ?? '👑';
      gov.emoteShout = loadoutRef.current?.heroCustom?.emote.shout ?? 'FOR THE CROWN!';

      audio.playLevelUp();
      pushShockwave('level_up', gov.x, gov.y + 0.18, gov.z, 5.2, '#38BDF8');
      pushPop(
        gov.x,
        gov.y + 2.4,
        gov.z,
        '+20% MORALE SURGE!',
        '#7DD3FC',
        'shout',
        1.15
      );
      syncUiNow();
    };

    const toggleRally = () => {
      const gov = state.governor;
      gov.rallyMode = gov.rallyMode === 'guard' ? 'follow' : 'guard';
      audio.playSlotTick(gov.rallyMode === 'follow' ? 1.25 : 0.9);
      pushPop(
        gov.x,
        gov.y + 2.5,
        gov.z,
        gov.rallyMode === 'follow' ? '⚔️ FOLLOW GOVERNOR!' : '🛡️ GUARD STATIONS!',
        gov.rallyMode === 'follow' ? '#FB923C' : '#38BDF8',
        'status',
        1.1
      );
      syncUiNow();
    };

    const toggleZoom = () => {
      state.cameraZoom = state.cameraZoom > 1.05 ? 1.0 : 1.3;
      sceneRef.current?.setZoom(state.cameraZoom);
      audio.playSlotTick(state.cameraZoom > 1.05 ? 1.2 : 0.95);
      syncUiNow();
    };

    const toggleSpeed = () => {
      state.gameSpeed = state.gameSpeed === 1 ? 1.5 : state.gameSpeed === 1.5 ? 2 : 1;
      audio.playSlotTick(0.9 + state.gameSpeed * 0.2);
      syncUiNow();
    };

    const toggleEndless = () => {
      if (state.phase !== 'playing') return;
      state.endlessMode = !state.endlessMode;
      audio.playUpgrade();
      if (state.endlessMode) {
        if (state.endlessWave === 0) {
          state.endlessWave = state.inWave ? state.waveIdx + 1 : state.waveIdx;
        }
        state.bannerText = '∞ ENDLESS SIEGE MODE ENABLED — INFINITE WAVES!';
      } else {
        state.bannerText = `CHAPTER ${chapter.id} DEFENSE MODE RESTORED`;
      }
      state.bannerTimer = 2.4;
      publishArcadeHud();
      syncUiNow();
    };

    // =====================================================================
    // CONSTRUCTION & UPGRADE COMPLETION
    // =====================================================================
    const completeStrongholdUpgrade = () => {
      const sh = state.stronghold;
      sh.invested = 0;
      sh.pourProgress = 0;
      sh.level = Math.min(sh.maxLevel, sh.level + 1);
      sh.nextCost =
        sh.level < sh.maxLevel ? STRONGHOLD_UPGRADE_COSTS[sh.level] ?? 0 : 0;
      sh.bounce = 1.0;

      const hpGain = STRONGHOLD_LEVEL_HP_BONUS[sh.level] ?? 200;
      sh.maxHp += hpGain;
      sh.hp = Math.min(sh.maxHp, sh.hp + hpGain + 80);
      state.score += 140 * sh.level;

      audio.playLevelUp();
      pushShockwave('level_up', sh.x, sh.y + 0.2, sh.z, 5.6, '#FACC15');
      pushPop(sh.x, sh.y + 3.8, sh.z, `STRONGHOLD LV.${sh.level}!`, '#FDE047', 'crit', 1.3);

      const recruitedIds = state.heroes.map((h) => h.heroId);
      if (sh.level === 2) {
        openOrQueueModal(buildHeroRecruitModal(recruitedIds));
      } else if (sh.level === 3) {
        openOrQueueModal(buildStrongholdSkillModal());
        if (state.heroes.length < (STRONGHOLD_HERO_SLOTS[3] ?? 2)) {
          openOrQueueModal(buildHeroRecruitModal(recruitedIds));
        }
      } else if (sh.level === 4) {
        state.stompUnlocked = true;
        state.stompCd = 0;
        state.bannerText = '💥 ROYAL STOMP UNLOCKED & 3RD HERO SLOT!';
        state.bannerTimer = 2.6;
        if (state.heroes.length < (STRONGHOLD_HERO_SLOTS[4] ?? 3)) {
          openOrQueueModal(buildHeroRecruitModal(recruitedIds));
        }
      } else if (sh.level === 5) {
        state.sovereignAuraUnlocked = true;
        sh.hp = sh.maxHp;
        if (state.governor.alive) state.governor.hp = state.governor.maxHp;
        state.bannerText = '👑 SOVEREIGN AURA AWAKENED (+25% GLOBAL DMG & HASTE)!';
        state.bannerTimer = 3.2;
      }

      publishArcadeHud();
      syncUiNow();
    };

    const completePlotUpgrade = (plot: SimPlot) => {
      plot.invested = 0;
      plot.pourProgress = 0;

      // Tower Lv3 -> Lv4 Specialization choice!
      if (plot.category === 'tower' && plot.level === 3 && plot.towerSpec === 'none') {
        openOrQueueModal(buildTowerSpecModal(plot));
        return;
      }

      plot.level = Math.min(plot.maxLevel, plot.level + 1);
      plot.nextCost =
        plot.level < plot.maxLevel ? getPlotUpgradeCost(plot.category, plot.level) : 0;
      state.score += 65 * plot.level;

      audio.playUpgrade();
      pushShockwave('level_up', plot.x, plot.y + 0.16, plot.z, 3.0, '#FACC15');
      pushPop(plot.x, plot.y + 2.8, plot.z, `LV.${plot.level} UPGRADE!`, '#FDE047', 'status', 1.1);

      if (plot.category === 'barracks') {
        topUpBarracksSoldiers(plot);
      } else if (plot.category === 'altar' && plot.level === 1) {
        state.altarCd = 0;
      }
      syncUiNow();
    };

    const instantPourAndBuild = (plot: SimPlot) => {
      if (plot.level >= plot.maxLevel) return;
      const rem = Math.max(0, plot.nextCost - plot.invested);
      if (state.gold < rem) {
        audio.playGateNegative();
        pushPop(plot.x, plot.y + 2.4, plot.z, `NEED ${rem}🪙`, '#FCA5A5', 'status', 1.0);
        return;
      }
      state.gold -= rem;
      plot.invested = plot.nextCost;
      plot.pourProgress = 1;
      const coinsToThrow = Math.min(6, Math.max(3, Math.ceil(rem / 8)));
      for (let i = 0; i < coinsToThrow; i++) {
        pushCoinArc(
          state.governor.x + (Math.random() - 0.5) * 0.5,
          state.governor.y + 1.4,
          state.governor.z + (Math.random() - 0.5) * 0.5,
          plot.x + (Math.random() - 0.5) * 0.4,
          plot.y + 0.8,
          plot.z + (Math.random() - 0.5) * 0.4,
          2.8 + i * 0.35
        );
      }
      audio.playPop(true);
      completePlotUpgrade(plot);
    };

    const handleSelectPlotTag = (plotId: string) => {
      if (state.phase !== 'playing' || state.modal) return;
      audio.unlock();

      if (plotId === 'stronghold') {
        const sh = state.stronghold;
        if (sh.level >= sh.maxLevel) return;
        const rem = Math.max(0, sh.nextCost - sh.invested);
        if (state.gold >= rem) {
          state.gold -= rem;
          sh.invested = sh.nextCost;
          sh.pourProgress = 1;
          for (let i = 0; i < 6; i++) {
            pushCoinArc(
              state.governor.x,
              state.governor.y + 1.4,
              state.governor.z,
              sh.x + (Math.random() - 0.5) * 0.9,
              sh.y + 1.2,
              sh.z + (Math.random() - 0.5) * 0.9,
              3.2 + i * 0.3
            );
          }
          completeStrongholdUpgrade();
        } else {
          audio.playSlotTick(0.8);
          pushPop(sh.x, sh.y + 3.4, sh.z, `NEED ${rem}🪙`, '#FCA5A5', 'status', 1.0);
        }
        return;
      }

      const plot = state.plots.find((p) => p.id === plotId);
      if (!plot) return;

      // If tapping an already-selected plot, trigger quick action!
      if (state.selectedPlotId === plotId) {
        handleActionSelectedPlot();
        return;
      }

      state.selectedPlotId = plotId;
      for (const p of state.plots) p.isSelected = p.id === plotId;
      audio.playSlotTick(1.1);

      // One-tap instant picker when tapping an empty Tower/Barracks/Altar pad!
      const rem = Math.max(0, plot.nextCost - plot.invested);
      if (plot.level === 0 && state.gold >= rem) {
        if (plot.category === 'tower' && plot.towerBranch === 'none') {
          state.pendingInstantBuildPlotId = plot.id;
          openOrQueueModal(buildTowerBranchModal(plot.id, rem));
          return;
        }
        if (plot.category === 'barracks' && plot.barracksBranch === 'none') {
          state.pendingInstantBuildPlotId = plot.id;
          openOrQueueModal(buildBarracksBranchModal(plot.id, rem));
          return;
        }
        if (plot.category === 'altar' && !plot.altarKind) {
          state.pendingInstantBuildPlotId = plot.id;
          openOrQueueModal(buildAltarKindModal(plot.id, rem));
          return;
        }
      }

      syncUiNow();
    };

    const handleActionSelectedPlot = () => {
      if (state.phase !== 'playing' || state.modal || !state.selectedPlotId) return;
      const plot = state.plots.find((p) => p.id === state.selectedPlotId);
      if (!plot || plot.level >= plot.maxLevel) return;

      const rem = Math.max(0, plot.nextCost - plot.invested);
      if (state.gold < rem) {
        audio.playGateNegative();
        pushPop(plot.x, plot.y + 2.4, plot.z, `NEED ${rem}🪙`, '#FCA5A5', 'status', 1.0);
        return;
      }

      if (plot.level === 0 && plot.category === 'tower' && plot.towerBranch === 'none') {
        state.pendingInstantBuildPlotId = plot.id;
        openOrQueueModal(buildTowerBranchModal(plot.id, rem));
        return;
      }
      if (plot.level === 0 && plot.category === 'barracks' && plot.barracksBranch === 'none') {
        state.pendingInstantBuildPlotId = plot.id;
        openOrQueueModal(buildBarracksBranchModal(plot.id, rem));
        return;
      }
      if (plot.level === 0 && plot.category === 'altar' && !plot.altarKind) {
        state.pendingInstantBuildPlotId = plot.id;
        openOrQueueModal(buildAltarKindModal(plot.id, rem));
        return;
      }

      instantPourAndBuild(plot);
    };

    const handleClearSelectedPlot = () => {
      state.selectedPlotId = null;
      for (const p of state.plots) p.isSelected = false;
      syncUiNow();
    };

    // =====================================================================
    // CHOICE MODAL RESOLUTION
    // =====================================================================
    const advanceModalQueue = () => {
      state.modal = state.modalQueue.shift() ?? null;
      state.modalDismissCd = 0.55;
      syncUiNow();
    };

    const handleSelectModalOption = (optionId: string) => {
      const m = state.modal;
      if (!m) return;
      audio.unlock();

      if (m.kind === 'tower_branch' && m.plotId) {
        const plot = state.plots.find((p) => p.id === m.plotId);
        if (plot) {
          plot.towerBranch = optionId as TowerBranch;
          const def = TOWER_BRANCHES[optionId as Exclude<TowerBranch, 'none'>];
          audio.playSlotTick(1.3);
          pushPop(plot.x, plot.y + 2.4, plot.z, `${def.name.toUpperCase()}!`, def.accent, 'status', 1.05);
          if (state.pendingInstantBuildPlotId === plot.id) {
            state.pendingInstantBuildPlotId = null;
            instantPourAndBuild(plot);
          }
        }
      } else if (m.kind === 'tower_spec' && m.plotId) {
        const plot = state.plots.find((p) => p.id === m.plotId);
        if (plot) {
          plot.towerSpec = optionId as TowerSpec;
          plot.level = 4;
          plot.nextCost = getPlotUpgradeCost('tower', 4);
          plot.invested = 0;
          plot.pourProgress = 0;
          const spec = TOWER_SPECS[optionId as Exclude<TowerSpec, 'none'>];
          state.score += 180;
          audio.playLevelUp();
          pushShockwave('level_up', plot.x, plot.y + 0.18, plot.z, 3.8, spec.accent);
          pushPop(plot.x, plot.y + 3.2, plot.z, `${spec.name.toUpperCase()}!`, spec.accent, 'crit', 1.2);
        }
      } else if (m.kind === 'barracks_branch' && m.plotId) {
        const plot = state.plots.find((p) => p.id === m.plotId);
        if (plot) {
          plot.barracksBranch = optionId as BarracksBranch;
          const def = BARRACKS_BRANCHES[optionId as Exclude<BarracksBranch, 'none'>];
          audio.playSlotTick(1.3);
          pushPop(plot.x, plot.y + 2.4, plot.z, `${def.name.toUpperCase()}!`, def.accent, 'status', 1.05);
          if (state.pendingInstantBuildPlotId === plot.id) {
            state.pendingInstantBuildPlotId = null;
            instantPourAndBuild(plot);
          }
        }
      } else if (m.kind === 'altar_kind' && m.plotId) {
        const plot = state.plots.find((p) => p.id === m.plotId);
        if (plot) {
          plot.altarKind = optionId as AltarKind;
          const def = ALTAR_DEFS[plot.altarKind];
          audio.playSlotTick(1.3);
          pushPop(plot.x, plot.y + 2.4, plot.z, `${def.name.toUpperCase()}!`, def.accent, 'status', 1.05);
          if (state.pendingInstantBuildPlotId === plot.id) {
            state.pendingInstantBuildPlotId = null;
            instantPourAndBuild(plot);
          }
        }
      } else if (m.kind === 'hero_recruit') {
        spawnRecruitedHero(optionId as HeroId);
      } else if (m.kind === 'stronghold_skill') {
        if (optionId === 'multi_shot') {
          state.rapidFireUnlocked = true;
          state.rapidFireCd = 0;
          state.bannerText = '🏹 TRIPLE MULTI-SHOT UNLOCKED!';
        } else {
          state.secondWindUnlocked = true;
          state.stronghold.maxHp += 180;
          state.stronghold.hp = Math.min(state.stronghold.maxHp, state.stronghold.hp + 200);
          if (state.governor.alive) state.governor.hp = state.governor.maxHp;
          state.bannerText = '💚 SECOND WIND & +180 STRONGHOLD MAX HP!';
        }
        state.bannerTimer = 2.6;
        audio.playUpgrade();
      } else if (m.kind === 'royal_decree') {
        const decreeId = optionId as RoyalDecreeId;
        const def = ROYAL_DECREE_MAP[decreeId];
        if (def) {
          state.activeDecrees[decreeId] = (state.activeDecrees[decreeId] ?? 0) + 1;
          const e = def.effect;
          if (e.instantGold) {
            state.gold += e.instantGold;
            pushPop(state.stronghold.x, 3.6, state.stronghold.z, `+${e.instantGold}🪙`, '#FACC15', 'gold', 1.2);
          }
          if (e.baseMaxHp) {
            state.stronghold.maxHp += e.baseMaxHp;
          }
          if (e.baseHeal) {
            state.stronghold.hp = Math.min(state.stronghold.maxHp, state.stronghold.hp + e.baseHeal);
          }
          if (e.heroHpPct) {
            for (const h of state.heroes) {
              const gain = Math.round(HERO_DEFS[h.heroId].hp * e.heroHpPct);
              h.maxHp += gain;
              if (h.alive) h.hp = Math.min(h.maxHp, h.hp + gain);
            }
          }
          audio.playLevelUp();
          state.bannerText = `${def.icon} DECREE ENACTED: ${def.name.toUpperCase()}!`;
          state.bannerTimer = 2.5;
        }
      }

      advanceModalQueue();
    };

    const handleDismissModal = () => {
      if (!state.modal) return;
      if (state.modal.kind === 'royal_decree' || state.modal.kind === 'hero_recruit') return;
      state.pendingInstantBuildPlotId = null;
      advanceModalQueue();
    };

    // Wire action ref so KsHud React callbacks always execute against live sim
    actionsRef.current = {
      toggleEndless,
      triggerEmote: triggerEmoteMorale,
      toggleRally,
      toggleZoom,
      toggleSpeed,
      callWaveEarly: () => startWave(true),
      triggerSkill: (skill) => {
        audio.unlock();
        if (skill === 'multiShot') triggerMultiShot();
        else if (skill === 'stomp') triggerRoyalStomp();
        else if (skill === 'meteor') triggerAltarOrBarrage();
        else if (skill === 'aegis') triggerGoldenAegis();
      },
      selectPlotTag: handleSelectPlotTag,
      actionSelectedPlot: handleActionSelectedPlot,
      clearSelectedPlot: handleClearSelectedPlot,
      selectModalOption: handleSelectModalOption,
      dismissModal: handleDismissModal,
      syncUiNow,
    };

    // =====================================================================
    // PROJECTILE SPAWNER
    // =====================================================================
    const spawnProjectile = (cfg: {
      kind: ProjectileKind;
      fromEnemy: boolean;
      sx: number;
      sy: number;
      sz: number;
      tx: number;
      ty: number;
      tz: number;
      speed: number;
      arcHeight: number;
      color: string;
      radius: number;
      dmg: number;
      splashRadius?: number;
      slowDuration?: number;
      burnDps?: number;
      burnDuration?: number;
      targetRebelId?: number;
      targetAllyId?: number;
      targetHeroId?: number;
      hitsGovernor?: boolean;
      hitsStronghold?: boolean;
      armorPierce?: number;
      isCrit?: boolean;
      chainPoints?: WorldPos3D[];
      ttl?: number;
    }) => {
      const dist3 = Math.max(
        0.5,
        Math.hypot(cfg.tx - cfg.sx, cfg.ty - cfg.sy, cfg.tz - cfg.sz)
      );
      const flightTime = cfg.ttl ?? clamp(dist3 / Math.max(1, cfg.speed), 0.14, 1.35);
      state.projectiles.push({
        id: state.nextId++,
        kind: cfg.kind,
        fromEnemy: cfg.fromEnemy,
        x: cfg.sx,
        y: cfg.sy,
        z: cfg.sz,
        startX: cfg.sx,
        startY: cfg.sy,
        startZ: cfg.sz,
        targetX: cfg.tx,
        targetY: cfg.ty,
        targetZ: cfg.tz,
        vx: (cfg.tx - cfg.sx) / flightTime,
        vy: (cfg.ty - cfg.sy) / flightTime,
        vz: (cfg.tz - cfg.sz) / flightTime,
        progress: 0,
        arcHeight: cfg.arcHeight,
        color: cfg.color,
        radius: cfg.radius,
        chainPoints: cfg.chainPoints,
        ttl: flightTime,
        maxTtl: flightTime,
        dmg: cfg.dmg,
        splashRadius: cfg.splashRadius ?? 0,
        slowDuration: cfg.slowDuration ?? 0,
        burnDps: cfg.burnDps ?? 0,
        burnDuration: cfg.burnDuration ?? 0,
        targetRebelId: cfg.targetRebelId,
        targetAllyId: cfg.targetAllyId,
        targetHeroId: cfg.targetHeroId,
        hitsGovernor: cfg.hitsGovernor,
        hitsStronghold: cfg.hitsStronghold,
        armorPierce: cfg.armorPierce ?? 0,
        isCrit: Boolean(cfg.isCrit),
        speed: cfg.speed,
        impacted: false,
      });
    };

    // =====================================================================
    // INPUT HANDLERS (VIRTUAL JOYSTICK, TAP-TO-SELECT, KEYBOARD)
    // =====================================================================
    const getStageCoords = (clientX: number, clientY: number) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) {
        return { sx: 0, sy: 0, nx: 0.5, ny: 0.5 };
      }
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return { sx, sy, nx: sx / rect.width, ny: sy / rect.height };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || state.phase !== 'playing' || state.modal) return;
      // Ignore clicks originating inside interactive HUD buttons/cards
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, .ks-selected-card, .ks-modal-panel')) {
        return;
      }
      audio.unlock();
      const { sx, sy } = getStageCoords(e.clientX, e.clientY);
      state.joyActive = true;
      state.joyPointerId = e.pointerId;
      state.joyOriginX = sx;
      state.joyOriginY = sy;
      state.joyCurX = sx;
      state.joyCurY = sy;
      state.joyStartTime = performance.now();
      state.joyMoved = false;
      stageRef.current?.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!state.joyActive || state.joyPointerId !== e.pointerId) return;
      const { sx, sy } = getStageCoords(e.clientX, e.clientY);
      state.joyCurX = sx;
      state.joyCurY = sy;
      if (!state.joyMoved && Math.hypot(sx - state.joyOriginX, sy - state.joyOriginY) > 10) {
        state.joyMoved = true;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!state.joyActive || (state.joyPointerId !== null && state.joyPointerId !== e.pointerId)) {
        return;
      }
      const wasTap = !state.joyMoved && performance.now() - state.joyStartTime < 300;
      const { nx, ny } = getStageCoords(e.clientX, e.clientY);

      state.joyActive = false;
      state.joyPointerId = null;
      state.joyMoved = false;

      if (wasTap && !state.modal && state.phase === 'playing') {
        const hit = sceneRef.current?.screenToWorld(nx, ny);
        if (hit) {
          // Check Stronghold tap
          if (distXZ(hit.x, hit.z, state.stronghold.x, state.stronghold.z) <= 3.3) {
            handleSelectPlotTag('stronghold');
            return;
          }
          // Check nearest plot tap
          let bestPlot: SimPlot | null = null;
          let bestD = 2.65;
          for (const plot of state.plots) {
            const d = distXZ(hit.x, hit.z, plot.x, plot.z);
            if (d < bestD) {
              bestD = d;
              bestPlot = plot;
            }
          }
          if (bestPlot) {
            handleSelectPlotTag(bestPlot.id);
          } else if (state.selectedPlotId) {
            handleClearSelectedPlot();
          }
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      // Avoid intercepting typing if an input ever exists
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const k = e.key.toLowerCase();
      // NEVER bind 'r' (App.tsx binds R to restart)
      if (k === 'r') return;

      if (
        k === 'arrowup' ||
        k === 'arrowdown' ||
        k === 'arrowleft' ||
        k === 'arrowright' ||
        k === ' '
      ) {
        e.preventDefault();
      }

      if (state.modal) {
        if (k === 'escape') {
          handleDismissModal();
          return;
        }
        const idx = Number(k) - 1;
        if (idx >= 0 && idx < state.modal.options.length) {
          handleSelectModalOption(state.modal.options[idx].id);
        }
        return;
      }

      state.keys.add(k);

      if (k === ' ') {
        audio.unlock();
        triggerMultiShot();
      } else if (k === 'f') {
        audio.unlock();
        triggerRoyalStomp();
      } else if (k === 'q') {
        audio.unlock();
        triggerAltarOrBarrage();
      } else if (k === 'g') {
        audio.unlock();
        triggerGoldenAegis();
      } else if (k === 'e') {
        audio.unlock();
        triggerEmoteMorale();
      } else if (k === 't') {
        audio.unlock();
        toggleRally();
      } else if (k === 'enter') {
        audio.unlock();
        startWave(true);
      } else if (k === 'escape') {
        handleClearSelectedPlot();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      state.keys.delete(e.key.toLowerCase());
    };

    const stageNode = stageRef.current;
    stageNode?.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // =====================================================================
    // SIMULATION TICK
    // =====================================================================
    const stepSimulation = (rawDt: number) => {
      if (pausedRef.current || state.phase !== 'playing') return;

      // Tactical 0.1x slow-mo while any Choice Modal (incl. Dawn Royal Decree) is open!
      const dt = state.modal ? rawDt * 0.1 : rawDt * state.gameSpeed;
      state.elapsed += dt;

      const dec = computeDecreeTotals(state.activeDecrees);
      const gov = state.governor;
      const sh = state.stronghold;

      // Timers
      state.cameraShake = Math.max(0, state.cameraShake - rawDt * 1.9);
      state.bannerTimer = Math.max(0, state.bannerTimer - rawDt);
      state.modalDismissCd = Math.max(0, state.modalDismissCd - rawDt);
      sh.bounce = Math.max(0, sh.bounce - dt * 2.6);
      sh.hitFlash = Math.max(0, sh.hitFlash - dt);
      sh.shieldTimer = Math.max(0, sh.shieldTimer - dt);

      gov.hitFlash = Math.max(0, gov.hitFlash - dt);
      gov.atkAnim = Math.max(0, gov.atkAnim - dt * 3.8);
      gov.stompAnim = Math.max(0, gov.stompAnim - dt * 2.4);
      gov.rapidFireActive = Math.max(0, gov.rapidFireActive - dt);
      gov.aegisTimer = Math.max(0, gov.aegisTimer - dt);
      gov.emoteTimer = Math.max(0, gov.emoteTimer - rawDt);
      gov.emoteMoraleTimer = Math.max(0, gov.emoteMoraleTimer - dt);

      state.rapidFireCd = Math.max(0, state.rapidFireCd - dt);
      state.secondWindCd = Math.max(0, state.secondWindCd - dt);
      state.stompCd = Math.max(0, state.stompCd - dt);
      state.altarCd = Math.max(0, state.altarCd - dt);
      state.aegisCd = Math.max(0, state.aegisCd - dt);
      state.emoteCd = Math.max(0, state.emoteCd - dt);

      // Dusk / night factor smoothly rises on boss waves
      const isBossActive =
        state.rebels.some((r) => r.isBoss) ||
        (state.inWave &&
          !state.endlessMode &&
          state.waveIdx === chapter.waves.length - 1);
      const targetNight = isBossActive ? 0.85 : 0;
      state.nightFactor += (targetNight - state.nightFactor) * Math.min(1, rawDt * 1.4);

      // 1. GOVERNOR MOVEMENT (WASD / ARROWS / VIRTUAL JOYSTICK)
      if (!gov.alive) {
        gov.respawnTimer -= dt;
        if (gov.respawnTimer <= 0) {
          const respawn = resolveGovernorSpawn(chapter);
          gov.alive = true;
          gov.hp = gov.maxHp;
          gov.x = respawn.x;
          gov.y = respawn.y;
          gov.z = respawn.z;
          audio.playUpgrade();
          pushShockwave('level_up', gov.x, gov.y + 0.15, gov.z, 2.8, '#38BDF8');
          pushPop(gov.x, gov.y + 2.4, gov.z, 'GOVERNOR RETURNED!', '#7DD3FC', 'status', 1.1);
        }
      } else {
        let ix = 0;
        let iz = 0;
        if (state.keys.has('w') || state.keys.has('arrowup')) iz -= 1;
        if (state.keys.has('s') || state.keys.has('arrowdown')) iz += 1;
        if (state.keys.has('a') || state.keys.has('arrowleft')) ix -= 1;
        if (state.keys.has('d') || state.keys.has('arrowright')) ix += 1;

        if (state.joyActive && state.joyMoved && !state.modal) {
          const jdx = state.joyCurX - state.joyOriginX;
          const jdy = state.joyCurY - state.joyOriginY;
          const mag = Math.hypot(jdx, jdy);
          if (mag > 6) {
            const strength = Math.min(1, mag / 34);
            ix += (jdx / mag) * strength;
            iz += (jdy / mag) * strength;
          }
        }

        const inputMag = Math.hypot(ix, iz);
        const speedBonus = 1 + (loadoutRef.current?.heroCustom?.speedBonusPct ?? 0) / 100;
        const moveSpeed = 7.4 * speedBonus;
        if (inputMag > 0.05) {
          const nx = ix / Math.max(1, inputMag);
          const nz = iz / Math.max(1, inputMag);
          const speedFactor = Math.min(1, inputMag);
          gov.vx = nx * moveSpeed * speedFactor;
          gov.vz = nz * moveSpeed * speedFactor;
          gov.x = clamp(gov.x + gov.vx * dt, PLAYABLE_MIN_X, PLAYABLE_MAX_X);
          gov.z = clamp(gov.z + gov.vz * dt, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z);
          gov.rotY = yawTo(nx, nz);
          gov.moving = true;
          gov.speedRatio = speedFactor;
          gov.walkPhase += dt * 7.5 * speedFactor;
        } else {
          gov.vx = 0;
          gov.vz = 0;
          gov.moving = false;
          gov.speedRatio = 0;
        }

        // Gentle out-of-combat regen for Governor
        if (gov.blockedCount === 0 && gov.hp < gov.maxHp) {
          gov.hp = Math.min(gov.maxHp, gov.hp + (state.inWave ? 4.5 : 18) * dt);
        }
      }

      // 2. MAGNETIC GROUND COIN COLLECTION
      for (let i = state.groundCoins.length - 1; i >= 0; i--) {
        const c = state.groundCoins[i];
        c.age += dt;
        const d = distXZ(gov.x, gov.z, c.x, c.z);
        if (gov.alive && (d < 5.6 || c.magnetized)) {
          c.magnetized = true;
          const pullSpeed = 12 + c.age * 4;
          if (d > 0.05) {
            c.x += ((gov.x - c.x) / d) * pullSpeed * dt;
            c.z += ((gov.z - c.z) / d) * pullSpeed * dt;
          }
        }
        if ((gov.alive && d < 1.15) || c.age > 24) {
          state.gold += c.value;
          audio.playCoin();
          pushPop(gov.x, gov.y + 2.1, gov.z, `+${c.value}🪙`, '#FACC15', 'gold', 0.92);
          state.groundCoins.splice(i, 1);
        }
      }

      // 3. STAND-TO-POUR GOLD CONSTRUCTION (STRONGHOLD & ALL PLOTS)
      state.pourAcc += dt;
      const standingSh =
        gov.alive && distXZ(gov.x, gov.z, sh.x, sh.z) <= 3.5 && sh.level < sh.maxLevel;
      sh.isGovernorStanding = standingSh;

      if (standingSh && !state.modal && state.gold > 0 && state.pourAcc >= 0.065) {
        state.pourAcc = 0;
        const chunk = Math.max(2, Math.ceil(sh.nextCost / 14));
        const step = Math.min(chunk, state.gold, sh.nextCost - sh.invested);
        if (step > 0) {
          state.gold -= step;
          sh.invested += step;
          sh.pourProgress = clamp(sh.invested / Math.max(1, sh.nextCost), 0, 1);
          pushCoinArc(gov.x, gov.y + 1.35, gov.z, sh.x, sh.y + 1.2, sh.z, 3.0);
          audio.playPop(true);
        }
        if (sh.invested >= sh.nextCost) {
          completeStrongholdUpgrade();
        }
      }

      for (const plot of state.plots) {
        plot.recoil = Math.max(0, plot.recoil - dt * 4.5);
        plot.slowedTimer = Math.max(0, plot.slowedTimer - dt);
        const standing =
          gov.alive &&
          plot.level < plot.maxLevel &&
          distXZ(gov.x, gov.z, plot.x, plot.z) <= 2.55;
        plot.isGovernorStanding = standing;

        if (!standing || state.modal) continue;

        // Open branch picker if standing on an empty branchable plot with >= 4 gold
        if (plot.level === 0 && state.modalDismissCd <= 0 && state.gold >= 4) {
          if (plot.category === 'tower' && plot.towerBranch === 'none') {
            openOrQueueModal(buildTowerBranchModal(plot.id, plot.nextCost));
            break;
          }
          if (plot.category === 'barracks' && plot.barracksBranch === 'none') {
            openOrQueueModal(buildBarracksBranchModal(plot.id, plot.nextCost));
            break;
          }
          if (plot.category === 'altar' && !plot.altarKind) {
            openOrQueueModal(buildAltarKindModal(plot.id, plot.nextCost));
            break;
          }
        }

        if (state.gold > 0 && state.pourAcc >= 0.065) {
          state.pourAcc = 0;
          const chunk = Math.max(2, Math.ceil(plot.nextCost / 12));
          const step = Math.min(chunk, state.gold, plot.nextCost - plot.invested);
          if (step > 0) {
            state.gold -= step;
            plot.invested += step;
            plot.pourProgress = clamp(plot.invested / Math.max(1, plot.nextCost), 0, 1);
            pushCoinArc(gov.x, gov.y + 1.3, gov.z, plot.x, plot.y + 0.85, plot.z, 2.5);
            audio.playPop(true);
          }
          if (plot.invested >= plot.nextCost) {
            completePlotUpgrade(plot);
            break;
          }
        }
      }

      // 4. WAVE SPAWN QUEUE & BETWEEN-WAVE PREP / DAWN DECREE
      if (!state.inWave) {
        if (!state.modal) {
          state.betweenWaveTimer -= dt;
          if (state.betweenWaveTimer <= 0) {
            startWave(false);
          }
        }
      } else {
        for (let i = state.spawnQueue.length - 1; i >= 0; i--) {
          state.spawnQueue[i].delay -= dt;
          if (state.spawnQueue[i].delay <= 0) {
            const item = state.spawnQueue.splice(i, 1)[0];
            spawnRebel(item.routeIdx, item.kind);
          }
        }

        // Wave Cleared Check!
        if (state.spawnQueue.length === 0 && state.rebels.length === 0) {
          state.inWave = false;

          // Sweep remaining ground coins into Governor's pocket
          for (const c of state.groundCoins) {
            c.magnetized = true;
          }

          // Top up Barracks & heal Heroes slightly at Dawn
          for (const plot of state.plots) {
            if (plot.category === 'barracks' && plot.level > 0) {
              topUpBarracksSoldiers(plot);
            }
          }
          for (const h of state.heroes) {
            if (h.alive) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.35);
          }
          if (dec.secondWindHealPct > 0) {
            const heal = Math.round(sh.maxHp * dec.secondWindHealPct);
            sh.hp = Math.min(sh.maxHp, sh.hp + heal);
            pushPop(sh.x, sh.y + 3.4, sh.z, `+${heal} DAWN MEND`, '#34D399', 'heal', 1.15);
          }

          if (!state.endlessMode) {
            state.waveIdx += 1;
            if (state.waveIdx >= chapter.waves.length) {
              // VICTORY! Compute 3-Chest Base HP Bonus (>=40% -> 1.25x, >=80% -> 1.6x)
              state.phase = 'won';
              const hpRatio = sh.hp / Math.max(1, sh.maxHp);
              const chestBonus = hpRatio >= 0.8 ? 1.6 : hpRatio >= 0.4 ? 1.25 : 1.0;
              const totalCoins = Math.round((90 + chapter.id * 24) * rewardMult * chestBonus);
              state.score += Math.round(sh.hp * 2.2);
              audio.playWin();
              publishArcadeHud();
              syncUiNow();
              onWinRef.current(totalCoins, Math.round(state.score));
              return;
            }
          }

          // Dawn between waves: roll 3-card Royal Decree draft!
          state.betweenWaveTimer = 10.0;
          const waveLabel = state.endlessMode
            ? `Endless Wave ${state.endlessWave} Cleared`
            : `Wave ${state.waveIdx}/${chapter.waves.length} Cleared`;
          state.bannerText = `${waveLabel.toUpperCase()} — CHOOSE A ROYAL DECREE!`;
          state.bannerTimer = 2.8;
          audio.playGatePositive();

          const decreeModal = buildRoyalDecreeModal(state.activeDecrees, waveLabel);
          if (decreeModal) {
            openOrQueueModal(decreeModal);
          }
          publishArcadeHud();
        }
      }

      // 5. GOVERNOR AUTO-ATTACK (GROUND & AIRBORNE)
      const moraleHaste = gov.emoteMoraleTimer > 0 ? 1.2 : 1.0;
      const sovHaste = state.sovereignAuraUnlocked ? 1.25 : 1.0;
      const sovDmg = state.sovereignAuraUnlocked ? 1.25 : 1.0;

      if (gov.alive) {
        state.govBowCd -= dt * moraleHaste * sovHaste;
        if (state.govBowCd <= 0 && state.rebels.length > 0) {
          const govRange = 9.2;
          let target: SimRebel | null = null;
          let bestDist = govRange;
          for (const r of state.rebels) {
            const d = distXZ(gov.x, gov.z, r.x, r.z);
            if (d < bestDist) {
              bestDist = d;
              target = r;
            }
          }
          if (target) {
            const rapid = gov.rapidFireActive > 0;
            state.govBowCd = rapid ? 0.16 : 0.42;
            gov.atkAnim = 1.0;
            if (!gov.moving) {
              gov.rotY = yawTo(target.x - gov.x, target.z - gov.z);
            }

            const bowLv = getUpgradeLv('ks-bow');
            const customAtk = (loadoutRef.current?.heroCustom?.atkBonusPct ?? 0) / 100;
            const baseDmg =
              26 * (1 + bowLv * 0.25 + dec.govDmgPct + customAtk) * sovDmg;

            const extraVolley = dec.extraVolleyArrows;
            const shotCount =
              (rapid && state.rapidFireUnlocked ? 3 : 1) + extraVolley;
            const spreadStep = 0.15;
            const baseAngle = Math.atan2(target.x - gov.x, target.z - gov.z);
            const projColor =
              loadoutRef.current?.trailSkin.primary ??
              loadoutRef.current?.heroCustom?.weapon.accent ??
              '#FACC15';

            for (let s = 0; s < shotCount; s++) {
              const offset = (s - (shotCount - 1) / 2) * spreadStep;
              const ang = baseAngle + offset;
              const flightDist = Math.max(3.5, bestDist);
              const tx = s === Math.floor(shotCount / 2) ? target.x : gov.x + Math.sin(ang) * flightDist;
              const tz = s === Math.floor(shotCount / 2) ? target.z : gov.z + Math.cos(ang) * flightDist;
              const isCrit = Math.random() < getCritChance();

              spawnProjectile({
                kind: dec.fireDotDps > 0 ? 'fire_arrow' : 'governor_shot',
                fromEnemy: false,
                sx: gov.x,
                sy: gov.y + 1.45,
                sz: gov.z,
                tx,
                ty: target.flying ? target.y : 0.9,
                tz,
                speed: 26,
                arcHeight: 0.7,
                color: dec.fireDotDps > 0 ? '#FB923C' : projColor,
                radius: 0.18,
                dmg: isCrit ? baseDmg * 1.7 : baseDmg,
                targetRebelId: s === Math.floor(shotCount / 2) ? target.id : undefined,
                burnDps: dec.fireDotDps,
                burnDuration: dec.fireDotDps > 0 ? 3.0 : 0,
                slowDuration: dec.slowPct > 0 ? 2.0 : 0,
                armorPierce: 0.2,
                isCrit,
              });
            }
            audio.playShoot(rapid ? 1.25 : 1.0);
          }
        }
      }

      // 6. TOWERS, GOLD MINES, BARRACKS & ALTARS
      const towerUpgradeMult = 1 + getUpgradeLv('ks-towers') * 0.14;
      for (const plot of state.plots) {
        if (plot.level <= 0) continue;

        // GOLD MINE
        if (plot.category === 'mine') {
          if (state.inWave) {
            plot.mineTimer -= dt;
            if (plot.mineTimer <= 0) {
              plot.mineTimer = MINE_TICK_INTERVAL;
              const baseIncome = MINE_INCOME_PER_TICK[plot.level] ?? 5;
              const earned = Math.max(2, Math.round(baseIncome * (1 + dec.mineIncomePct)));
              state.gold += earned;
              pushCoinArc(plot.x, plot.y + 1.2, plot.z, gov.x, gov.y + 1.4, gov.z, 3.0);
              audio.playCoin();
              pushPop(plot.x, plot.y + 2.4, plot.z, `+${earned}🪙`, '#FACC15', 'gold', 0.95);
            }
          }
          continue;
        }

        // BARRACKS
        if (plot.category === 'barracks' && plot.barracksBranch !== 'none') {
          const def = BARRACKS_BRANCHES[plot.barracksBranch];
          const maxSoldiers = BARRACKS_MAX_SOLDIERS[plot.level] ?? 2;
          const activeCount = state.allies.filter((a) => a.plotId === plot.id).length;
          if (activeCount < maxSoldiers) {
            plot.spawnCd -= dt * (1 + dec.barracksSpawnRatePct);
            if (plot.spawnCd <= 0) {
              plot.spawnCd = def.spawnCd;
              spawnSoldierForBarracks(plot);
            }
          }
          continue;
        }

        // ALTAR PASSIVE AUTO-PULSE IN COMBAT
        if (plot.category === 'altar') {
          if (state.inWave && state.rebels.length > 0) {
            const def = ALTAR_DEFS[plot.altarKind ?? 'flame'];
            plot.altarAutoCd -= dt;
            if (plot.altarAutoCd <= 0) {
              plot.altarAutoCd = Math.max(5.5, def.cooldown * (1.05 - (plot.level - 1) * 0.12));
              fireAltarPulse(plot);
            }
          }
          continue;
        }

        // DEFENSE TOWERS (ARROW, CANNON, TESLA, FROST OBELISK)
        if (plot.category === 'tower' && plot.towerBranch !== 'none') {
          const bDef = TOWER_BRANCHES[plot.towerBranch];
          const sDef = plot.towerSpec !== 'none' ? TOWER_SPECS[plot.towerSpec] : null;

          // Aura boosts from nearby Chenko / Saul / Flame Altar
          let auraDmg = 1.0;
          let auraRate = moraleHaste * sovHaste * (plot.slowedTimer > 0 ? 0.72 : 1.0);
          for (const h of state.heroes) {
            if (!h.alive) continue;
            if (h.heroId === 'chenko' && distXZ(h.x, h.z, plot.x, plot.z) <= 7.5) {
              auraDmg += h.auraActive ? 0.4 : 0.25;
            } else if (h.heroId === 'saul' && distXZ(h.x, h.z, plot.x, plot.z) <= 7.5) {
              auraRate *= 1.18;
            }
          }
          for (const ap of state.plots) {
            if (
              ap.category === 'altar' &&
              ap.level > 0 &&
              ap.altarKind === 'flame' &&
              distXZ(ap.x, ap.z, plot.x, plot.z) <= 7.5
            ) {
              auraDmg += 0.12 * ap.level;
            }
          }

          const range =
            bDef.baseRange +
            (TOWER_LEVEL_RANGE_BONUS[plot.level] ?? 0) +
            (sDef?.rangeBonus ?? 0);

          // Frost Obelisk passive chill aura slows nearby rebels continuously
          if (plot.towerBranch === 'frost_obelisk' && state.rebels.length > 0) {
            const auraRad = 3.8 + plot.level * 0.55;
            for (const r of state.rebels) {
              if (distXZ(plot.x, plot.z, r.x, r.z) <= auraRad) {
                r.slowTimer = Math.max(r.slowTimer, 0.65);
              }
            }
          }

          plot.atkCd -= dt * auraRate * (sDef?.rateMult ?? 1);
          if (plot.atkCd > 0 || state.rebels.length === 0) continue;

          // Target selection: prioritize furthest rebel along lane (largest Z) inside range
          let bestTarget: SimRebel | null = null;
          let bestScore = -Infinity;
          for (const r of state.rebels) {
            if (r.flying && !bDef.canHitAir) continue;
            const d = distXZ(plot.x, plot.z, r.x, r.z);
            if (d > range) continue;
            // Anti-air towers favor flyers slightly so bats/wyverns get focused
            const score = r.z + (r.flying && bDef.canHitAir ? 5.5 : 0) + (r.isBoss ? 2.5 : 0);
            if (score > bestScore) {
              bestScore = score;
              bestTarget = r;
            }
          }

          if (!bestTarget) continue;

          plot.atkCd = bDef.baseRate;
          plot.turretYaw = yawTo(bestTarget.x - plot.x, bestTarget.z - plot.z);
          plot.recoil = 1.0;

          const dmg =
            bDef.baseDmg *
            (TOWER_LEVEL_DMG_MULT[plot.level] ?? 1) *
            (sDef?.dmgMult ?? 1) *
            towerUpgradeMult *
            (1 + dec.towerDmgPct) *
            auraDmg *
            sovDmg;
          const critExtra = sDef?.critChanceBonus ?? 0;

          const originY = plot.y + 2.45 + plot.level * 0.25;

          if (plot.towerBranch === 'tesla') {
            // INSTANT CHAIN LIGHTNING across chainTargets!
            const maxChains = (bDef.chainTargets ?? 3) + (sDef?.chainBonus ?? 0);
            const hitIds = new Set<number>([bestTarget.id]);
            const chainUnits: SimRebel[] = [bestTarget];
            let curr = bestTarget;
            while (chainUnits.length < maxChains) {
              let next: SimRebel | null = null;
              let nextD = 5.6;
              for (const cand of state.rebels) {
                if (hitIds.has(cand.id) || cand.hp <= 0) continue;
                const d = distXZ(curr.x, curr.z, cand.x, cand.z);
                if (d < nextD) {
                  nextD = d;
                  next = cand;
                }
              }
              if (!next) break;
              hitIds.add(next.id);
              chainUnits.push(next);
              curr = next;
            }

            const chainPoints: WorldPos3D[] = [
              { x: plot.x, y: originY + 0.5, z: plot.z },
            ];
            chainUnits.forEach((u, idx) => {
              const decay = Math.pow(0.86, idx);
              const isCrit = Math.random() < getCritChance(critExtra);
              damageRebel(u, (isCrit ? dmg * 1.65 : dmg) * decay, {
                armorPierce: 0.75,
                isCrit,
                slowDuration: dec.slowPct > 0 ? 1.8 : 0,
              });
              chainPoints.push({
                x: u.x,
                y: u.flying ? u.y : 1.1,
                z: u.z,
              });
            });

            spawnProjectile({
              kind: 'lightning',
              fromEnemy: false,
              sx: plot.x,
              sy: originY + 0.5,
              sz: plot.z,
              tx: bestTarget.x,
              ty: bestTarget.flying ? bestTarget.y : 1.1,
              tz: bestTarget.z,
              speed: 99,
              arcHeight: 0,
              color: sDef ? '#93C5FD' : '#38BDF8',
              radius: 0.15,
              dmg: 0,
              chainPoints,
              ttl: 0.24,
            });
            pushShockwave('lightning', bestTarget.x, bestTarget.flying ? bestTarget.y : 0.2, bestTarget.z, 1.9, '#38BDF8');
            audio.playZap();
          } else if (plot.towerBranch === 'cannon') {
            const kind: ProjectileKind =
              plot.towerSpec === 'blazing'
                ? 'blazing_shell'
                : plot.towerSpec === 'cryo'
                  ? 'cryo_shell'
                  : 'cannonball';
            const splash =
              ((bDef.splashRadius ?? 2.8) + (sDef?.splashBonus ?? 0)) *
              (1 + dec.splashRadiusPct);
            const isCrit = Math.random() < getCritChance(critExtra);
            spawnProjectile({
              kind,
              fromEnemy: false,
              sx: plot.x,
              sy: originY,
              sz: plot.z,
              tx: bestTarget.x,
              ty: 0.5,
              tz: bestTarget.z,
              speed: 14.5,
              arcHeight: 2.8,
              color:
                kind === 'blazing_shell'
                  ? '#F97316'
                  : kind === 'cryo_shell'
                    ? '#38BDF8'
                    : '#334155',
              radius: 0.34,
              dmg: isCrit ? dmg * 1.65 : dmg,
              splashRadius: splash,
              burnDps: (sDef?.burnDps ?? 0) + dec.fireDotDps,
              burnDuration: sDef?.burnDps || dec.fireDotDps ? 3.2 : 0,
              slowDuration: kind === 'cryo_shell' ? 3.4 : dec.slowPct > 0 ? 1.8 : 0,
              armorPierce: 0.35,
              isCrit,
            });
            audio.playExplosion();
          } else if (plot.towerBranch === 'frost_obelisk') {
            const splash =
              ((bDef.splashRadius ?? 2.6) + (sDef?.splashBonus ?? 0)) *
              (1 + dec.splashRadiusPct);
            const slowDur = (bDef.slowDuration ?? 2.8) + (sDef ? 1.6 : 0);
            const isCrit = Math.random() < getCritChance(critExtra);
            spawnProjectile({
              kind: 'frost_shard',
              fromEnemy: false,
              sx: plot.x,
              sy: originY + 0.35,
              sz: plot.z,
              tx: bestTarget.x,
              ty: bestTarget.flying ? bestTarget.y : 0.9,
              tz: bestTarget.z,
              speed: 19,
              arcHeight: 1.0,
              color: '#67E8F9',
              radius: 0.24,
              dmg: isCrit ? dmg * 1.6 : dmg,
              splashRadius: splash,
              slowDuration: slowDur,
              armorPierce: 0.3,
              targetRebelId: bestTarget.id,
              isCrit,
            });
            audio.playFreeze();
          } else {
            // Arrow Watchtower (Normal, Musketeer, Ranger twin arrows!)
            const isMusketeer = plot.towerSpec === 'musketeer';
            const isRanger = plot.towerSpec === 'ranger';
            const shots = isRanger ? 2 : 1;
            const kind: ProjectileKind = isMusketeer
              ? 'musket'
              : dec.fireDotDps > 0
                ? 'fire_arrow'
                : 'arrow';

            for (let i = 0; i < shots; i++) {
              const isCrit = Math.random() < getCritChance(critExtra);
              spawnProjectile({
                kind,
                fromEnemy: false,
                sx: plot.x + (i === 1 ? 0.3 : 0),
                sy: originY,
                sz: plot.z,
                tx: bestTarget.x + (i === 1 ? (Math.random() - 0.5) * 0.4 : 0),
                ty: bestTarget.flying ? bestTarget.y : 0.9,
                tz: bestTarget.z,
                speed: isMusketeer ? 34 : 25,
                arcHeight: isMusketeer ? 0.25 : 0.95,
                color: isMusketeer
                  ? '#FACC15'
                  : dec.fireDotDps > 0
                    ? '#FB923C'
                    : '#4ADE80',
                radius: 0.16,
                dmg: isCrit ? dmg * 1.75 : dmg,
                targetRebelId: bestTarget.id,
                burnDps: dec.fireDotDps,
                burnDuration: dec.fireDotDps > 0 ? 3.0 : 0,
                slowDuration: dec.slowPct > 0 ? 2.0 : 0,
                armorPierce: isMusketeer ? 0.6 : 0.1,
                isCrit,
              });
            }
            audio.playShoot(isMusketeer ? 0.72 : 1.15);
          }
        }
      }

      // 7. RECRUITED KINGSHOT HEROES AI & SIGNATURE ABILITIES
      const heroMults = getHeroStatMult();
      for (const h of state.heroes) {
        const def = HERO_DEFS[h.heroId];
        h.hitFlash = Math.max(0, h.hitFlash - dt);
        h.atkAnim = Math.max(0, h.atkAnim - dt * 3.5);
        h.abilityAnim = Math.max(0, h.abilityAnim - dt * 2.0);
        if (h.abilityAnim <= 0) h.auraActive = false;

        if (!h.alive) {
          h.respawnTimer -= dt;
          if (h.respawnTimer <= 0) {
            h.alive = true;
            h.hp = h.maxHp;
            h.x = h.homeX;
            h.z = h.homeZ;
            pushShockwave('level_up', h.x, 0.2, h.z, 2.4, def.accent);
          }
          continue;
        }

        // Determine desired anchor based on Rally Mode
        const anchorX =
          gov.rallyMode === 'follow' && gov.alive
            ? clamp(gov.x + (h.id % 2 === 0 ? -1.9 : 1.9), PLAYABLE_MIN_X, PLAYABLE_MAX_X)
            : h.homeX;
        const anchorZ =
          gov.rallyMode === 'follow' && gov.alive
            ? clamp(gov.z - 1.4, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z)
            : h.homeZ;

        // Find target rebel
        let target: SimRebel | null = null;
        let bestD = Math.max(def.range + 4.5, 9.5);
        for (const r of state.rebels) {
          if (r.flying && !def.canHitAir) continue;
          const d = distXZ(h.x, h.z, r.x, r.z);
          if (d < bestD) {
            bestD = d;
            target = r;
          }
        }

        // Move toward target if melee / out of range, else hold anchor
        let moveX = anchorX;
        let moveZ = anchorZ;
        if (target && bestD > def.range * 0.85) {
          moveX = target.x;
          moveZ = target.z;
        }
        const dm = distXZ(h.x, h.z, moveX, moveZ);
        if (dm > 0.35 && (!target || bestD > def.range * 0.85)) {
          const step = Math.min(dm, def.moveSpeed * dt);
          h.x = clamp(h.x + ((moveX - h.x) / dm) * step, PLAYABLE_MIN_X, PLAYABLE_MAX_X);
          h.z = clamp(h.z + ((moveZ - h.z) / dm) * step, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z);
          h.rotY = yawTo(moveX - h.x, moveZ - h.z);
          h.walkPhase += dt * 6.5;
        }

        // Signature Hero Ability!
        h.abilityCd -= dt;
        if (h.abilityCd <= 0 && (state.rebels.length > 0 || h.heroId === 'gordon')) {
          if (h.heroId === 'gordon' && (sh.hp < sh.maxHp * 0.96 || gov.hp < gov.maxHp * 0.9)) {
            h.abilityCd = def.abilityCd;
            h.abilityAnim = 1.0;
            const heal = Math.round(75 * heroMults.dmg);
            sh.hp = Math.min(sh.maxHp, sh.hp + heal);
            if (gov.alive) gov.hp = Math.min(gov.maxHp, gov.hp + heal * 0.7);
            for (const o of state.heroes) if (o.alive) o.hp = Math.min(o.maxHp, o.hp + heal * 0.7);
            pushShockwave('heal', h.x, 0.2, h.z, 4.8, '#10B981');
            pushPop(h.x, 2.5, h.z, `SANCTUARY +${heal}`, '#34D399', 'heal', 1.05);
          } else if (target && bestD <= def.range + 2.5) {
            h.abilityCd = def.abilityCd;
            h.abilityAnim = 1.0;
            const dmg = def.dmg * heroMults.dmg * 1.85;
            if (h.heroId === 'howard') {
              pushShockwave('stomp', h.x, 0.2, h.z, 4.2, '#3B82F6');
              for (const r of state.rebels) {
                if (!r.flying && distXZ(h.x, h.z, r.x, r.z) <= 4.2) {
                  damageRebel(r, dmg, { stunDuration: 2.0, armorPierce: 0.35 });
                }
              }
              pushPop(h.x, 2.6, h.z, 'BASTION SLAM!', '#60A5FA', 'shout', 1.05);
              audio.playExplosion();
            } else if (h.heroId === 'quinn') {
              const targets = state.rebels
                .filter((r) => distXZ(h.x, h.z, r.x, r.z) <= def.range + 2)
                .slice(0, 4);
              for (const t of targets) {
                spawnProjectile({
                  kind: 'arrow',
                  fromEnemy: false,
                  sx: h.x,
                  sy: 1.4,
                  sz: h.z,
                  tx: t.x,
                  ty: t.flying ? t.y : 0.9,
                  tz: t.z,
                  speed: 28,
                  arcHeight: 0.6,
                  color: '#4ADE80',
                  radius: 0.18,
                  dmg,
                  targetRebelId: t.id,
                  armorPierce: 0.35,
                  isCrit: true,
                });
              }
              audio.playShoot(1.3);
            } else if (h.heroId === 'chenko') {
              h.auraActive = true;
              pushShockwave('level_up', h.x, 0.2, h.z, 6.2, '#A855F7');
              pushPop(h.x, 2.6, h.z, 'IMPERIUM WARCRY!', '#C084FC', 'shout', 1.05);
              const targets = state.rebels
                .filter((r) => distXZ(h.x, h.z, r.x, r.z) <= def.range + 2)
                .slice(0, 3);
              for (const t of targets) {
                spawnProjectile({
                  kind: 'javelin',
                  fromEnemy: false,
                  sx: h.x,
                  sy: 1.45,
                  sz: h.z,
                  tx: t.x,
                  ty: t.flying ? t.y : 0.9,
                  tz: t.z,
                  speed: 24,
                  arcHeight: 0.7,
                  color: '#C084FC',
                  radius: 0.2,
                  dmg,
                  targetRebelId: t.id,
                  armorPierce: 0.65,
                });
              }
              audio.playSlash();
            } else if (h.heroId === 'jabel') {
              const near = state.rebels
                .filter((r) => !r.flying && distXZ(h.x, h.z, r.x, r.z) <= 4.5)
                .slice(0, 4);
              for (const t of near) {
                damageRebel(t, dmg * 1.15, { isCrit: true, armorPierce: 0.55 });
              }
              pushShockwave('stomp', h.x, 0.2, h.z, 3.4, '#EC4899');
              pushPop(h.x, 2.6, h.z, 'PHANTOM FLURRY!', '#F472B6', 'crit', 1.1);
              audio.playSlash();
            } else if (h.heroId === 'saul') {
              const targets = state.rebels
                .filter((r) => distXZ(h.x, h.z, r.x, r.z) <= def.range + 2)
                .slice(0, 3);
              for (const t of targets) {
                spawnProjectile({
                  kind: 'blazing_shell',
                  fromEnemy: false,
                  sx: h.x,
                  sy: 1.5,
                  sz: h.z,
                  tx: t.x,
                  ty: t.flying ? t.y : 0.8,
                  tz: t.z,
                  speed: 17,
                  arcHeight: 2.0,
                  color: '#F59E0B',
                  radius: 0.3,
                  dmg,
                  splashRadius: 2.6,
                  armorPierce: 0.4,
                });
              }
              audio.playExplosion();
            }
          }
        }

        // Basic Attack
        h.atkCd -= dt * moraleHaste * sovHaste;
        if (target && bestD <= def.range && h.atkCd <= 0) {
          h.atkCd = def.atkRate;
          h.atkAnim = 1.0;
          h.rotY = yawTo(target.x - h.x, target.z - h.z);
          const isCrit = Math.random() < getCritChance(h.heroId === 'jabel' ? 0.3 : 0.06);
          const dmg = def.dmg * heroMults.dmg * (isCrit ? 1.75 : 1.0);

          if (def.range <= 2.8) {
            damageRebel(target, dmg, { isCrit, armorPierce: h.heroId === 'jabel' ? 0.45 : 0.2 });
            audio.playSlash();
          } else {
            const pKind: ProjectileKind =
              h.heroId === 'gordon'
                ? 'heal_orb'
                : h.heroId === 'chenko'
                  ? 'javelin'
                  : h.heroId === 'saul'
                    ? 'cannonball'
                    : 'arrow';
            spawnProjectile({
              kind: pKind,
              fromEnemy: false,
              sx: h.x,
              sy: 1.4,
              sz: h.z,
              tx: target.x,
              ty: target.flying ? target.y : 0.9,
              tz: target.z,
              speed: pKind === 'cannonball' ? 16 : 24,
              arcHeight: pKind === 'cannonball' ? 1.8 : 0.65,
              color: def.accent,
              radius: pKind === 'cannonball' ? 0.28 : 0.18,
              dmg,
              splashRadius: h.heroId === 'saul' ? 2.0 : 0,
              targetRebelId: target.id,
              armorPierce: h.heroId === 'chenko' ? 0.45 : 0.15,
              isCrit,
            });
          }
        }

        // Gentle regen between waves
        if (!state.inWave && h.hp < h.maxHp) {
          h.hp = Math.min(h.maxHp, h.hp + 20 * dt);
        }
      }

      // 8. BARRACKS ALLIES AI
      for (let i = state.allies.length - 1; i >= 0; i--) {
        const a = state.allies[i];
        const def = BARRACKS_BRANCHES[a.kind];
        a.hitFlash = Math.max(0, a.hitFlash - dt);
        a.atkAnim = Math.max(0, a.atkAnim - dt * 3.8);

        const homeX =
          gov.rallyMode === 'follow' && gov.alive
            ? clamp(gov.x + Math.cos(a.id * 1.7) * 2.2, PLAYABLE_MIN_X, PLAYABLE_MAX_X)
            : a.rallyX;
        const homeZ =
          gov.rallyMode === 'follow' && gov.alive
            ? clamp(gov.z + Math.sin(a.id * 1.7) * 2.2, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z)
            : a.rallyZ;

        // Find nearest ground rebel
        let target: SimRebel | null = null;
        let bestD = a.kind === 'cavalry' ? 8.5 : 5.5;
        for (const r of state.rebels) {
          if (r.flying) continue;
          const d = distXZ(a.x, a.z, r.x, r.z);
          if (d < bestD) {
            bestD = d;
            target = r;
          }
        }

        const goalX = target ? target.x : homeX;
        const goalZ = target ? target.z : homeZ;
        const dGoal = distXZ(a.x, a.z, goalX, goalZ);
        if (dGoal > (target ? 1.25 : 0.45)) {
          const step = Math.min(dGoal, def.speed * dt);
          a.x = clamp(a.x + ((goalX - a.x) / dGoal) * step, PLAYABLE_MIN_X, PLAYABLE_MAX_X);
          a.z = clamp(a.z + ((goalZ - a.z) / dGoal) * step, PLAYABLE_MIN_Z, PLAYABLE_MAX_Z);
          a.rotY = yawTo(goalX - a.x, goalZ - a.z);
          a.walkPhase += dt * 7.0;
        }

        a.atkCd -= dt * moraleHaste;
        if (target && bestD <= 1.55 && a.atkCd <= 0) {
          a.atkCd = def.atkRate;
          a.atkAnim = 1.0;
          a.rotY = yawTo(target.x - a.x, target.z - a.z);
          const dmg = def.dmg * (1 + (a.level - 1) * 0.35) * sovDmg;
          damageRebel(target, dmg, { armorPierce: a.kind === 'cavalry' ? 0.3 : 0.1 });
        }

        if (a.hp <= 0) {
          state.allies.splice(i, 1);
        }
      }

      // 9. REBELS MOVEMENT, TANK-CLUMP BLOCKING, COMBAT & BOSS SKILLS
      let govBlocked = 0;
      const heroBlockCount = new Map<number, number>();
      const allyBlockCount = new Map<number, number>();

      for (let i = state.rebels.length - 1; i >= 0; i--) {
        const r = state.rebels[i];
        r.hitFlash = Math.max(0, r.hitFlash - dt);
        r.atkAnim = Math.max(0, r.atkAnim - dt * 3.5);
        r.slowTimer = Math.max(0, r.slowTimer - dt);
        r.stunTimer = Math.max(0, r.stunTimer - dt);

        if (r.burnTimer > 0) {
          r.burnTimer = Math.max(0, r.burnTimer - dt);
          r.hp -= Math.max(8, r.burnDps) * dt;
        }

        if (r.hp <= 0) {
          handleRebelDeath(r);
          state.rebels.splice(i, 1);
          continue;
        }

        if (r.flying) r.wingPhase += dt * 6.0;

        // Boss Phase 2 & Special Skills
        if (r.isBoss && r.bossSkill) {
          if (r.hp <= r.maxHp * 0.5 && r.bossPhase === 1) {
            r.bossPhase = 2;
            state.cameraShake = Math.max(state.cameraShake, 0.55);
            pushShockwave('boss_slam', r.x, 0.25, r.z, 5.2, '#F43F5E');
            pushPop(r.x, 3.4, r.z, `${REBEL_STATS[r.kind].name} ENRAGED!`, '#FB7185', 'shout', 1.25);
          }
          r.bossSkillCd -= dt * (r.bossPhase === 2 ? 1.35 : 1.0);
          if (r.bossSkillCd <= 0 && r.stunTimer <= 0) {
            r.bossSkillCd = 7.5;
            if (r.bossSkill === 'captain') {
              pushShockwave('boss_slam', r.x, 0.2, r.z, 4.2, '#EF4444');
              spawnRebel(r.routeIdx, 'vanguard');
              spawnRebel(r.routeIdx, 'wolf');
              pushPop(r.x, 3.2, r.z, 'REINFORCEMENTS!', '#FCA5A5', 'shout', 1.1);
            } else if (r.bossSkill === 'alchemist') {
              const tx = gov.alive ? gov.x : sh.x;
              const tz = gov.alive ? gov.z : sh.z;
              spawnProjectile({
                kind: 'alchemist_flask',
                fromEnemy: true,
                sx: r.x,
                sy: 2.0,
                sz: r.z,
                tx,
                ty: 0.6,
                tz,
                speed: 12,
                arcHeight: 3.0,
                color: '#A855F7',
                radius: 0.36,
                dmg: r.dmg * 1.15,
                splashRadius: 3.0,
                hitsGovernor: gov.alive,
                hitsStronghold: !gov.alive,
              });
              pushPop(r.x, 3.2, r.z, 'BLIGHT FLASK!', '#C084FC', 'shout', 1.1);
            } else if (r.bossSkill === 'annihilator') {
              pushShockwave('boss_slam', r.x, 0.25, r.z, 4.8, '#F97316');
              state.cameraShake = Math.max(state.cameraShake, 0.65);
              if (gov.alive && distXZ(r.x, r.z, gov.x, gov.z) <= 4.8) {
                damageGovernor(r.dmg * 1.25);
              }
              for (const h of state.heroes) {
                if (h.alive && distXZ(r.x, r.z, h.x, h.z) <= 4.8) {
                  h.hp -= r.dmg * 1.15;
                  h.hitFlash = 0.25;
                }
              }
              for (const a of state.allies) {
                if (distXZ(r.x, r.z, a.x, a.z) <= 4.8) {
                  a.hp -= r.dmg * 1.2;
                  a.hitFlash = 0.25;
                }
              }
              audio.playExplosion();
            } else if (r.bossSkill === 'cesares') {
              pushShockwave('boss_slam', r.x, 0.25, r.z, 5.4, '#F59E0B');
              state.cameraShake = Math.max(state.cameraShake, 0.7);
              spawnRebel(r.routeIdx, r.bossPhase === 2 ? 'airborne' : 'cavalry');
              if (gov.alive && distXZ(r.x, r.z, gov.x, gov.z) <= 5.4) {
                damageGovernor(r.dmg);
              }
              if (distXZ(r.x, r.z, sh.x, sh.z) <= 7.5) {
                damageStronghold(r.dmg * 0.7);
              }
              audio.playBossHorn();
            }
          }
        }

        if (r.stunTimer > 0) continue;

        // Check Engagement / Blocking (Ground units only)
        r.blockedBy = 'none';
        r.blockerId = null;

        let targetAlly: AllyUnit | null = null;
        let targetHero: HeroUnit | null = null;
        let targetGov = false;

        if (!r.flying) {
          // Heroes block first (Howard up to 5!)
          for (const h of state.heroes) {
            if (!h.alive) continue;
            const cap = HERO_DEFS[h.heroId].blockCap;
            const cur = heroBlockCount.get(h.id) ?? 0;
            if (cur < cap && distXZ(r.x, r.z, h.x, h.z) <= r.radius + 1.15) {
              heroBlockCount.set(h.id, cur + 1);
              r.blockedBy = 'hero';
              r.blockerId = h.id;
              targetHero = h;
              break;
            }
          }
          // Barracks allies block next
          if (!targetHero) {
            for (const a of state.allies) {
              const cap = BARRACKS_BRANCHES[a.kind].blockCap;
              const cur = allyBlockCount.get(a.id) ?? 0;
              if (cur < cap && distXZ(r.x, r.z, a.x, a.z) <= r.radius + 1.05) {
                allyBlockCount.set(a.id, cur + 1);
                r.blockedBy = 'ally';
                r.blockerId = a.id;
                targetAlly = a;
                break;
              }
            }
          }
          // Governor Tank-Clump blocking (up to 3 ground rebels!)
          if (!targetHero && !targetAlly && gov.alive && govBlocked < 3) {
            if (distXZ(r.x, r.z, gov.x, gov.z) <= r.radius + 1.25) {
              govBlocked += 1;
              r.blockedBy = 'governor';
              targetGov = true;
            }
          }
        }

        const distToSh = distXZ(r.x, r.z, sh.x, sh.z);
        const canHitSh = distToSh <= (r.ranged ? Math.max(r.range, 3.2) : 2.9 + r.radius);

        // Ranged rebels can also fire at Governor/Heroes/Allies within range
        if (!targetHero && !targetAlly && !targetGov && r.ranged && !canHitSh) {
          if (gov.alive && distXZ(r.x, r.z, gov.x, gov.z) <= r.range) {
            targetGov = true;
          } else {
            const nearHero = state.heroes.find(
              (h) => h.alive && distXZ(r.x, r.z, h.x, h.z) <= r.range
            );
            if (nearHero) targetHero = nearHero;
          }
        }

        const isEngaged = targetHero !== null || targetAlly !== null || targetGov || canHitSh;

        if (isEngaged) {
          r.atkCd -= dt;
          const aimX = targetHero
            ? targetHero.x
            : targetAlly
              ? targetAlly.x
              : targetGov
                ? gov.x
                : sh.x;
          const aimZ = targetHero
            ? targetHero.z
            : targetAlly
              ? targetAlly.z
              : targetGov
                ? gov.z
                : sh.z;
          r.rotY = yawTo(aimX - r.x, aimZ - r.z);

          if (r.atkCd <= 0) {
            r.atkCd = r.atkCooldown;
            r.atkAnim = 1.0;

            if (r.ranged) {
              const pKind: ProjectileKind =
                r.kind === 'catapult'
                  ? 'boulder'
                  : r.kind === 'fire_archer' || r.kind === 'wyvern'
                    ? 'rebel_fire_arrow'
                    : 'rebel_spear';
              spawnProjectile({
                kind: pKind,
                fromEnemy: true,
                sx: r.x,
                sy: r.flying ? r.y : 1.3,
                sz: r.z,
                tx: aimX,
                ty: canHitSh ? 1.8 : 1.0,
                tz: aimZ,
                speed: pKind === 'boulder' ? 11 : 16,
                arcHeight: pKind === 'boulder' ? 3.4 : 0.85,
                color: pKind === 'rebel_fire_arrow' ? '#F97316' : '#DC2626',
                radius: pKind === 'boulder' ? 0.38 : 0.16,
                dmg: r.dmg,
                targetHeroId: targetHero?.id,
                targetAllyId: targetAlly?.id,
                hitsGovernor: targetGov,
                hitsStronghold: canHitSh && !targetHero && !targetAlly && !targetGov,
              });
            } else {
              if (targetHero) {
                targetHero.hp -= r.dmg;
                targetHero.hitFlash = 0.22;
                if (targetHero.hp <= 0) {
                  targetHero.hp = 0;
                  targetHero.alive = false;
                  targetHero.respawnTimer = 8.0;
                }
              } else if (targetAlly) {
                targetAlly.hp -= r.dmg;
                targetAlly.hitFlash = 0.22;
              } else if (targetGov) {
                damageGovernor(r.dmg);
              } else if (canHitSh) {
                damageStronghold(r.dmg);
              }
            }
          }
        } else {
          // March along route waypoints toward Stronghold
          const route = chapter.routes[r.routeIdx] ?? chapter.routes[0];
          const wp =
            route && r.waypointIdx < route.length
              ? route[r.waypointIdx]
              : { x: sh.x, z: sh.z };
          const dWp = distXZ(r.x, r.z, wp.x, wp.z);
          const slowFactor = r.slowTimer > 0 ? Math.max(0.42, 0.62 - dec.slowPct * 0.25) : 1.0;
          const step = r.speed * slowFactor * dt;

          if (dWp <= step + 0.35 && route && r.waypointIdx < route.length - 1) {
            r.waypointIdx += 1;
          } else if (dWp > 0.05) {
            r.x = clamp(r.x + ((wp.x - r.x) / dWp) * step, -15.5, 15.5);
            r.z = clamp(r.z + ((wp.z - r.z) / dWp) * step, -21.5, 21.5);
            r.rotY = yawTo(wp.x - r.x, wp.z - r.z);
            r.walkPhase += dt * (r.speed * 2.1 * slowFactor);
          }
        }
      }
      gov.blockedCount = govBlocked;

      // 10. PROJECTILES UPDATE & IMPACTS
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        p.ttl -= dt;
        p.progress = clamp(1 - p.ttl / Math.max(0.001, p.maxTtl), 0, 1);

        if (p.kind === 'lightning') {
          if (p.ttl <= 0) state.projectiles.splice(i, 1);
          continue;
        }

        // Homing update for targeted arrows/shards/javelins
        if (!p.fromEnemy && p.targetRebelId !== undefined && p.splashRadius <= 0) {
          const t = state.rebels.find((r) => r.id === p.targetRebelId);
          if (t) {
            p.targetX = t.x;
            p.targetY = t.flying ? t.y : 0.9;
            p.targetZ = t.z;
          }
        }

        const prevX = p.x;
        const prevY = p.y;
        const prevZ = p.z;
        const pr = p.progress;
        p.x = p.startX + (p.targetX - p.startX) * pr;
        p.z = p.startZ + (p.targetZ - p.startZ) * pr;
        const baseY = p.startY + (p.targetY - p.startY) * pr;
        p.y = baseY + 4 * pr * (1 - pr) * p.arcHeight;
        p.vx = (p.x - prevX) / Math.max(0.001, dt);
        p.vy = (p.y - prevY) / Math.max(0.001, dt);
        p.vz = (p.z - prevZ) / Math.max(0.001, dt);

        if (p.ttl <= 0 && !p.impacted) {
          p.impacted = true;
          if (!p.fromEnemy) {
            if (p.splashRadius > 0) {
              const swKind: ShockwaveKind =
                p.kind === 'frost_shard' || p.kind === 'cryo_shell' ? 'frost' : 'explosion';
              pushShockwave(swKind, p.targetX, Math.max(0.15, p.targetY * 0.25), p.targetZ, p.splashRadius, p.color);
              for (const r of state.rebels) {
                if (
                  p.kind === 'cannonball' ||
                  p.kind === 'blazing_shell' ||
                  p.kind === 'cryo_shell'
                ) {
                  if (r.flying) continue;
                }
                if (distXZ(p.targetX, p.targetZ, r.x, r.z) <= p.splashRadius) {
                  damageRebel(r, p.dmg, {
                    armorPierce: p.armorPierce,
                    isCrit: p.isCrit,
                    slowDuration: p.slowDuration,
                    burnDps: p.burnDps,
                    burnDuration: p.burnDuration,
                  });
                }
              }
            } else {
              let hitRebel =
                p.targetRebelId !== undefined
                  ? state.rebels.find((r) => r.id === p.targetRebelId)
                  : undefined;
              if (!hitRebel) {
                let bestD = 1.65;
                for (const r of state.rebels) {
                  const d = distXZ(p.targetX, p.targetZ, r.x, r.z);
                  if (d < bestD) {
                    bestD = d;
                    hitRebel = r;
                  }
                }
              }
              if (hitRebel) {
                damageRebel(hitRebel, p.dmg, {
                  armorPierce: p.armorPierce,
                  isCrit: p.isCrit,
                  slowDuration: p.slowDuration,
                  burnDps: p.burnDps,
                  burnDuration: p.burnDuration,
                });
              }
            }
          } else {
            // Enemy projectile impact
            if (p.kind === 'alchemist_flask') {
              pushShockwave('explosion', p.targetX, 0.18, p.targetZ, p.splashRadius || 2.8, '#A855F7');
              if (gov.alive && distXZ(p.targetX, p.targetZ, gov.x, gov.z) <= (p.splashRadius || 2.8)) {
                damageGovernor(p.dmg);
              }
              for (const h of state.heroes) {
                if (h.alive && distXZ(p.targetX, p.targetZ, h.x, h.z) <= (p.splashRadius || 2.8)) {
                  h.hp -= p.dmg;
                  h.hitFlash = 0.2;
                }
              }
              for (const plot of state.plots) {
                if (plot.category === 'tower' && distXZ(p.targetX, p.targetZ, plot.x, plot.z) <= 3.8) {
                  plot.slowedTimer = 3.5;
                }
              }
            } else if (p.hitsStronghold) {
              damageStronghold(p.dmg);
            } else if (p.hitsGovernor) {
              damageGovernor(p.dmg);
            } else if (p.targetHeroId !== undefined) {
              const h = state.heroes.find((u) => u.id === p.targetHeroId && u.alive);
              if (h) {
                h.hp -= p.dmg;
                h.hitFlash = 0.2;
                if (h.hp <= 0) {
                  h.hp = 0;
                  h.alive = false;
                  h.respawnTimer = 8.0;
                }
              }
            } else if (p.targetAllyId !== undefined) {
              const a = state.allies.find((u) => u.id === p.targetAllyId);
              if (a) {
                a.hp -= p.dmg;
                a.hitFlash = 0.2;
              }
            }
          }
          state.projectiles.splice(i, 1);
        }
      }

      // 11. COIN ARCS, METEORS, SHOCKWAVES & FLOATING POPS
      for (let i = state.coinArcs.length - 1; i >= 0; i--) {
        state.coinArcs[i].progress += dt * 3.5;
        if (state.coinArcs[i].progress >= 1) {
          state.coinArcs.splice(i, 1);
        }
      }

      for (let i = state.meteors.length - 1; i >= 0; i--) {
        const m = state.meteors[i];
        m.progress += dt * 1.65;
        const p = clamp(m.progress, 0, 1);
        m.x = m.startX + (m.targetX - m.startX) * p;
        m.y = m.startY + (m.targetY - m.startY) * p;
        m.z = m.startZ + (m.targetZ - m.startZ) * p;

        if (m.progress >= 1 && !m.detonated) {
          m.detonated = true;
          const isFrost = m.kind === 'frost';
          if (isFrost) audio.playFreeze();
          else audio.playExplosion();
          state.cameraShake = Math.max(state.cameraShake, 0.52);
          pushShockwave(
            isFrost ? 'frost' : 'explosion',
            m.targetX,
            0.18,
            m.targetZ,
            m.radius,
            isFrost ? '#38BDF8' : m.kind === 'arcane' ? '#C084FC' : '#F97316'
          );
          for (const r of state.rebels) {
            if (distXZ(m.targetX, m.targetZ, r.x, r.z) <= m.radius) {
              damageRebel(r, m.dmg, {
                armorPierce: 0.5,
                slowDuration: m.slowDuration,
                burnDps: isFrost ? 0 : 22,
                burnDuration: m.burnDuration,
              });
            }
          }
          state.meteors.splice(i, 1);
        }
      }

      for (let i = state.shockwaves.length - 1; i >= 0; i--) {
        const sw = state.shockwaves[i];
        sw.progress += dt * 2.35;
        sw.radius = sw.maxRadius * (0.14 + 0.86 * Math.pow(clamp(sw.progress, 0, 1), 0.65));
        if (sw.progress >= 1) {
          state.shockwaves.splice(i, 1);
        }
      }

      for (let i = state.floatingPops.length - 1; i >= 0; i--) {
        const fp = state.floatingPops[i];
        fp.age += rawDt;
        if (fp.age >= fp.maxAge) {
          state.floatingPops.splice(i, 1);
        }
      }

      // Periodic App HUD & React Overlay Sync
      state.hudAcc += rawDt;
      if (state.hudAcc >= 0.25) {
        state.hudAcc = 0;
        publishArcadeHud();
      }
    };

    // Initial HUD publish
    publishArcadeHud();

    // =====================================================================
    // REQUEST ANIMATION FRAME LOOP
    // =====================================================================
    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      stepSimulation(rawDt);

      // Render 3D scene
      const scene = sceneRef.current;
      if (scene && !state.webglLost) {
        const isBossWave =
          state.rebels.some((r) => r.isBoss) ||
          (!state.endlessMode && state.waveIdx === chapter.waves.length - 1);

        const snapshot: Ks3DSnapshot = {
          elapsed: state.elapsed,
          phase: state.phase,
          chapterId: chapter.id,
          biomeId: chapter.biomeId,
          endlessMode: state.endlessMode,
          waveIdx: state.waveIdx,
          totalWaves: chapter.waves.length,
          inWave: state.inWave,
          isBossWave,
          nightFactor: state.nightFactor,
          cameraShake: state.cameraShake,
          cameraZoom: state.cameraZoom,
          stronghold: state.stronghold,
          governor: state.governor,
          plots: state.plots,
          heroes: state.heroes,
          allies: state.allies,
          rebels: state.rebels,
          projectiles: state.projectiles,
          groundCoins: state.groundCoins,
          coinArcs: state.coinArcs,
          meteors: state.meteors,
          shockwaves: state.shockwaves,
          floatingPops: state.floatingPops,
          loadout: loadoutRef.current,
          unitSkin: loadoutRef.current?.unitSkin ?? getUnitSkin(),
          trailSkin: loadoutRef.current?.trailSkin ?? getTrailSkin(),
          heroCustom: loadoutRef.current?.heroCustom,
        };
        scene.syncAndRender(snapshot, rawDt);
      }

      // Sync React HUD + 3D-to-2D projected overlays at ~30Hz for crisp 60fps WebGL perf
      state.uiAcc += rawDt;
      if (state.uiAcc >= 0.033) {
        state.uiAcc = 0;
        syncUiNow();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      if (ctxCleanupRef.current) {
        ctxCleanupRef.current();
        ctxCleanupRef.current = null;
      }
      stageNode?.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (sceneRef.current) {
        sceneRef.current.dispose();
        sceneRef.current = null;
      }
    };
  }, [level, difficulty, restartSignal, mountScene]);

  const handleRecoverWebGL = useCallback(() => {
    setWebglRecoveryNonce((n) => n + 1);
  }, []);

  return (
    <div className="ks3d-stage" ref={stageRef} data-testid="ks3d-stage">
      <div className="ks3d-canvas-host">
        <canvas
          key={webglRecoveryNonce}
          ref={canvasRef}
          data-testid="ks3d-canvas"
          style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
        />
      </div>

      <KsHud
        hud={uiFrame.hud}
        plotTags={uiFrame.plotTags}
        unitBars={uiFrame.unitBars}
        pops={uiFrame.pops}
        shout={uiFrame.shout}
        joystick={uiFrame.joystick}
        strongholdShieldActive={uiFrame.strongholdShieldActive}
        onToggleEndless={() => actionsRef.current.toggleEndless()}
        onTriggerEmote={() => actionsRef.current.triggerEmote()}
        onToggleRally={() => actionsRef.current.toggleRally()}
        onToggleZoom={() => actionsRef.current.toggleZoom()}
        onToggleSpeed={() => actionsRef.current.toggleSpeed()}
        onCallWaveEarly={() => actionsRef.current.callWaveEarly()}
        onTriggerSkill={(skill) => actionsRef.current.triggerSkill(skill)}
        onSelectPlotTag={(plotId) => actionsRef.current.selectPlotTag(plotId)}
        onActionSelectedPlot={() => actionsRef.current.actionSelectedPlot()}
        onClearSelectedPlot={() => actionsRef.current.clearSelectedPlot()}
        onSelectModalOption={(optionId) => actionsRef.current.selectModalOption(optionId)}
        onDismissModal={() => actionsRef.current.dismissModal()}
        onRecoverWebGL={handleRecoverWebGL}
      />
    </div>
  );
};

export default Kingshot;
