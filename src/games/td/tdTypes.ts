export type TowerKind = 'archer' | 'mortar' | 'frost' | 'tesla' | 'inferno' | 'banner';

export type TargetMode = 'first' | 'strong' | 'close';

export type EnemyKind =
  | 'goblin'
  | 'grunt'
  | 'knight'
  | 'rat'
  | 'shaman'
  | 'rider'
  | 'golem'
  | 'boss_ogre'
  | 'boss_drake'
  | 'boss_titan';

export interface TowerTierStats {
  cost: number; // build cost for tier 0, upgrade cost for tier 1 & 2
  range: number;
  damage: number; // per shot, or base DPS for inferno, or gold/wave for banner
  fireRate: number; // shots/sec (0 for banner/inferno beam tick)
  splashRadius?: number;
  slowFactor?: number; // 0..0.75 speed reduction
  slowDuration?: number;
  chainCount?: number; // tesla chain jumps
  critChance?: number; // archer crit
  buffAura?: number; // banner fire-rate boost multiplier e.g. 0.22 = +22%
  goldPerWave?: number; // banner passive gold
  armorPierce?: number; // 0..1 ignores armor fraction
}

export interface TowerDef {
  kind: TowerKind;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  accent: string;
  description: string;
  tiers: [TowerTierStats, TowerTierStats, TowerTierStats];
}

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number; // px/sec along path
  armor: number; // 0..0.65 damage reduction unless pierced
  reward: number; // gold on kill
  livesCost: number; // citadel damage if leaked
  radius: number;
  color: string;
  darkColor: string;
  isBoss?: boolean;
  healsNearby?: boolean;
  splitsInto?: { kind: EnemyKind; count: number };
}

export interface Point {
  x: number;
  y: number;
}

export interface WaveGroup {
  enemy: EnemyKind;
  count: number;
  interval: number; // seconds between spawns
  delay?: number; // seconds from wave start
  pathIndex?: number; // which lane path on multi-lane maps
}

export interface WaveDef {
  title?: string;
  bossWarning?: boolean;
  groups: WaveGroup[];
  clearBonus: number;
}

export interface TDMapDef {
  level: number;
  name: string;
  theme: 'meadow' | 'desert' | 'frost' | 'volcano' | 'citadel';
  startGold: number;
  startLives: number;
  /** Playfield lies inside x: 0..420, y: 54..574 */
  paths: Point[][];
  pads: Point[];
  waves: WaveDef[];
}
