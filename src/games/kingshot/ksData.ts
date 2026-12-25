// Kingshot 3D: Grand Defense — Complete 3D World Data, 20 Chapters, 6 Biomes,
// 14 Rebels/Bosses, 6 Heroes, 12 Dawn Royal Decrees, Costs & Endless Wave Generator.

import type {
  AltarKind,
  BarracksBranch,
  Biome3DDef,
  BiomeId,
  BossRebelKind,
  Bridge3DDef,
  Chapter3DDef,
  HeroDef3D,
  HeroId,
  InvasionGate3DDef,
  NormalRebelKind,
  PlotTemplate3D,
  RebelKind,
  RebelStats3D,
  RoyalDecreeDef,
  RoyalDecreeId,
  Scenery3DDef,
  Terrace3DDef,
  TowerBranch,
  TowerBranchDef,
  TowerSpec,
  TowerSpecDef,
  WaveGroup3D,
  WorldPoint,
} from './ks3dTypes';

// ============================================================================
// 1. 6 3D Biomes & Atmospheric Palettes
// ============================================================================

export const BIOMES: Record<BiomeId, Biome3DDef> = {
  meadow: {
    id: 'meadow',
    name: 'Sunmeadow Highlands',
    skyTop: '#3898EC',
    skyHorizon: '#CBEAFE',
    fogColor: '#BEE3F8',
    fogNear: 36,
    fogFar: 92,
    sunColor: '#FFF5D6',
    sunIntensity: 1.85,
    ambientColor: '#D6ECFF',
    ambientIntensity: 0.65,
    hemiSkyColor: '#93C5FD',
    hemiGroundColor: '#5B7F3B',
    grassMain: '#6BB34A',
    grassAccent: '#52993B',
    cliffColor: '#8B745D',
    cliffDark: '#5A4838',
    roadMain: '#D8BC8E',
    roadBorder: '#AE8B5B',
    treeFoliage: '#2F8540',
    treeFoliageDark: '#1E5B2B',
    treeTrunk: '#6B4423',
    rockColor: '#7C858E',
    waterColor: '#2EA8DF',
    waterFoamColor: '#D8F3FF',
    weather: 'pollen',
    weatherColor: '#FEF08A',
    nightSkyColor: '#172554',
    nightFogColor: '#1E293B',
    nightSunColor: '#93C5FD',
  },
  river: {
    id: 'river',
    name: 'Timberbridge Riverlands',
    skyTop: '#2589D8',
    skyHorizon: '#BAE6FD',
    fogColor: '#B8E0F5',
    fogNear: 34,
    fogFar: 88,
    sunColor: '#FFF7E0',
    sunIntensity: 1.75,
    ambientColor: '#C9E8F8',
    ambientIntensity: 0.68,
    hemiSkyColor: '#7DD3FC',
    hemiGroundColor: '#3E6E46',
    grassMain: '#5AA44C',
    grassAccent: '#42853D',
    cliffColor: '#737A7E',
    cliffDark: '#474F54',
    roadMain: '#CEB48A',
    roadBorder: '#9A805B',
    treeFoliage: '#247A4B',
    treeFoliageDark: '#165132',
    treeTrunk: '#5C3D24',
    rockColor: '#6D7A84',
    waterColor: '#0EA5E9',
    waterFoamColor: '#E0F2FE',
    weather: 'mist',
    weatherColor: '#E0F2FE',
    nightSkyColor: '#0F1F3D',
    nightFogColor: '#162844',
    nightSunColor: '#7DD3FC',
  },
  autumn: {
    id: 'autumn',
    name: 'Autumn Batwing Ridge',
    skyTop: '#B45309',
    skyHorizon: '#FDE68A',
    fogColor: '#E8C594',
    fogNear: 34,
    fogFar: 86,
    sunColor: '#FFD599',
    sunIntensity: 1.9,
    ambientColor: '#F6D6B0',
    ambientIntensity: 0.62,
    hemiSkyColor: '#FDBA74',
    hemiGroundColor: '#784A26',
    grassMain: '#97A543',
    grassAccent: '#7C8831',
    cliffColor: '#8B6248',
    cliffDark: '#583A28',
    roadMain: '#D4A878',
    roadBorder: '#A37649',
    treeFoliage: '#D97706',
    treeFoliageDark: '#9A3412',
    treeTrunk: '#5A341C',
    rockColor: '#7D6E63',
    waterColor: '#0284C7',
    waterFoamColor: '#BAE6FD',
    weather: 'leaves',
    weatherColor: '#F97316',
    nightSkyColor: '#2B1522',
    nightFogColor: '#351D26',
    nightSunColor: '#FB923C',
  },
  frost: {
    id: 'frost',
    name: 'Frostpine Glacier',
    skyTop: '#3B82B8',
    skyHorizon: '#E2EFF8',
    fogColor: '#CFE2F0',
    fogNear: 32,
    fogFar: 84,
    sunColor: '#F0F9FF',
    sunIntensity: 1.65,
    ambientColor: '#DCEBF7',
    ambientIntensity: 0.78,
    hemiSkyColor: '#E0F2FE',
    hemiGroundColor: '#64748B',
    grassMain: '#D8E3EE',
    grassAccent: '#B7C8DA',
    cliffColor: '#56677C',
    cliffDark: '#334155',
    roadMain: '#C7D3DF',
    roadBorder: '#8D9FB3',
    treeFoliage: '#0F766E',
    treeFoliageDark: '#134E4A',
    treeTrunk: '#4A3B31',
    rockColor: '#64748B',
    waterColor: '#0369A1',
    waterFoamColor: '#F0F9FF',
    snowCap: true,
    weather: 'snow',
    weatherColor: '#F8FAFC',
    nightSkyColor: '#0C1A30',
    nightFogColor: '#15253E',
    nightSunColor: '#BAE6FD',
  },
  volcanic: {
    id: 'volcanic',
    name: 'Crimson Volcanic Gorge',
    skyTop: '#4A1515',
    skyHorizon: '#C2410C',
    fogColor: '#6B291E',
    fogNear: 32,
    fogFar: 84,
    sunColor: '#FF9E64',
    sunIntensity: 1.8,
    ambientColor: '#B86A54',
    ambientIntensity: 0.56,
    hemiSkyColor: '#F97316',
    hemiGroundColor: '#3F1D18',
    grassMain: '#7A5442',
    grassAccent: '#5C3C2E',
    cliffColor: '#4B2A24',
    cliffDark: '#2B1614',
    roadMain: '#A6785A',
    roadBorder: '#6E4833',
    treeFoliage: '#6D4C3D',
    treeFoliageDark: '#3D271E',
    treeTrunk: '#331E18',
    rockColor: '#443636',
    waterColor: '#EA580C',
    waterFoamColor: '#FDE047',
    lavaGlow: '#F97316',
    weather: 'embers',
    weatherColor: '#FB923C',
    nightSkyColor: '#1E0B0E',
    nightFogColor: '#2E1115',
    nightSunColor: '#F97316',
  },
  imperium: {
    id: 'imperium',
    name: 'Obsidian Imperium',
    skyTop: '#1E1B4B',
    skyHorizon: '#5B4B8A',
    fogColor: '#3A325C',
    fogNear: 34,
    fogFar: 88,
    sunColor: '#EED6A8',
    sunIntensity: 1.6,
    ambientColor: '#A99FD4',
    ambientIntensity: 0.6,
    hemiSkyColor: '#818CF8',
    hemiGroundColor: '#2E323D',
    grassMain: '#506458',
    grassAccent: '#3D4E45',
    cliffColor: '#44404A',
    cliffDark: '#232029',
    roadMain: '#8D8996',
    roadBorder: '#575361',
    treeFoliage: '#2D4F39',
    treeFoliageDark: '#1A3224',
    treeTrunk: '#3B3238',
    rockColor: '#52525B',
    waterColor: '#1D4ED8',
    waterFoamColor: '#93C5FD',
    weather: 'arcane',
    weatherColor: '#C084FC',
    nightSkyColor: '#0E0B24',
    nightFogColor: '#1A1638',
    nightSunColor: '#A78BFA',
  },
};

export const BIOME_LIST: Biome3DDef[] = [
  BIOMES.meadow,
  BIOMES.river,
  BIOMES.autumn,
  BIOMES.frost,
  BIOMES.volcanic,
  BIOMES.imperium,
];

// ============================================================================
// 2. Building Definitions & Upgrade Cost Tables
// ============================================================================

export const STRONGHOLD_MAX_LEVEL = 5;
export const TOWER_MAX_LEVEL = 5;
export const BARRACKS_MAX_LEVEL = 4;
export const MINE_MAX_LEVEL = 4;
export const ALTAR_MAX_LEVEL = 3;

/** Index = current Stronghold level (1..4) -> cost to upgrade to next level (Lv2..Lv5). */
export const STRONGHOLD_UPGRADE_COSTS = [0, 20, 38, 68, 115];

/** Stronghold bonus max HP gained when reaching each level (index 1..5). */
export const STRONGHOLD_LEVEL_HP_BONUS = [0, 0, 140, 220, 320, 480];

/** Max recruitable Kingshot Heroes unlocked at Stronghold level (index 0..5). */
export const STRONGHOLD_HERO_SLOTS = [0, 0, 1, 2, 3, 3];

/** Index = current Tower level (0..4) -> cost to build Lv1, upgrade Lv2, Lv3, Lv4 Spec, Lv5 Imperium. */
export const TOWER_UPGRADE_COSTS = [16, 26, 44, 72, 110];

/** Tower damage multiplier by level (index 1..5). */
export const TOWER_LEVEL_DMG_MULT = [0, 1.0, 1.42, 1.95, 2.55, 3.35];

/** Tower range bonus in world units by level (index 1..5). */
export const TOWER_LEVEL_RANGE_BONUS = [0, 0, 0.55, 1.15, 1.7, 2.35];

/** Index = current Barracks level (0..3) -> cost to reach Lv1..Lv4. */
export const BARRACKS_UPGRADE_COSTS = [18, 30, 50, 82];

/** Max active soldiers per Barracks by level (index 1..4). */
export const BARRACKS_MAX_SOLDIERS = [0, 2, 3, 4, 5];

/** Index = current Gold Mine level (0..3) -> cost to reach Lv1..Lv4. */
export const MINE_UPGRADE_COSTS = [20, 34, 56, 88];

/** Gold generated per harvest cycle by Mine level (index 1..4). */
export const MINE_INCOME_PER_TICK = [0, 5, 9, 15, 24];

/** Seconds between Gold Mine harvests. */
export const MINE_TICK_INTERVAL = 5.5;

/** Index = current Altar level (0..2) -> cost to reach Lv1..Lv3. */
export const ALTAR_UPGRADE_COSTS = [28, 48, 78];

export const ALTAR_BUILD_COST = 28;

export const TOWER_BRANCHES: Record<Exclude<TowerBranch, 'none'>, TowerBranchDef> = {
  arrow: {
    branch: 'arrow',
    name: 'Arrow Watchtower',
    shortName: 'Arrow',
    icon: '🏹',
    role: 'ANTI-AIR DPS',
    accent: '#22C55E',
    canHitAir: true,
    baseDmg: 22,
    baseRange: 8.8,
    baseRate: 0.62,
    desc: 'Rapid precision volleys that shred flying Bat Riders & Wyverns.',
  },
  cannon: {
    branch: 'cannon',
    name: 'Cannon Bastion',
    shortName: 'Cannon',
    icon: '💣',
    role: 'AOE SPLASH',
    accent: '#F97316',
    canHitAir: false,
    baseDmg: 42,
    baseRange: 7.4,
    baseRate: 1.42,
    splashRadius: 2.8,
    desc: 'Explosive iron shells that crush armored Shieldbearers & packed swarms.',
  },
  tesla: {
    branch: 'tesla',
    name: 'Tesla Spire',
    shortName: 'Tesla',
    icon: '⚡',
    role: 'CHAIN LIGHTNING',
    accent: '#38BDF8',
    canHitAir: true,
    baseDmg: 30,
    baseRange: 7.8,
    baseRate: 1.05,
    chainTargets: 3,
    desc: 'Crackling arcane arcs that jump across 3 ground or airborne foes, piercing armor.',
  },
  frost_obelisk: {
    branch: 'frost_obelisk',
    name: 'Frost Obelisk',
    shortName: 'Frost',
    icon: '❄️',
    role: 'CRYO CONTROL',
    accent: '#67E8F9',
    canHitAir: true,
    baseDmg: 18,
    baseRange: 7.3,
    baseRate: 1.15,
    splashRadius: 2.6,
    slowPct: 0.36,
    slowDuration: 2.8,
    desc: 'Levitating glacier crystal blasting icy waves that slow ground & sky raiders.',
  },
};

export const TOWER_SPECS: Record<Exclude<TowerSpec, 'none'>, TowerSpecDef> = {
  musketeer: {
    spec: 'musketeer',
    parentBranch: 'arrow',
    name: 'Royal Musketeer',
    icon: '🎯',
    accent: '#FACC15',
    dmgMult: 1.55,
    rangeBonus: 2.4,
    rateMult: 0.86,
    critChanceBonus: 0.28,
    desc: 'Long-range gilded rifles delivering high-crit armor-piercing shots.',
  },
  ranger: {
    spec: 'ranger',
    parentBranch: 'arrow',
    name: 'Eagle Ranger',
    icon: '🦅',
    accent: '#10B981',
    dmgMult: 1.22,
    rangeBonus: 1.2,
    rateMult: 1.65,
    critChanceBonus: 0.14,
    desc: 'Blistering rapid-fire twin arrows that annihilate Bat Riders & Wyverns.',
  },
  blazing: {
    spec: 'blazing',
    parentBranch: 'cannon',
    name: 'Blazing Artillery',
    icon: '🔥',
    accent: '#EF4444',
    dmgMult: 1.48,
    rangeBonus: 0.8,
    rateMult: 1.02,
    splashBonus: 1.15,
    burnDps: 24,
    desc: 'Incendiary shells igniting large blast zones with scorching fire damage.',
  },
  cryo: {
    spec: 'cryo',
    parentBranch: 'cannon',
    name: 'Cryo Mortar',
    icon: '🧊',
    accent: '#38BDF8',
    dmgMult: 1.26,
    rangeBonus: 1.0,
    rateMult: 1.08,
    splashBonus: 1.35,
    slowPctBonus: 0.38,
    desc: 'Permafrost shells shattering packs with massive chill-blast shockwaves.',
  },
  storm_coil: {
    spec: 'storm_coil',
    parentBranch: 'tesla',
    name: 'Storm Coil',
    icon: '🌩️',
    accent: '#60A5FA',
    dmgMult: 1.42,
    rangeBonus: 1.4,
    rateMult: 1.28,
    chainBonus: 3,
    critChanceBonus: 0.18,
    desc: 'Overcharged spire chaining lightning across 6 enemies with surging crits.',
  },
  glacier_spire: {
    spec: 'glacier_spire',
    parentBranch: 'frost_obelisk',
    name: 'Glacier Spire',
    icon: '💎',
    accent: '#22D3EE',
    dmgMult: 1.36,
    rangeBonus: 1.6,
    rateMult: 1.18,
    splashBonus: 1.25,
    slowPctBonus: 0.24,
    desc: 'Crystalline frost monolith locking down entire lanes in brittle permafrost.',
  },
};

export function getSpecsForBranch(branch: TowerBranch): TowerSpecDef[] {
  if (branch === 'none') return [];
  return Object.values(TOWER_SPECS).filter((s) => s.parentBranch === branch);
}

export interface BarracksBranchDef {
  branch: Exclude<BarracksBranch, 'none'>;
  name: string;
  icon: string;
  role: string;
  accent: string;
  hp: number;
  dmg: number;
  speed: number;
  atkRate: number;
  spawnCd: number;
  blockCap: number;
  desc: string;
}

export const BARRACKS_BRANCHES: Record<Exclude<BarracksBranch, 'none'>, BarracksBranchDef> = {
  infantry: {
    branch: 'infantry',
    name: 'Royal Vanguard',
    icon: '🛡️',
    role: 'HEAVY BLOCKER',
    accent: '#3B82F6',
    hp: 165,
    dmg: 14,
    speed: 3.4,
    atkRate: 0.9,
    spawnCd: 6.2,
    blockCap: 2,
    desc: 'Armored shieldbearers that hold chokepoints & clump foes for artillery.',
  },
  cavalry: {
    branch: 'cavalry',
    name: 'Silver Lancers',
    icon: '🐎',
    role: 'FAST INTERCEPTOR',
    accent: '#F59E0B',
    hp: 125,
    dmg: 24,
    speed: 5.8,
    atkRate: 0.72,
    spawnCd: 7.0,
    blockCap: 1,
    desc: 'Swift mounted knights that charge flanks and burst down siege engines.',
  },
};

export interface AltarDef {
  kind: AltarKind;
  name: string;
  icon: string;
  accent: string;
  cooldown: number;
  radius: number;
  power: number;
  desc: string;
}

export const ALTAR_DEFS: Record<AltarKind, AltarDef> = {
  flame: {
    kind: 'flame',
    name: 'Flame Meteor Altar',
    icon: '☄️',
    accent: '#F97316',
    cooldown: 11,
    radius: 3.8,
    power: 145,
    desc: 'Calls down blazing meteors onto clustered Rebels & empowers nearby towers.',
  },
  frost: {
    kind: 'frost',
    name: 'Glacier Storm Altar',
    icon: '❄️',
    accent: '#38BDF8',
    cooldown: 11.5,
    radius: 4.4,
    power: 95,
    desc: 'Drops freezing comets that heavily slow & brittle-strike advancing waves.',
  },
  healing: {
    kind: 'healing',
    name: 'Sanctuary Altar',
    icon: '✨',
    accent: '#10B981',
    cooldown: 9.5,
    radius: 6.5,
    power: 90,
    desc: 'Pulses golden light restoring Stronghold HP, Governor, Heroes & soldiers.',
  },
};

// ============================================================================
// 3. All 14 Rebel & Boss Kinds (3D World Scale)
// ============================================================================

export const REBEL_STATS: Record<RebelKind, RebelStats3D> = {
  vanguard: {
    kind: 'vanguard',
    name: 'Rebel Vanguard',
    hp: 52,
    speed: 2.95,
    dmg: 9,
    radius: 0.62,
    scale: 1.0,
    gold: 4,
    armor: 0.05,
    flying: false,
    flightAltitude: 0,
    ranged: false,
    range: 1.2,
    atkCooldown: 0.95,
    antiBuilding: false,
    accent: '#DC2626',
    secondary: '#7F1D1D',
    scoreValue: 20,
  },
  wolf: {
    kind: 'wolf',
    name: 'Timber Wolf',
    hp: 38,
    speed: 4.85,
    dmg: 8,
    radius: 0.56,
    scale: 0.92,
    gold: 4,
    armor: 0,
    flying: false,
    flightAltitude: 0,
    ranged: false,
    range: 1.05,
    atkCooldown: 0.72,
    antiBuilding: false,
    accent: '#64748B',
    secondary: '#334155',
    scoreValue: 22,
  },
  shieldbearer: {
    kind: 'shieldbearer',
    name: 'Iron Shieldbearer',
    hp: 132,
    speed: 2.25,
    dmg: 12,
    radius: 0.72,
    scale: 1.12,
    gold: 6,
    armor: 0.42,
    flying: false,
    flightAltitude: 0,
    ranged: false,
    range: 1.3,
    atkCooldown: 1.1,
    antiBuilding: false,
    accent: '#475569',
    secondary: '#991B1B',
    scoreValue: 35,
  },
  cavalry: {
    kind: 'cavalry',
    name: 'Rebel Outrider',
    hp: 94,
    speed: 4.45,
    dmg: 15,
    radius: 0.78,
    scale: 1.14,
    gold: 7,
    armor: 0.14,
    flying: false,
    flightAltitude: 0,
    ranged: false,
    range: 1.45,
    atkCooldown: 0.85,
    antiBuilding: false,
    accent: '#B91C1C',
    secondary: '#451A03',
    scoreValue: 38,
  },
  spear: {
    kind: 'spear',
    name: 'Spearthrower',
    hp: 48,
    speed: 2.75,
    dmg: 10,
    radius: 0.6,
    scale: 1.0,
    gold: 5,
    armor: 0.04,
    flying: false,
    flightAltitude: 0,
    ranged: true,
    range: 6.4,
    atkCooldown: 1.35,
    antiBuilding: false,
    accent: '#EA580C',
    secondary: '#7C2D12',
    scoreValue: 28,
  },
  fire_archer: {
    kind: 'fire_archer',
    name: 'Rebel Fire Archer',
    hp: 62,
    speed: 2.8,
    dmg: 13,
    radius: 0.62,
    scale: 1.02,
    gold: 6,
    armor: 0.06,
    flying: false,
    flightAltitude: 0,
    ranged: true,
    range: 7.5,
    atkCooldown: 1.25,
    antiBuilding: false,
    burnOnHit: true,
    accent: '#F97316',
    secondary: '#991B1B',
    scoreValue: 36,
  },
  airborne: {
    kind: 'airborne',
    name: 'Bat Rider',
    hp: 60,
    speed: 3.55,
    dmg: 12,
    radius: 0.68,
    scale: 1.08,
    gold: 6,
    armor: 0.05,
    flying: true,
    flightAltitude: 2.75,
    ranged: false,
    range: 1.7,
    atkCooldown: 0.95,
    antiBuilding: false,
    accent: '#7C3AED',
    secondary: '#3B0764',
    scoreValue: 35,
  },
  wyvern: {
    kind: 'wyvern',
    name: 'Dread Wyvern',
    hp: 190,
    speed: 2.95,
    dmg: 22,
    radius: 0.95,
    scale: 1.45,
    gold: 13,
    armor: 0.22,
    flying: true,
    flightAltitude: 3.45,
    ranged: true,
    range: 6.2,
    atkCooldown: 1.55,
    antiBuilding: true,
    burnOnHit: true,
    accent: '#9333EA',
    secondary: '#F97316',
    scoreValue: 75,
  },
  ram: {
    kind: 'ram',
    name: 'Battering Ram',
    hp: 265,
    speed: 1.75,
    dmg: 34,
    radius: 1.05,
    scale: 1.35,
    gold: 13,
    armor: 0.36,
    flying: false,
    flightAltitude: 0,
    ranged: false,
    range: 1.8,
    atkCooldown: 1.75,
    antiBuilding: true,
    accent: '#78350F',
    secondary: '#44403C',
    scoreValue: 70,
  },
  catapult: {
    kind: 'catapult',
    name: 'Siege Catapult',
    hp: 205,
    speed: 1.58,
    dmg: 28,
    radius: 1.02,
    scale: 1.32,
    gold: 12,
    armor: 0.2,
    flying: false,
    flightAltitude: 0,
    ranged: true,
    range: 8.8,
    atkCooldown: 2.4,
    antiBuilding: true,
    accent: '#92400E',
    secondary: '#292524',
    scoreValue: 72,
  },
  boss_captain: {
    kind: 'boss_captain',
    name: 'REBEL CAPTAIN',
    hp: 640,
    speed: 2.15,
    dmg: 28,
    radius: 1.18,
    scale: 1.65,
    gold: 34,
    armor: 0.2,
    flying: false,
    flightAltitude: 0,
    ranged: false,
    range: 2.1,
    atkCooldown: 1.15,
    antiBuilding: true,
    isBoss: true,
    bossSkill: 'captain',
    accent: '#991B1B',
    secondary: '#F59E0B',
    scoreValue: 260,
  },
  boss_alchemist: {
    kind: 'boss_alchemist',
    name: 'THE ALCHEMIST',
    hp: 840,
    speed: 2.0,
    dmg: 32,
    radius: 1.2,
    scale: 1.68,
    gold: 42,
    armor: 0.18,
    flying: false,
    flightAltitude: 0,
    ranged: true,
    range: 7.8,
    atkCooldown: 1.45,
    antiBuilding: false,
    isBoss: true,
    bossSkill: 'alchemist',
    accent: '#9333EA',
    secondary: '#22C55E',
    scoreValue: 340,
  },
  boss_annihilator: {
    kind: 'boss_annihilator',
    name: 'THE ANNIHILATOR',
    hp: 1160,
    speed: 1.8,
    dmg: 42,
    radius: 1.32,
    scale: 1.85,
    gold: 50,
    armor: 0.32,
    flying: false,
    flightAltitude: 0,
    ranged: false,
    range: 2.35,
    atkCooldown: 1.35,
    antiBuilding: true,
    burnOnHit: true,
    isBoss: true,
    bossSkill: 'annihilator',
    accent: '#EA580C',
    secondary: '#1C1917',
    scoreValue: 450,
  },
  boss_cesares: {
    kind: 'boss_cesares',
    name: 'GENERAL CESARES',
    hp: 1620,
    speed: 2.05,
    dmg: 52,
    radius: 1.4,
    scale: 2.0,
    gold: 68,
    armor: 0.36,
    flying: false,
    flightAltitude: 0,
    ranged: true,
    range: 6.8,
    atkCooldown: 1.2,
    antiBuilding: true,
    burnOnHit: true,
    isBoss: true,
    bossSkill: 'cesares',
    accent: '#F59E0B',
    secondary: '#581C87',
    scoreValue: 650,
  },
};

export const BOSS_TITLES: Record<BossRebelKind, string> = {
  boss_captain: 'Warlord of the Border Marches',
  boss_alchemist: 'Blightmaster of Frozen Flasks',
  boss_annihilator: 'Ironclad Siege Juggernaut',
  boss_cesares: 'Usurper Lord of the Imperium',
};

// ============================================================================
// 4. All 6 Recruitable Kingshot Heroes
// ============================================================================

export const HERO_DEFS: Record<HeroId, HeroDef3D> = {
  quinn: {
    id: 'quinn',
    name: 'Quinn',
    title: 'Eagle Ranger',
    role: 'ANTI-AIR DPS',
    icon: '🏹',
    accent: '#22C55E',
    cloak: '#15803D',
    weaponKind: 'bow',
    canHitAir: true,
    hp: 210,
    dmg: 28,
    range: 9.2,
    atkRate: 0.52,
    moveSpeed: 5.2,
    blockCap: 1,
    abilityName: 'Falcon Twin-Volley',
    abilityCd: 11,
    desc: 'Rapid twin-arrows with long range that shred Bat Riders, Wyverns & Bosses.',
  },
  howard: {
    id: 'howard',
    name: 'Howard',
    title: 'Iron Guardian',
    role: 'TANK BLOCKER',
    icon: '🛡️',
    accent: '#3B82F6',
    cloak: '#1D4ED8',
    weaponKind: 'shield_sword',
    canHitAir: false,
    hp: 440,
    dmg: 26,
    range: 2.2,
    atkRate: 0.82,
    moveSpeed: 4.3,
    blockCap: 5,
    abilityName: 'Bastion Slam',
    abilityCd: 12,
    desc: 'Blocks up to 5 ground Rebels at once and unleashes stunning ground shockwaves.',
  },
  gordon: {
    id: 'gordon',
    name: 'Gordon',
    title: 'Field Medic',
    role: 'BASE HEALER',
    icon: '💚',
    accent: '#10B981',
    cloak: '#047857',
    weaponKind: 'staff',
    canHitAir: false,
    hp: 260,
    dmg: 18,
    range: 6.4,
    atkRate: 1.0,
    moveSpeed: 4.7,
    blockCap: 2,
    abilityName: 'Sanctuary Mend',
    abilityCd: 13,
    desc: 'Restores Stronghold HP and radiates restorative waves to Governor & allies.',
  },
  chenko: {
    id: 'chenko',
    name: 'Chenko',
    title: 'Lancer Captain',
    role: 'RALLY AURA',
    icon: '⚔️',
    accent: '#A855F7',
    cloak: '#7E22CE',
    weaponKind: 'lance',
    canHitAir: true,
    hp: 300,
    dmg: 32,
    range: 5.8,
    atkRate: 0.7,
    moveSpeed: 5.0,
    blockCap: 3,
    abilityName: 'Imperium Warcry',
    abilityCd: 14,
    desc: 'Grants +25% Lethality aura to nearby towers and hurls armor-piercing javelins.',
  },
  jabel: {
    id: 'jabel',
    name: 'Jabel',
    title: 'Shadow Blade',
    role: 'CRIT ASSASSIN',
    icon: '🗡️',
    accent: '#EC4899',
    cloak: '#831843',
    weaponKind: 'twin_blades',
    canHitAir: false,
    hp: 255,
    dmg: 42,
    range: 2.5,
    atkRate: 0.44,
    moveSpeed: 6.2,
    blockCap: 2,
    abilityName: 'Phantom Flurry',
    abilityCd: 10,
    desc: 'Blistering twin-blade assassin with high critical strikes that melt Rams & Bosses.',
  },
  saul: {
    id: 'saul',
    name: 'Saul',
    title: 'Siege Artificer',
    role: 'SIEGE ENGINEER',
    icon: '🔨',
    accent: '#F59E0B',
    cloak: '#92400E',
    weaponKind: 'cannon_hammer',
    canHitAir: true,
    hp: 315,
    dmg: 38,
    range: 7.4,
    atkRate: 0.96,
    moveSpeed: 4.5,
    blockCap: 2,
    abilityName: 'Shrapnel Salvo',
    abilityCd: 13,
    desc: 'Fires explosive shrapnel shells hitting ground & sky while overlocking nearby towers.',
  },
};

export const HERO_ORDER: HeroId[] = [
  'quinn',
  'howard',
  'gordon',
  'chenko',
  'jabel',
  'saul',
];

// ============================================================================
// 5. All 12 Dawn Royal Decree Roguelite Cards
// ============================================================================

export const ROYAL_DECREES: RoyalDecreeDef[] = [
  {
    id: 'flaming_arrows',
    name: 'Flaming Arrows',
    icon: '🔥',
    rarity: 'rare',
    tag: 'OFFENSE',
    desc: '+12% Tower DMG & all arrows ignite Rebels for 14 burn DPS.',
    accent: '#F97316',
    maxStacks: 3,
    effect: { towerDmgPct: 0.12, fireDotDps: 14 },
  },
  {
    id: 'reinforced_masonry',
    name: 'Reinforced Masonry',
    icon: '🧱',
    rarity: 'common',
    tag: 'FORTIFY',
    desc: '+220 Stronghold Max HP & immediately repairs 220 HP.',
    accent: '#94A3B8',
    maxStacks: 4,
    effect: { baseMaxHp: 220, baseHeal: 220 },
  },
  {
    id: 'emergency_war_tax',
    name: 'Emergency War Tax',
    icon: '💰',
    rarity: 'common',
    tag: 'ECONOMY',
    desc: 'Grants +45 instant Gold & +10% bonus Gold from defeated Rebels.',
    accent: '#FACC15',
    maxStacks: 4,
    effect: { instantGold: 45, goldDropPct: 0.1 },
  },
  {
    id: 'twin_volley',
    name: 'Twin Volley',
    icon: '🏹',
    rarity: 'epic',
    tag: 'GOVERNOR',
    desc: 'Governor shoots +2 extra volley arrows & gains +15% Attack DMG.',
    accent: '#22C55E',
    maxStacks: 3,
    effect: { extraVolleyArrows: 2, govDmgPct: 0.15 },
  },
  {
    id: 'rapid_recruitment',
    name: 'Rapid Recruitment',
    icon: '🛡️',
    rarity: 'rare',
    tag: 'BARRACKS',
    desc: 'Barracks deploy troops 30% faster & Heroes gain +12% Max HP.',
    accent: '#3B82F6',
    maxStacks: 3,
    effect: { barracksSpawnRatePct: 0.3, heroHpPct: 0.12 },
  },
  {
    id: 'siege_mastery',
    name: 'Siege Mastery',
    icon: '💣',
    rarity: 'epic',
    tag: 'ARTILLERY',
    desc: '+25% Tower DMG & +28% splash blast radius on cannons & frost.',
    accent: '#EF4444',
    maxStacks: 3,
    effect: { towerDmgPct: 0.25, splashRadiusPct: 0.28 },
  },
  {
    id: 'frostbite_tips',
    name: 'Frostbite Tips',
    icon: '❄️',
    rarity: 'rare',
    tag: 'CONTROL',
    desc: 'Projectiles chill Rebels by 25% speed & +10% Tower DMG.',
    accent: '#38BDF8',
    maxStacks: 3,
    effect: { slowPct: 0.25, towerDmgPct: 0.1 },
  },
  {
    id: 'golden_harvest',
    name: 'Golden Harvest',
    icon: '⛏️',
    rarity: 'rare',
    tag: 'ECONOMY',
    desc: '+35% Gold Mine yield & +22% Gold drops from all Rebels.',
    accent: '#EAB308',
    maxStacks: 3,
    effect: { mineIncomePct: 0.35, goldDropPct: 0.22 },
  },
  {
    id: 'champions_aura',
    name: "Champion's Aura",
    icon: '👑',
    rarity: 'epic',
    tag: 'HEROES',
    desc: 'All Kingshot Heroes gain +30% Attack DMG & +25% Max HP.',
    accent: '#A855F7',
    maxStacks: 3,
    effect: { heroDmgPct: 0.3, heroHpPct: 0.25 },
  },
  {
    id: 'second_wind',
    name: 'Second Wind',
    icon: '💚',
    rarity: 'rare',
    tag: 'SURVIVAL',
    desc: 'Restores 140 Base HP now & heals 25% Stronghold HP at each Dawn.',
    accent: '#10B981',
    maxStacks: 3,
    effect: { baseHeal: 140, secondWindHealPct: 0.25 },
  },
  {
    id: 'meteor_overdrive',
    name: 'Meteor Overdrive',
    icon: '☄️',
    rarity: 'mythic',
    tag: 'ARCANE',
    desc: '+45% Meteor & Altar DMG and -25% cooldown on all active skills.',
    accent: '#F43F5E',
    maxStacks: 2,
    effect: { meteorDmgPct: 0.45, skillCdReductionPct: 0.25 },
  },
  {
    id: 'imperium_levy',
    name: 'Imperium Levy',
    icon: '⚜️',
    rarity: 'mythic',
    tag: 'SOVEREIGN',
    desc: '+60 Gold, +150 Base HP, +18% Tower DMG & +18% Governor DMG.',
    accent: '#F59E0B',
    maxStacks: 2,
    effect: {
      instantGold: 60,
      baseMaxHp: 150,
      baseHeal: 150,
      towerDmgPct: 0.18,
      govDmgPct: 0.18,
    },
  },
];

export const ROYAL_DECREE_MAP: Record<RoyalDecreeId, RoyalDecreeDef> = ROYAL_DECREES.reduce(
  (acc, decree) => {
    acc[decree.id] = decree;
    return acc;
  },
  {} as Record<RoyalDecreeId, RoyalDecreeDef>
);

const RARITY_WEIGHT: Record<RoyalDecreeDef['rarity'], number> = {
  common: 1.15,
  rare: 1.0,
  epic: 0.78,
  mythic: 0.48,
};

/** Draft `count` unique Royal Decree cards respecting maxStacks. */
export function rollRoyalDecrees(
  activeStacks: Partial<Record<RoyalDecreeId, number>>,
  count = 3
): RoyalDecreeDef[] {
  const pool = ROYAL_DECREES.filter((d) => (activeStacks[d.id] ?? 0) < d.maxStacks);
  const picked: RoyalDecreeDef[] = [];
  const remaining = [...pool];

  while (picked.length < count && remaining.length > 0) {
    const totalWeight = remaining.reduce((sum, d) => sum + RARITY_WEIGHT[d.rarity], 0);
    let r = Math.random() * totalWeight;
    let idx = 0;
    for (let i = 0; i < remaining.length; i++) {
      r -= RARITY_WEIGHT[remaining[i].rarity];
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    picked.push(remaining[idx]);
    remaining.splice(idx, 1);
  }
  return picked;
}

// ============================================================================
// 6. Chapter Builder Helpers (Auto-Oriented Invasion Gates & Clean Coordinates)
// ============================================================================

function buildInvasionGates(routes: WorldPoint[][]): InvasionGate3DDef[] {
  const gates: InvasionGate3DDef[] = [];
  const seen: Array<{ x: number; z: number }> = [];

  routes.forEach((route, routeIdx) => {
    if (route.length < 2) return;
    const p0 = route[0];
    const p1 = route[1];
    const duplicate = seen.some((s) => Math.hypot(s.x - p0.x, s.z - p0.z) < 1.5);
    if (duplicate) return;
    seen.push({ x: p0.x, z: p0.z });
    const rotY = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    gates.push({ x: p0.x, z: p0.z, y: p0.y ?? 0, rotY, routeIdx });
  });
  return gates;
}

interface ChapterBlueprint {
  id: number;
  name: string;
  subtitle: string;
  biomeId: BiomeId;
  bossKind: BossRebelKind;
  startGold: number;
  baseHp: number;
  hasAirborne: boolean;
  hasSiege: boolean;
  threatSummary: string;
  stronghold: WorldPoint;
  governorSpawn?: WorldPoint;
  routes: WorldPoint[][];
  river?: WorldPoint[];
  riverWidth?: number;
  bridges?: Bridge3DDef[];
  terraces?: Terrace3DDef[];
  plots: PlotTemplate3D[];
  scenery: Scenery3DDef[];
  waves: WaveGroup3D[][];
}

function makeChapter(bp: ChapterBlueprint): Chapter3DDef {
  const boss = REBEL_STATS[bp.bossKind];
  return {
    id: bp.id,
    name: bp.name,
    subtitle: bp.subtitle,
    biomeId: bp.biomeId,
    bossKind: bp.bossKind,
    bossName: boss.name,
    bossTitle: BOSS_TITLES[bp.bossKind],
    startGold: bp.startGold,
    baseHp: bp.baseHp,
    hasAirborne: bp.hasAirborne,
    hasSiege: bp.hasSiege,
    threatSummary: bp.threatSummary,
    stronghold: bp.stronghold,
    governorSpawn: bp.governorSpawn ?? {
      x: bp.stronghold.x,
      z: bp.stronghold.z - 2.6,
    },
    routes: bp.routes,
    invasionGates: buildInvasionGates(bp.routes),
    river: bp.river,
    riverWidth: bp.riverWidth,
    bridges: bp.bridges,
    terraces: bp.terraces,
    plots: bp.plots,
    scenery: bp.scenery,
    waves: bp.waves,
  };
}

// ============================================================================
// 7. 20 Distinct Escalating 3D Chapters (World Space X: [-16..16], Z: [-22..22])
// ============================================================================

export const CHAPTERS: Chapter3DDef[] = [
  // --------------------------------------------------------------------------
  // CHAPTER 1 — Sunmeadow Outpost (Classic S-Curve Meadow Valley)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 1,
    name: 'Sunmeadow Outpost',
    subtitle: 'Makeshift Palisade • Ground Raid',
    biomeId: 'meadow',
    bossKind: 'boss_captain',
    startGold: 42,
    baseHp: 520,
    hasAirborne: false,
    hasSiege: false,
    threatSummary: 'Vanguards, Wolves & Outriders',
    stronghold: { x: 0, z: 14.2 },
    routes: [
      [
        { x: 0, z: -18.0 },
        { x: 0, z: -12.0 },
        { x: -8.2, z: -9.5 },
        { x: -8.2, z: -2.0 },
        { x: 7.8, z: 0.5 },
        { x: 7.8, z: 7.8 },
        { x: 0, z: 9.8 },
        { x: 0, z: 12.6 },
      ],
    ],
    terraces: [
      { x: 0, z: 14.5, width: 9.5, depth: 5.5, height: 0.35, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: 0.4, z: -5.8 },
      { id: 't2', category: 'tower', x: -0.6, z: 4.0 },
      { id: 't3', category: 'tower', x: -7.5, z: 8.6 },
      { id: 'b1', category: 'barracks', x: 7.6, z: -5.6, rallyOffset: { x: -3.2, z: 4.5 } },
      { id: 'b2', category: 'barracks', x: 7.4, z: 13.0, rallyOffset: { x: -4.2, z: -2.2 } },
      { id: 'm1', category: 'mine', x: -9.2, z: 13.8 },
    ],
    scenery: [
      { x: -12.5, z: -15.5, scale: 1.1, kind: 'pine' },
      { x: -9.8, z: -16.8, scale: 0.9, kind: 'pine' },
      { x: 11.2, z: -15.2, scale: 1.15, kind: 'pine' },
      { x: 13.4, z: -12.4, scale: 0.95, kind: 'pine' },
      { x: -13.2, z: -3.5, scale: 1.0, kind: 'pine' },
      { x: -12.6, z: 3.2, scale: 1.1, kind: 'pine' },
      { x: 13.0, z: 3.6, scale: 1.05, kind: 'pine' },
      { x: 12.6, z: 15.8, scale: 1.0, kind: 'pine' },
      { x: -13.0, z: 16.5, scale: 0.95, kind: 'pine' },
      { x: -12.2, z: -8.6, scale: 0.9, kind: 'rock' },
      { x: 11.8, z: -8.2, scale: 0.85, kind: 'rock' },
      { x: -3.2, z: -16.2, scale: 1.0, kind: 'banner' },
      { x: 3.2, z: -16.2, scale: 1.0, kind: 'banner' },
      { x: -4.2, z: 12.4, scale: 0.9, kind: 'brazier' },
      { x: 4.2, z: 12.4, scale: 0.9, kind: 'brazier' },
    ],
    waves: [
      [{ routeIdx: 0, kind: 'vanguard', count: 7, interval: 1.15 }],
      [
        { routeIdx: 0, kind: 'vanguard', count: 7, interval: 1.0 },
        { routeIdx: 0, kind: 'wolf', count: 5, interval: 0.72, startDelay: 2.8 },
      ],
      [
        { routeIdx: 0, kind: 'vanguard', count: 9, interval: 0.9 },
        { routeIdx: 0, kind: 'cavalry', count: 3, interval: 1.4, startDelay: 2.4 },
        { routeIdx: 0, kind: 'boss_captain', count: 1, interval: 1, startDelay: 6.5 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 2 — Timberbridge Pass (River Crossing & Twin Convergence)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 2,
    name: 'Timberbridge Pass',
    subtitle: 'River Chokepoint • Cavalry Rush',
    biomeId: 'river',
    bossKind: 'boss_captain',
    startGold: 46,
    baseHp: 580,
    hasAirborne: false,
    hasSiege: false,
    threatSummary: 'Outriders, Spearthrowers & Wolves',
    stronghold: { x: 0, z: 14.5 },
    river: [
      { x: -16.5, z: -0.6 },
      { x: -6.5, z: -1.4 },
      { x: 5.5, z: 0.6 },
      { x: 16.5, z: -0.8 },
    ],
    riverWidth: 3.1,
    bridges: [
      { x: 0, z: -0.4, rotY: 0, length: 4.6, width: 3.0 },
    ],
    routes: [
      [
        { x: -9.5, z: -18.0 },
        { x: -9.5, z: -10.5 },
        { x: 0, z: -7.2 },
        { x: 0, z: 12.8 },
      ],
      [
        { x: 9.5, z: -18.0 },
        { x: 9.5, z: -10.5 },
        { x: 0, z: -7.2 },
        { x: 0, z: 12.8 },
      ],
    ],
    terraces: [
      { x: 0, z: 14.8, width: 9.5, depth: 5.2, height: 0.35, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -5.4, z: -5.0 },
      { id: 't2', category: 'tower', x: 5.4, z: -5.0 },
      { id: 't3', category: 'tower', x: -5.2, z: 5.2 },
      { id: 't4', category: 'tower', x: 5.2, z: 5.2 },
      { id: 'b1', category: 'barracks', x: 0, z: -13.2, rallyOffset: { x: 0, z: 5.5 } },
      { id: 'b2', category: 'barracks', x: -6.8, z: 11.2, rallyOffset: { x: 6.2, z: -2.0 } },
      { id: 'm1', category: 'mine', x: 8.6, z: 12.8 },
    ],
    scenery: [
      { x: -13.5, z: -14.5, scale: 1.0, kind: 'pine' },
      { x: 13.5, z: -14.2, scale: 1.05, kind: 'pine' },
      { x: -13.2, z: -6.5, scale: 0.9, kind: 'pine' },
      { x: 13.2, z: -6.2, scale: 0.95, kind: 'pine' },
      { x: -12.8, z: 5.5, scale: 1.1, kind: 'pine' },
      { x: 12.8, z: 5.8, scale: 1.0, kind: 'pine' },
      { x: -12.4, z: 15.8, scale: 1.0, kind: 'pine' },
      { x: 13.2, z: 15.6, scale: 0.95, kind: 'pine' },
      { x: -11.4, z: 2.8, scale: 0.9, kind: 'rock' },
      { x: 11.2, z: 3.1, scale: 0.85, kind: 'rock' },
      { x: -2.6, z: 2.2, scale: 0.85, kind: 'brazier' },
      { x: 2.6, z: 2.2, scale: 0.85, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 6, interval: 1.1 },
        { routeIdx: 1, kind: 'wolf', count: 5, interval: 0.85, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'cavalry', count: 4, interval: 1.35 },
        { routeIdx: 1, kind: 'spear', count: 6, interval: 1.05, startDelay: 1.4 },
      ],
      [
        { routeIdx: 0, kind: 'vanguard', count: 8, interval: 0.85 },
        { routeIdx: 1, kind: 'cavalry', count: 4, interval: 1.2, startDelay: 1.4 },
        { routeIdx: 0, kind: 'boss_captain', count: 1, interval: 1, startDelay: 6.2 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 3 — Batwing Ridge (First Airborne Stage! Autumn Diamond Split)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 3,
    name: 'Batwing Ridge',
    subtitle: 'Airborne Alert • Build Arrow & Tesla!',
    biomeId: 'autumn',
    bossKind: 'boss_captain',
    startGold: 50,
    baseHp: 640,
    hasAirborne: true,
    hasSiege: false,
    threatSummary: 'Airborne Bat Riders + Vanguards',
    stronghold: { x: 0, z: 14.5 },
    routes: [
      [
        { x: 0, z: -18.0 },
        { x: -7.8, z: -11.5 },
        { x: -7.8, z: 3.5 },
        { x: 0, z: 9.5 },
        { x: 0, z: 12.8 },
      ],
      [
        { x: 0, z: -18.0 },
        { x: 7.8, z: -11.5 },
        { x: 7.8, z: 3.5 },
        { x: 0, z: 9.5 },
        { x: 0, z: 12.8 },
      ],
    ],
    terraces: [
      { x: 0, z: -3.6, width: 8.6, depth: 11.2, height: 0.45, shape: 'hex' },
      { x: 0, z: 14.8, width: 9.2, depth: 5.0, height: 0.35, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: 0, z: -7.4, y: 0.45 },
      { id: 't2', category: 'tower', x: 0, z: 0.6, y: 0.45 },
      { id: 't3', category: 'tower', x: -7.4, z: 9.2 },
      { id: 't4', category: 'tower', x: 7.4, z: 9.2 },
      { id: 'b1', category: 'barracks', x: -12.0, z: -3.6, rallyOffset: { x: 4.0, z: 1.0 } },
      { id: 'm1', category: 'mine', x: 12.0, z: -3.6 },
      { id: 'a1', category: 'altar', x: -9.2, z: 14.2, altarKind: 'flame' },
    ],
    scenery: [
      { x: -12.6, z: -14.8, scale: 1.1, kind: 'autumn_tree' },
      { x: 12.6, z: -14.8, scale: 1.1, kind: 'autumn_tree' },
      { x: -13.0, z: 4.5, scale: 1.0, kind: 'autumn_tree' },
      { x: 13.0, z: 4.5, scale: 1.0, kind: 'autumn_tree' },
      { x: 10.8, z: 14.8, scale: 1.05, kind: 'autumn_tree' },
      { x: -13.2, z: 10.6, scale: 0.9, kind: 'rock' },
      { x: 13.2, z: 10.6, scale: 0.9, kind: 'rock' },
      { x: -3.6, z: -16.8, scale: 1.0, kind: 'banner' },
      { x: 3.6, z: -16.8, scale: 1.0, kind: 'banner' },
      { x: -3.6, z: 12.0, scale: 0.9, kind: 'brazier' },
      { x: 3.6, z: 12.0, scale: 0.9, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 6, interval: 1.0 },
        { routeIdx: 1, kind: 'airborne', count: 4, interval: 1.25, startDelay: 1.8 },
      ],
      [
        { routeIdx: 0, kind: 'airborne', count: 5, interval: 1.05 },
        { routeIdx: 1, kind: 'cavalry', count: 4, interval: 1.2, startDelay: 1.4 },
        { routeIdx: 0, kind: 'spear', count: 5, interval: 1.0, startDelay: 2.8 },
      ],
      [
        { routeIdx: 0, kind: 'vanguard', count: 8, interval: 0.8 },
        { routeIdx: 1, kind: 'airborne', count: 6, interval: 0.95, startDelay: 1.5 },
        { routeIdx: 0, kind: 'boss_captain', count: 1, interval: 1, startDelay: 6.2 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 4 — Frostpine Bastion (Shieldbearers, Rams & The Alchemist!)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 4,
    name: 'Frostpine Bastion',
    subtitle: 'Upgrade Stronghold • Recruit Heroes!',
    biomeId: 'frost',
    bossKind: 'boss_alchemist',
    startGold: 54,
    baseHp: 700,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Shieldbearers, Rams & Alchemist',
    stronghold: { x: 0, z: 14.6 },
    routes: [
      [
        { x: -10.8, z: -17.5 },
        { x: -3.0, z: -11.2 },
        { x: -8.2, z: -1.5 },
        { x: 0, z: 7.4 },
        { x: 0, z: 13.0 },
      ],
      [
        { x: 10.8, z: -17.5 },
        { x: 3.0, z: -11.2 },
        { x: 8.2, z: -1.5 },
        { x: 0, z: 7.4 },
        { x: 0, z: 13.0 },
      ],
    ],
    terraces: [
      { x: 0, z: -1.8, width: 7.6, depth: 9.0, height: 0.5, shape: 'hex' },
      { x: 0, z: 14.8, width: 9.6, depth: 5.2, height: 0.4, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: 0, z: -5.2, y: 0.5 },
      { id: 't2', category: 'tower', x: 0, z: 1.6, y: 0.5 },
      { id: 't3', category: 'tower', x: -7.4, z: 8.4 },
      { id: 't4', category: 'tower', x: 7.4, z: 8.4 },
      { id: 'b1', category: 'barracks', x: -10.8, z: -7.5, rallyOffset: { x: 3.2, z: 3.2 } },
      { id: 'b2', category: 'barracks', x: 10.8, z: -7.5, rallyOffset: { x: -3.2, z: 3.2 } },
      { id: 'm1', category: 'mine', x: -9.5, z: 14.2 },
      { id: 'a1', category: 'altar', x: 9.5, z: 14.2, altarKind: 'frost' },
    ],
    scenery: [
      { x: 0, z: -16.8, scale: 1.1, kind: 'pine' },
      { x: -3.4, z: -17.4, scale: 0.9, kind: 'pine' },
      { x: 3.4, z: -17.4, scale: 0.9, kind: 'pine' },
      { x: -13.2, z: -0.5, scale: 1.05, kind: 'pine' },
      { x: 13.2, z: -0.5, scale: 1.05, kind: 'pine' },
      { x: -12.6, z: 8.2, scale: 0.95, kind: 'crystal' },
      { x: 12.6, z: 8.2, scale: 0.95, kind: 'crystal' },
      { x: -13.0, z: 16.4, scale: 0.9, kind: 'rock' },
      { x: 13.0, z: 16.4, scale: 0.9, kind: 'rock' },
      { x: -4.2, z: 12.4, scale: 0.9, kind: 'brazier' },
      { x: 4.2, z: 12.4, scale: 0.9, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 4, interval: 1.3 },
        { routeIdx: 1, kind: 'wolf', count: 6, interval: 0.78, startDelay: 1.0 },
      ],
      [
        { routeIdx: 0, kind: 'airborne', count: 6, interval: 1.0 },
        { routeIdx: 1, kind: 'ram', count: 1, interval: 2.5, startDelay: 2.0 },
        { routeIdx: 1, kind: 'spear', count: 5, interval: 0.95, startDelay: 2.5 },
      ],
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 5, interval: 1.15 },
        { routeIdx: 1, kind: 'airborne', count: 6, interval: 0.9, startDelay: 1.5 },
        { routeIdx: 0, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 6.0 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 5 — Meadowbrook Crossroads (Twin Winding Valleys)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 5,
    name: 'Meadowbrook Crossroads',
    subtitle: 'Twin Orchard Valleys • Mixed Assault',
    biomeId: 'meadow',
    bossKind: 'boss_captain',
    startGold: 56,
    baseHp: 740,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Shieldbearers, Fire Archers & Rams',
    stronghold: { x: 0, z: 14.8 },
    routes: [
      [
        { x: -12.6, z: -15.5 },
        { x: -5.5, z: -12.0 },
        { x: -10.0, z: -2.0 },
        { x: -4.2, z: 6.5 },
        { x: 0, z: 13.0 },
      ],
      [
        { x: 12.6, z: -15.5 },
        { x: 5.5, z: -12.0 },
        { x: 10.0, z: -2.0 },
        { x: 4.2, z: 6.5 },
        { x: 0, z: 13.0 },
      ],
    ],
    terraces: [
      { x: 0, z: -3.5, width: 9.0, depth: 12.0, height: 0.45, shape: 'rect' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: 0, z: -10.5 },
      { id: 't2', category: 'tower', x: -3.2, z: -2.5, y: 0.45 },
      { id: 't3', category: 'tower', x: 3.2, z: -2.5, y: 0.45 },
      { id: 't4', category: 'tower', x: 0, z: 5.0 },
      { id: 'b1', category: 'barracks', x: -9.8, z: 7.4, rallyOffset: { x: 4.2, z: -0.5 } },
      { id: 'b2', category: 'barracks', x: 9.8, z: 7.4, rallyOffset: { x: -4.2, z: -0.5 } },
      { id: 'm1', category: 'mine', x: -9.6, z: 14.0 },
      { id: 'a1', category: 'altar', x: 9.6, z: 14.0, altarKind: 'healing' },
    ],
    scenery: [
      { x: -4.2, z: -17.5, scale: 1.05, kind: 'pine' },
      { x: 4.2, z: -17.5, scale: 1.05, kind: 'pine' },
      { x: -13.6, z: -7.5, scale: 1.0, kind: 'pine' },
      { x: 13.6, z: -7.5, scale: 1.0, kind: 'pine' },
      { x: -13.6, z: 2.5, scale: 0.95, kind: 'pine' },
      { x: 13.6, z: 2.5, scale: 0.95, kind: 'pine' },
      { x: -13.4, z: 15.8, scale: 1.0, kind: 'pine' },
      { x: 13.4, z: 15.8, scale: 1.0, kind: 'pine' },
      { x: 0, z: -15.5, scale: 0.9, kind: 'rock' },
      { x: -4.2, z: 12.6, scale: 0.9, kind: 'banner' },
      { x: 4.2, z: 12.6, scale: 0.9, kind: 'banner' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 8, interval: 0.9 },
        { routeIdx: 1, kind: 'fire_archer', count: 4, interval: 1.2, startDelay: 1.5 },
      ],
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 5, interval: 1.15 },
        { routeIdx: 1, kind: 'airborne', count: 6, interval: 0.95, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'cavalry', count: 5, interval: 1.0 },
        { routeIdx: 1, kind: 'ram', count: 2, interval: 3.2, startDelay: 1.8 },
      ],
      [
        { routeIdx: 0, kind: 'vanguard', count: 10, interval: 0.72 },
        { routeIdx: 1, kind: 'fire_archer', count: 5, interval: 1.0, startDelay: 1.4 },
        { routeIdx: 0, kind: 'boss_captain', count: 1, interval: 1, startDelay: 5.5 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 6 — Silverford Crossing (Double River Bridges + Fire Archers)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 6,
    name: 'Silverford Crossing',
    subtitle: 'Twin Timber Bridges • Hold Both Banks',
    biomeId: 'river',
    bossKind: 'boss_alchemist',
    startGold: 60,
    baseHp: 780,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Fire Archers, Cavalry & Rams',
    stronghold: { x: 0, z: 14.8 },
    river: [
      { x: -16.5, z: -2.0 },
      { x: -5.5, z: -0.6 },
      { x: 5.5, z: -2.6 },
      { x: 16.5, z: -1.2 },
    ],
    riverWidth: 3.2,
    bridges: [
      { x: -7.5, z: -1.1, rotY: 0, length: 4.8, width: 2.9 },
      { x: 7.5, z: -2.2, rotY: 0, length: 4.8, width: 2.9 },
    ],
    routes: [
      [
        { x: -7.5, z: -18.2 },
        { x: -7.5, z: 6.2 },
        { x: 0, z: 10.6 },
        { x: 0, z: 13.0 },
      ],
      [
        { x: 7.5, z: -18.2 },
        { x: 7.5, z: 6.2 },
        { x: 0, z: 10.6 },
        { x: 0, z: 13.0 },
      ],
    ],
    terraces: [
      { x: 0, z: 4.0, width: 7.5, depth: 7.0, height: 0.45, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -1.8, z: -9.5 },
      { id: 't2', category: 'tower', x: 1.8, z: -9.5 },
      { id: 't3', category: 'tower', x: 0, z: 3.8, y: 0.45 },
      { id: 't4', category: 'tower', x: -12.0, z: 4.5 },
      { id: 't5', category: 'tower', x: 12.0, z: 4.5 },
      { id: 'b1', category: 'barracks', x: -12.0, z: -9.5, rallyOffset: { x: 4.2, z: 0 } },
      { id: 'b2', category: 'barracks', x: 12.0, z: -9.5, rallyOffset: { x: -4.2, z: 0 } },
      { id: 'm1', category: 'mine', x: -9.4, z: 13.8 },
      { id: 'a1', category: 'altar', x: 9.4, z: 13.8, altarKind: 'frost' },
    ],
    scenery: [
      { x: -13.2, z: -15.6, scale: 1.05, kind: 'pine' },
      { x: 13.2, z: -15.6, scale: 1.05, kind: 'pine' },
      { x: 0, z: -16.2, scale: 1.1, kind: 'pine' },
      { x: -13.4, z: 11.4, scale: 1.0, kind: 'pine' },
      { x: 13.4, z: 11.4, scale: 1.0, kind: 'pine' },
      { x: -2.2, z: -4.5, scale: 0.85, kind: 'rock' },
      { x: 2.2, z: -5.2, scale: 0.85, kind: 'rock' },
      { x: -4.4, z: 12.4, scale: 0.9, kind: 'brazier' },
      { x: 4.4, z: 12.4, scale: 0.9, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 8, interval: 0.88 },
        { routeIdx: 1, kind: 'spear', count: 6, interval: 0.95, startDelay: 1.0 },
      ],
      [
        { routeIdx: 0, kind: 'fire_archer', count: 6, interval: 1.0 },
        { routeIdx: 1, kind: 'airborne', count: 7, interval: 0.9, startDelay: 1.4 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 2, interval: 3.0 },
        { routeIdx: 1, kind: 'cavalry', count: 6, interval: 0.95, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 6, interval: 1.05 },
        { routeIdx: 1, kind: 'airborne', count: 7, interval: 0.85, startDelay: 1.4 },
        { routeIdx: 0, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 6.0 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 7 — Crimson Gorge (Volcanic Side-Flanks + First Siege Catapults)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 7,
    name: 'Crimson Gorge',
    subtitle: 'Siege Catapults • Volcanic Twin Flank',
    biomeId: 'volcanic',
    bossKind: 'boss_alchemist',
    startGold: 64,
    baseHp: 820,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Catapults, Fire Archers & Bats',
    stronghold: { x: 0, z: 14.8 },
    routes: [
      [
        { x: -14.0, z: -10.5 },
        { x: -5.4, z: -10.5 },
        { x: -5.4, z: 3.4 },
        { x: 0, z: 9.2 },
        { x: 0, z: 13.0 },
      ],
      [
        { x: 14.0, z: -10.5 },
        { x: 5.4, z: -10.5 },
        { x: 5.4, z: 3.4 },
        { x: 0, z: 9.2 },
        { x: 0, z: 13.0 },
      ],
    ],
    terraces: [
      { x: 0, z: -3.2, width: 6.4, depth: 12.0, height: 0.55, shape: 'rect' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: 0, z: -14.2 },
      { id: 't2', category: 'tower', x: 0, z: -6.2, y: 0.55 },
      { id: 't3', category: 'tower', x: 0, z: 0.6, y: 0.55 },
      { id: 't4', category: 'tower', x: -7.8, z: 9.2 },
      { id: 't5', category: 'tower', x: 7.8, z: 9.2 },
      { id: 'b1', category: 'barracks', x: -10.8, z: -2.2, rallyOffset: { x: 5.2, z: 0 } },
      { id: 'b2', category: 'barracks', x: 10.8, z: -2.2, rallyOffset: { x: -5.2, z: 0 } },
      { id: 'm1', category: 'mine', x: -9.8, z: 14.6 },
      { id: 'a1', category: 'altar', x: 9.8, z: 14.6, altarKind: 'flame' },
    ],
    scenery: [
      { x: -9.8, z: -16.0, scale: 1.1, kind: 'rock' },
      { x: 9.8, z: -16.0, scale: 1.1, kind: 'rock' },
      { x: -13.2, z: 4.5, scale: 1.0, kind: 'dead_tree' },
      { x: 13.2, z: 4.5, scale: 1.0, kind: 'dead_tree' },
      { x: -13.0, z: -16.5, scale: 0.95, kind: 'dead_tree' },
      { x: 13.0, z: -16.5, scale: 0.95, kind: 'dead_tree' },
      { x: -4.2, z: -14.6, scale: 1.0, kind: 'brazier' },
      { x: 4.2, z: -14.6, scale: 1.0, kind: 'brazier' },
      { x: -4.4, z: 12.6, scale: 1.0, kind: 'brazier' },
      { x: 4.4, z: 12.6, scale: 1.0, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 9, interval: 0.85 },
        { routeIdx: 1, kind: 'cavalry', count: 5, interval: 1.05, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'catapult', count: 2, interval: 3.4 },
        { routeIdx: 1, kind: 'airborne', count: 7, interval: 0.88, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 2, interval: 3.1 },
        { routeIdx: 1, kind: 'fire_archer', count: 7, interval: 0.85, startDelay: 1.0 },
        { routeIdx: 0, kind: 'airborne', count: 6, interval: 0.88, startDelay: 2.5 },
      ],
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 7, interval: 0.9 },
        { routeIdx: 1, kind: 'catapult', count: 2, interval: 3.2, startDelay: 1.8 },
        { routeIdx: 0, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 6.0 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 8 — Riverwatch Keep (Central Island Keep + North & South Roads!)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 8,
    name: 'Riverwatch Keep',
    subtitle: 'Central Keep • North & South Siege',
    biomeId: 'river',
    bossKind: 'boss_annihilator',
    startGold: 66,
    baseHp: 860,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Dual Siege + The Annihilator',
    stronghold: { x: 0, z: 4.2 },
    governorSpawn: { x: 0, z: 0.8 },
    river: [
      { x: -16.5, z: -7.5 },
      { x: -5.5, z: -6.2 },
      { x: 6.5, z: -8.2 },
      { x: 16.5, z: -6.8 },
    ],
    riverWidth: 3.0,
    bridges: [
      { x: 0, z: -7.2, rotY: 0, length: 4.8, width: 3.0 },
    ],
    routes: [
      [
        { x: 0, z: -18.0 },
        { x: 0, z: -4.2 },
        { x: -8.0, z: -1.5 },
        { x: -8.0, z: 4.2 },
        { x: -2.2, z: 4.2 },
      ],
      [
        { x: 0, z: 18.2 },
        { x: 8.2, z: 14.5 },
        { x: 8.2, z: 4.2 },
        { x: 2.2, z: 4.2 },
      ],
    ],
    terraces: [
      { x: 0, z: 4.2, width: 7.4, depth: 6.4, height: 0.4, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -6.2, z: -12.6 },
      { id: 't2', category: 'tower', x: 6.2, z: -12.6 },
      { id: 't3', category: 'tower', x: -3.2, z: -1.4 },
      { id: 't4', category: 'tower', x: -7.6, z: 10.8 },
      { id: 't5', category: 'tower', x: 0, z: 11.4 },
      { id: 'b1', category: 'barracks', x: 5.8, z: -1.6, rallyOffset: { x: 2.2, z: 5.5 } },
      { id: 'b2', category: 'barracks', x: -12.4, z: 4.2, rallyOffset: { x: 4.2, z: 0 } },
      { id: 'm1', category: 'mine', x: -11.0, z: 16.2 },
      { id: 'a1', category: 'altar', x: 11.6, z: 16.2, altarKind: 'frost' },
    ],
    scenery: [
      { x: -13.0, z: -15.4, scale: 1.05, kind: 'pine' },
      { x: 13.0, z: -15.4, scale: 1.05, kind: 'pine' },
      { x: -13.2, z: -2.2, scale: 0.95, kind: 'pine' },
      { x: 13.2, z: 2.2, scale: 0.95, kind: 'pine' },
      { x: 13.0, z: 9.8, scale: 1.0, kind: 'pine' },
      { x: -13.0, z: 11.5, scale: 0.9, kind: 'rock' },
      { x: 3.4, z: -4.2, scale: 0.85, kind: 'brazier' },
      { x: -3.4, z: 8.2, scale: 0.85, kind: 'brazier' },
      { x: 3.4, z: 8.2, scale: 0.85, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 8, interval: 0.85 },
        { routeIdx: 1, kind: 'wolf', count: 8, interval: 0.72, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'airborne', count: 7, interval: 0.88 },
        { routeIdx: 1, kind: 'cavalry', count: 6, interval: 0.98, startDelay: 1.4 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 2, interval: 3.0 },
        { routeIdx: 1, kind: 'catapult', count: 2, interval: 3.2, startDelay: 1.5 },
        { routeIdx: 0, kind: 'fire_archer', count: 6, interval: 0.85, startDelay: 2.0 },
      ],
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 7, interval: 0.9 },
        { routeIdx: 1, kind: 'airborne', count: 7, interval: 0.82, startDelay: 1.2 },
        { routeIdx: 1, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 6.2 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 9 — Shadowportal Vale (Close East Flank Portal + First Wyverns!)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 9,
    name: 'Shadowportal Vale',
    subtitle: 'Close Flank Portal • Dread Wyverns!',
    biomeId: 'autumn',
    bossKind: 'boss_annihilator',
    startGold: 70,
    baseHp: 900,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Dread Wyverns, Portal Swarms & Siege',
    stronghold: { x: 0, z: 14.8 },
    routes: [
      [
        { x: -8.6, z: -18.0 },
        { x: -8.6, z: -4.5 },
        { x: 0, z: -0.5 },
        { x: 0, z: 13.0 },
      ],
      [
        { x: 13.2, z: -0.5 },
        { x: 0, z: -0.5 },
        { x: 0, z: 13.0 },
      ],
    ],
    terraces: [
      { x: 0, z: 15.0, width: 9.8, depth: 5.2, height: 0.4, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -1.8, z: -10.5 },
      { id: 't2', category: 'tower', x: -5.8, z: 4.5 },
      { id: 't3', category: 'tower', x: 5.8, z: 4.5 },
      { id: 't4', category: 'tower', x: -5.8, z: 10.6 },
      { id: 't5', category: 'tower', x: 5.8, z: 10.6 },
      { id: 'b1', category: 'barracks', x: 6.4, z: -6.2, rallyOffset: { x: 0, z: 5.5 } },
      { id: 'b2', category: 'barracks', x: -12.8, z: -10.0, rallyOffset: { x: 4.0, z: 0 } },
      { id: 'm1', category: 'mine', x: -11.0, z: 15.0 },
      { id: 'a1', category: 'altar', x: 11.0, z: 15.0, altarKind: 'flame' },
    ],
    scenery: [
      { x: -13.4, z: -15.4, scale: 1.05, kind: 'autumn_tree' },
      { x: 9.4, z: -15.6, scale: 1.1, kind: 'autumn_tree' },
      { x: 13.0, z: -12.6, scale: 0.95, kind: 'autumn_tree' },
      { x: -13.2, z: 3.5, scale: 1.0, kind: 'autumn_tree' },
      { x: 13.2, z: 7.5, scale: 1.0, kind: 'autumn_tree' },
      { x: -12.6, z: 9.4, scale: 0.9, kind: 'rock' },
      { x: 11.4, z: -4.2, scale: 0.95, kind: 'brazier' },
      { x: 11.4, z: 3.2, scale: 0.95, kind: 'brazier' },
      { x: -4.0, z: 13.2, scale: 0.9, kind: 'banner' },
      { x: 4.0, z: 13.2, scale: 0.9, kind: 'banner' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 10, interval: 0.78 },
        { routeIdx: 1, kind: 'wolf', count: 7, interval: 0.72, startDelay: 2.0 },
      ],
      [
        { routeIdx: 0, kind: 'airborne', count: 7, interval: 0.85 },
        { routeIdx: 1, kind: 'wyvern', count: 2, interval: 3.5, startDelay: 2.0 },
        { routeIdx: 1, kind: 'cavalry', count: 6, interval: 0.95, startDelay: 1.4 },
      ],
      [
        { routeIdx: 0, kind: 'catapult', count: 2, interval: 3.0 },
        { routeIdx: 1, kind: 'ram', count: 2, interval: 2.8, startDelay: 1.8 },
        { routeIdx: 0, kind: 'wyvern', count: 3, interval: 2.8, startDelay: 2.4 },
      ],
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 8, interval: 0.78 },
        { routeIdx: 1, kind: 'cavalry', count: 7, interval: 0.88, startDelay: 1.4 },
        { routeIdx: 0, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 5.8 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 10 — Glacier Stronghold (Parallel Ice Lanes + Frozen Chokepoint)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 10,
    name: 'Glacier Stronghold',
    subtitle: 'Alchemist Siege • Twin Ice Lanes',
    biomeId: 'frost',
    bossKind: 'boss_alchemist',
    startGold: 74,
    baseHp: 940,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Alchemist, Wyverns & Shieldbearers',
    stronghold: { x: 0, z: 14.8 },
    routes: [
      [
        { x: -9.2, z: -18.0 },
        { x: -9.2, z: 6.4 },
        { x: 0, z: 10.6 },
        { x: 0, z: 13.0 },
      ],
      [
        { x: 9.2, z: -18.0 },
        { x: 9.2, z: 6.4 },
        { x: 0, z: 10.6 },
        { x: 0, z: 13.0 },
      ],
    ],
    terraces: [
      { x: 0, z: -5.5, width: 9.2, depth: 18.0, height: 0.6, shape: 'rect' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: 0, z: -12.4, y: 0.6 },
      { id: 't2', category: 'tower', x: 0, z: -5.5, y: 0.6 },
      { id: 't3', category: 'tower', x: 0, z: 1.4, y: 0.6 },
      { id: 't4', category: 'tower', x: -7.6, z: 12.6 },
      { id: 't5', category: 'tower', x: 7.6, z: 12.6 },
      { id: 'b1', category: 'barracks', x: -4.2, z: -1.8, y: 0.6, rallyOffset: { x: -4.8, z: 0 } },
      { id: 'b2', category: 'barracks', x: 4.2, z: -1.8, y: 0.6, rallyOffset: { x: 4.8, z: 0 } },
      { id: 'm1', category: 'mine', x: -13.0, z: -5.5 },
      { id: 'a1', category: 'altar', x: 13.0, z: -5.5, altarKind: 'frost' },
    ],
    scenery: [
      { x: -13.2, z: -15.0, scale: 1.05, kind: 'pine' },
      { x: 13.2, z: -15.0, scale: 1.05, kind: 'pine' },
      { x: -13.2, z: 3.5, scale: 1.0, kind: 'pine' },
      { x: 13.2, z: 3.5, scale: 1.0, kind: 'pine' },
      { x: -13.0, z: 12.8, scale: 1.1, kind: 'crystal' },
      { x: 13.0, z: 12.8, scale: 1.1, kind: 'crystal' },
      { x: -3.6, z: -16.8, scale: 1.0, kind: 'crystal' },
      { x: 3.6, z: -16.8, scale: 1.0, kind: 'crystal' },
      { x: -4.0, z: 13.2, scale: 0.9, kind: 'brazier' },
      { x: 4.0, z: 13.2, scale: 0.9, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'cavalry', count: 6, interval: 0.92 },
        { routeIdx: 1, kind: 'fire_archer', count: 7, interval: 0.85, startDelay: 1.0 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 2, interval: 2.8 },
        { routeIdx: 1, kind: 'airborne', count: 8, interval: 0.8, startDelay: 1.2 },
        { routeIdx: 0, kind: 'wyvern', count: 2, interval: 3.2, startDelay: 2.5 },
      ],
      [
        { routeIdx: 0, kind: 'catapult', count: 2, interval: 2.9 },
        { routeIdx: 1, kind: 'shieldbearer', count: 9, interval: 0.78, startDelay: 1.0 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 2, interval: 2.8 },
        { routeIdx: 1, kind: 'cavalry', count: 7, interval: 0.85, startDelay: 1.2 },
        { routeIdx: 0, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 5.5 },
        { routeIdx: 1, kind: 'boss_captain', count: 1, interval: 1, startDelay: 8.2 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 11 — Embercrag Pass (Volcanic Zig-Zag Ravine + Side Cavalry Cut)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 11,
    name: 'Embercrag Pass',
    subtitle: 'Molten Ravine • Cavalry Ambush',
    biomeId: 'volcanic',
    bossKind: 'boss_annihilator',
    startGold: 78,
    baseHp: 980,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Fire Archers, Wyverns & Siege Rams',
    stronghold: { x: 0, z: 15.0 },
    routes: [
      [
        { x: -10.0, z: -18.0 },
        { x: 8.5, z: -12.5 },
        { x: -8.5, z: -4.0 },
        { x: 8.5, z: 4.5 },
        { x: 0, z: 10.5 },
        { x: 0, z: 13.2 },
      ],
      [
        { x: 13.8, z: -16.5 },
        { x: 8.5, z: -12.5 },
        { x: 8.5, z: 4.5 },
        { x: 0, z: 10.5 },
        { x: 0, z: 13.2 },
      ],
    ],
    terraces: [
      { x: 0, z: 15.2, width: 10.0, depth: 5.2, height: 0.45, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -1.8, z: -12.8 },
      { id: 't2', category: 'tower', x: 2.2, z: -5.4 },
      { id: 't3', category: 'tower', x: -1.2, z: 3.5 },
      { id: 't4', category: 'tower', x: -8.6, z: 7.4 },
      { id: 't5', category: 'tower', x: 7.6, z: 11.4 },
      { id: 'b1', category: 'barracks', x: -11.8, z: -9.8, rallyOffset: { x: 3.4, z: 5.5 } },
      { id: 'b2', category: 'barracks', x: 12.6, z: -3.8, rallyOffset: { x: -4.0, z: 0 } },
      { id: 'm1', category: 'mine', x: -10.8, z: 14.8 },
      { id: 'a1', category: 'altar', x: 10.8, z: 15.2, altarKind: 'flame' },
    ],
    scenery: [
      { x: -13.8, z: -14.5, scale: 1.1, kind: 'rock' },
      { x: 4.2, z: -17.8, scale: 1.0, kind: 'rock' },
      { x: -13.6, z: 1.5, scale: 1.1, kind: 'dead_tree' },
      { x: 13.6, z: 6.2, scale: 1.0, kind: 'dead_tree' },
      { x: -13.2, z: 11.2, scale: 0.95, kind: 'rock' },
      { x: 13.2, z: -10.5, scale: 1.0, kind: 'brazier' },
      { x: -4.4, z: 13.0, scale: 1.0, kind: 'brazier' },
      { x: 4.4, z: 13.0, scale: 1.0, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 7, interval: 0.95 },
        { routeIdx: 1, kind: 'cavalry', count: 6, interval: 0.9, startDelay: 1.5 },
      ],
      [
        { routeIdx: 0, kind: 'fire_archer', count: 8, interval: 0.8 },
        { routeIdx: 1, kind: 'wyvern', count: 3, interval: 2.8, startDelay: 1.5 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 3, interval: 2.7 },
        { routeIdx: 1, kind: 'catapult', count: 2, interval: 3.0, startDelay: 1.5 },
        { routeIdx: 0, kind: 'airborne', count: 8, interval: 0.78, startDelay: 2.0 },
      ],
      [
        { routeIdx: 0, kind: 'cavalry', count: 8, interval: 0.82 },
        { routeIdx: 1, kind: 'wyvern', count: 3, interval: 2.6, startDelay: 1.4 },
        { routeIdx: 0, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 5.5 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 12 — Ironwall Barracks (Figure-8 Interweaving Gauntlet)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 12,
    name: 'Ironwall Barracks',
    subtitle: 'Troop Mastery • Figure-8 Gauntlet',
    biomeId: 'autumn',
    bossKind: 'boss_annihilator',
    startGold: 82,
    baseHp: 1020,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Elite Mixed Siege & Wyverns',
    stronghold: { x: 0, z: 15.0 },
    routes: [
      [
        { x: 0, z: -18.0 },
        { x: 0, z: -10.0 },
        { x: -8.0, z: -5.2 },
        { x: 0, z: 1.2 },
        { x: 8.0, z: 7.4 },
        { x: 0, z: 13.0 },
      ],
      [
        { x: 13.8, z: -8.5 },
        { x: 8.0, z: -5.2 },
        { x: 0, z: 1.2 },
        { x: -8.0, z: 7.4 },
        { x: 0, z: 13.0 },
      ],
    ],
    terraces: [
      { x: 0, z: -5.2, width: 6.8, depth: 5.4, height: 0.45, shape: 'hex' },
      { x: 0, z: 7.4, width: 6.8, depth: 5.4, height: 0.45, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -6.2, z: -12.6 },
      { id: 't2', category: 'tower', x: 6.2, z: -12.6 },
      { id: 't3', category: 'tower', x: 0, z: -5.2, y: 0.45 },
      { id: 't4', category: 'tower', x: 0, z: 7.4, y: 0.45 },
      { id: 'b1', category: 'barracks', x: -8.6, z: 1.2, rallyOffset: { x: 7.0, z: 0 } },
      { id: 'b2', category: 'barracks', x: 8.6, z: 1.2, rallyOffset: { x: -7.0, z: 0 } },
      { id: 'b3', category: 'barracks', x: -8.6, z: 13.6, rallyOffset: { x: 6.0, z: -2.0 } },
      { id: 'm1', category: 'mine', x: 9.6, z: 13.8 },
      { id: 'a1', category: 'altar', x: -12.8, z: -8.5, altarKind: 'healing' },
    ],
    scenery: [
      { x: -13.0, z: -15.6, scale: 1.05, kind: 'autumn_tree' },
      { x: 12.6, z: -15.6, scale: 1.05, kind: 'autumn_tree' },
      { x: -13.4, z: 7.2, scale: 1.0, kind: 'autumn_tree' },
      { x: 13.4, z: 7.2, scale: 1.0, kind: 'autumn_tree' },
      { x: -13.2, z: 16.0, scale: 0.95, kind: 'rock' },
      { x: 13.2, z: 16.0, scale: 0.95, kind: 'rock' },
      { x: -3.6, z: -16.5, scale: 0.95, kind: 'banner' },
      { x: 3.6, z: -16.5, scale: 0.95, kind: 'banner' },
      { x: -4.2, z: 13.0, scale: 0.9, kind: 'brazier' },
      { x: 4.2, z: 13.0, scale: 0.9, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 12, interval: 0.7 },
        { routeIdx: 1, kind: 'cavalry', count: 7, interval: 0.88, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'airborne', count: 9, interval: 0.76 },
        { routeIdx: 1, kind: 'catapult', count: 2, interval: 2.8, startDelay: 1.5 },
        { routeIdx: 0, kind: 'wyvern', count: 3, interval: 2.8, startDelay: 2.2 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 3, interval: 2.5 },
        { routeIdx: 1, kind: 'fire_archer', count: 9, interval: 0.72, startDelay: 1.0 },
        { routeIdx: 0, kind: 'wolf', count: 11, interval: 0.52, startDelay: 2.4 },
      ],
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 8, interval: 0.8 },
        { routeIdx: 1, kind: 'ram', count: 2, interval: 2.6, startDelay: 1.4 },
        { routeIdx: 0, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 5.5 },
        { routeIdx: 1, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 8.0 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 13 — Twinbridge Citadel (3-Lane River Delta + First General Cesares!)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 13,
    name: 'Twinbridge Citadel',
    subtitle: '3-Lane River Delta • Cesares Vanguard',
    biomeId: 'river',
    bossKind: 'boss_cesares',
    startGold: 86,
    baseHp: 1060,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: '3-Lane Siege + General Cesares',
    stronghold: { x: 0, z: 15.0 },
    river: [
      { x: -16.5, z: -4.2 },
      { x: -6.0, z: -3.2 },
      { x: 6.0, z: -5.0 },
      { x: 16.5, z: -3.8 },
    ],
    riverWidth: 3.1,
    bridges: [
      { x: -9.6, z: -3.6, rotY: 0, length: 4.8, width: 2.8 },
      { x: 0, z: -4.1, rotY: 0, length: 4.8, width: 2.8 },
      { x: 9.6, z: -4.5, rotY: 0, length: 4.8, width: 2.8 },
    ],
    routes: [
      [
        { x: -9.6, z: -18.0 },
        { x: -9.6, z: 5.2 },
        { x: 0, z: 10.4 },
        { x: 0, z: 13.2 },
      ],
      [
        { x: 0, z: -18.0 },
        { x: 0, z: 13.2 },
      ],
      [
        { x: 9.6, z: -18.0 },
        { x: 9.6, z: 5.2 },
        { x: 0, z: 10.4 },
        { x: 0, z: 13.2 },
      ],
    ],
    terraces: [
      { x: 0, z: 15.2, width: 10.4, depth: 5.0, height: 0.4, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -4.8, z: -10.5 },
      { id: 't2', category: 'tower', x: 4.8, z: -10.5 },
      { id: 't3', category: 'tower', x: -4.8, z: 1.5 },
      { id: 't4', category: 'tower', x: 4.8, z: 1.5 },
      { id: 't5', category: 'tower', x: -5.4, z: 11.4 },
      { id: 't6', category: 'tower', x: 5.4, z: 11.4 },
      { id: 'b1', category: 'barracks', x: -13.2, z: 2.5, rallyOffset: { x: 3.6, z: 0 } },
      { id: 'b2', category: 'barracks', x: 13.2, z: 2.5, rallyOffset: { x: -3.6, z: 0 } },
      { id: 'm1', category: 'mine', x: -11.0, z: 15.2 },
      { id: 'a1', category: 'altar', x: 11.0, z: 15.2, altarKind: 'flame' },
    ],
    scenery: [
      { x: -13.6, z: -14.8, scale: 1.05, kind: 'pine' },
      { x: 13.6, z: -14.8, scale: 1.05, kind: 'pine' },
      { x: -13.6, z: 9.5, scale: 1.0, kind: 'pine' },
      { x: 13.6, z: 9.5, scale: 1.0, kind: 'pine' },
      { x: -4.8, z: -16.5, scale: 0.9, kind: 'banner' },
      { x: 4.8, z: -16.5, scale: 0.9, kind: 'banner' },
      { x: -4.8, z: -6.8, scale: 0.85, kind: 'brazier' },
      { x: 4.8, z: -6.8, scale: 0.85, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 10, interval: 0.75 },
        { routeIdx: 1, kind: 'shieldbearer', count: 6, interval: 0.95, startDelay: 0.8 },
        { routeIdx: 2, kind: 'cavalry', count: 6, interval: 0.9, startDelay: 1.5 },
      ],
      [
        { routeIdx: 0, kind: 'airborne', count: 8, interval: 0.78 },
        { routeIdx: 1, kind: 'catapult', count: 2, interval: 2.8, startDelay: 1.4 },
        { routeIdx: 2, kind: 'wyvern', count: 3, interval: 2.6, startDelay: 1.8 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 2, interval: 2.6 },
        { routeIdx: 1, kind: 'fire_archer', count: 8, interval: 0.75, startDelay: 1.0 },
        { routeIdx: 2, kind: 'ram', count: 2, interval: 2.6, startDelay: 1.6 },
      ],
      [
        { routeIdx: 0, kind: 'cavalry', count: 8, interval: 0.8 },
        { routeIdx: 2, kind: 'wyvern', count: 4, interval: 2.3, startDelay: 1.5 },
        { routeIdx: 1, kind: 'boss_cesares', count: 1, interval: 1, startDelay: 6.0 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 14 — Permafrost Spire (Spiral Ice Terrace + Wyvern Sky Armada)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 14,
    name: 'Permafrost Spire',
    subtitle: 'Glacier Spiral • Wyvern Sky Assault',
    biomeId: 'frost',
    bossKind: 'boss_alchemist',
    startGold: 90,
    baseHp: 1100,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Wyvern Armada, Rams & Dual Bosses',
    stronghold: { x: 0, z: 14.8 },
    routes: [
      [
        { x: -11.5, z: -17.5 },
        { x: 10.5, z: -15.5 },
        { x: 10.5, z: -3.5 },
        { x: -9.5, z: -1.5 },
        { x: -9.5, z: 8.5 },
        { x: 0, z: 11.2 },
        { x: 0, z: 13.0 },
      ],
      [
        { x: 11.5, z: -17.5 },
        { x: 10.5, z: -3.5 },
        { x: 9.5, z: 8.5 },
        { x: 0, z: 11.2 },
        { x: 0, z: 13.0 },
      ],
    ],
    terraces: [
      { x: 0, z: -9.0, width: 12.0, depth: 5.5, height: 0.65, shape: 'rect' },
      { x: 0, z: 4.0, width: 11.0, depth: 5.5, height: 0.55, shape: 'rect' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -3.8, z: -9.0, y: 0.65 },
      { id: 't2', category: 'tower', x: 3.8, z: -9.0, y: 0.65 },
      { id: 't3', category: 'tower', x: -3.6, z: 4.0, y: 0.55 },
      { id: 't4', category: 'tower', x: 3.6, z: 4.0, y: 0.55 },
      { id: 't5', category: 'tower', x: -6.8, z: 13.2 },
      { id: 't6', category: 'tower', x: 6.8, z: 13.2 },
      { id: 'b1', category: 'barracks', x: -13.2, z: -8.0, rallyOffset: { x: 3.5, z: 6.5 } },
      { id: 'b2', category: 'barracks', x: 13.4, z: 3.0, rallyOffset: { x: -3.5, z: 0 } },
      { id: 'm1', category: 'mine', x: -12.0, z: 15.2 },
      { id: 'a1', category: 'altar', x: 12.0, z: 15.2, altarKind: 'frost' },
    ],
    scenery: [
      { x: -14.0, z: -13.5, scale: 1.1, kind: 'crystal' },
      { x: 14.0, z: -12.0, scale: 1.1, kind: 'crystal' },
      { x: 0, z: -18.5, scale: 1.15, kind: 'pine' },
      { x: -13.8, z: 4.0, scale: 1.0, kind: 'pine' },
      { x: 13.8, z: 11.2, scale: 1.0, kind: 'pine' },
      { x: -13.6, z: 10.5, scale: 0.9, kind: 'crystal' },
      { x: 0, z: -9.0, scale: 0.95, kind: 'brazier' },
      { x: 0, z: 4.0, scale: 0.95, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'airborne', count: 10, interval: 0.72 },
        { routeIdx: 1, kind: 'wyvern', count: 3, interval: 2.6, startDelay: 1.5 },
      ],
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 9, interval: 0.78 },
        { routeIdx: 1, kind: 'fire_archer', count: 8, interval: 0.78, startDelay: 1.2 },
        { routeIdx: 0, kind: 'catapult', count: 2, interval: 2.8, startDelay: 2.0 },
      ],
      [
        { routeIdx: 0, kind: 'wyvern', count: 4, interval: 2.2 },
        { routeIdx: 1, kind: 'ram', count: 3, interval: 2.5, startDelay: 1.4 },
        { routeIdx: 0, kind: 'airborne', count: 10, interval: 0.68, startDelay: 2.2 },
      ],
      [
        { routeIdx: 0, kind: 'wyvern', count: 4, interval: 2.2 },
        { routeIdx: 1, kind: 'ram', count: 3, interval: 2.4, startDelay: 1.2 },
        { routeIdx: 0, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 5.0 },
        { routeIdx: 1, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 8.2 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 15 — Ashen Caldera (3-Way Volcanic Ring Siege — 5 Waves!)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 15,
    name: 'Ashen Caldera',
    subtitle: 'Volcanic Ring • 5-Wave Inferno',
    biomeId: 'volcanic',
    bossKind: 'boss_annihilator',
    startGold: 94,
    baseHp: 1160,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Heavy Catapults, Wyverns & Annihilator',
    stronghold: { x: 0, z: 15.0 },
    routes: [
      [
        { x: -13.6, z: -13.0 },
        { x: -9.5, z: -3.0 },
        { x: -9.5, z: 6.5 },
        { x: 0, z: 11.0 },
        { x: 0, z: 13.2 },
      ],
      [
        { x: 0, z: -18.2 },
        { x: 0, z: 13.2 },
      ],
      [
        { x: 13.6, z: -13.0 },
        { x: 9.5, z: -3.0 },
        { x: 9.5, z: 6.5 },
        { x: 0, z: 11.0 },
        { x: 0, z: 13.2 },
      ],
    ],
    terraces: [
      { x: -4.8, z: -1.5, width: 4.5, depth: 12.0, height: 0.6, shape: 'rect' },
      { x: 4.8, z: -1.5, width: 4.5, depth: 12.0, height: 0.6, shape: 'rect' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -4.8, z: -6.2, y: 0.6 },
      { id: 't2', category: 'tower', x: 4.8, z: -6.2, y: 0.6 },
      { id: 't3', category: 'tower', x: -4.8, z: 2.5, y: 0.6 },
      { id: 't4', category: 'tower', x: 4.8, z: 2.5, y: 0.6 },
      { id: 't5', category: 'tower', x: -6.0, z: 12.2 },
      { id: 't6', category: 'tower', x: 6.0, z: 12.2 },
      { id: 'b1', category: 'barracks', x: -13.4, z: 2.5, rallyOffset: { x: 3.8, z: 0 } },
      { id: 'b2', category: 'barracks', x: 13.4, z: 2.5, rallyOffset: { x: -3.8, z: 0 } },
      { id: 'm1', category: 'mine', x: -11.4, z: 15.2 },
      { id: 'a1', category: 'altar', x: 11.4, z: 15.2, altarKind: 'flame' },
      { id: 'a2', category: 'altar', x: -6.2, z: -14.2, altarKind: 'healing' },
    ],
    scenery: [
      { x: -11.2, z: -17.4, scale: 1.1, kind: 'rock' },
      { x: 11.2, z: -17.4, scale: 1.1, kind: 'rock' },
      { x: 6.2, z: -14.2, scale: 1.0, kind: 'dead_tree' },
      { x: -13.6, z: -4.8, scale: 1.0, kind: 'dead_tree' },
      { x: 13.6, z: -4.8, scale: 1.0, kind: 'dead_tree' },
      { x: -13.4, z: 9.8, scale: 0.95, kind: 'rock' },
      { x: 13.4, z: 9.8, scale: 0.95, kind: 'rock' },
      { x: -4.8, z: -1.8, scale: 0.95, kind: 'brazier' },
      { x: 4.8, z: -1.8, scale: 0.95, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'vanguard', count: 10, interval: 0.72 },
        { routeIdx: 1, kind: 'shieldbearer', count: 7, interval: 0.9, startDelay: 0.8 },
        { routeIdx: 2, kind: 'wolf', count: 10, interval: 0.56, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'fire_archer', count: 8, interval: 0.76 },
        { routeIdx: 1, kind: 'catapult', count: 3, interval: 2.5, startDelay: 1.2 },
        { routeIdx: 2, kind: 'airborne', count: 9, interval: 0.75, startDelay: 1.6 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 3, interval: 2.4 },
        { routeIdx: 1, kind: 'wyvern', count: 4, interval: 2.2, startDelay: 1.0 },
        { routeIdx: 2, kind: 'cavalry', count: 9, interval: 0.75, startDelay: 1.4 },
      ],
      [
        { routeIdx: 0, kind: 'catapult', count: 3, interval: 2.4 },
        { routeIdx: 2, kind: 'ram', count: 3, interval: 2.4, startDelay: 1.2 },
        { routeIdx: 1, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 4.5 },
      ],
      [
        { routeIdx: 0, kind: 'wyvern', count: 4, interval: 2.1 },
        { routeIdx: 2, kind: 'shieldbearer', count: 10, interval: 0.72, startDelay: 0.8 },
        { routeIdx: 1, kind: 'ram', count: 3, interval: 2.4, startDelay: 1.5 },
        { routeIdx: 1, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 5.5 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 16 — Obsidian Gate (First Obsidian Imperium Chapter!)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 16,
    name: 'Obsidian Gate',
    subtitle: 'Imperial Causeway • Twin Flank Guards',
    biomeId: 'imperium',
    bossKind: 'boss_cesares',
    startGold: 98,
    baseHp: 1220,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Imperial Siege + General Cesares',
    stronghold: { x: 0, z: 15.0 },
    routes: [
      [
        { x: -10.5, z: -18.0 },
        { x: -10.5, z: -7.5 },
        { x: -5.5, z: -3.5 },
        { x: -5.5, z: 7.5 },
        { x: 0, z: 11.2 },
        { x: 0, z: 13.2 },
      ],
      [
        { x: 10.5, z: -18.0 },
        { x: 10.5, z: -7.5 },
        { x: 5.5, z: -3.5 },
        { x: 5.5, z: 7.5 },
        { x: 0, z: 11.2 },
        { x: 0, z: 13.2 },
      ],
    ],
    terraces: [
      { x: 0, z: 1.5, width: 6.4, depth: 14.5, height: 0.65, shape: 'rect' },
      { x: 0, z: 15.2, width: 10.6, depth: 5.0, height: 0.5, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: 0, z: -11.5 },
      { id: 't2', category: 'tower', x: 0, z: -4.0, y: 0.65 },
      { id: 't3', category: 'tower', x: 0, z: 2.2, y: 0.65 },
      { id: 't4', category: 'tower', x: 0, z: 7.4, y: 0.65 },
      { id: 't5', category: 'tower', x: -10.8, z: 4.0 },
      { id: 't6', category: 'tower', x: 10.8, z: 4.0 },
      { id: 'b1', category: 'barracks', x: -5.2, z: -13.0, rallyOffset: { x: -5.0, z: 2.0 } },
      { id: 'b2', category: 'barracks', x: 5.2, z: -13.0, rallyOffset: { x: 5.0, z: 2.0 } },
      { id: 'm1', category: 'mine', x: -11.4, z: 13.2 },
      { id: 'a1', category: 'altar', x: 11.4, z: 13.2, altarKind: 'flame' },
      { id: 'a2', category: 'altar', x: -11.4, z: -1.5, altarKind: 'frost' },
    ],
    scenery: [
      { x: -14.0, z: -14.5, scale: 1.2, kind: 'ruin_pillar' },
      { x: 14.0, z: -14.5, scale: 1.2, kind: 'ruin_pillar' },
      { x: -14.0, z: -6.0, scale: 1.1, kind: 'ruin_pillar' },
      { x: 14.0, z: -6.0, scale: 1.1, kind: 'ruin_pillar' },
      { x: -13.6, z: 8.6, scale: 1.0, kind: 'pine' },
      { x: 13.6, z: 8.6, scale: 1.0, kind: 'pine' },
      { x: -4.2, z: -17.0, scale: 1.0, kind: 'banner' },
      { x: 4.2, z: -17.0, scale: 1.0, kind: 'banner' },
      { x: -4.6, z: 13.2, scale: 1.0, kind: 'brazier' },
      { x: 4.6, z: 13.2, scale: 1.0, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 9, interval: 0.78 },
        { routeIdx: 1, kind: 'fire_archer', count: 9, interval: 0.76, startDelay: 1.0 },
      ],
      [
        { routeIdx: 0, kind: 'wyvern', count: 4, interval: 2.2 },
        { routeIdx: 1, kind: 'cavalry', count: 9, interval: 0.75, startDelay: 1.0 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 3, interval: 2.4 },
        { routeIdx: 1, kind: 'catapult', count: 3, interval: 2.6, startDelay: 1.4 },
        { routeIdx: 0, kind: 'airborne', count: 10, interval: 0.68, startDelay: 2.0 },
      ],
      [
        { routeIdx: 0, kind: 'cavalry', count: 10, interval: 0.72 },
        { routeIdx: 1, kind: 'wyvern', count: 4, interval: 2.1, startDelay: 1.2 },
        { routeIdx: 0, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 5.0 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 3, interval: 2.3 },
        { routeIdx: 1, kind: 'catapult', count: 3, interval: 2.5, startDelay: 1.2 },
        { routeIdx: 0, kind: 'wyvern', count: 4, interval: 2.1, startDelay: 2.0 },
        { routeIdx: 1, kind: 'boss_cesares', count: 1, interval: 1, startDelay: 5.8 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 17 — Frostbite Bastion (Central Glacial Citadel — 3 Approaches!)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 17,
    name: 'Frostbite Bastion',
    subtitle: 'Central Glacier Citadel • 3-Way Siege',
    biomeId: 'frost',
    bossKind: 'boss_annihilator',
    startGold: 102,
    baseHp: 1260,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: '3-Way Frozen Siege + Dual Bosses',
    stronghold: { x: 0, z: 3.5 },
    governorSpawn: { x: 0, z: 0.0 },
    routes: [
      [
        { x: 0, z: -18.0 },
        { x: 0, z: -4.5 },
        { x: 0, z: 1.0 },
      ],
      [
        { x: -13.8, z: 12.5 },
        { x: -8.5, z: 11.0 },
        { x: -8.5, z: 3.5 },
        { x: -2.4, z: 3.5 },
      ],
      [
        { x: 13.8, z: 12.5 },
        { x: 8.5, z: 11.0 },
        { x: 8.5, z: 3.5 },
        { x: 2.4, z: 3.5 },
      ],
    ],
    terraces: [
      { x: 0, z: 3.5, width: 7.4, depth: 6.4, height: 0.55, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -5.2, z: -11.5 },
      { id: 't2', category: 'tower', x: 5.2, z: -11.5 },
      { id: 't3', category: 'tower', x: -5.2, z: -2.8 },
      { id: 't4', category: 'tower', x: 5.2, z: -2.8 },
      { id: 't5', category: 'tower', x: -4.6, z: 10.6 },
      { id: 't6', category: 'tower', x: 4.6, z: 10.6 },
      { id: 'b1', category: 'barracks', x: -12.6, z: 3.5, rallyOffset: { x: 4.0, z: 0 } },
      { id: 'b2', category: 'barracks', x: 12.6, z: 3.5, rallyOffset: { x: -4.0, z: 0 } },
      { id: 'm1', category: 'mine', x: -11.4, z: -13.0 },
      { id: 'a1', category: 'altar', x: 11.4, z: -13.0, altarKind: 'frost' },
      { id: 'a2', category: 'altar', x: 0, z: 14.8, altarKind: 'healing' },
    ],
    scenery: [
      { x: -13.8, z: -6.5, scale: 1.1, kind: 'pine' },
      { x: 13.8, z: -6.5, scale: 1.1, kind: 'pine' },
      { x: -9.0, z: -17.5, scale: 1.0, kind: 'crystal' },
      { x: 9.0, z: -17.5, scale: 1.0, kind: 'crystal' },
      { x: -11.5, z: 16.5, scale: 1.1, kind: 'pine' },
      { x: 11.5, z: 16.5, scale: 1.1, kind: 'pine' },
      { x: -5.8, z: 16.5, scale: 1.0, kind: 'crystal' },
      { x: 5.8, z: 16.5, scale: 1.0, kind: 'crystal' },
      { x: -3.2, z: 7.4, scale: 0.9, kind: 'brazier' },
      { x: 3.2, z: 7.4, scale: 0.9, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 9, interval: 0.78 },
        { routeIdx: 1, kind: 'wolf', count: 10, interval: 0.55, startDelay: 1.0 },
        { routeIdx: 2, kind: 'cavalry', count: 7, interval: 0.85, startDelay: 1.4 },
      ],
      [
        { routeIdx: 0, kind: 'catapult', count: 3, interval: 2.5 },
        { routeIdx: 1, kind: 'airborne', count: 10, interval: 0.7, startDelay: 1.0 },
        { routeIdx: 2, kind: 'wyvern', count: 4, interval: 2.2, startDelay: 1.8 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 3, interval: 2.4 },
        { routeIdx: 1, kind: 'fire_archer', count: 9, interval: 0.74, startDelay: 0.8 },
        { routeIdx: 2, kind: 'ram', count: 3, interval: 2.4, startDelay: 1.6 },
      ],
      [
        { routeIdx: 0, kind: 'wyvern', count: 5, interval: 2.0 },
        { routeIdx: 1, kind: 'shieldbearer', count: 10, interval: 0.72, startDelay: 1.0 },
        { routeIdx: 2, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 4.5 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 3, interval: 2.3 },
        { routeIdx: 1, kind: 'wyvern', count: 4, interval: 2.0, startDelay: 1.2 },
        { routeIdx: 2, kind: 'catapult', count: 3, interval: 2.4, startDelay: 1.5 },
        { routeIdx: 0, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 5.5 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 18 — Hellfire Chasm (Magma River + Twin Volcanic Bridges)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 18,
    name: 'Hellfire Chasm',
    subtitle: 'Magma River Bridges • Siege Inferno',
    biomeId: 'volcanic',
    bossKind: 'boss_cesares',
    startGold: 106,
    baseHp: 1320,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Catapult Barrage, Wyverns & Cesares',
    stronghold: { x: 0, z: 15.2 },
    river: [
      { x: -16.5, z: -1.5 },
      { x: -6.0, z: 0.4 },
      { x: 6.0, z: -2.2 },
      { x: 16.5, z: -0.4 },
    ],
    riverWidth: 3.4,
    bridges: [
      { x: -8.2, z: -0.2, rotY: 0, length: 5.0, width: 3.0 },
      { x: 8.2, z: -1.8, rotY: 0, length: 5.0, width: 3.0 },
    ],
    routes: [
      [
        { x: -8.2, z: -18.2 },
        { x: -8.2, z: 6.8 },
        { x: 0, z: 11.2 },
        { x: 0, z: 13.4 },
      ],
      [
        { x: 8.2, z: -18.2 },
        { x: 8.2, z: 6.8 },
        { x: 0, z: 11.2 },
        { x: 0, z: 13.4 },
      ],
    ],
    terraces: [
      { x: 0, z: -9.5, width: 8.4, depth: 9.0, height: 0.65, shape: 'hex' },
      { x: 0, z: 5.5, width: 8.4, depth: 6.8, height: 0.55, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -2.2, z: -11.4, y: 0.65 },
      { id: 't2', category: 'tower', x: 2.2, z: -11.4, y: 0.65 },
      { id: 't3', category: 'tower', x: 0, z: -6.5, y: 0.65 },
      { id: 't4', category: 'tower', x: -2.4, z: 5.5, y: 0.55 },
      { id: 't5', category: 'tower', x: 2.4, z: 5.5, y: 0.55 },
      { id: 't6', category: 'tower', x: -12.6, z: 6.2 },
      { id: 't7', category: 'tower', x: 12.6, z: 6.2 },
      { id: 'b1', category: 'barracks', x: -12.8, z: -9.5, rallyOffset: { x: 4.4, z: 0 } },
      { id: 'b2', category: 'barracks', x: 12.8, z: -9.5, rallyOffset: { x: -4.4, z: 0 } },
      { id: 'm1', category: 'mine', x: -10.8, z: 14.8 },
      { id: 'a1', category: 'altar', x: 10.8, z: 14.8, altarKind: 'flame' },
    ],
    scenery: [
      { x: -13.6, z: -16.0, scale: 1.15, kind: 'rock' },
      { x: 13.6, z: -16.0, scale: 1.15, kind: 'rock' },
      { x: -13.6, z: 12.0, scale: 1.0, kind: 'dead_tree' },
      { x: 13.6, z: 12.0, scale: 1.0, kind: 'dead_tree' },
      { x: -3.2, z: -16.8, scale: 1.0, kind: 'brazier' },
      { x: 3.2, z: -16.8, scale: 1.0, kind: 'brazier' },
      { x: -4.8, z: 13.2, scale: 1.0, kind: 'brazier' },
      { x: 4.8, z: 13.2, scale: 1.0, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 10, interval: 0.72 },
        { routeIdx: 1, kind: 'fire_archer', count: 10, interval: 0.72, startDelay: 0.8 },
      ],
      [
        { routeIdx: 0, kind: 'catapult', count: 3, interval: 2.3 },
        { routeIdx: 1, kind: 'wyvern', count: 5, interval: 2.0, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 4, interval: 2.2 },
        { routeIdx: 1, kind: 'cavalry', count: 11, interval: 0.68, startDelay: 1.0 },
        { routeIdx: 0, kind: 'airborne', count: 11, interval: 0.64, startDelay: 1.8 },
      ],
      [
        { routeIdx: 0, kind: 'wyvern', count: 5, interval: 1.9 },
        { routeIdx: 1, kind: 'catapult', count: 3, interval: 2.3, startDelay: 1.2 },
        { routeIdx: 0, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 4.5 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 4, interval: 2.1 },
        { routeIdx: 1, kind: 'wyvern', count: 5, interval: 1.9, startDelay: 1.2 },
        { routeIdx: 0, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 4.2 },
        { routeIdx: 1, kind: 'boss_cesares', count: 1, interval: 1, startDelay: 7.0 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 19 — Imperial Bastion (3-Road Royal Courtyard + Twin Boss Gauntlet)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 19,
    name: 'Imperial Bastion',
    subtitle: 'Outer Citadel • Royal Guard Assault',
    biomeId: 'imperium',
    bossKind: 'boss_cesares',
    startGold: 112,
    baseHp: 1400,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'Full Imperium Army + Twin Bosses',
    stronghold: { x: 0, z: 15.2 },
    routes: [
      [
        { x: -12.0, z: -17.5 },
        { x: -12.0, z: -4.0 },
        { x: -6.5, z: 2.0 },
        { x: -6.5, z: 9.0 },
        { x: 0, z: 12.2 },
        { x: 0, z: 13.4 },
      ],
      [
        { x: 0, z: -18.2 },
        { x: 0, z: 13.4 },
      ],
      [
        { x: 12.0, z: -17.5 },
        { x: 12.0, z: -4.0 },
        { x: 6.5, z: 2.0 },
        { x: 6.5, z: 9.0 },
        { x: 0, z: 12.2 },
        { x: 0, z: 13.4 },
      ],
    ],
    terraces: [
      { x: -6.0, z: -9.0, width: 5.2, depth: 9.5, height: 0.6, shape: 'rect' },
      { x: 6.0, z: -9.0, width: 5.2, depth: 9.5, height: 0.6, shape: 'rect' },
      { x: 0, z: 15.4, width: 10.6, depth: 5.0, height: 0.55, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -6.0, z: -11.6, y: 0.6 },
      { id: 't2', category: 'tower', x: 6.0, z: -11.6, y: 0.6 },
      { id: 't3', category: 'tower', x: -6.0, z: -6.2, y: 0.6 },
      { id: 't4', category: 'tower', x: 6.0, z: -6.2, y: 0.6 },
      { id: 't5', category: 'tower', x: -3.2, z: 5.5 },
      { id: 't6', category: 'tower', x: 3.2, z: 5.5 },
      { id: 'b1', category: 'barracks', x: -11.8, z: 5.8, rallyOffset: { x: 5.2, z: 0 } },
      { id: 'b2', category: 'barracks', x: 11.8, z: 5.8, rallyOffset: { x: -5.2, z: 0 } },
      { id: 'm1', category: 'mine', x: -11.4, z: 14.6 },
      { id: 'a1', category: 'altar', x: 11.4, z: 14.6, altarKind: 'flame' },
      { id: 'a2', category: 'altar', x: -11.8, z: 10.8, altarKind: 'frost' },
    ],
    scenery: [
      { x: -6.0, z: -16.8, scale: 1.2, kind: 'ruin_pillar' },
      { x: 6.0, z: -16.8, scale: 1.2, kind: 'ruin_pillar' },
      { x: -14.2, z: -10.5, scale: 1.15, kind: 'ruin_pillar' },
      { x: 14.2, z: -10.5, scale: 1.15, kind: 'ruin_pillar' },
      { x: -14.0, z: 1.5, scale: 1.0, kind: 'pine' },
      { x: 14.0, z: 1.5, scale: 1.0, kind: 'pine' },
      { x: 12.2, z: 10.8, scale: 1.0, kind: 'brazier' },
      { x: -4.8, z: 13.4, scale: 1.0, kind: 'brazier' },
      { x: 4.8, z: 13.4, scale: 1.0, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 10, interval: 0.72 },
        { routeIdx: 1, kind: 'cavalry', count: 9, interval: 0.75, startDelay: 0.8 },
        { routeIdx: 2, kind: 'fire_archer', count: 10, interval: 0.72, startDelay: 1.2 },
      ],
      [
        { routeIdx: 0, kind: 'wyvern', count: 4, interval: 2.0 },
        { routeIdx: 1, kind: 'catapult', count: 3, interval: 2.3, startDelay: 1.0 },
        { routeIdx: 2, kind: 'airborne', count: 12, interval: 0.62, startDelay: 1.4 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 4, interval: 2.1 },
        { routeIdx: 1, kind: 'shieldbearer', count: 11, interval: 0.68, startDelay: 0.8 },
        { routeIdx: 2, kind: 'ram', count: 4, interval: 2.1, startDelay: 1.4 },
      ],
      [
        { routeIdx: 0, kind: 'wyvern', count: 5, interval: 1.85 },
        { routeIdx: 2, kind: 'catapult', count: 3, interval: 2.2, startDelay: 1.0 },
        { routeIdx: 1, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 4.5 },
        { routeIdx: 0, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 7.0 },
      ],
      [
        { routeIdx: 0, kind: 'cavalry', count: 12, interval: 0.65 },
        { routeIdx: 2, kind: 'wyvern', count: 6, interval: 1.8, startDelay: 1.0 },
        { routeIdx: 1, kind: 'ram', count: 4, interval: 2.1, startDelay: 1.4 },
        { routeIdx: 1, kind: 'boss_cesares', count: 1, interval: 1, startDelay: 5.5 },
      ],
    ],
  }),

  // --------------------------------------------------------------------------
  // CHAPTER 20 — Crownfall Imperium Eternal (GRAND FINALE! 4-Approach Royal Moat)
  // --------------------------------------------------------------------------
  makeChapter({
    id: 20,
    name: 'Crownfall Imperium Eternal',
    subtitle: 'Grand Finale • Defeat General Cesares!',
    biomeId: 'imperium',
    bossKind: 'boss_cesares',
    startGold: 124,
    baseHp: 1550,
    hasAirborne: true,
    hasSiege: true,
    threatSummary: 'ALL THREATS • IMPERIUM FINALE',
    stronghold: { x: 0, z: 15.2 },
    river: [
      { x: -16.5, z: -7.5 },
      { x: -6.0, z: -6.4 },
      { x: 6.0, z: -8.0 },
      { x: 16.5, z: -6.8 },
    ],
    riverWidth: 3.2,
    bridges: [
      { x: -9.6, z: -6.8, rotY: 0, length: 4.8, width: 2.8 },
      { x: 0, z: -7.2, rotY: 0, length: 4.8, width: 3.0 },
      { x: 9.6, z: -7.5, rotY: 0, length: 4.8, width: 2.8 },
    ],
    routes: [
      [
        { x: -9.6, z: -18.2 },
        { x: -9.6, z: 3.0 },
        { x: 0, z: 9.0 },
        { x: 0, z: 13.4 },
      ],
      [
        { x: 0, z: -18.2 },
        { x: 0, z: 13.4 },
      ],
      [
        { x: 9.6, z: -18.2 },
        { x: 9.6, z: 3.0 },
        { x: 0, z: 9.0 },
        { x: 0, z: 13.4 },
      ],
      [
        { x: -14.0, z: 3.0 },
        { x: -9.6, z: 3.0 },
        { x: 0, z: 9.0 },
        { x: 0, z: 13.4 },
      ],
    ],
    terraces: [
      { x: -4.8, z: -1.5, width: 4.4, depth: 6.2, height: 0.65, shape: 'hex' },
      { x: 4.8, z: -1.5, width: 4.4, depth: 6.2, height: 0.65, shape: 'hex' },
      { x: 0, z: 15.4, width: 11.2, depth: 5.2, height: 0.6, shape: 'hex' },
    ],
    plots: [
      { id: 't1', category: 'tower', x: -4.8, z: -12.6 },
      { id: 't2', category: 'tower', x: 4.8, z: -12.6 },
      { id: 't3', category: 'tower', x: -4.8, z: -1.5, y: 0.65 },
      { id: 't4', category: 'tower', x: 4.8, z: -1.5, y: 0.65 },
      { id: 't5', category: 'tower', x: -6.2, z: 10.6 },
      { id: 't6', category: 'tower', x: 6.2, z: 10.6 },
      { id: 'b1', category: 'barracks', x: -13.2, z: -1.8, rallyOffset: { x: 3.6, z: 4.5 } },
      { id: 'b2', category: 'barracks', x: 13.2, z: 1.5, rallyOffset: { x: -3.6, z: 1.5 } },
      { id: 'm1', category: 'mine', x: -11.4, z: 14.8 },
      { id: 'a1', category: 'altar', x: 11.4, z: 14.8, altarKind: 'flame' },
      { id: 'a2', category: 'altar', x: 12.6, z: 9.2, altarKind: 'frost' },
      { id: 'a3', category: 'altar', x: -12.6, z: 9.2, altarKind: 'healing' },
    ],
    scenery: [
      { x: -13.8, z: -15.5, scale: 1.25, kind: 'ruin_pillar' },
      { x: 13.8, z: -15.5, scale: 1.25, kind: 'ruin_pillar' },
      { x: -4.8, z: -17.2, scale: 1.1, kind: 'banner' },
      { x: 4.8, z: -17.2, scale: 1.1, kind: 'banner' },
      { x: -13.8, z: -10.8, scale: 1.0, kind: 'pine' },
      { x: 13.8, z: -10.8, scale: 1.0, kind: 'pine' },
      { x: 13.8, z: -3.0, scale: 1.1, kind: 'ruin_pillar' },
      { x: -4.8, z: 3.2, scale: 0.95, kind: 'brazier' },
      { x: 4.8, z: 3.2, scale: 0.95, kind: 'brazier' },
      { x: -4.8, z: 13.6, scale: 1.05, kind: 'brazier' },
      { x: 4.8, z: 13.6, scale: 1.05, kind: 'brazier' },
    ],
    waves: [
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 11, interval: 0.68 },
        { routeIdx: 1, kind: 'cavalry', count: 10, interval: 0.72, startDelay: 0.8 },
        { routeIdx: 2, kind: 'fire_archer', count: 10, interval: 0.7, startDelay: 1.2 },
        { routeIdx: 3, kind: 'wolf', count: 10, interval: 0.52, startDelay: 2.0 },
      ],
      [
        { routeIdx: 0, kind: 'airborne', count: 12, interval: 0.62 },
        { routeIdx: 1, kind: 'catapult', count: 3, interval: 2.2, startDelay: 1.0 },
        { routeIdx: 2, kind: 'wyvern', count: 5, interval: 1.9, startDelay: 1.4 },
        { routeIdx: 3, kind: 'ram', count: 2, interval: 2.4, startDelay: 2.2 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 4, interval: 2.0 },
        { routeIdx: 1, kind: 'wyvern', count: 5, interval: 1.85, startDelay: 1.0 },
        { routeIdx: 2, kind: 'catapult', count: 3, interval: 2.2, startDelay: 1.2 },
        { routeIdx: 1, kind: 'boss_alchemist', count: 1, interval: 1, startDelay: 4.2 },
      ],
      [
        { routeIdx: 0, kind: 'shieldbearer', count: 12, interval: 0.62 },
        { routeIdx: 2, kind: 'cavalry', count: 12, interval: 0.65, startDelay: 0.8 },
        { routeIdx: 3, kind: 'fire_archer', count: 10, interval: 0.68, startDelay: 1.5 },
        { routeIdx: 1, kind: 'boss_annihilator', count: 1, interval: 1, startDelay: 4.8 },
      ],
      [
        { routeIdx: 0, kind: 'ram', count: 4, interval: 2.0 },
        { routeIdx: 2, kind: 'catapult', count: 3, interval: 2.2, startDelay: 1.0 },
        { routeIdx: 3, kind: 'wyvern', count: 6, interval: 1.75, startDelay: 1.2 },
        { routeIdx: 0, kind: 'boss_captain', count: 1, interval: 1, startDelay: 3.5 },
        { routeIdx: 1, kind: 'boss_cesares', count: 1, interval: 1, startDelay: 6.2 },
      ],
    ],
  }),
];

export function getChapterById(chapterId: number): Chapter3DDef {
  const clamped = Math.max(1, Math.min(CHAPTERS.length, Math.round(chapterId)));
  return CHAPTERS[clamped - 1] ?? CHAPTERS[0];
}

export function getBiomeForChapter(chapter: Chapter3DDef): Biome3DDef {
  return BIOMES[chapter.biomeId];
}

// ============================================================================
// 8. Endless Siege Infinite Wave Generator & Scaling
// ============================================================================

const ENDLESS_BOSS_CYCLE: BossRebelKind[] = [
  'boss_captain',
  'boss_alchemist',
  'boss_annihilator',
  'boss_cesares',
];

const ENDLESS_GROUND_POOL: NormalRebelKind[] = [
  'vanguard',
  'wolf',
  'shieldbearer',
  'cavalry',
  'spear',
  'fire_archer',
];

/**
 * Computes smooth endless stat multipliers for waveNumber (1..infinity).
 * HP & DMG scale steadily so late waves stay thrilling without instant-kill spikes.
 */
export function getEndlessStatScale(waveNumber: number): {
  hpMult: number;
  dmgMult: number;
  goldMult: number;
} {
  const w = Math.max(1, Math.floor(waveNumber));
  return {
    hpMult: Number((1 + (w - 1) * 0.16 + Math.pow(Math.max(0, w - 5), 1.32) * 0.05).toFixed(3)),
    dmgMult: Number((1 + (w - 1) * 0.09).toFixed(3)),
    goldMult: Number((1 + Math.min(1.5, (w - 1) * 0.06)).toFixed(3)),
  };
}

/**
 * Generates an escalating, mixed-squad Endless Siege wave tailored to the
 * chapter's available routes. Scales infinitely with themed surges & bosses.
 */
export function generateEndlessWave(
  waveNumber: number,
  chapter: Chapter3DDef
): WaveGroup3D[] {
  const w = Math.max(1, Math.floor(waveNumber));
  const routeCount = Math.max(1, chapter.routes.length);
  const routeAt = (offset: number): number => (w + offset) % routeCount;

  const groups: WaveGroup3D[] = [];
  const baseInterval = Math.max(0.32, 0.96 - w * 0.025);

  // 1. Primary vanguard / frontline squad
  const primaryKind: NormalRebelKind =
    w === 1
      ? 'vanguard'
      : w % 4 === 0
      ? 'shieldbearer'
      : ENDLESS_GROUND_POOL[(w * 2) % ENDLESS_GROUND_POOL.length];
  const primaryCount = Math.min(28, 7 + Math.floor(w * 1.45));
  groups.push({
    routeIdx: routeAt(0),
    kind: primaryKind,
    count: primaryCount,
    interval: Number(baseInterval.toFixed(2)),
  });

  // 2. Flanking skirmish / rush squad
  const flankKind: NormalRebelKind =
    w <= 2
      ? 'wolf'
      : w % 3 === 0
      ? 'fire_archer'
      : w % 2 === 0
      ? 'cavalry'
      : 'spear';
  const flankCount = Math.min(24, 5 + Math.floor(w * 1.2));
  groups.push({
    routeIdx: routeAt(1),
    kind: flankKind,
    count: flankCount,
    interval: Number(Math.max(0.34, baseInterval * 1.05).toFixed(2)),
    startDelay: 1.0,
  });

  // 3. Airborne pressure starting Wave 3+ (Wyverns join Wave 6+)
  if (w >= 3) {
    const isSkySurge = w % 5 === 0 && w % 10 !== 0;
    const batCount = Math.min(22, (isSkySurge ? 8 : 4) + Math.floor(w * 0.85));
    groups.push({
      routeIdx: routeAt(2),
      kind: 'airborne',
      count: batCount,
      interval: Number(Math.max(0.38, baseInterval * 1.1).toFixed(2)),
      startDelay: 1.6,
    });

    if (w >= 6) {
      const wyvernCount = Math.min(12, (isSkySurge ? 3 : 1) + Math.floor((w - 4) / 3));
      groups.push({
        routeIdx: routeAt(0),
        kind: 'wyvern',
        count: wyvernCount,
        interval: Number(Math.max(1.2, 2.6 - w * 0.05).toFixed(2)),
        startDelay: 2.6,
      });
    }
  }

  // 4. Heavy Siege Engines starting Wave 4+ (Rams & Catapults)
  if (w >= 4) {
    const isSiegeSurge = w % 10 === 0;
    const ramCount = Math.min(10, (isSiegeSurge ? 3 : 1) + Math.floor((w - 2) / 3));
    groups.push({
      routeIdx: routeAt(1),
      kind: 'ram',
      count: ramCount,
      interval: Number(Math.max(1.35, 2.7 - w * 0.04).toFixed(2)),
      startDelay: 2.0,
    });

    if (w >= 5) {
      const catCount = Math.min(8, (isSiegeSurge ? 2 : 1) + Math.floor((w - 4) / 4));
      groups.push({
        routeIdx: routeAt(2),
        kind: 'catapult',
        count: catCount,
        interval: Number(Math.max(1.5, 3.0 - w * 0.04).toFixed(2)),
        startDelay: 2.8,
      });
    }
  }

  // 5. Boss Encounters every 3rd wave (and twin bosses from Wave 12+)
  if (w % 3 === 0) {
    const bossIndex = Math.floor(w / 3 - 1) % ENDLESS_BOSS_CYCLE.length;
    const primaryBoss = ENDLESS_BOSS_CYCLE[bossIndex];
    groups.push({
      routeIdx: routeAt(0),
      kind: primaryBoss,
      count: 1,
      interval: 1.0,
      startDelay: 4.8,
    });

    if (w >= 12) {
      const lieutenantBoss = ENDLESS_BOSS_CYCLE[(bossIndex + 2) % ENDLESS_BOSS_CYCLE.length];
      groups.push({
        routeIdx: routeAt(1),
        kind: lieutenantBoss,
        count: 1,
        interval: 1.0,
        startDelay: 7.4,
      });
    }
  }

  return groups;
}
