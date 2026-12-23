import { GameId } from './types';

export interface UnitSkinPalette {
  id: string;
  name: string;
  tagline: string;
  body: string;
  dark: string;
  accent: string;
  cape: string;
  glow: string;
  helmetTrim: string;
  priceCoins?: number;
  priceGems?: number;
  requiresVip?: boolean;
  requiresWhale?: boolean;
  badge?: string;
}

export interface TrailSkinPalette {
  id: string;
  name: string;
  tagline: string;
  colors: string[];
  primary: string;
  priceCoins?: number;
  priceGems?: number;
  requiresVip?: boolean;
  badge?: string;
}

export interface CabinetThemeDef {
  id: string;
  name: string;
  tagline: string;
  previewFrom: string;
  previewTo: string;
  priceCoins?: number;
  priceGems?: number;
  requiresVip?: boolean;
  badge?: string;
}

export interface GameUpgradeDef {
  id: string;
  gameId: GameId;
  name: string;
  icon: string;
  description: string;
  maxLevel: number;
  costsCoins?: number[];
  costsGems?: number[];
  requiresVip?: boolean;
}

export interface ConsumableDef {
  id: string;
  gameId: GameId;
  name: string;
  icon: string;
  description: string;
  packSize: number;
  priceCoins?: number;
  priceGems?: number;
}

export interface GemPackDef {
  id: string;
  name: string;
  tagline: string;
  icon: string;
  fakePrice: string;
  gems: number;
  bonusCoins: number;
  grantsVip?: boolean;
  grantsWhale?: boolean;
  bonusNukes?: number;
  ribbon?: string;
  accentFrom: string;
  accentTo: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
  rewardCoins: number;
  rewardGems: number;
}

export const UNIT_SKINS: UnitSkinPalette[] = [
  {
    id: 'classic-royal',
    name: 'Classic Royal',
    tagline: 'Cobalt armor & sky-blue crests',
    body: '#38BDF8',
    dark: '#0369A1',
    accent: '#FACC15',
    cape: '#2563EB',
    glow: '#7DD3FC',
    helmetTrim: '#E2E8F0',
    priceCoins: 0,
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    tagline: 'Synthwave cyan & hyper-magenta',
    body: '#22D3EE',
    dark: '#7E22CE',
    accent: '#F472B6',
    cape: '#EC4899',
    glow: '#67E8F9',
    helmetTrim: '#F0ABFC',
    priceCoins: 350,
    badge: 'POPULAR',
  },
  {
    id: 'shadow-ninja',
    name: 'Shadow Ninja',
    tagline: 'Midnight obsidian & crimson scarf',
    body: '#334155',
    dark: '#0F172A',
    accent: '#F43F5E',
    cape: '#BE123C',
    glow: '#FB7185',
    helmetTrim: '#94A3B8',
    priceCoins: 750,
  },
  {
    id: 'golden-emperor',
    name: 'Golden Emperor',
    tagline: 'Solid 24K gold & royal velvet',
    body: '#FACC15',
    dark: '#B45309',
    accent: '#FEF08A',
    cape: '#7E22CE',
    glow: '#FDE047',
    helmetTrim: '#FFFBEB',
    priceCoins: 1500,
    badge: 'EPIC',
  },
  {
    id: 'sakura-bloom',
    name: 'Sakura Samurai',
    tagline: 'Cherry blossom pink & pearl jade',
    body: '#F472B6',
    dark: '#BE185D',
    accent: '#FDF2F8',
    cape: '#FB7185',
    glow: '#FBCFE8',
    helmetTrim: '#FDE68A',
    priceGems: 90,
    badge: 'GEMS',
  },
  {
    id: 'plasma-mecha',
    name: 'Plasma Mecha',
    tagline: 'Holographic bio-lime exo-armor',
    body: '#4ADE80',
    dark: '#065F46',
    accent: '#A3E635',
    cape: '#0EA5E9',
    glow: '#86EFAC',
    helmetTrim: '#FDE047',
    priceGems: 140,
    requiresVip: true,
    badge: 'VIP PAYWALL',
  },
  {
    id: 'infernal-overlord',
    name: 'Infernal Overlord',
    tagline: 'Volcanic magma & dragon crown',
    body: '#FB923C',
    dark: '#7F1D1D',
    accent: '#FDE047',
    cape: '#DC2626',
    glow: '#FDBA74',
    helmetTrim: '#F59E0B',
    requiresWhale: true,
    badge: 'WHALE EXCLUSIVE',
  },
];

export const TRAIL_SKINS: TrailSkinPalette[] = [
  {
    id: 'standard-sparks',
    name: 'Arcade Sparks',
    tagline: 'Crisp sky-blue & gold flashes',
    colors: ['#38BDF8', '#FACC15', '#FFFFFF'],
    primary: '#38BDF8',
    priceCoins: 0,
  },
  {
    id: 'rainbow-party',
    name: 'Rainbow Pop',
    tagline: 'Hyper-saturated prismatic bursts',
    colors: ['#F43F5E', '#FB923C', '#FACC15', '#4ADE80', '#38BDF8', '#C084FC'],
    primary: '#F472B6',
    priceCoins: 450,
  },
  {
    id: 'plasma-void',
    name: 'Void Plasma',
    tagline: 'Crackling violet & electric cyan',
    colors: ['#A855F7', '#EC4899', '#22D3EE', '#E9D5FF'],
    primary: '#A855F7',
    priceCoins: 850,
  },
  {
    id: 'gold-dust-vip',
    name: '24K Gold Dust',
    tagline: 'Glittering luxury billionaire trails',
    colors: ['#FEF08A', '#FACC15', '#F59E0B', '#FFFFFF'],
    primary: '#FACC15',
    priceGems: 80,
    requiresVip: true,
    badge: 'VIP PAYWALL',
  },
];

export const CABINET_THEMES: CabinetThemeDef[] = [
  {
    id: 'theme-midnight',
    name: 'Midnight Arcade',
    tagline: 'Deep navy neon studio frame',
    previewFrom: '#1B2852',
    previewTo: '#090F20',
    priceCoins: 0,
  },
  {
    id: 'theme-cyber',
    name: 'Cyberpunk Tokyo',
    tagline: 'Hot magenta & electric cyan cabinet',
    previewFrom: '#701A75',
    previewTo: '#083344',
    priceCoins: 550,
  },
  {
    id: 'theme-jungle',
    name: 'BTD Meadow',
    tagline: 'Lush emerald & sunlit wood cabinet',
    previewFrom: '#166534',
    previewTo: '#052E16',
    priceCoins: 650,
  },
  {
    id: 'theme-royal-gold',
    name: 'Royal Whale Gold',
    tagline: '24K gilded billionaire VIP cabinet',
    previewFrom: '#B45309',
    previewTo: '#451A03',
    priceGems: 100,
    requiresVip: true,
    badge: 'VIP PAYWALL',
  },
];

export const GAME_UPGRADES: GameUpgradeDef[] = [
  // Siege Defense
  {
    id: 'td-start-gold',
    gameId: 'tower-defense',
    name: 'Royal Treasury',
    icon: '💰',
    description: '+$60 starting gold per level in Siege Defense',
    maxLevel: 3,
    costsCoins: [300, 700, 1400],
  },
  {
    id: 'td-max-lives',
    gameId: 'tower-defense',
    name: 'Reinforced Citadel',
    icon: '🏰',
    description: '+5 extra Citadel lives per level',
    maxLevel: 2,
    costsCoins: [450, 1000],
  },
  {
    id: 'td-skill-cd',
    gameId: 'tower-defense',
    name: 'Arcane Overclock',
    icon: '☄️',
    description: '-25% Meteor & Blizzard cooldowns',
    maxLevel: 1,
    costsGems: [75],
  },
  {
    id: 'td-gold-towers',
    gameId: 'tower-defense',
    name: 'Sun Temple Gold Skin',
    icon: '👑',
    description: 'Gilded golden BTD-style temple turrets + +10% tower range',
    maxLevel: 1,
    costsGems: [120],
    requiresVip: true,
  },
  // Bridge Blitz
  {
    id: 'bb-start-squad',
    gameId: 'bridge-blitz',
    name: 'Squad Recruiter',
    icon: '🪖',
    description: '+3 starting soldiers per level',
    maxLevel: 3,
    costsCoins: [250, 600, 1200],
  },
  {
    id: 'bb-fire-rate',
    gameId: 'bridge-blitz',
    name: 'Rapid Trigger',
    icon: '🔫',
    description: '+15% squad fire rate per level',
    maxLevel: 2,
    costsCoins: [500, 1100],
  },
  // Mob Cannon
  {
    id: 'mc-giant-charge',
    gameId: 'mob-cannon',
    name: 'Giant Capacitor',
    icon: '⚡',
    description: '+35% faster Giant Champion charge',
    maxLevel: 2,
    costsCoins: [350, 800],
  },
  {
    id: 'mc-twin-barrel',
    gameId: 'mob-cannon',
    name: 'Twin-Barrel Cannon',
    icon: '🚀',
    description: 'Fires twin parallel blue mob streams + +1 Heart!',
    maxLevel: 1,
    costsGems: [85],
  },
  // Tower Math
  {
    id: 'tm-start-power',
    gameId: 'tower-math',
    name: 'Blessed Blade',
    icon: '⚔️',
    description: '+2 starting Hero Power per level (makes tight bosses easier)',
    maxLevel: 2,
    costsCoins: [400, 950],
  },
  // Pull the Pin
  {
    id: 'pp-magnet-boots',
    gameId: 'pull-the-pin',
    name: 'Magnet Boots',
    icon: '🧲',
    description: 'Hero moves 35% faster with wider gold magnet pickup',
    maxLevel: 1,
    costsCoins: [450],
  },
];

export const CONSUMABLES: ConsumableDef[] = [
  {
    id: 'td-nuke',
    gameId: 'tower-defense',
    name: 'Tactical Nuke Crate',
    icon: '☢️',
    description: 'Use in Siege Defense to obliterate all mobs & deal 40% Boss HP!',
    packSize: 3,
    priceCoins: 300,
  },
  {
    id: 'bb-fever-cell',
    gameId: 'bridge-blitz',
    name: 'Instant Overdrive Cell',
    icon: '🔥',
    description: 'Trigger instant 100% FEVER Overdrive anytime in Bridge Blitz!',
    packSize: 3,
    priceCoins: 220,
  },
  {
    id: 'tm-hint-crystal',
    gameId: 'tower-math',
    name: 'Oracle Hint Crystals',
    icon: '🔮',
    description: 'Grants an optimal solver hint even on Hard & Insane!',
    packSize: 5,
    priceCoins: 200,
  },
  {
    id: 'pp-fire-cloak',
    gameId: 'pull-the-pin',
    name: 'Fireproof Cloak',
    icon: '🛡️',
    description: 'Auto-blocks 1 fatal lava hit on your Hero with a shield burst!',
    packSize: 3,
    priceCoins: 240,
  },
];

export const GEM_PACKS: GemPackDef[] = [
  {
    id: 'pack-vip',
    name: 'ROYAL VIP PASS',
    tagline: 'Unlocks VIP Paywall skins, +25% Coins forever & Gold Crown!',
    icon: '👑',
    fakePrice: '$4.99/mo*',
    gems: 200,
    bonusCoins: 500,
    grantsVip: true,
    ribbon: 'UNLOCKS VIP PAYWALL',
    accentFrom: '#D97706',
    accentTo: '#F59E0B',
  },
  {
    id: 'pack-starter',
    name: 'Pouch of Gems',
    tagline: 'Quick boost for premium skins & perks',
    icon: '💎',
    fakePrice: '$0.99*',
    gems: 150,
    bonusCoins: 250,
    ribbon: 'POPULAR',
    accentFrom: '#0284C7',
    accentTo: '#38BDF8',
  },
  {
    id: 'pack-dragon',
    name: "Dragon's Gem Chest",
    tagline: 'Massive gem haul + coin bonus',
    icon: '🐉',
    fakePrice: '$4.99*',
    gems: 550,
    bonusCoins: 1200,
    ribbon: '400% VALUE!',
    accentFrom: '#7C3AED',
    accentTo: '#EC4899',
  },
  {
    id: 'pack-whale',
    name: 'ULTIMATE WHALE BUNDLE',
    tagline: 'Infernal Overlord skin + VIP + 5 Nukes + 2,500 Gems + 5,000 Coins!',
    icon: '🐋',
    fakePrice: '$99.99*',
    gems: 2500,
    bonusCoins: 5000,
    grantsVip: true,
    grantsWhale: true,
    bonusNukes: 5,
    ribbon: '800% BEST VALUE!!',
    accentFrom: '#DC2626',
    accentTo: '#F59E0B',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach-first-win',
    title: 'First Victory',
    desc: 'Win any stage in any arcade game',
    icon: '🏆',
    rewardCoins: 150,
    rewardGems: 25,
  },
  {
    id: 'ach-five-wins',
    title: 'Arcade Regular',
    desc: 'Clear 5 different stages across the arcade',
    icon: '⭐',
    rewardCoins: 350,
    rewardGems: 45,
  },
  {
    id: 'ach-td-winner',
    title: 'Siege Commander',
    desc: 'Beat Map 1 of Siege Defense',
    icon: '🏰',
    rewardCoins: 400,
    rewardGems: 60,
  },
  {
    id: 'ach-shopaholic',
    title: 'Dripped Out',
    desc: 'Unlock any custom Skin or Theme in the Shop',
    icon: '🎨',
    rewardCoins: 250,
    rewardGems: 40,
  },
  {
    id: 'ach-ad-watcher',
    title: 'Ad Survivor',
    desc: 'Survive watching a 3-second fake mobile ad',
    icon: '📺',
    rewardCoins: 200,
    rewardGems: 50,
  },
  {
    id: 'ach-vip-whale',
    title: 'Certified Whale',
    desc: 'Unlock Royal VIP Pass in the Gem Vault',
    icon: '🐋',
    rewardCoins: 600,
    rewardGems: 100,
  },
];

export function getUnitSkin(id?: string): UnitSkinPalette {
  return UNIT_SKINS.find((s) => s.id === id) || UNIT_SKINS[0];
}

export function getTrailSkin(id?: string): TrailSkinPalette {
  return TRAIL_SKINS.find((s) => s.id === id) || TRAIL_SKINS[0];
}
