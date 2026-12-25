// Shared 3D TypeScript contract for Kingshot 3D: Grand Defense
// Owned by @three-setup; consumed by ksData.ts (@world-data), ksScene3d.ts (@scene-3d),
// and Kingshot.tsx / ksHud.tsx (@sim-engine).

import type { HeroCustomizationLoadout } from '../../engine/heroCustomization';
import type { TrailSkinPalette, UnitSkinPalette } from '../../engine/shop';
import type { Difficulty, GamePhase, PlayerLoadout } from '../../engine/types';

export type {
  Difficulty,
  GamePhase,
  HeroCustomizationLoadout,
  PlayerLoadout,
  TrailSkinPalette,
  UnitSkinPalette,
};

// ============================================================================
// 1. 3D World Coordinate Conventions (Right-Handed Three.js Space)
// ============================================================================
//  X: Left (-16) to Right (+16)       -> width 32 world units
//  Z: North / Invasion Gates (-22) to South / Stronghold (+22) -> depth 44 world units
//  Y: Vertical elevation (0 = main meadow ground plane, <0 = river bed, >0 = terraces/airborne)

export const WORLD_MIN_X = -16;
export const WORLD_MAX_X = 16;
export const WORLD_HALF_X = 16;

export const WORLD_MIN_Z = -22;
export const WORLD_MAX_Z = 22;
export const WORLD_HALF_Z = 22;

export const PLAYABLE_MIN_X = -14.5;
export const PLAYABLE_MAX_X = 14.5;
export const PLAYABLE_MIN_Z = -19.5;
export const PLAYABLE_MAX_Z = 19.5;

export interface WorldPos2D {
  x: number;
  z: number;
}

export interface WorldPos3D {
  x: number;
  y: number;
  z: number;
}

export interface WorldPoint {
  x: number;
  z: number;
  /** Optional vertical height above main ground plane (defaults to 0). */
  y?: number;
}

export interface ProjectedPoint2D {
  /** Horizontal CSS pixel coordinate within the renderer viewport. */
  x: number;
  /** Vertical CSS pixel coordinate within the renderer viewport. */
  y: number;
  /** True when the 3D point is in front of the camera and inside clip depth. */
  visible: boolean;
}

// ============================================================================
// 2. 6 3D Biomes & Atmospheric Lighting
// ============================================================================

export type BiomeId =
  | 'meadow'
  | 'river'
  | 'autumn'
  | 'frost'
  | 'volcanic'
  | 'imperium';

export type WeatherKind =
  | 'pollen'
  | 'mist'
  | 'leaves'
  | 'snow'
  | 'embers'
  | 'arcane';

export interface Biome3DDef {
  id: BiomeId;
  name: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  grassMain: string;
  grassAccent: string;
  cliffColor: string;
  cliffDark: string;
  roadMain: string;
  roadBorder: string;
  treeFoliage: string;
  treeFoliageDark: string;
  treeTrunk: string;
  rockColor: string;
  waterColor?: string;
  waterFoamColor?: string;
  snowCap?: boolean;
  lavaGlow?: string;
  weather: WeatherKind;
  weatherColor: string;
  nightSkyColor: string;
  nightFogColor: string;
  nightSunColor: string;
}

// ============================================================================
// 3. Plot & Building Categories, Branches, Specializations & Altars
// ============================================================================

export type PlotCategory =
  | 'stronghold'
  | 'tower'
  | 'barracks'
  | 'mine'
  | 'altar';

export type TowerBranch =
  | 'none'
  | 'arrow'
  | 'cannon'
  | 'tesla'
  | 'frost_obelisk';

/**
 * Lv4 & Lv5 specializations:
 * - arrow         -> 'musketeer' | 'ranger'
 * - cannon        -> 'blazing'   | 'cryo'
 * - tesla         -> 'storm_coil'
 * - frost_obelisk -> 'glacier_spire'
 */
export type TowerSpec =
  | 'none'
  | 'musketeer'
  | 'ranger'
  | 'blazing'
  | 'cryo'
  | 'storm_coil'
  | 'glacier_spire';

export type BarracksBranch = 'none' | 'infantry' | 'cavalry';

export type AltarKind = 'flame' | 'frost' | 'healing';

export interface TowerBranchDef {
  branch: Exclude<TowerBranch, 'none'>;
  name: string;
  shortName: string;
  icon: string;
  role: string;
  accent: string;
  canHitAir: boolean;
  baseDmg: number;
  baseRange: number;
  baseRate: number;
  splashRadius?: number;
  chainTargets?: number;
  slowPct?: number;
  slowDuration?: number;
  desc: string;
}

export interface TowerSpecDef {
  spec: Exclude<TowerSpec, 'none'>;
  parentBranch: Exclude<TowerBranch, 'none'>;
  name: string;
  icon: string;
  accent: string;
  dmgMult: number;
  rangeBonus: number;
  rateMult: number;
  splashBonus?: number;
  chainBonus?: number;
  burnDps?: number;
  slowPctBonus?: number;
  critChanceBonus?: number;
  desc: string;
}

export interface PlotTemplate3D {
  id: string;
  category: Exclude<PlotCategory, 'stronghold'>;
  x: number;
  z: number;
  y?: number;
  /** Optional pre-assigned altar kind; if omitted, player chooses when building. */
  altarKind?: AltarKind;
  /** Optional offset from plot center for Barracks rally point. */
  rallyOffset?: WorldPos2D;
  label?: string;
}

// ============================================================================
// 4. 14 Rebel & Boss Enemy Kinds
// ============================================================================

export type NormalRebelKind =
  | 'vanguard'
  | 'wolf'
  | 'shieldbearer'
  | 'cavalry'
  | 'spear'
  | 'fire_archer'
  | 'airborne'
  | 'wyvern'
  | 'ram'
  | 'catapult';

export type BossRebelKind =
  | 'boss_captain'
  | 'boss_alchemist'
  | 'boss_annihilator'
  | 'boss_cesares';

export type RebelKind = NormalRebelKind | BossRebelKind;

export type BossSkillKind = 'captain' | 'alchemist' | 'annihilator' | 'cesares';

export interface RebelStats3D {
  kind: RebelKind;
  name: string;
  hp: number;
  /** Movement speed in 3D world units per second. */
  speed: number;
  dmg: number;
  /** Collision / footprint radius in 3D world units. */
  radius: number;
  /** Visual 3D mesh scale multiplier. */
  scale: number;
  gold: number;
  /** Flat fractional damage reduction (0..0.6). */
  armor: number;
  flying: boolean;
  /** Hover altitude above ground plane (0 for ground units). */
  flightAltitude: number;
  ranged: boolean;
  /** Attack range in 3D world units. */
  range: number;
  /** Seconds between attacks. */
  atkCooldown: number;
  antiBuilding: boolean;
  burnOnHit?: boolean;
  isBoss?: boolean;
  bossSkill?: BossSkillKind;
  accent: string;
  secondary: string;
  scoreValue: number;
}

// ============================================================================
// 5. 6 Recruitable Kingshot Heroes
// ============================================================================

export type HeroId =
  | 'quinn'
  | 'howard'
  | 'gordon'
  | 'chenko'
  | 'jabel'
  | 'saul';

export type HeroWeaponKind =
  | 'bow'
  | 'shield_sword'
  | 'staff'
  | 'lance'
  | 'twin_blades'
  | 'cannon_hammer';

export interface HeroDef3D {
  id: HeroId;
  name: string;
  title: string;
  role: string;
  icon: string;
  accent: string;
  cloak: string;
  weaponKind: HeroWeaponKind;
  canHitAir: boolean;
  hp: number;
  dmg: number;
  /** Attack range in 3D world units. */
  range: number;
  /** Seconds between attacks. */
  atkRate: number;
  /** Movement speed in 3D world units per second. */
  moveSpeed: number;
  blockCap: number;
  abilityName: string;
  abilityCd: number;
  desc: string;
}

// ============================================================================
// 6. 12 Dawn Royal Decree Roguelite Cards
// ============================================================================

export type RoyalDecreeId =
  | 'flaming_arrows'
  | 'reinforced_masonry'
  | 'emergency_war_tax'
  | 'twin_volley'
  | 'rapid_recruitment'
  | 'siege_mastery'
  | 'frostbite_tips'
  | 'golden_harvest'
  | 'champions_aura'
  | 'second_wind'
  | 'meteor_overdrive'
  | 'imperium_levy';

export type DecreeRarity = 'common' | 'rare' | 'epic' | 'mythic';

export interface RoyalDecreeEffect {
  towerDmgPct?: number;
  govDmgPct?: number;
  fireDotDps?: number;
  slowPct?: number;
  baseMaxHp?: number;
  baseHeal?: number;
  instantGold?: number;
  goldDropPct?: number;
  extraVolleyArrows?: number;
  barracksSpawnRatePct?: number;
  splashRadiusPct?: number;
  heroDmgPct?: number;
  heroHpPct?: number;
  skillCdReductionPct?: number;
  meteorDmgPct?: number;
  secondWindHealPct?: number;
  mineIncomePct?: number;
}

export interface RoyalDecreeDef {
  id: RoyalDecreeId;
  name: string;
  icon: string;
  rarity: DecreeRarity;
  tag: string;
  desc: string;
  accent: string;
  maxStacks: number;
  effect: RoyalDecreeEffect;
}

// ============================================================================
// 7. 20 3D Chapters (World Layout, Rivers, Bridges, Terraces, Scenery, Waves)
// ============================================================================

export type SceneryKind =
  | 'pine'
  | 'autumn_tree'
  | 'dead_tree'
  | 'rock'
  | 'crystal'
  | 'banner'
  | 'brazier'
  | 'ruin_pillar';

export interface Scenery3DDef {
  x: number;
  z: number;
  y?: number;
  scale: number;
  rotY?: number;
  kind: SceneryKind;
}

export interface Bridge3DDef {
  x: number;
  z: number;
  y?: number;
  /** Yaw rotation in radians aligning bridge deck with crossing road. */
  rotY: number;
  length: number;
  width: number;
}

export interface Terrace3DDef {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  shape?: 'rect' | 'hex' | 'circle';
}

export interface InvasionGate3DDef {
  x: number;
  z: number;
  y?: number;
  rotY: number;
  routeIdx: number;
}

export interface WaveGroup3D {
  routeIdx: number;
  kind: RebelKind;
  count: number;
  /** Seconds between spawns within this group. */
  interval: number;
  /** Optional delay in seconds from wave start before first unit spawns. */
  startDelay?: number;
}

export interface Chapter3DDef {
  id: number;
  name: string;
  subtitle: string;
  biomeId: BiomeId;
  bossKind: BossRebelKind;
  bossName: string;
  bossTitle: string;
  startGold: number;
  baseHp: number;
  hasAirborne: boolean;
  hasSiege: boolean;
  threatSummary: string;
  /** Stronghold coordinates (typically near z = +11..+15). */
  stronghold: WorldPoint;
  /** Initial Governor spawn coordinates in front of the Stronghold. */
  governorSpawn: WorldPoint;
  /** 1..4 winding enemy polylines ending near the Stronghold. */
  routes: WorldPoint[][];
  /** Optional explicit invasion gates; if omitted, derived from routes[i][0]. */
  invasionGates?: InvasionGate3DDef[];
  /** Optional river centerline polyline across the plateau. */
  river?: WorldPoint[];
  /** River width in world units (defaults to ~2.8). */
  riverWidth?: number;
  /** Timber/stone bridges where roads cross the river. */
  bridges?: Bridge3DDef[];
  /** Raised 3D terrain terraces / plateaus. */
  terraces?: Terrace3DDef[];
  /** Buildable plot pads on this map. */
  plots: PlotTemplate3D[];
  /** Decorative 3D environment props placed cleanly off roads. */
  scenery: Scenery3DDef[];
  /** Escalating waves for this chapter (last wave includes chapter boss). */
  waves: WaveGroup3D[][];
}

// ============================================================================
// 8. Complete Runtime Render Snapshot Types (Sim -> 3D Scene & HUD)
// ============================================================================

export interface StrongholdRuntime {
  x: number;
  y: number;
  z: number;
  level: number;
  maxLevel: number;
  hp: number;
  maxHp: number;
  invested: number;
  nextCost: number;
  pourProgress: number;
  isGovernorStanding: boolean;
  bounce: number;
  hitFlash: number;
  shieldTimer: number;
}

export interface PlotRuntime {
  id: string;
  category: Exclude<PlotCategory, 'stronghold'>;
  x: number;
  y: number;
  z: number;
  level: number;
  maxLevel: number;
  towerBranch: TowerBranch;
  towerSpec: TowerSpec;
  barracksBranch: BarracksBranch;
  altarKind?: AltarKind;
  invested: number;
  nextCost: number;
  /** 0..1 fill ratio for the 3D glowing coin-pour torus ring. */
  pourProgress: number;
  isGovernorStanding: boolean;
  isSelected: boolean;
  /** Turret/archer aim yaw in radians. */
  turretYaw: number;
  /** 0..1 recoil or bow pullback animation factor. */
  recoil: number;
  atkCd: number;
  spawnCd: number;
  pulsePhase: number;
  rallyX: number;
  rallyZ: number;
  label?: string;
}

export interface GovernorRuntime {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  /** Facing yaw in radians (0 = +Z South, Math.PI = -Z North). */
  rotY: number;
  moving: boolean;
  speedRatio: number;
  walkPhase: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  atkAnim: number;
  hitFlash: number;
  rapidFireActive: number;
  stompAnim: number;
  aegisTimer: number;
  emoteTimer: number;
  emoteMoraleTimer: number;
  emoteShout: string;
  emoteIcon: string;
  rallyMode: 'guard' | 'follow';
  blockedCount: number;
}

export interface HeroUnit {
  id: number;
  heroId: HeroId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  walkPhase: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  atkCd: number;
  atkAnim: number;
  abilityCd: number;
  abilityAnim: number;
  hitFlash: number;
  homeX: number;
  homeZ: number;
  auraActive: boolean;
}

export interface AllyUnit {
  id: number;
  plotId: string;
  kind: 'infantry' | 'cavalry';
  level: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  walkPhase: number;
  hp: number;
  maxHp: number;
  atkCd: number;
  atkAnim: number;
  hitFlash: number;
  engagedRebelId: number | null;
  rallyX: number;
  rallyZ: number;
}

export interface RebelUnit {
  id: number;
  kind: RebelKind;
  routeIdx: number;
  waypointIdx: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  walkPhase: number;
  wingPhase: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  flying: boolean;
  isBoss: boolean;
  armor: number;
  atkCd: number;
  atkAnim: number;
  hitFlash: number;
  slowTimer: number;
  burnTimer: number;
  stunTimer: number;
  bossSkillCd: number;
  bossPhase: number;
  blockedBy: 'none' | 'governor' | 'hero' | 'ally';
  blockerId: number | null;
}

export type ProjectileKind =
  | 'arrow'
  | 'musket'
  | 'fire_arrow'
  | 'cannonball'
  | 'blazing_shell'
  | 'cryo_shell'
  | 'lightning'
  | 'frost_shard'
  | 'javelin'
  | 'heal_orb'
  | 'rebel_spear'
  | 'rebel_fire_arrow'
  | 'boulder'
  | 'alchemist_flask'
  | 'governor_shot';

export interface Projectile3D {
  id: number;
  kind: ProjectileKind;
  fromEnemy: boolean;
  x: number;
  y: number;
  z: number;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  vx: number;
  vy: number;
  vz: number;
  /** 0..1 normalized flight progress. */
  progress: number;
  arcHeight: number;
  color: string;
  radius: number;
  /** Optional world-space polyline for Tesla chain lightning arcs. */
  chainPoints?: WorldPos3D[];
  ttl: number;
  maxTtl: number;
}

export interface GroundCoin3D {
  id: number;
  x: number;
  y: number;
  z: number;
  value: number;
  age: number;
  magnetized: boolean;
  /** Visual stack count (1..3). */
  stackSize: number;
}

export interface CoinArc3D {
  id: number;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  /** 0..1 parabolic travel progress. */
  progress: number;
  arcHeight: number;
  color?: string;
}

export interface Meteor3D {
  id: number;
  kind: 'flame' | 'frost' | 'arcane';
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  /** 0..1 descent progress from sky to impact. */
  progress: number;
  radius: number;
}

export type ShockwaveKind =
  | 'stomp'
  | 'explosion'
  | 'frost'
  | 'heal'
  | 'lightning'
  | 'boss_slam'
  | 'aegis'
  | 'level_up';

export interface Shockwave3D {
  id: number;
  kind: ShockwaveKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  maxRadius: number;
  /** 0..1 expansion progress. */
  progress: number;
  color: string;
}

export type FloatingPopKind =
  | 'dmg'
  | 'crit'
  | 'gold'
  | 'heal'
  | 'status'
  | 'shout';

export interface FloatingPop3D {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  scale: number;
  age: number;
  maxAge: number;
  kind: FloatingPopKind;
}

// ============================================================================
// 9. Choice Modals, HUD Snapshot & 3D Renderer Contract
// ============================================================================

export type ChoiceModalKind =
  | 'tower_branch'
  | 'tower_spec'
  | 'barracks_branch'
  | 'altar_kind'
  | 'hero_recruit'
  | 'royal_decree'
  | 'stronghold_skill';

export interface ChoiceOption3D {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  icon: string;
  accent: string;
  rarity?: DecreeRarity;
  cost?: number;
  disabled?: boolean;
}

export interface ChoiceModalState {
  kind: ChoiceModalKind;
  title: string;
  subtitle: string;
  plotId?: string;
  options: ChoiceOption3D[];
}

export interface HudSkillState {
  unlocked: boolean;
  cd: number;
  maxCd: number;
  activeTimer?: number;
  charges?: number;
  label: string;
  hotkey: string;
  icon: string;
  ready: boolean;
}

export interface BossHudInfo {
  name: string;
  title: string;
  kind: RebelKind;
  hp: number;
  maxHp: number;
  phase: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  chapterId: number;
  chapterName: string;
  chapterSubtitle: string;
  biomeId: BiomeId;
  difficulty: Difficulty;
  endlessMode: boolean;
  endlessWave: number;
  waveNumber: number;
  totalWaves: number;
  inWave: boolean;
  betweenWaveTimer: number;
  canCallWaveEarly: boolean;
  earlyCallBonus: number;
  gold: number;
  score: number;
  kills: number;
  baseHp: number;
  baseMaxHp: number;
  baseLevel: number;
  govHp: number;
  govMaxHp: number;
  govAlive: boolean;
  govRespawnTimer: number;
  govBlockedCount: number;
  hasAirborneWarning: boolean;
  hasSiegeWarning: boolean;
  threatSummary: string;
  activeBoss: BossHudInfo | null;
  recruitedHeroes: Array<{
    heroId: HeroId;
    name: string;
    accent: string;
    hpPct: number;
    alive: boolean;
  }>;
  maxHeroes: number;
  activeDecrees: Array<{
    id: RoyalDecreeId;
    name: string;
    icon: string;
    stacks: number;
  }>;
  rallyMode: 'guard' | 'follow';
  gameSpeed: 1 | 1.5 | 2;
  cameraZoom: number;
  skills: {
    multiShot: HudSkillState;
    stomp: HudSkillState;
    meteor: HudSkillState;
    aegis: HudSkillState;
  };
  emote: {
    ready: boolean;
    cd: number;
    maxCd: number;
    activeTimer: number;
    icon: string;
    shout: string;
  };
  bannerText: string;
  bannerTimer: number;
  modal: ChoiceModalState | null;
  selectedPlot: PlotRuntime | null;
  webglLost: boolean;
}

export interface Ks3DSnapshot {
  elapsed: number;
  phase: GamePhase;
  chapterId: number;
  biomeId: BiomeId;
  endlessMode: boolean;
  waveIdx: number;
  totalWaves: number;
  inWave: boolean;
  isBossWave: boolean;
  /** 0 = sunlit day, 1 = dusk/torchlit night on boss waves. */
  nightFactor: number;
  /** 0..1 screen-shake intensity. */
  cameraShake: number;
  /** Camera zoom factor (e.g., 1.0 default, 1.3 zoomed in). */
  cameraZoom: number;
  stronghold: StrongholdRuntime;
  governor: GovernorRuntime;
  plots: PlotRuntime[];
  heroes: HeroUnit[];
  allies: AllyUnit[];
  rebels: RebelUnit[];
  projectiles: Projectile3D[];
  groundCoins: GroundCoin3D[];
  coinArcs: CoinArc3D[];
  meteors: Meteor3D[];
  shockwaves: Shockwave3D[];
  floatingPops: FloatingPop3D[];
  loadout?: PlayerLoadout;
  unitSkin?: UnitSkinPalette;
  trailSkin?: TrailSkinPalette;
  heroCustom?: HeroCustomizationLoadout;
}

/**
 * Public API contract for Kingshot3DScene (implemented in ksScene3d.ts).
 */
export interface Kingshot3DSceneApi {
  resize(width: number, height: number): void;
  loadChapter(chapter: Chapter3DDef, biome: Biome3DDef): void;
  syncAndRender(snapshot: Ks3DSnapshot, dt: number): void;
  setZoom(level: number): void;
  /**
   * Raycast normalized viewport coordinates (nx in [0..1] left->right, ny in [0..1] top->bottom)
   * onto the y=0 ground plane.
   */
  screenToWorld(nx: number, ny: number): WorldPos2D | null;
  /**
   * Project 3D world coordinates to CSS pixel coordinates within the viewport.
   */
  worldToScreen(wx: number, wy: number, wz: number): ProjectedPoint2D;
  dispose(): void;
}
