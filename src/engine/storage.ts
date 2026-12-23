import { Difficulty, GameId } from './types';

export interface ArcadeProgress {
  coins: number;
  gems: number;
  totalWins: number;
  isVip: boolean;
  isWhale: boolean;
  ownedSkins: string[];
  ownedTrails: string[];
  ownedThemes: string[];
  equippedUnitSkin: string;
  equippedTrailSkin: string;
  equippedTheme: string;
  upgrades: Record<string, number>;
  consumables: Record<string, number>;
  claimedAchievements: string[];
  dailyChestClaimed: boolean;
  adsWatched: number;
  unlockedLevels: Record<GameId, number>;
  completedLevels: Record<GameId, number[]>;
  highScores: Record<GameId, number>;
  soundEnabled: boolean;
  difficulty: Difficulty;
}

const STORAGE_KEY = 'real_ad_games_progress_v3';

const DEFAULT_PROGRESS: ArcadeProgress = {
  coins: 0,
  gems: 35, // starter welcome gems!
  totalWins: 0,
  isVip: false,
  isWhale: false,
  ownedSkins: ['classic-royal'],
  ownedTrails: ['standard-sparks'],
  ownedThemes: ['theme-midnight'],
  equippedUnitSkin: 'classic-royal',
  equippedTrailSkin: 'standard-sparks',
  equippedTheme: 'theme-midnight',
  upgrades: {},
  consumables: {
    'td-nuke': 1, // free starter tactical nuke!
    'bb-fever-cell': 1,
    'tm-hint-crystal': 2,
    'pp-fire-cloak': 1,
  },
  claimedAchievements: [],
  dailyChestClaimed: false,
  adsWatched: 0,
  unlockedLevels: {
    'tower-defense': 1,
    'bridge-blitz': 1,
    'mob-cannon': 1,
    'tower-math': 1,
    'pull-the-pin': 1,
  },
  completedLevels: {
    'tower-defense': [],
    'bridge-blitz': [],
    'mob-cannon': [],
    'tower-math': [],
    'pull-the-pin': [],
  },
  highScores: {
    'tower-defense': 0,
    'bridge-blitz': 0,
    'mob-cannon': 0,
    'tower-math': 0,
    'pull-the-pin': 0,
  },
  soundEnabled: true,
  difficulty: 'normal',
};

export function loadProgress(): ArcadeProgress {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('real_ad_games_progress_v2') ||
      localStorage.getItem('real_ad_games_progress_v1');
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<ArcadeProgress>;
    return {
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      gems: typeof parsed.gems === 'number' ? parsed.gems : DEFAULT_PROGRESS.gems,
      totalWins: typeof parsed.totalWins === 'number' ? parsed.totalWins : 0,
      isVip: Boolean(parsed.isVip),
      isWhale: Boolean(parsed.isWhale),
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
      dailyChestClaimed: Boolean(parsed.dailyChestClaimed),
      adsWatched: typeof parsed.adsWatched === 'number' ? parsed.adsWatched : 0,
      unlockedLevels: {
        ...DEFAULT_PROGRESS.unlockedLevels,
        ...(parsed.unlockedLevels || {}),
      },
      completedLevels: {
        ...DEFAULT_PROGRESS.completedLevels,
        ...(parsed.completedLevels || {}),
      },
      highScores: {
        ...DEFAULT_PROGRESS.highScores,
        ...(parsed.highScores || {}),
      },
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      difficulty:
        parsed.difficulty === 'hard' || parsed.difficulty === 'insane'
          ? parsed.difficulty
          : 'normal',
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
