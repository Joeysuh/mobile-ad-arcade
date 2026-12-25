import React, { useEffect, useRef } from 'react';
import { audio } from '../engine/audio';
import {
  clientToLogical,
  drawOutlinedText,
  setupHiDpiCanvas,
} from '../engine/draw';
import { EffectsManager } from '../engine/particles';
import { getTrailSkin, getUnitSkin } from '../engine/shop';
import {
  difficultyMultiplier,
  difficultyRewardMult,
  GAME_H,
  GAME_W,
  GameComponentProps,
  GamePhase,
} from '../engine/types';
import {
  ALTAR_BUILD_COST,
  BARRACKS_UPGRADE_COSTS,
  CHAPTERS,
  ChapterDef,
  HERO_DEFS,
  HeroId,
  MINE_UPGRADE_COSTS,
  REBEL_STATS,
  RebelKind,
  STRONGHOLD_UPGRADE_COSTS,
  TOWER_UPGRADE_COSTS,
} from './kingshot/ksData';
import {
  AllyUnit,
  CALL_WAVE_BTN,
  ChoiceModalState,
  ChoiceOption,
  CoinArc,
  drawAllyUnit,
  drawAmbientWeather,
  drawBattlefieldTerrain,
  drawChoiceModal,
  drawCoinArc,
  drawGovernor,
  drawGroundCoin,
  drawHeroUnit,
  drawKingshotHud,
  drawMeteorAndShockwaves,
  drawPlot,
  drawProjectile,
  drawRebelUnit,
  drawStronghold,
  EMOTE_BTN,
  getChoiceCardRects,
  GroundCoin,
  HeroUnit,
  KsProjectile,
  MeteorVfx,
  PlotRuntime,
  RebelUnit,
  ShockwaveVfx,
  SKILL_BTN_1,
  SKILL_BTN_2,
  SKILL_BTN_3,
} from './kingshot/ksDraw';

const MAX_LEVEL = CHAPTERS.length;

interface SpawnQueueItem {
  routeIdx: number;
  kind: RebelKind;
  delay: number;
}

interface KingshotState {
  phase: GamePhase;
  chapter: ChapterDef;
  elapsed: number;
  score: number;
  gold: number;
  kills: number;

  // Waves
  waveIdx: number;
  inWave: boolean;
  betweenWaveTimer: number;
  spawnQueue: SpawnQueueItem[];
  nightTint: number;

  // Stronghold Base
  baseHp: number;
  baseMaxHp: number;
  baseLevel: number; // 1..4
  baseInvested: number;
  baseBounce: number;

  // Governor Hero
  gx: number;
  gy: number;
  facingX: number;
  facingY: number;
  moving: boolean;
  ghp: number;
  gMaxHp: number;
  gRespawnTimer: number;
  gBowCd: number;
  secondWindUnlocked: boolean;
  secondWindCd: number;
  rapidFireUnlocked: boolean;
  rapidFireCd: number;
  rapidFireMaxCd: number;
  rapidFireActive: number;
  stompUnlocked: boolean;
  stompCd: number;
  stompMaxCd: number;
  altarCd: number;
  altarMaxCd: number;
  emoteTimer: number;
  emoteCd: number;
  emoteMoraleTimer: number;

  // Pour coin cadence & modal cooldown
  pourAcc: number;
  modalDismissCd: number;
  modal: ChoiceModalState | null;
  bannerText: string;
  bannerTimer: number;

  // Entities
  nextId: number;
  plots: PlotRuntime[];
  heroes: HeroUnit[];
  allies: AllyUnit[];
  rebels: RebelUnit[];
  projectiles: KsProjectile[];
  groundCoins: GroundCoin[];
  coinArcs: CoinArc[];
  meteors: MeteorVfx[];
  shockwaves: ShockwaveVfx[];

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

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

function pointInRect(
  x: number,
  y: number,
  r: { x: number; y: number; w: number; h: number }
): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function createInitialPlots(chapter: ChapterDef): PlotRuntime[] {
  return chapter.plots.map((tpl) => {
    const nextCost =
      tpl.category === 'tower'
        ? TOWER_UPGRADE_COSTS[0]
        : tpl.category === 'barracks'
          ? BARRACKS_UPGRADE_COSTS[0]
          : tpl.category === 'mine'
            ? MINE_UPGRADE_COSTS[0]
            : ALTAR_BUILD_COST;
    return {
      id: tpl.id,
      category: tpl.category,
      x: tpl.x,
      y: tpl.y,
      altarKind: tpl.altarKind,
      level: 0,
      towerBranch: 'none',
      towerSpec: 'none',
      barracksBranch: 'none',
      investedGold: 0,
      nextCost,
      buildBounce: 0,
      fireCd: 0,
      aimAngle: -Math.PI / 2,
      recoil: 0,
      slowedTimer: 0,
      mineTimer: 4.5,
    };
  });
}

function buildTowerBranchModal(plotId: string): ChoiceModalState {
  return {
    kind: 'tower_branch',
    plotId,
    title: 'SELECT DEFENSE TOWER',
    subtitle: 'Choose a counter for incoming Rebel waves',
    options: [
      {
        id: 'arrow',
        title: 'ARROW TOWER',
        subtitle: 'Fast shots & targets Airborne Bats!',
        tag: 'ANTI-AIR + FAST',
        tagColor: '#15803D',
        accent: '#4ADE80',
        iconKind: 'arrow',
      },
      {
        id: 'cannon',
        title: 'CANNON TOWER',
        subtitle: 'Heavy AOE splash vs ground swarms!',
        tag: 'AOE SPLASH',
        tagColor: '#C2410C',
        accent: '#FB923C',
        iconKind: 'cannon',
      },
    ],
  };
}

function buildTowerSpecModal(plot: PlotRuntime): ChoiceModalState {
  if (plot.towerBranch === 'arrow') {
    return {
      kind: 'tower_spec',
      plotId: plot.id,
      title: 'LV.4 WATCHTOWER EVOLUTION',
      subtitle: 'Specialize your Arrow Tower for late waves',
      options: [
        {
          id: 'musketeer',
          title: 'MUSKETEER',
          subtitle: 'High-impact sniper bolts vs Bosses!',
          tag: 'BOSS SLAYER',
          tagColor: '#B45309',
          accent: '#FACC15',
          iconKind: 'musketeer',
        },
        {
          id: 'ranger',
          title: 'RANGER TOWER',
          subtitle: 'Triple-arrow bursts shred flying Bats!',
          tag: 'MULTI-AIR',
          tagColor: '#15803D',
          accent: '#4ADE80',
          iconKind: 'ranger',
        },
      ],
    };
  }
  return {
    kind: 'tower_spec',
    plotId: plot.id,
    title: 'LV.4 ARTILLERY EVOLUTION',
    subtitle: 'Specialize your Cannon Tower for siege control',
    options: [
      {
        id: 'blazing',
        title: 'BLAZING ARTILLERY',
        subtitle: 'Massive burning napalm craters!',
        tag: 'MEGA BURN AOE',
        tagColor: '#B91C1C',
        accent: '#F97316',
        iconKind: 'blazing',
      },
      {
        id: 'frost',
        title: 'FROST ARTILLERY',
        subtitle: 'Chilling blasts slow fast Rebels 45%!',
        tag: 'CRYO SLOW AOE',
        tagColor: '#0369A1',
        accent: '#38BDF8',
        iconKind: 'frost',
      },
    ],
  };
}

function buildBarracksBranchModal(plotId: string): ChoiceModalState {
  return {
    kind: 'barracks_branch',
    plotId,
    title: 'SELECT TROOP BARRACKS',
    subtitle: 'Deploy soldiers to hold the road',
    options: [
      {
        id: 'infantry',
        title: 'INFANTRY',
        subtitle: 'Shield knights block 4 ground Rebels!',
        tag: 'BLOCKS 4',
        tagColor: '#1D4ED8',
        accent: '#60A5FA',
        iconKind: 'infantry',
      },
      {
        id: 'cavalry',
        title: 'CAVALRY CAMP',
        subtitle: 'Fast lancers hit Ground & Airborne!',
        tag: 'GROUND + AIR',
        tagColor: '#7E22CE',
        accent: '#C084FC',
        iconKind: 'cavalry',
      },
    ],
  };
}

function buildHeroRecruitModal(alreadyOwned: HeroId[]): ChoiceModalState {
  const pool: HeroId[] = (['quinn', 'howard', 'gordon', 'chenko'] as HeroId[]).filter(
    (id) => !alreadyOwned.includes(id)
  );
  // Pick 2 or 3 heroes to offer
  const offered = pool.slice(0, Math.min(3, pool.length));
  const options: ChoiceOption[] = offered.map((id) => {
    const d = HERO_DEFS[id];
    return {
      id,
      title: d.name.toUpperCase(),
      subtitle: d.desc,
      tag: d.role,
      tagColor: d.cloak,
      accent: d.accent,
      iconKind: id,
    };
  });
  return {
    kind: 'hero_recruit',
    title: 'RECRUIT KINGSHOT HERO',
    subtitle: 'Town Center upgraded! Choose a Champion to join you',
    options,
  };
}

function buildGovSkillModal(): ChoiceModalState {
  return {
    kind: 'gov_skill',
    title: 'GOVERNOR SKILL UNLOCK',
    subtitle: 'Town Center Lv.3! Empower your Governor',
    options: [
      {
        id: 'rapid_fire',
        title: 'MULTI-SHOT',
        subtitle: 'Rapid Fire unleashes 3-arrow fan volleys!',
        tag: 'TRIPLE VOLLEY',
        tagColor: '#B45309',
        accent: '#FACC15',
        iconKind: 'rapid_fire',
      },
      {
        id: 'second_wind',
        title: 'SECOND WIND',
        subtitle: 'Auto-heal 50% HP + fortify Stronghold +160!',
        tag: 'TANK + BASE HP',
        tagColor: '#047857',
        accent: '#34D399',
        iconKind: 'second_wind',
      },
    ],
  };
}

export const Kingshot: React.FC<GameComponentProps> = ({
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

    const chapterIdx = Math.max(0, Math.min(CHAPTERS.length - 1, level - 1));
    const chapter = CHAPTERS[chapterIdx];
    const diffMult = difficultyMultiplier(difficulty);
    const rewardMult = difficultyRewardMult(difficulty);

    const goldUpgradeLv = loadoutRef.current?.upgrades['ks-gold'] ?? 0;
    const bowUpgradeLv = loadoutRef.current?.upgrades['ks-bow'] ?? 0;
    const customBonus = loadoutRef.current?.heroCustom;

    const startGold = chapter.startGold + goldUpgradeLv * 14;
    const govMaxHp = 210 + bowUpgradeLv * 32 + (customBonus?.hpBonus ?? 0);

    const state: KingshotState = {
      phase: 'playing',
      chapter,
      elapsed: 0,
      score: 0,
      gold: startGold,
      kills: 0,

      waveIdx: 0,
      inWave: false,
      betweenWaveTimer: 6.5, // Short opening prep so player immediately builds & starts action!
      spawnQueue: [],
      nightTint: 0,

      baseHp: chapter.baseHp,
      baseMaxHp: chapter.baseHp,
      baseLevel: 1,
      baseInvested: 0,
      baseBounce: 0,

      gx: chapter.stronghold.x,
      gy: chapter.stronghold.y - 52,
      facingX: 0,
      facingY: -1,
      moving: false,
      ghp: govMaxHp,
      gMaxHp: govMaxHp,
      gRespawnTimer: 0,
      gBowCd: 0,
      secondWindUnlocked: false,
      secondWindCd: 0,
      rapidFireUnlocked: false,
      rapidFireCd: 0,
      rapidFireMaxCd: 11,
      rapidFireActive: 0,
      stompUnlocked: false,
      stompCd: 0,
      stompMaxCd: 12,
      altarCd: 0,
      altarMaxCd: 16,
      emoteTimer: 0,
      emoteCd: 0,
      emoteMoraleTimer: 0,

      pourAcc: 0,
      modalDismissCd: 0,
      modal: null,
      bannerText: `CHAPTER ${chapter.id}: ${chapter.name.toUpperCase()}`,
      bannerTimer: 2.8,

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

      joyActive: false,
      joyOriginX: 0,
      joyOriginY: 0,
      joyCurX: 0,
      joyCurY: 0,
      keys: new Set<string>(),
      effects: new EffectsManager(),
      hudAcc: 0,
    };

    const getAltarKind = (): 'flame' | 'frost' | null => {
      const built = state.plots.find((p) => p.category === 'altar' && p.level > 0);
      return built?.altarKind ?? null;
    };

    const syncSoldiersForBarracks = (plot: PlotRuntime) => {
      if (plot.category !== 'barracks' || plot.level <= 0 || plot.barracksBranch === 'none') return;
      const desired = 1 + plot.level; // Lv1=2, Lv2=3, Lv3=4
      const existing = state.allies.filter((a) => a.plotId === plot.id);
      const isCav = plot.barracksBranch === 'cavalry';
      const hp = (isCav ? 105 : 145) + plot.level * 35;

      // Upgrade existing soldiers' HP
      for (const a of existing) {
        a.maxHp = hp;
        a.hp = Math.min(hp, a.hp + 45);
      }

      // Find nearest road point for rallying soldiers
      let rallyX = plot.x;
      let rallyY = plot.y;
      let bestD = Infinity;
      for (const route of chapter.routes) {
        for (const pt of route) {
          const d = dist(plot.x, plot.y, pt.x, pt.y);
          if (d < bestD) {
            bestD = d;
            rallyX = pt.x;
            rallyY = pt.y;
          }
        }
      }
      // Pull rally point slightly toward plot if road is far
      if (bestD > 90) {
        rallyX = plot.x + ((rallyX - plot.x) / bestD) * 58;
        rallyY = plot.y + ((rallyY - plot.y) / bestD) * 58;
      }

      for (let i = existing.length; i < desired; i++) {
        const ang = (i / Math.max(1, desired)) * Math.PI * 2;
        state.allies.push({
          id: state.nextId++,
          plotId: plot.id,
          kind: isCav ? 'cavalry' : 'infantry',
          x: plot.x,
          y: plot.y,
          homeX: rallyX + Math.cos(ang) * 16,
          homeY: rallyY + Math.sin(ang) * 12,
          hp,
          maxHp: hp,
          atkCd: 0,
          hitFlash: 0,
          facing: 1,
          walkPhase: i * 1.3,
        });
      }
    };

    const startWave = (earlyBonus = false) => {
      if (state.inWave || state.waveIdx >= chapter.waves.length) return;
      state.inWave = true;
      state.betweenWaveTimer = 0;

      if (earlyBonus) {
        state.gold += 10;
        audio.playCoin();
        state.effects.popup(state.gx, state.gy - 28, '+10 EARLY CALL!', '#FACC15', (12) / 18);
      }

      const groups = chapter.waves[state.waveIdx];
      state.spawnQueue = [];
      let hasBossInWave = false;
      for (const g of groups) {
        if (REBEL_STATS[g.kind].isBoss) hasBossInWave = true;
        const startD = g.startDelay ?? 0;
        for (let i = 0; i < g.count; i++) {
          state.spawnQueue.push({
            routeIdx: g.routeIdx % chapter.routes.length,
            kind: g.kind,
            delay: startD + i * g.interval,
          });
        }
      }
      state.spawnQueue.sort((a, b) => a.delay - b.delay);

      if (hasBossInWave) {
        audio.playBossHorn();
        state.bannerText = `FINAL WAVE! ${chapter.bossName} APPROACHES!`;
        state.bannerTimer = 3.0;
      } else {
        audio.playPinPull();
        state.bannerText = `WAVE ${state.waveIdx + 1}/${chapter.waves.length} — DEFEND THE STRONGHOLD!`;
        state.bannerTimer = 2.2;
      }
    };

    const triggerRapidFire = () => {
      if (state.phase !== 'playing' || state.gRespawnTimer > 0) return;
      if (state.rapidFireCd > 0) return;
      state.rapidFireActive = state.rapidFireUnlocked ? 5.2 : 4.0;
      state.rapidFireCd = state.rapidFireMaxCd;
      audio.playUpgrade();
      state.shockwaves.push({
        x: state.gx,
        y: state.gy,
        r: 8,
        maxR: 62,
        color: '#FACC15',
        alpha: 0.9,
      });
      state.effects.popup(
        state.gx, state.gy - 32, state.rapidFireUnlocked ? 'TRIPLE MULTI-SHOT!' : 'RAPID FIRE!', '#FEF08A', (13
      ) / 18);
    };

    const triggerRoyalStomp = () => {
      if (state.phase !== 'playing' || state.gRespawnTimer > 0) return;
      if (state.stompCd > 0) return;
      state.stompCd = state.stompMaxCd;
      const radius = state.stompUnlocked ? 128 : 96;
      const dmg = (state.stompUnlocked ? 78 : 44) + bowUpgradeLv * 12;
      const stunSec = state.stompUnlocked ? 2.4 : 1.5;

      audio.playExplosion();
      state.effects.addShake(7);
      state.shockwaves.push({
        x: state.gx,
        y: state.gy,
        r: 12,
        maxR: radius,
        color: '#38BDF8',
        alpha: 1,
      });
      state.effects.burst(state.gx, state.gy, '#38BDF8', 18, 110);

      for (const r of state.rebels) {
        if (dist(state.gx, state.gy, r.x, r.y) <= radius) {
          r.hp -= dmg;
          r.hitFlash = 0.2;
          r.stunTimer = Math.max(r.stunTimer, stunSec);
        }
      }
      // Heal Governor slightly when stomping to reward Governor Tank Trick!
      state.ghp = Math.min(state.gMaxHp, state.ghp + 36);
      state.effects.popup(
        state.gx, state.gy - 34, state.stompUnlocked ? 'ROYAL STOMP!' : 'WAR SLAM!', '#7DD3FC', (13
      ) / 18);
    };

    const triggerBattleEmote = () => {
      if (state.phase !== 'playing' || state.emoteCd > 0) return;
      const em = loadoutRef.current?.heroCustom?.emote;
      state.emoteTimer = 2.6;
      state.emoteCd = 8.0;
      state.emoteMoraleTimer = 3.6;
      audio.playGatePositive();
      state.shockwaves.push({
        x: state.gx,
        y: state.gy,
        r: 10,
        maxR: 88,
        color: '#FACC15',
        alpha: 0.9,
      });
      state.effects.popup(
        state.gx,
        state.gy - 42,
        em ? `${em.icon} ${em.shout}` : '👑 FOR THE CROWN!',
        '#FEF08A',
        0.78
      );
    };

    const triggerAltarOrBarrage = () => {
      if (state.phase !== 'playing') return;
      const altarKind = getAltarKind();
      const barrageStock = loadoutRef.current?.consumables['ks-barrage'] ?? 0;

      if (altarKind) {
        if (state.altarCd > 0) return;
        state.altarCd = state.altarMaxCd;
        spawnBarrageVolley(altarKind);
        return;
      }

      if (barrageStock > 0) {
        onConsumeRef.current?.('ks-barrage');
        spawnBarrageVolley('flame');
      } else {
        state.effects.popup(state.gx, state.gy - 28, 'BUILD AN ALTAR FIRST!', '#FCA5A5', (11) / 18);
      }
    };

    const spawnBarrageVolley = (kind: 'flame' | 'frost') => {
      audio.playBossHorn();
      const targets: Array<{ x: number; y: number }> = [];
      const sorted = [...state.rebels].sort((a, b) => b.hp - a.hp);
      for (let i = 0; i < 4; i++) {
        if (sorted[i]) {
          targets.push({ x: sorted[i].x, y: sorted[i].y });
        } else {
          const route = chapter.routes[i % chapter.routes.length];
          const mid = route[Math.floor(route.length / 2)];
          targets.push({
            x: mid.x + (Math.random() - 0.5) * 60,
            y: mid.y + (Math.random() - 0.5) * 50,
          });
        }
      }
      for (const t of targets) {
        state.meteors.push({ tx: t.x, ty: t.y, t: 0, kind, detonated: false });
      }
      state.effects.popup(
        GAME_W / 2, 180, kind === 'frost' ? 'FROZEN EARTH!' : 'METEOR STRIKE!', kind === 'frost' ? '#7DD3FC' : '#FB923C', (16
      ) / 18);
    };

    const handleChoiceSelect = (optionId: string) => {
      const m = state.modal;
      if (!m) return;

      if (m.kind === 'tower_branch' && m.plotId) {
        const plot = state.plots.find((p) => p.id === m.plotId);
        if (plot) {
          plot.towerBranch = optionId as 'arrow' | 'cannon';
          audio.playPop(true);
          state.effects.popup(
            plot.x, plot.y - 26, optionId === 'arrow' ? 'ARROW TOWER!' : 'CANNON TOWER!', '#FEF08A', (11
          ) / 18);
        }
      } else if (m.kind === 'tower_spec' && m.plotId) {
        const plot = state.plots.find((p) => p.id === m.plotId);
        if (plot) {
          plot.towerSpec = optionId as 'musketeer' | 'ranger' | 'blazing' | 'frost';
          plot.level = 4;
          plot.investedGold = 0;
          plot.nextCost = 0;
          plot.buildBounce = 1;
          audio.playUpgrade();
          state.effects.burst(plot.x, plot.y - 10, '#FACC15', 18, 95);
          state.effects.popup(plot.x, plot.y - 34, `${optionId.toUpperCase()}!`, '#38BDF8', (13) / 18);
        }
      } else if (m.kind === 'barracks_branch' && m.plotId) {
        const plot = state.plots.find((p) => p.id === m.plotId);
        if (plot) {
          plot.barracksBranch = optionId as 'infantry' | 'cavalry';
          audio.playPop(true);
          state.effects.popup(
            plot.x, plot.y - 26, optionId === 'infantry' ? 'INFANTRY CAMP!' : 'CAVALRY CAMP!', '#60A5FA', (11
          ) / 18);
        }
      } else if (m.kind === 'hero_recruit') {
        const heroId = optionId as HeroId;
        const def = HERO_DEFS[heroId];
        if (def && !state.heroes.some((h) => h.id === heroId)) {
          state.heroes.push({
            id: heroId,
            x: chapter.stronghold.x + (state.heroes.length === 0 ? -34 : 34),
            y: chapter.stronghold.y - 36,
            hp: def.hp,
            maxHp: def.hp,
            respawnTimer: 0,
            atkCd: 0,
            skillCd: 2.5,
            hitFlash: 0,
            facing: 1,
            walkPhase: 0,
            castFlash: 0,
          });
          audio.playWin();
          state.bannerText = `${def.name.toUpperCase()} (${def.role}) JOINED THE DEFENSE!`;
          state.bannerTimer = 2.6;
          state.effects.burst(chapter.stronghold.x, chapter.stronghold.y - 30, def.accent, 22, 110);
        }
      } else if (m.kind === 'gov_skill') {
        if (optionId === 'rapid_fire') {
          state.rapidFireUnlocked = true;
          state.rapidFireCd = 0;
          state.bannerText = 'MULTI-SHOT VOLLEY UNLOCKED!';
        } else {
          state.secondWindUnlocked = true;
          state.baseMaxHp += 160;
          state.baseHp = Math.min(state.baseMaxHp, state.baseHp + 200);
          state.ghp = state.gMaxHp;
          state.bannerText = 'SECOND WIND & +160 BASE HP!';
        }
        audio.playUpgrade();
        state.bannerTimer = 2.4;
      }

      state.modal = null;
      state.modalDismissCd = 0.65;
    };

    const publishHud = () => {
      const hpPct = Math.round((state.baseHp / Math.max(1, state.baseMaxHp)) * 100);
      const chests = hpPct >= 80 ? '🏆🏆🏆' : hpPct >= 40 ? '🏆🏆' : '🏆';
      onHudRef.current({
        phase: state.phase,
        level,
        maxLevel: MAX_LEVEL,
        score: Math.round(state.score),
        coinsEarned: 0,
        headline: `Ch.${chapter.id} ${chapter.name}`,
        progress: (state.waveIdx + (state.inWave ? 0.5 : 0)) / chapter.waves.length,
        badge: `${chests} ${hpPct}%`,
      });
    };
    publishHud();

    // ============================================================
    // POINTER & KEYBOARD HANDLERS
    // ============================================================
    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || state.phase !== 'playing') return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      // Modal card click
      if (state.modal) {
        const rects = getChoiceCardRects(state.modal.options.length);
        for (let i = 0; i < rects.length; i++) {
          if (pointInRect(pt.x, pt.y, rects[i])) {
            handleChoiceSelect(state.modal.options[i].id);
            return;
          }
        }
        // Tapping outside dismisses only building branch modals (not forced hero rewards)
        if (state.modal.kind === 'tower_branch' || state.modal.kind === 'barracks_branch') {
          state.modal = null;
          state.modalDismissCd = 1.0;
        }
        return;
      }

      // HUD buttons
      if (pointInRect(pt.x, pt.y, EMOTE_BTN)) {
        triggerBattleEmote();
        return;
      }
      if (!state.inWave && state.waveIdx < chapter.waves.length && pointInRect(pt.x, pt.y, CALL_WAVE_BTN)) {
        startWave(true);
        return;
      }
      if (pointInRect(pt.x, pt.y, SKILL_BTN_1)) {
        triggerRapidFire();
        return;
      }
      if (pointInRect(pt.x, pt.y, SKILL_BTN_2)) {
        triggerRoyalStomp();
        return;
      }
      if (pointInRect(pt.x, pt.y, SKILL_BTN_3)) {
        triggerAltarOrBarrage();
        return;
      }

      // Start virtual joystick
      canvas.setPointerCapture?.(e.pointerId);
      state.joyActive = true;
      state.joyOriginX = pt.x;
      state.joyOriginY = pt.y;
      state.joyCurX = pt.x;
      state.joyCurY = pt.y;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!state.joyActive) return;
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      state.joyCurX = pt.x;
      state.joyCurY = pt.y;
    };

    const onPointerUp = () => {
      state.joyActive = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (pausedRef.current || state.phase !== 'playing') return;

      if (state.modal) {
        if (k === '1' && state.modal.options[0]) handleChoiceSelect(state.modal.options[0].id);
        else if (k === '2' && state.modal.options[1]) handleChoiceSelect(state.modal.options[1].id);
        else if (k === '3' && state.modal.options[2]) handleChoiceSelect(state.modal.options[2].id);
        else if (
          k === 'escape' &&
          (state.modal.kind === 'tower_branch' || state.modal.kind === 'barracks_branch')
        ) {
          state.modal = null;
          state.modalDismissCd = 1.0;
        }
        return;
      }

      state.keys.add(k);
      if (k === ' ') triggerRapidFire();
      if (k === 'f') triggerRoyalStomp();
      if (k === 'q') triggerAltarOrBarrage();
      if (k === 'e') triggerBattleEmote();
      if (k === 'enter' && !state.inWave) startWave(true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      state.keys.delete(e.key.toLowerCase());
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // ============================================================
    // SIMULATION UPDATE LOOP
    // ============================================================
    const spawnRebel = (routeIdx: number, kind: RebelKind) => {
      const stats = REBEL_STATS[kind];
      const route = chapter.routes[routeIdx] || chapter.routes[0];
      const start = route[0];
      const waveScale = 1 + state.waveIdx * 0.16 + chapterIdx * 0.09;
      const hp = Math.round(stats.hp * waveScale * diffMult);
      state.rebels.push({
        id: state.nextId++,
        kind,
        routeIdx,
        wpIdx: 1,
        x: start.x + (Math.random() - 0.5) * 14,
        y: start.y + (Math.random() - 0.5) * 8,
        hp,
        maxHp: hp,
        speed: stats.speed * (1 + (diffMult - 1) * 0.15),
        dmg: Math.round(stats.dmg * (1 + state.waveIdx * 0.1) * Math.sqrt(diffMult)),
        r: stats.r,
        flying: stats.flying,
        atkCd: 0.4,
        hitFlash: 0,
        slowTimer: 0,
        stunTimer: 0,
        burnTimer: 0,
        walkPhase: Math.random() * 6,
        facing: 1,
        skillCd: 4.5,
        engagedById: null,
      });
    };

    const dropGoldCoins = (x: number, y: number, totalGold: number) => {
      const piles = totalGold >= 20 ? 4 : totalGold >= 10 ? 3 : totalGold >= 5 ? 2 : 1;
      const each = Math.max(1, Math.round(totalGold / piles));
      for (let i = 0; i < piles; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 24 + Math.random() * 28;
        state.groundCoins.push({
          id: state.nextId++,
          x,
          y,
          value: each,
          age: 0,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          magnet: false,
        });
      }
    };

    const update = (rawDt: number) => {
      if (pausedRef.current || state.phase !== 'playing') return;

      // Tactical slow-mo while choosing a tower/hero so you never get unfairly killed
      const dt = state.modal ? rawDt * 0.1 : rawDt;
      state.elapsed += dt;
      if (state.modalDismissCd > 0) state.modalDismissCd = Math.max(0, state.modalDismissCd - rawDt);
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - rawDt);

      // Dusk lighting subtly deepens on final boss wave
      const targetNight = state.waveIdx >= chapter.waves.length - 1 && state.inWave ? 0.55 : 0;
      state.nightTint += (targetNight - state.nightTint) * Math.min(1, dt * 1.5);

      // Cooldowns
      if (state.rapidFireCd > 0) state.rapidFireCd = Math.max(0, state.rapidFireCd - dt);
      if (state.rapidFireActive > 0) state.rapidFireActive = Math.max(0, state.rapidFireActive - dt);
      if (state.stompCd > 0) state.stompCd = Math.max(0, state.stompCd - dt);
      if (state.altarCd > 0) state.altarCd = Math.max(0, state.altarCd - dt);
      if (state.secondWindCd > 0) state.secondWindCd = Math.max(0, state.secondWindCd - dt);
      if (state.baseBounce > 0) state.baseBounce = Math.max(0, state.baseBounce - dt * 2.8);
      if (state.emoteTimer > 0) state.emoteTimer = Math.max(0, state.emoteTimer - dt);
      if (state.emoteCd > 0) state.emoteCd = Math.max(0, state.emoteCd - dt);
      if (state.emoteMoraleTimer > 0) state.emoteMoraleTimer = Math.max(0, state.emoteMoraleTimer - dt);

      // 1. GOVERNOR MOVEMENT
      let mx = 0;
      let my = 0;
      if (state.keys.has('w') || state.keys.has('arrowup')) my -= 1;
      if (state.keys.has('s') || state.keys.has('arrowdown')) my += 1;
      if (state.keys.has('a') || state.keys.has('arrowleft')) mx -= 1;
      if (state.keys.has('d') || state.keys.has('arrowright')) mx += 1;

      if (state.joyActive) {
        const dx = state.joyCurX - state.joyOriginX;
        const dy = state.joyCurY - state.joyOriginY;
        const mag = Math.hypot(dx, dy);
        if (mag > 6) {
          mx = dx / mag;
          my = dy / mag;
        }
      }

      const liveCustom = loadoutRef.current?.heroCustom;
      const speedMult = 1 + (liveCustom?.speedBonusPct ?? 0) / 100;
      const len = Math.hypot(mx, my);
      if (len > 0.05 && state.gRespawnTimer <= 0 && !state.modal) {
        const spd = (148 + bowUpgradeLv * 6) * speedMult;
        mx /= len;
        my /= len;
        state.gx = Math.max(24, Math.min(GAME_W - 24, state.gx + mx * spd * dt));
        state.gy = Math.max(106, Math.min(626, state.gy + my * spd * dt));
        state.facingX = mx;
        state.facingY = my;
        state.moving = true;
      } else {
        state.moving = false;
      }

      if (state.gRespawnTimer > 0) {
        state.gRespawnTimer -= dt;
        if (state.gRespawnTimer <= 0) {
          state.ghp = state.gMaxHp;
          state.gx = chapter.stronghold.x;
          state.gy = chapter.stronghold.y - 44;
          state.effects.burst(state.gx, state.gy, '#38BDF8', 14, 80);
        }
      } else {
        // Gentle out-of-combat Governor HP regeneration
        state.ghp = Math.min(state.gMaxHp, state.ghp + (state.inWave ? 4.5 : 18) * dt);
      }

      // 2. STAND-TO-POUR-GOLD BUILDING & UPGRADING
      if (state.gRespawnTimer <= 0 && !state.modal) {
        state.pourAcc += dt;

        // Check Stronghold Upgrade Pad (located right in front of Stronghold)
        const shPadX = chapter.stronghold.x;
        const shPadY = chapter.stronghold.y + 26;
        const nextBaseCost =
          state.baseLevel < 4 ? STRONGHOLD_UPGRADE_COSTS[state.baseLevel] : 0;

        if (
          nextBaseCost > 0 &&
          dist(state.gx, state.gy, shPadX, shPadY) <= 34 &&
          state.gold > 0
        ) {
          if (state.pourAcc >= 0.065) {
            state.pourAcc = 0;
            const step = Math.min(2, state.gold, nextBaseCost - state.baseInvested);
            if (step > 0) {
              state.gold -= step;
              state.baseInvested += step;
              state.coinArcs.push({ sx: state.gx, sy: state.gy - 8, tx: shPadX, ty: shPadY, t: 0 });
              audio.playPop(true);
            }
            if (state.baseInvested >= nextBaseCost) {
              state.baseInvested = 0;
              state.baseLevel += 1;
              state.baseBounce = 1;
              state.baseMaxHp += 120;
              state.baseHp = Math.min(state.baseMaxHp, state.baseHp + 140);
              state.score += 120;
              audio.playUpgrade();
              state.effects.burst(chapter.stronghold.x, chapter.stronghold.y - 18, '#FACC15', 22, 110);

              if (state.baseLevel === 2) {
                state.modal = buildHeroRecruitModal(state.heroes.map((h) => h.id));
              } else if (state.baseLevel === 3) {
                state.modal = buildGovSkillModal();
              } else if (state.baseLevel === 4) {
                state.stompUnlocked = true;
                state.stompCd = 0;
                state.modal = buildHeroRecruitModal(state.heroes.map((h) => h.id));
              }
            }
          }
        }

        // Check Building Plots
        for (const plot of state.plots) {
          const maxLv = plot.category === 'tower' ? 4 : plot.category === 'altar' ? 1 : 3;
          if (plot.level >= maxLv || plot.nextCost <= 0) continue;
          if (plot.buildBounce > 0.1) continue;
          if (dist(state.gx, state.gy, plot.x, plot.y) > 32) continue;

          // If empty Tower or Barracks without branch chosen yet, open Select Building popup!
          if (
            plot.level === 0 &&
            plot.category === 'tower' &&
            plot.towerBranch === 'none' &&
            state.modalDismissCd <= 0 &&
            state.gold >= 4
          ) {
            state.modal = buildTowerBranchModal(plot.id);
            break;
          }
          if (
            plot.level === 0 &&
            plot.category === 'barracks' &&
            plot.barracksBranch === 'none' &&
            state.modalDismissCd <= 0 &&
            state.gold >= 4
          ) {
            state.modal = buildBarracksBranchModal(plot.id);
            break;
          }

          // Pour gold coins into plot!
          if (state.gold > 0 && state.pourAcc >= 0.065) {
            state.pourAcc = 0;
            const step = Math.min(2, state.gold, plot.nextCost - plot.investedGold);
            if (step > 0) {
              state.gold -= step;
              plot.investedGold += step;
              state.coinArcs.push({
                sx: state.gx,
                sy: state.gy - 8,
                tx: plot.x,
                ty: plot.y - 6,
                t: 0,
              });
              audio.playPop(true);
            }
            if (plot.investedGold >= plot.nextCost) {
              plot.investedGold = 0;

              // Level 3 -> Level 4 Tower Specialization!
              if (plot.category === 'tower' && plot.level === 3) {
                state.modal = buildTowerSpecModal(plot);
                break;
              }

              plot.level += 1;
              plot.buildBounce = 1;
              state.score += 65 * plot.level;
              audio.playUpgrade();
              state.effects.burst(plot.x, plot.y - 8, '#FEF08A', 16, 90);

              if (plot.category === 'tower') {
                plot.nextCost =
                  plot.level < 4 ? TOWER_UPGRADE_COSTS[plot.level] : 0;
              } else if (plot.category === 'barracks') {
                plot.nextCost =
                  plot.level < 3 ? BARRACKS_UPGRADE_COSTS[plot.level] : 0;
                syncSoldiersForBarracks(plot);
              } else if (plot.category === 'mine') {
                plot.nextCost = plot.level < 3 ? MINE_UPGRADE_COSTS[plot.level] : 0;
                plot.mineTimer = 1.2;
              } else if (plot.category === 'altar') {
                plot.nextCost = 0;
                state.altarCd = 0;
                state.bannerText =
                  plot.altarKind === 'frost'
                    ? 'FROST ALTAR BUILT — FROZEN EARTH READY!'
                    : 'FLAME ALTAR BUILT — METEOR STRIKE READY!';
                state.bannerTimer = 2.4;
              }
            }
          }
        }
      }

      // 3. WAVE TIMER & SPAWNING
      if (!state.inWave) {
        if (state.waveIdx < chapter.waves.length) {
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

        // Check wave clear
        if (state.spawnQueue.length === 0 && state.rebels.length === 0) {
          state.inWave = false;
          state.waveIdx += 1;
          state.score += 220;

          // Auto-vacuum all leftover ground coins at wave end
          for (const c of state.groundCoins) c.magnet = true;

          // Revive fallen barracks soldiers between waves
          for (const p of state.plots) {
            if (p.category === 'barracks' && p.level > 0) syncSoldiersForBarracks(p);
          }

          if (state.waveIdx >= chapter.waves.length) {
            // VICTORY! Compute 3-Chest Grand Defense Reward!
            state.phase = 'won';
            const hpRatio = state.baseHp / Math.max(1, state.baseMaxHp);
            const chestBonus = hpRatio >= 0.8 ? 1.6 : hpRatio >= 0.4 ? 1.25 : 1.0;
            const totalCoins = Math.round((85 + chapter.id * 22) * rewardMult * chestBonus);
            state.score += Math.round(state.baseHp * 2);
            audio.playWin();
            publishHud();
            onWinRef.current(totalCoins, Math.round(state.score));
            return;
          } else {
            state.betweenWaveTimer = 10.0; // Authentic Kingshot 10-second prep window!
            state.bannerText = 'WAVE CLEARED! MORE ENEMIES IN 10s — COLLECT & BUILD!';
            state.bannerTimer = 2.6;
            audio.playGatePositive();
          }
        }
      }

      // 4. GOVERNOR AUTO-BOW ATTACK (Hits BOTH Ground & Airborne!)
      if (state.gRespawnTimer <= 0) {
        state.gBowCd -= dt;
        if (state.gBowCd <= 0 && state.rebels.length > 0) {
          const range = 148 + bowUpgradeLv * 10;
          let target: RebelUnit | null = null;
          let bestD = range;
          for (const r of state.rebels) {
            const d = dist(state.gx, state.gy, r.x, r.y);
            if (d < bestD) {
              bestD = d;
              target = r;
            }
          }
          if (target) {
            const rapid = state.rapidFireActive > 0;
            state.gBowCd = rapid ? 0.16 : 0.42;
            const baseAng = Math.atan2(target.y - state.gy, target.x - state.gx);
            if (!state.moving) {
              state.facingX = Math.cos(baseAng);
              state.facingY = Math.sin(baseAng);
            }
            const atkMult = 1 + (liveCustom?.atkBonusPct ?? 0) / 100;
            const critChance = Math.min(0.65, 0.08 + (liveCustom?.critBonusPct ?? 0) / 100);
            const isCrit = Math.random() < critChance;
            const dmg =
              (17 + bowUpgradeLv * 5) * atkMult * (rapid ? 1.15 : 1) * (isCrit ? 1.75 : 1);
            if (isCrit) {
              state.effects.popup(target.x, target.y - 20, 'CRIT!', '#FACC15', 0.65);
            }
            const shots = rapid && state.rapidFireUnlocked ? [-0.18, 0, 0.18] : [0];
            for (const off of shots) {
              const a = baseAng + off;
              state.projectiles.push({
                x: state.gx,
                y: state.gy - 10,
                sx: state.gx,
                sy: state.gy - 10,
                vx: Math.cos(a) * 340,
                vy: Math.sin(a) * 340,
                dmg,
                kind: isCrit ? 'musket' : 'arrow',
                fromEnemy: false,
                splashR: 0,
                slowSec: 0,
                burnSec: 0,
                pierce: rapid ? 2 : 1,
                life: 0.75,
                maxLife: 0.75,
                hitIds: new Set(),
              });
            }
            audio.playShoot(rapid ? 1.25 : 1.0);
          }
        }
      }

      // 5. TOWERS & GOLD MINES UPDATE
      const chenkoHero = state.heroes.find((h) => h.id === 'chenko' && h.respawnTimer <= 0);
      const moraleMult = state.emoteMoraleTimer > 0 ? 1.2 : 1.0;
      for (const plot of state.plots) {
        if (plot.buildBounce > 0) plot.buildBounce = Math.max(0, plot.buildBounce - dt * 2.8);
        if (plot.recoil > 0) plot.recoil = Math.max(0, plot.recoil - dt * 5);
        if (plot.slowedTimer > 0) plot.slowedTimer = Math.max(0, plot.slowedTimer - dt);

        if (plot.level <= 0) continue;

        // Gold Mine spawns collectible gold stacks!
        if (plot.category === 'mine') {
          plot.mineTimer -= dt;
          if (plot.mineTimer <= 0) {
            plot.mineTimer = Math.max(2.6, 5.2 - plot.level * 0.85);
            const val = 5 + plot.level * 3;
            dropGoldCoins(plot.x + (Math.random() - 0.5) * 20, plot.y + 18, val);
            state.effects.popup(plot.x, plot.y - 18, `+${val} GOLD`, '#FACC15', (10) / 18);
          }
          continue;
        }

        if (plot.category !== 'tower') continue;

        const slowFactor = (plot.slowedTimer > 0 ? 0.55 : 1) * moraleMult;
        const chenkoBoost =
          chenkoHero && dist(plot.x, plot.y, chenkoHero.x, chenkoHero.y) <= 135 ? 1.25 : 1;

        plot.fireCd -= dt * slowFactor;
        if (plot.fireCd > 0) continue;

        const isCannon = plot.towerBranch === 'cannon';
        const range = isCannon
          ? 118 + plot.level * 12
          : plot.towerSpec === 'musketeer'
            ? 188
            : 136 + plot.level * 14;

        // Filter targets: Cannon CANNOT hit airborne! Arrow CAN hit airborne (and prioritizes them!)
        let bestTarget: RebelUnit | null = null;
        let bestScore = -Infinity;
        for (const r of state.rebels) {
          if (isCannon && r.flying) continue;
          const d = dist(plot.x, plot.y, r.x, r.y);
          if (d > range) continue;
          // Prioritize airborne for Arrow Towers, or closest to stronghold
          const s =
            (!isCannon && r.flying ? 500 : 0) +
            r.wpIdx * 80 -
            dist(r.x, r.y, chapter.stronghold.x, chapter.stronghold.y);
          if (s > bestScore) {
            bestScore = s;
            bestTarget = r;
          }
        }

        if (bestTarget) {
          const ang = Math.atan2(bestTarget.y - (plot.y - 20), bestTarget.x - plot.x);
          plot.aimAngle = ang;
          plot.recoil = 1;

          if (isCannon) {
            const isFrost = plot.towerSpec === 'frost';
            const isBlazing = plot.towerSpec === 'blazing';
            plot.fireCd = isFrost ? 1.45 : isBlazing ? 1.35 : Math.max(1.25, 1.72 - plot.level * 0.12);
            const dmg = (26 + plot.level * 14 + (isBlazing ? 20 : 0)) * chenkoBoost;
            state.projectiles.push({
              x: plot.x,
              y: plot.y - 18,
              sx: plot.x,
              sy: plot.y - 18,
              vx: Math.cos(ang) * 235,
              vy: Math.sin(ang) * 235,
              dmg,
              kind: isFrost ? 'frost' : isBlazing ? 'blazing' : 'cannon',
              fromEnemy: false,
              splashR: isBlazing ? 68 : isFrost ? 62 : 48 + plot.level * 4,
              slowSec: isFrost ? 3.2 : 0,
              burnSec: isBlazing ? 3.0 : 0,
              pierce: 1,
              life: 0.9,
              maxLife: 0.9,
              hitIds: new Set(),
            });
            audio.playExplosion();
          } else {
            const isMusk = plot.towerSpec === 'musketeer';
            const isRanger = plot.towerSpec === 'ranger';
            plot.fireCd = isRanger ? 0.34 : isMusk ? 0.78 : Math.max(0.42, 0.72 - plot.level * 0.08);
            const dmg = (isMusk ? 64 : 15 + plot.level * 7) * chenkoBoost;
            const spread = isRanger ? [-0.14, 0, 0.14] : [0];
            for (const off of spread) {
              const a = ang + off;
              state.projectiles.push({
                x: plot.x,
                y: plot.y - 28,
                sx: plot.x,
                sy: plot.y - 28,
                vx: Math.cos(a) * (isMusk ? 450 : 350),
                vy: Math.sin(a) * (isMusk ? 450 : 350),
                dmg,
                kind: isMusk ? 'musket' : 'arrow',
                fromEnemy: false,
                splashR: 0,
                slowSec: 0,
                burnSec: 0,
                pierce: isMusk ? 2 : 1,
                life: 0.75,
                maxLife: 0.75,
                hitIds: new Set(),
              });
            }
            audio.playShoot(isMusk ? 0.75 : 1.15);
          }
        }
      }

      // 6. RECRUITED KINGSHOT HEROES (QUINN, HOWARD, GORDON, CHENKO)
      for (const h of state.heroes) {
        const def = HERO_DEFS[h.id];
        if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
        if (h.castFlash > 0) h.castFlash = Math.max(0, h.castFlash - dt);

        if (h.respawnTimer > 0) {
          h.respawnTimer -= dt;
          if (h.respawnTimer <= 0) {
            h.hp = h.maxHp;
            h.x = chapter.stronghold.x;
            h.y = chapter.stronghold.y - 34;
          }
          continue;
        }

        // Gordon passively heals Stronghold & Governor!
        if (h.id === 'gordon') {
          h.skillCd -= dt;
          if (h.skillCd <= 0) {
            h.skillCd = 3.2;
            h.castFlash = 1;
            if (state.baseHp < state.baseMaxHp) {
              const heal = 26;
              state.baseHp = Math.min(state.baseMaxHp, state.baseHp + heal);
              state.effects.popup(
                chapter.stronghold.x, chapter.stronghold.y - 46, `+${heal} BASE HP`, '#34D399', (10
              ) / 18);
            }
            state.ghp = Math.min(state.gMaxHp, state.ghp + 28);
            for (const a of state.allies) a.hp = Math.min(a.maxHp, a.hp + 25);
          }
        }

        // Find target respecting canHitAir
        let target: RebelUnit | null = null;
        let bestD = 165;
        for (const r of state.rebels) {
          if (!def.canHitAir && r.flying) continue;
          const d = dist(h.x, h.y, r.x, r.y);
          if (d < bestD) {
            bestD = d;
            target = r;
          }
        }

        // Follow Governor or engage nearest rebel
        const followX = state.gx + (h.id === 'howard' ? 0 : h.id === 'quinn' ? -28 : 28);
        const followY = state.gy + (h.id === 'howard' ? -24 : 18);
        const moveTargetX = target && bestD > def.range * 0.8 ? target.x : followX;
        const moveTargetY = target && bestD > def.range * 0.8 ? target.y : followY;
        const md = dist(h.x, h.y, moveTargetX, moveTargetY);
        if (md > 16) {
          const spd = 96;
          h.x += ((moveTargetX - h.x) / md) * spd * dt;
          h.y += ((moveTargetY - h.y) / md) * spd * dt;
          h.walkPhase += dt * 11;
          h.facing = moveTargetX >= h.x ? 1 : -1;
        }

        // Attack
        h.atkCd -= dt;
        if (target && bestD <= def.range && h.atkCd <= 0) {
          h.atkCd = def.atkRate;
          if (h.id === 'quinn' || h.id === 'chenko' || h.id === 'gordon') {
            const ang = Math.atan2(target.y - h.y, target.x - h.x);
            const shots = h.id === 'quinn' ? [-0.08, 0.08] : [0];
            for (const off of shots) {
              state.projectiles.push({
                x: h.x,
                y: h.y - 8,
                sx: h.x,
                sy: h.y - 8,
                vx: Math.cos(ang + off) * 320,
                vy: Math.sin(ang + off) * 320,
                dmg: def.dmg,
                kind: h.id === 'chenko' ? 'javelin' : 'arrow',
                fromEnemy: false,
                splashR: 0,
                slowSec: 0,
                burnSec: 0,
                pierce: h.id === 'chenko' ? 3 : 1,
                life: 0.7,
                maxLife: 0.7,
                hitIds: new Set(),
              });
            }
          } else {
            // Howard Shield Slam melee!
            target.hp -= def.dmg;
            target.hitFlash = 0.16;
            h.skillCd -= 1;
            if (h.skillCd <= 0) {
              h.skillCd = 4;
              h.castFlash = 1;
              state.shockwaves.push({ x: h.x, y: h.y, r: 6, maxR: 52, color: '#60A5FA', alpha: 0.9 });
              for (const r of state.rebels) {
                if (!r.flying && dist(h.x, h.y, r.x, r.y) <= 52) {
                  r.hp -= 24;
                  r.stunTimer = Math.max(r.stunTimer, 1.1);
                }
              }
            }
          }
        }
      }

      // 7. BARRACKS SOLDIERS UPDATE
      for (let i = state.allies.length - 1; i >= 0; i--) {
        const a = state.allies[i];
        if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);
        a.atkCd -= dt;
        const isCav = a.kind === 'cavalry';

        let target: RebelUnit | null = null;
        let bestD = 92;
        for (const r of state.rebels) {
          if (!isCav && r.flying) continue;
          const d = dist(a.x, a.y, r.x, r.y);
          if (d < bestD) {
            bestD = d;
            target = r;
          }
        }

        const atkRange = isCav ? 68 : 22;
        if (target && bestD > atkRange) {
          const spd = isCav ? 82 : 66;
          a.x += ((target.x - a.x) / bestD) * spd * dt;
          a.y += ((target.y - a.y) / bestD) * spd * dt;
          a.walkPhase += dt * 10;
        } else if (!target) {
          const hd = dist(a.x, a.y, a.homeX, a.homeY);
          if (hd > 6) {
            a.x += ((a.homeX - a.x) / hd) * 58 * dt;
            a.y += ((a.homeY - a.y) / hd) * 58 * dt;
            a.walkPhase += dt * 8;
          }
        }

        if (target && bestD <= atkRange + 6 && a.atkCd <= 0) {
          a.atkCd = isCav ? 0.78 : 0.85;
          if (isCav) {
            const ang = Math.atan2(target.y - a.y, target.x - a.x);
            state.projectiles.push({
              x: a.x,
              y: a.y - 6,
              sx: a.x,
              sy: a.y - 6,
              vx: Math.cos(ang) * 280,
              vy: Math.sin(ang) * 280,
              dmg: 14,
              kind: 'javelin',
              fromEnemy: false,
              splashR: 0,
              slowSec: 0,
              burnSec: 0,
              pierce: 1,
              life: 0.45,
              maxLife: 0.45,
              hitIds: new Set(),
            });
          } else {
            target.hp -= 13;
            target.hitFlash = 0.14;
          }
        }

        if (a.hp <= 0) {
          state.effects.burst(a.x, a.y, '#60A5FA', 7, 55);
          state.allies.splice(i, 1);
        }
      }

      // 8. REBELS MOVEMENT, BLOCKING (GOVERNOR TANK TRICK!) & BOSS SKILLS
      let govBlockedCount = 0;
      const heroBlockMap = new Map<HeroId, number>();

      for (let i = state.rebels.length - 1; i >= 0; i--) {
        const r = state.rebels[i];
        const stats = REBEL_STATS[r.kind];
        if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt);
        if (r.slowTimer > 0) r.slowTimer = Math.max(0, r.slowTimer - dt);
        if (r.stunTimer > 0) r.stunTimer = Math.max(0, r.stunTimer - dt);
        if (r.burnTimer > 0) {
          r.burnTimer = Math.max(0, r.burnTimer - dt);
          r.hp -= 16 * dt;
        }

        if (r.hp <= 0) {
          state.kills += 1;
          state.score += stats.isBoss ? 500 : 35;
          dropGoldCoins(r.x, r.y, stats.gold);
          state.effects.burst(r.x, r.y, stats.accent, stats.isBoss ? 26 : 10, stats.isBoss ? 120 : 65);
          if (stats.isBoss) {
            audio.playExplosion();
            state.effects.addShake(8);
          } else {
            audio.playPop(false);
          }
          state.rebels.splice(i, 1);
          continue;
        }

        if (r.stunTimer > 0) continue;

        r.atkCd -= dt;

        // Boss special abilities!
        if (stats.isBoss) {
          r.skillCd -= dt;
          if (r.skillCd <= 0) {
            r.skillCd = 5.5;
            if (stats.bossSkill === 'alchemist') {
              // Hurl purple slow flask at nearest built tower!
              let nearTower: PlotRuntime | null = null;
              let bd = 190;
              for (const p of state.plots) {
                if (p.category === 'tower' && p.level > 0) {
                  const d = dist(r.x, r.y, p.x, p.y);
                  if (d < bd) {
                    bd = d;
                    nearTower = p;
                  }
                }
              }
              if (nearTower) {
                nearTower.slowedTimer = 4.2;
                state.effects.burst(nearTower.x, nearTower.y - 16, '#A855F7', 12, 70);
                state.effects.popup(nearTower.x, nearTower.y - 34, 'TOWER SLOWED!', '#E879F9', (10) / 18);
              }
            } else if (stats.bossSkill === 'annihilator' || stats.bossSkill === 'cesares') {
              state.shockwaves.push({ x: r.x, y: r.y, r: 8, maxR: 72, color: '#EF4444', alpha: 0.9 });
              if (state.gRespawnTimer <= 0 && dist(r.x, r.y, state.gx, state.gy) <= 72) {
                damageGovernor(22);
              }
              for (const a of state.allies) {
                if (dist(r.x, r.y, a.x, a.y) <= 72) a.hp -= 22;
              }
            }
          }
        }

        // Check Stronghold reach (or Catapult ranged siege on Stronghold!)
        const distBase = dist(r.x, r.y, chapter.stronghold.x, chapter.stronghold.y);
        const baseAttackRange = r.kind === 'catapult' ? 148 : 38;
        if (distBase <= baseAttackRange) {
          if (r.atkCd <= 0) {
            r.atkCd = r.kind === 'catapult' ? 2.4 : 1.05;
            if (r.kind === 'catapult') {
              const ang = Math.atan2(chapter.stronghold.y - r.y, chapter.stronghold.x - r.x);
              state.projectiles.push({
                x: r.x,
                y: r.y - 14,
                sx: r.x,
                sy: r.y - 14,
                vx: Math.cos(ang) * 185,
                vy: Math.sin(ang) * 185,
                dmg: r.dmg,
                kind: 'boulder',
                fromEnemy: true,
                splashR: 0,
                slowSec: 0,
                burnSec: 0,
                pierce: 1,
                life: 1.2,
                maxLife: 1.2,
                hitIds: new Set(),
              });
            } else {
              damageBase(r.dmg);
            }
          }
          continue;
        }

        // Check Blocking by Governor (THE GOVERNOR TANK TRICK!), Heroes, or Barracks Infantry!
        let blocked = false;
        if (!r.flying) {
          // Governor Tank Trick: blocks up to 5 ground rebels right in the road!
          if (
            state.gRespawnTimer <= 0 &&
            govBlockedCount < 5 &&
            dist(r.x, r.y, state.gx, state.gy) <= 28
          ) {
            blocked = true;
            govBlockedCount += 1;
            if (r.atkCd <= 0) {
              r.atkCd = 1.0;
              damageGovernor(r.dmg);
            }
          }

          // Hero blockers (Howard blocks 5, Chenko 3, Gordon 2)
          if (!blocked) {
            for (const h of state.heroes) {
              if (h.respawnTimer > 0) continue;
              const cap = HERO_DEFS[h.id].blockCap;
              const used = heroBlockMap.get(h.id) ?? 0;
              if (used < cap && dist(r.x, r.y, h.x, h.y) <= 26) {
                blocked = true;
                heroBlockMap.set(h.id, used + 1);
                if (r.atkCd <= 0) {
                  r.atkCd = 1.05;
                  h.hp -= r.dmg;
                  h.hitFlash = 0.16;
                  if (h.hp <= 0) {
                    h.respawnTimer = 8.0;
                    state.effects.burst(h.x, h.y, HERO_DEFS[h.id].accent, 12, 75);
                  }
                }
                break;
              }
            }
          }

          // Infantry / Cavalry soldier blockers
          if (!blocked) {
            for (const a of state.allies) {
              if (dist(r.x, r.y, a.x, a.y) <= 22) {
                blocked = true;
                if (r.atkCd <= 0) {
                  r.atkCd = 1.05;
                  a.hp -= r.dmg;
                  a.hitFlash = 0.16;
                }
                break;
              }
            }
          }
        }

        // Ranged Spearthrowers shoot Governor/Soldiers in range while advancing
        if (!blocked && stats.ranged && r.kind !== 'catapult' && r.atkCd <= 0) {
          if (state.gRespawnTimer <= 0 && dist(r.x, r.y, state.gx, state.gy) <= stats.range) {
            r.atkCd = 1.75;
            const ang = Math.atan2(state.gy - r.y, state.gx - r.x);
            state.projectiles.push({
              x: r.x,
              y: r.y - 8,
              sx: r.x,
              sy: r.y - 8,
              vx: Math.cos(ang) * 210,
              vy: Math.sin(ang) * 210,
              dmg: r.dmg,
              kind: 'spear',
              fromEnemy: true,
              splashR: 0,
              slowSec: 0,
              burnSec: 0,
              pierce: 1,
              life: 0.9,
              maxLife: 0.9,
              hitIds: new Set(),
            });
          }
        }

        // Advance along route polyline!
        if (!blocked) {
          const route = chapter.routes[r.routeIdx] || chapter.routes[0];
          const wp = route[Math.min(r.wpIdx, route.length - 1)];
          const d = dist(r.x, r.y, wp.x, wp.y);
          const spd = r.speed * (r.slowTimer > 0 ? 0.55 : 1);
          if (d < 8 && r.wpIdx < route.length - 1) {
            r.wpIdx += 1;
          } else if (d > 1) {
            const vx = ((wp.x - r.x) / d) * spd;
            const vy = ((wp.y - r.y) / d) * spd;
            r.x += vx * dt;
            r.y += vy * dt;
            r.facing = vx >= 0 ? 1 : -1;
            r.walkPhase += dt * (spd * 0.16);
          }
        }
      }

      // 9. PROJECTILES UPDATE
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;

        let remove = p.life <= 0;

        if (!remove && p.fromEnemy) {
          if (p.kind === 'boulder' && dist(p.x, p.y, chapter.stronghold.x, chapter.stronghold.y) <= 28) {
            damageBase(p.dmg);
            state.effects.burst(p.x, p.y, '#F97316', 10, 70);
            remove = true;
          } else if (state.gRespawnTimer <= 0 && dist(p.x, p.y, state.gx, state.gy) <= 16) {
            damageGovernor(p.dmg);
            remove = true;
          }
        } else if (!remove) {
          const isCannonShot = p.kind === 'cannon' || p.kind === 'blazing' || p.kind === 'frost';
          for (const r of state.rebels) {
            if (isCannonShot && r.flying) continue;
            if (p.hitIds.has(r.id)) continue;
            if (dist(p.x, p.y, r.x, r.y) <= r.r + 7) {
              if (p.splashR > 0) {
                // AOE Cannon Blast!
                state.shockwaves.push({
                  x: p.x,
                  y: p.y,
                  r: 6,
                  maxR: p.splashR,
                  color: p.kind === 'frost' ? '#38BDF8' : '#FB923C',
                  alpha: 0.85,
                });
                state.effects.burst(
                  p.x, p.y, p.kind === 'frost' ? '#7DD3FC' : '#F97316', 12, 75
                );
                for (const other of state.rebels) {
                  if (other.flying) continue;
                  if (dist(p.x, p.y, other.x, other.y) <= p.splashR) {
                    other.hp -= p.dmg;
                    other.hitFlash = 0.14;
                    if (p.slowSec > 0) other.slowTimer = Math.max(other.slowTimer, p.slowSec);
                    if (p.burnSec > 0) other.burnTimer = Math.max(other.burnTimer, p.burnSec);
                  }
                }
                remove = true;
                break;
              } else {
                r.hp -= p.dmg;
                r.hitFlash = 0.14;
                p.hitIds.add(r.id);
                if (p.hitIds.size >= p.pierce) {
                  remove = true;
                  break;
                }
              }
            }
          }
        }

        if (remove) state.projectiles.splice(i, 1);
      }

      // 10. GROUND COIN MAGNET PICKUP & COIN-POUR ARCS
      for (let i = state.groundCoins.length - 1; i >= 0; i--) {
        const c = state.groundCoins[i];
        c.age += dt;
        c.vx *= Math.pow(0.08, dt);
        c.vy *= Math.pow(0.08, dt);
        c.x += c.vx * dt;
        c.y += c.vy * dt;

        const d = dist(c.x, c.y, state.gx, state.gy);
        if (d < 74 || c.magnet || c.age > 9) {
          c.magnet = true;
          const pull = 360;
          if (d > 1) {
            c.x += ((state.gx - c.x) / d) * pull * dt;
            c.y += ((state.gy - c.y) / d) * pull * dt;
          }
        }
        if (d <= 18) {
          state.gold += c.value;
          audio.playCoin();
          state.effects.popup(c.x, c.y - 10, `+${c.value}`, '#FACC15', (10) / 18);
          state.groundCoins.splice(i, 1);
        }
      }

      for (let i = state.coinArcs.length - 1; i >= 0; i--) {
        state.coinArcs[i].t += dt * 4.2;
        if (state.coinArcs[i].t >= 1) state.coinArcs.splice(i, 1);
      }

      // 11. METEORS & SHOCKWAVES
      for (let i = state.meteors.length - 1; i >= 0; i--) {
        const m = state.meteors[i];
        m.t += dt * 1.9;
        if (m.t >= 1 && !m.detonated) {
          m.detonated = true;
          const isFrost = m.kind === 'frost';
          if (isFrost) audio.playFreeze();
          else audio.playExplosion();
          state.effects.addShake(6);
          state.shockwaves.push({
            x: m.tx,
            y: m.ty,
            r: 10,
            maxR: 86,
            color: isFrost ? '#38BDF8' : '#F97316',
            alpha: 1,
          });
          state.effects.burst(m.tx, m.ty, isFrost ? '#7DD3FC' : '#FB923C', 20, 110);
          for (const r of state.rebels) {
            if (dist(m.tx, m.ty, r.x, r.y) <= 86) {
              r.hp -= isFrost ? 65 : 115;
              r.hitFlash = 0.2;
              if (isFrost) r.slowTimer = Math.max(r.slowTimer, 5.0);
              else r.burnTimer = Math.max(r.burnTimer, 3.0);
            }
          }
          state.meteors.splice(i, 1);
        }
      }

      for (let i = state.shockwaves.length - 1; i >= 0; i--) {
        const w = state.shockwaves[i];
        w.r += (w.maxR - w.r) * Math.min(1, dt * 8) + 45 * dt;
        w.alpha -= dt * 2.2;
        if (w.alpha <= 0 || w.r >= w.maxR) state.shockwaves.splice(i, 1);
      }

      state.effects.update(dt);

      state.hudAcc += dt;
      if (state.hudAcc >= 0.25) {
        state.hudAcc = 0;
        publishHud();
      }
    };

    const damageGovernor = (amount: number) => {
      state.ghp -= amount;
      if (
        state.secondWindUnlocked &&
        state.secondWindCd <= 0 &&
        state.ghp > 0 &&
        state.ghp <= state.gMaxHp * 0.3
      ) {
        state.secondWindCd = 24;
        state.ghp = Math.min(state.gMaxHp, state.ghp + state.gMaxHp * 0.5);
        audio.playUpgrade();
        state.effects.burst(state.gx, state.gy, '#34D399', 18, 85);
        state.effects.popup(state.gx, state.gy - 32, 'SECOND WIND +50% HP!', '#34D399', (12) / 18);
      }
      if (state.ghp <= 0) {
        state.ghp = 0;
        state.gRespawnTimer = 5.0;
        audio.playGateNegative();
        state.effects.burst(state.gx, state.gy, '#EF4444', 16, 90);
        state.effects.popup(state.gx, state.gy - 22, 'GOVERNOR DOWN (5s)', '#FCA5A5', (11) / 18);
      }
    };

    const damageBase = (amount: number) => {
      state.baseHp = Math.max(0, state.baseHp - amount);
      state.effects.addShake(4);
      state.effects.burst(chapter.stronghold.x, chapter.stronghold.y - 8, '#F97316', 8, 60);
      if (state.baseHp <= 0 && state.phase === 'playing') {
        state.phase = 'lost';
        audio.playLose();
        publishHud();
        onLoseRef.current('Your Stronghold fell to the Rebels!');
      }
    };

    // ============================================================
    // RENDER PIPELINE (2.5D DEPTH-SORTED)
    // ============================================================
    const render = () => {
      const shake = state.effects.getShakeOffset();
      ctx.save();
      ctx.translate(shake.x, shake.y);

      // 1. Terraced 2.5D Battlefield, River, Bridges, Winding Roads & Pines
      drawBattlefieldTerrain(ctx, chapter, state.elapsed, state.nightTint);

      // 2. Ground Gold Coin Stacks
      for (const c of state.groundCoins) {
        drawGroundCoin(ctx, c, state.elapsed);
      }

      // 3. Building Plots
      for (const plot of state.plots) {
        const standing = dist(state.gx, state.gy, plot.x, plot.y) <= 32;
        const canAfford = state.gold >= Math.max(1, plot.nextCost - plot.investedGold);
        drawPlot(ctx, plot, canAfford, standing, state.elapsed);
      }

      // 4. Stronghold (Town Center)
      const nextBaseCost =
        state.baseLevel < 4 ? STRONGHOLD_UPGRADE_COSTS[state.baseLevel] : 0;
      const standingBase =
        dist(state.gx, state.gy, chapter.stronghold.x, chapter.stronghold.y + 26) <= 34;
      drawStronghold(
        ctx,
        chapter.stronghold.x,
        chapter.stronghold.y,
        state.baseLevel,
        state.baseHp,
        state.baseMaxHp,
        state.baseInvested,
        nextBaseCost,
        state.gold >= Math.max(1, nextBaseCost - state.baseInvested),
        standingBase,
        state.elapsed,
        state.baseBounce
      );

      // 5. Depth-sorted Ground Units (Soldiers, Heroes, Governor, Ground Rebels)
      const unitSkin = loadoutRef.current?.unitSkin ?? getUnitSkin();
      const trailSkin = loadoutRef.current?.trailSkin ?? getTrailSkin();
      const heroCustom = loadoutRef.current?.heroCustom;
      type DrawItem = { y: number; draw: () => void };
      const drawables: DrawItem[] = [];

      for (const a of state.allies) {
        drawables.push({ y: a.y, draw: () => drawAllyUnit(ctx, a) });
      }
      for (const h of state.heroes) {
        drawables.push({ y: h.y, draw: () => drawHeroUnit(ctx, h, state.elapsed) });
      }
      drawables.push({
        y: state.gy,
        draw: () =>
          drawGovernor(
            ctx,
            state.gx,
            state.gy,
            state.facingX,
            state.facingY,
            state.moving,
            state.ghp,
            state.gMaxHp,
            state.rapidFireActive > 0,
            unitSkin,
            state.elapsed,
            state.gRespawnTimer,
            trailSkin,
            heroCustom,
            state.emoteTimer
          ),
      });
      for (const r of state.rebels) {
        if (!r.flying) {
          drawables.push({ y: r.y, draw: () => drawRebelUnit(ctx, r, state.elapsed) });
        }
      }
      drawables.sort((a, b) => a.y - b.y);
      for (const item of drawables) item.draw();

      // 6. Airborne Flying Bat Riders always render above ground units!
      for (const r of state.rebels) {
        if (r.flying) drawRebelUnit(ctx, r, state.elapsed);
      }

      // 7. Projectiles, Coin-Pour Arcs, Meteors, Shockwaves, Weather & Particles
      for (const p of state.projectiles) drawProjectile(ctx, p);
      for (const arc of state.coinArcs) drawCoinArc(ctx, arc);
      drawMeteorAndShockwaves(ctx, state.meteors, state.shockwaves);
      drawAmbientWeather(ctx, chapter, state.elapsed);
      state.effects.draw(ctx);

      // 8. Virtual Joystick Indicator while dragging
      if (state.joyActive && !state.modal) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.fillStyle = 'rgba(15,23,42,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(state.joyOriginX, state.joyOriginY, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const dx = state.joyCurX - state.joyOriginX;
        const dy = state.joyCurY - state.joyOriginY;
        const m = Math.hypot(dx, dy);
        const clamped = Math.min(24, m);
        const kx = state.joyOriginX + (m > 0.1 ? (dx / m) * clamped : 0);
        const ky = state.joyOriginY + (m > 0.1 ? (dy / m) * clamped : 0);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.beginPath();
        ctx.arc(kx, ky, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 9. Opening Quick-Tip Banner on Chapter 1 (sits cleanly in cliff margin)
      if (chapter.id === 1 && state.elapsed < 6.0 && state.plots.every((p) => p.level === 0)) {
        drawOutlinedText(
          ctx,
          'RIDE ONTO A PLOT TO POUR GOLD & BUILD TOWERS!',
          GAME_W / 2,
          654,
          10.5,
          '#FEF08A',
          '#0F172A',
          3
        );
      }

      ctx.restore();

      // 10. Crisp Kingshot HUD (unshaken!)
      const activeBoss = state.rebels.find((r) => REBEL_STATS[r.kind].isBoss) ?? null;
      drawKingshotHud(ctx, {
        chapter,
        waveIdx: state.waveIdx,
        totalWaves: chapter.waves.length,
        betweenWaveTimer: state.betweenWaveTimer,
        inWave: state.inWave,
        gold: state.gold,
        baseHp: state.baseHp,
        baseMaxHp: state.baseMaxHp,
        baseLevel: state.baseLevel,
        kills: state.kills,
        elapsed: state.elapsed,
        rapidFireCd: state.rapidFireCd,
        rapidFireMaxCd: state.rapidFireMaxCd,
        rapidFireActive: state.rapidFireActive,
        rapidFireUnlocked: state.rapidFireUnlocked,
        stompCd: state.stompCd,
        stompMaxCd: state.stompMaxCd,
        stompUnlocked: state.stompUnlocked,
        altarCd: state.altarCd,
        altarMaxCd: state.altarMaxCd,
        altarKind: getAltarKind(),
        barrageCount: loadoutRef.current?.consumables['ks-barrage'] ?? 0,
        heroes: state.heroes,
        hasBoss: activeBoss,
        bannerText: state.bannerText,
        bannerTimer: state.bannerTimer,
        emoteIcon: heroCustom?.emote.icon ?? '👑',
        emoteCd: state.emoteCd,
        emoteMoraleActive: state.emoteMoraleTimer > 0,
      });

      // 11. Interactive Kingshot Choice Modal (Select Tower / Lv4 Spec / Recruit Hero / Gov Skill)
      if (state.modal) {
        drawChoiceModal(ctx, state.modal);
      }
    };

    let rafId = 0;
    let lastTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      update(dt);
      render();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [level, difficulty, restartSignal]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        touchAction: 'none',
        cursor: 'pointer',
      }}
    />
  );
};

export default Kingshot;
