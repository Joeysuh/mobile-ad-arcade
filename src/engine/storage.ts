import { ChestSlot, createChest } from './heroCustomization';
import { Difficulty, GameId } from './types';

export interface ArcadeProgress {
  playerName: string;
  trophies: number;
  claimedTrophyMilestones: number[];
  chestSlots: Array<ChestSlot | null>;
  ownedHeadgear: string[];
  ownedWeapons: string[];
  ownedMounts: string[];
  ownedEmotes: string[];
  equippedHeadgear: string;
  equippedWeapon: string;
  equippedMount: string;
  equippedEmote: string;
  coins: number;
  gems: number;
  tickets: number;
  totalWins: number;
  isVip: boolean;
  isWhale: boolean;
  vipXp: number;
  hasBattlePass: boolean;
  hasNoAdsPass: boolean;
  piggyGems: number;
  gachaPity: number;
  totalSpins: number;
  totalCratesOpened: number;
  ownedSkins: string[];
  ownedTrails: string[];
  ownedThemes: string[];
  equippedUnitSkin: string;
  equippedTrailSkin: string;
  equippedTheme: string;
  upgrades: Record<string, number>;
  consumables: Record<string, number>;
  claimedAchievements: string[];
  claimedPremiumPass: string[];
  purchasedPackIds: string[];
  dailyChestClaimed: boolean;
  dailyChestDate: string;
  dailyStreak: number;
  freeSpinDate: string;
  adsWatched: number;
  unlockedLevels: Record<GameId, number>;
  completedLevels: Record<GameId, number[]>;
  completedByDiff: Record<GameId, Record<number, Difficulty[]>>;
  highScores: Record<GameId, number>;
  soundEnabled: boolean;
  difficulty: Difficulty;
}

export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const STORAGE_KEY = 'real_ad_games_progress_v8';

const EMPTY_UNLOCKED: Record<GameId, number> = {
  kingshot: 1,
  'tower-defense': 1,
  'horde-survivor': 1,
  'hero-slash': 1,
  'ricochet-sniper': 1,
  'arrow-swarm': 1,
  'parking-jam': 1,
  'bridge-blitz': 1,
  'mob-cannon': 1,
  'save-the-doge': 1,
  'drop-merge': 1,
  'tower-math': 1,
  'pull-the-pin': 1,
};

const EMPTY_COMPLETED: Record<GameId, number[]> = {
  kingshot: [],
  'tower-defense': [],
  'horde-survivor': [],
  'hero-slash': [],
  'ricochet-sniper': [],
  'arrow-swarm': [],
  'parking-jam': [],
  'bridge-blitz': [],
  'mob-cannon': [],
  'save-the-doge': [],
  'drop-merge': [],
  'tower-math': [],
  'pull-the-pin': [],
};

const EMPTY_COMPLETED_DIFF: Record<GameId, Record<number, Difficulty[]>> = {
  kingshot: {},
  'tower-defense': {},
  'horde-survivor': {},
  'hero-slash': {},
  'ricochet-sniper': {},
  'arrow-swarm': {},
  'parking-jam': {},
  'bridge-blitz': {},
  'mob-cannon': {},
  'save-the-doge': {},
  'drop-merge': {},
  'tower-math': {},
  'pull-the-pin': {},
};

const EMPTY_HIGHSCORES: Record<GameId, number> = {
  kingshot: 0,
  'tower-defense': 0,
  'horde-survivor': 0,
  'hero-slash': 0,
  'ricochet-sniper': 0,
  'arrow-swarm': 0,
  'parking-jam': 0,
  'bridge-blitz': 0,
  'mob-cannon': 0,
  'save-the-doge': 0,
  'drop-merge': 0,
  'tower-math': 0,
  'pull-the-pin': 0,
};

const DEFAULT_PROGRESS: ArcadeProgress = {
  playerName: 'Governor',
  trophies: 30,
  claimedTrophyMilestones: [],
  chestSlots: [
    createChest('silver', 'starter1'),
    createChest('golden', 'starter2'),
    null,
    null,
  ],
  ownedHeadgear: ['royal-crown'],
  ownedWeapons: ['royal-bow'],
  ownedMounts: ['white-warhorse'],
  ownedEmotes: ['royal-salute'],
  equippedHeadgear: 'royal-crown',
  equippedWeapon: 'royal-bow',
  equippedMount: 'white-warhorse',
  equippedEmote: 'royal-salute',
  coins: 220,
  gems: 65,
  tickets: 2, // 2 free starter Gacha/Spin tickets!
  totalWins: 0,
  isVip: false,
  isWhale: false,
  vipXp: 0,
  hasBattlePass: false,
  hasNoAdsPass: false,
  piggyGems: 30, // starter piggy bank stash!
  gachaPity: 0,
  totalSpins: 0,
  totalCratesOpened: 0,
  ownedSkins: ['classic-royal'],
  ownedTrails: ['standard-sparks'],
  ownedThemes: ['theme-midnight'],
  equippedUnitSkin: 'classic-royal',
  equippedTrailSkin: 'standard-sparks',
  equippedTheme: 'theme-midnight',
  upgrades: {},
  consumables: {
    'ks-barrage': 2,
    'ks-aegis': 2,
    'td-nuke': 1,
    'hs-orbital': 2,
    'hl-clone': 2,
    'rs-homing': 2,
    'as-fire-rain': 2,
    'pj-crane': 2,
    'bb-fever-cell': 1,
    'mc-swarm-surge': 1,
    'sd-bug-zapper': 2,
    'dm-hammer': 2,
    'tm-hint-crystal': 2,
    'pp-fire-cloak': 1,
  },
  claimedAchievements: [],
  claimedPremiumPass: [],
  purchasedPackIds: [],
  dailyChestClaimed: false,
  dailyChestDate: '',
  dailyStreak: 0,
  freeSpinDate: '',
  adsWatched: 0,
  unlockedLevels: { ...EMPTY_UNLOCKED },
  completedLevels: { ...EMPTY_COMPLETED },
  completedByDiff: structuredClone(EMPTY_COMPLETED_DIFF),
  highScores: { ...EMPTY_HIGHSCORES },
  soundEnabled: true,
  difficulty: 'normal',
};

export function loadProgress(): ArcadeProgress {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('real_ad_games_progress_v7') ||
      localStorage.getItem('real_ad_games_progress_v6') ||
      localStorage.getItem('real_ad_games_progress_v5') ||
      localStorage.getItem('real_ad_games_progress_v4') ||
      localStorage.getItem('real_ad_games_progress_v3') ||
      localStorage.getItem('real_ad_games_progress_v2') ||
      localStorage.getItem('real_ad_games_progress_v1');
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<ArcadeProgress>;
    const today = getTodayKey();
    const savedDate = typeof parsed.dailyChestDate === 'string' ? parsed.dailyChestDate : '';
    const dailyClaimedToday = savedDate === today;

    const mergedByDiff: Record<GameId, Record<number, Difficulty[]>> = structuredClone(
      EMPTY_COMPLETED_DIFF
    );
    if (parsed.completedByDiff && typeof parsed.completedByDiff === 'object') {
      for (const k of Object.keys(EMPTY_COMPLETED_DIFF) as GameId[]) {
        if (parsed.completedByDiff[k]) {
          mergedByDiff[k] = { ...parsed.completedByDiff[k] };
        }
      }
    }

    const diffVal: Difficulty =
      parsed.difficulty === 'hard' ||
      parsed.difficulty === 'insane' ||
      parsed.difficulty === 'nightmare' ||
      parsed.difficulty === 'mythic'
        ? parsed.difficulty
        : 'normal';

    const loadedChests =
      Array.isArray(parsed.chestSlots) && parsed.chestSlots.length === 4
        ? parsed.chestSlots
        : structuredClone(DEFAULT_PROGRESS.chestSlots);

    return {
      playerName: typeof parsed.playerName === 'string' && parsed.playerName.trim() ? parsed.playerName : 'Governor',
      trophies:
        typeof parsed.trophies === 'number'
          ? parsed.trophies
          : Math.max(30, (typeof parsed.totalWins === 'number' ? parsed.totalWins : 0) * 35),
      claimedTrophyMilestones: Array.isArray(parsed.claimedTrophyMilestones)
        ? parsed.claimedTrophyMilestones
        : [],
      chestSlots: loadedChests,
      ownedHeadgear: Array.isArray(parsed.ownedHeadgear)
        ? Array.from(new Set(['royal-crown', ...parsed.ownedHeadgear]))
        : ['royal-crown'],
      ownedWeapons: Array.isArray(parsed.ownedWeapons)
        ? Array.from(new Set(['royal-bow', ...parsed.ownedWeapons]))
        : ['royal-bow'],
      ownedMounts: Array.isArray(parsed.ownedMounts)
        ? Array.from(new Set(['white-warhorse', ...parsed.ownedMounts]))
        : ['white-warhorse'],
      ownedEmotes: Array.isArray(parsed.ownedEmotes)
        ? Array.from(new Set(['royal-salute', ...parsed.ownedEmotes]))
        : ['royal-salute'],
      equippedHeadgear: parsed.equippedHeadgear || 'royal-crown',
      equippedWeapon: parsed.equippedWeapon || 'royal-bow',
      equippedMount: parsed.equippedMount || 'white-warhorse',
      equippedEmote: parsed.equippedEmote || 'royal-salute',
      coins: typeof parsed.coins === 'number' ? parsed.coins : DEFAULT_PROGRESS.coins,
      gems: typeof parsed.gems === 'number' ? parsed.gems : DEFAULT_PROGRESS.gems,
      tickets: typeof parsed.tickets === 'number' ? parsed.tickets : DEFAULT_PROGRESS.tickets,
      totalWins: typeof parsed.totalWins === 'number' ? parsed.totalWins : 0,
      isVip: Boolean(parsed.isVip),
      isWhale: Boolean(parsed.isWhale),
      vipXp: typeof parsed.vipXp === 'number' ? parsed.vipXp : parsed.isWhale ? 500 : parsed.isVip ? 100 : 0,
      hasBattlePass: Boolean(parsed.hasBattlePass),
      hasNoAdsPass: Boolean(parsed.hasNoAdsPass),
      piggyGems: typeof parsed.piggyGems === 'number' ? parsed.piggyGems : DEFAULT_PROGRESS.piggyGems,
      gachaPity: typeof parsed.gachaPity === 'number' ? parsed.gachaPity : 0,
      totalSpins: typeof parsed.totalSpins === 'number' ? parsed.totalSpins : 0,
      totalCratesOpened: typeof parsed.totalCratesOpened === 'number' ? parsed.totalCratesOpened : 0,
      ownedSkins: Array.isArray(parsed.ownedSkins)
        ? Array.from(new Set(['classic-royal', ...parsed.ownedSkins]))
        : ['classic-royal'],
      ownedTrails: Array.isArray(parsed.ownedTrails)
        ? Array.from(new Set(['standard-sparks', ...parsed.ownedTrails]))
        : ['standard-sparks'],
      ownedThemes: Array.isArray(parsed.ownedThemes)
        ? Array.from(new Set(['theme-midnight', ...parsed.ownedThemes]))
        : ['theme-midnight'],
      equippedUnitSkin: parsed.equippedUnitSkin || 'classic-royal',
      equippedTrailSkin: parsed.equippedTrailSkin || 'standard-sparks',
      equippedTheme: parsed.equippedTheme || 'theme-midnight',
      upgrades: { ...(parsed.upgrades || {}) },
      consumables: {
        ...DEFAULT_PROGRESS.consumables,
        ...(parsed.consumables || {}),
      },
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? parsed.claimedAchievements
        : [],
      claimedPremiumPass: Array.isArray(parsed.claimedPremiumPass)
        ? parsed.claimedPremiumPass
        : [],
      purchasedPackIds: Array.isArray(parsed.purchasedPackIds) ? parsed.purchasedPackIds : [],
      dailyChestClaimed: dailyClaimedToday,
      dailyChestDate: savedDate,
      dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
      freeSpinDate: typeof parsed.freeSpinDate === 'string' ? parsed.freeSpinDate : '',
      adsWatched: typeof parsed.adsWatched === 'number' ? parsed.adsWatched : 0,
      unlockedLevels: {
        ...EMPTY_UNLOCKED,
        ...(parsed.unlockedLevels || {}),
      },
      completedLevels: {
        ...EMPTY_COMPLETED,
        ...(parsed.completedLevels || {}),
      },
      completedByDiff: mergedByDiff,
      highScores: {
        ...EMPTY_HIGHSCORES,
        ...(parsed.highScores || {}),
      },
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      difficulty: diffVal,
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

export function saveProgress(p: ArcadeProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore quota errors
  }
}
