import type { TrailSkinPalette, UnitSkinPalette } from './shop';
import type { HeroCustomizationLoadout } from './heroCustomization';

export type GameId =
  | 'kingshot'
  | 'tower-defense'
  | 'horde-survivor'
  | 'hero-slash'
  | 'ricochet-sniper'
  | 'arrow-swarm'
  | 'parking-jam'
  | 'bridge-blitz'
  | 'mob-cannon'
  | 'save-the-doge'
  | 'drop-merge'
  | 'tower-math'
  | 'pull-the-pin';

export type GameCategory = 'action' | 'puzzle' | 'strategy';

export type Difficulty = 'normal' | 'hard' | 'insane' | 'nightmare' | 'mythic';

export type GamePhase = 'ready' | 'playing' | 'won' | 'lost';

export interface GameHudState {
  phase: GamePhase;
  level: number;
  maxLevel: number;
  score: number;
  coinsEarned: number;
  headline?: string;
  progress?: number;
  message?: string;
  badge?: string;
}

export interface PlayerLoadout {
  unitSkin: UnitSkinPalette;
  trailSkin: TrailSkinPalette;
  heroCustom?: HeroCustomizationLoadout;
  isVip: boolean;
  vipTier?: number;
  upgrades: Record<string, number>;
  consumables: Record<string, number>;
}

export interface GameComponentProps {
  level: number;
  soundEnabled: boolean;
  difficulty?: Difficulty;
  loadout?: PlayerLoadout;
  paused?: boolean;
  onConsumeItem?: (itemId: string) => void;
  onHudChange: (hud: GameHudState) => void;
  onWin: (coins: number, score: number) => void;
  onLose: (reason?: string) => void;
  restartSignal: number;
}

export interface GameMeta {
  id: GameId;
  category: GameCategory;
  title: string;
  subtitle: string;
  adTagline: string;
  accentFrom: string;
  accentTo: string;
  maxLevel: number;
  controlsHint: string;
  icon: string;
  isNew?: boolean;
  featured?: boolean;
}

export function difficultyMultiplier(d?: Difficulty): number {
  if (d === 'mythic') return 3.15;
  if (d === 'nightmare') return 2.35;
  if (d === 'insane') return 1.85;
  if (d === 'hard') return 1.42;
  return 1.08;
}

export function difficultyRewardMult(d?: Difficulty): number {
  if (d === 'mythic') return 5.0;
  if (d === 'nightmare') return 3.2;
  if (d === 'insane') return 2.2;
  if (d === 'hard') return 1.5;
  return 1.0;
}

export function difficultyStarRank(d?: Difficulty): number {
  if (d === 'mythic') return 5;
  if (d === 'nightmare') return 4;
  if (d === 'insane') return 3;
  if (d === 'hard') return 2;
  return 1;
}

/** Standard logical canvas dimensions for crisp 9:16 portrait mobile-ad layout */
export const GAME_W = 420;
export const GAME_H = 740;
