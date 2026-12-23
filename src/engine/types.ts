import type { TrailSkinPalette, UnitSkinPalette } from './shop';

export type GameId =
  | 'tower-defense'
  | 'bridge-blitz'
  | 'mob-cannon'
  | 'tower-math'
  | 'pull-the-pin';

export type Difficulty = 'normal' | 'hard' | 'insane';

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
  isVip: boolean;
  upgrades: Record<string, number>;
  consumables: Record<string, number>;
}

export interface GameComponentProps {
  level: number;
  soundEnabled: boolean;
  difficulty?: Difficulty;
  loadout?: PlayerLoadout;
  onConsumeItem?: (itemId: string) => void;
  onHudChange: (hud: GameHudState) => void;
  onWin: (coins: number, score: number) => void;
  onLose: (reason?: string) => void;
  restartSignal: number;
}

export interface GameMeta {
  id: GameId;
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
  if (d === 'insane') return 1.65;
  if (d === 'hard') return 1.3;
  return 1.0;
}

export function difficultyRewardMult(d?: Difficulty): number {
  if (d === 'insane') return 2.0;
  if (d === 'hard') return 1.5;
  return 1.0;
}

/** Standard logical canvas dimensions for crisp 9:16 portrait mobile-ad layout */
export const GAME_W = 420;
export const GAME_H = 740;
