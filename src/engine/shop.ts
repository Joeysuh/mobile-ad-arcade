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
  gachaExclusive?: boolean;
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
  gameId: GameId | 'global';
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
  bonusTickets?: number;
  vipXp: number;
  grantsVip?: boolean;
  grantsWhale?: boolean;
  grantsBattlePass?: boolean;
  grantsNoAds?: boolean;
  bonusNukes?: number;
  bonusZappers?: number;
  bonusHammers?: number;
  bonusSkinId?: string;
  isFlashSale?: boolean;
  oneTime?: boolean;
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
  premiumCoins: number;
  premiumGems: number;
  premiumTickets?: number;
  premiumSkinId?: string;
}

export interface VipTierInfo {
  tier: number;
  name: string;
  icon: string;
  minXp: number;
  nextXp: number | null;
  coinBonusPct: number;
  color: string;
}

export interface DailyCalendarDay {
  day: number;
  label: string;
  icon: string;
  coins: number;
  gems: number;
  tickets?: number;
  nukes?: number;
}

export interface WheelWedge {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  color: string;
  weight: number;
  coins?: number;
  gems?: number;
  tickets?: number;
  consumableId?: string;
  consumableQty?: number;
  skinId?: string;
  isJackpot?: boolean;
}

export interface GachaCrateDef {
  id: 'bronze' | 'epic' | 'mythic';
  name: string;
  icon: string;
  tagline: string;
  priceCoins?: number;
  priceGems?: number;
  canUseTicket?: boolean;
  accentFrom: string;
  accentTo: string;
  oddsLabel: string;
}

export const VIP_TIERS: VipTierInfo[] = [
  { tier: 0, name: 'F2P', icon: '🎮', minXp: 0, nextXp: 100, coinBonusPct: 0, color: '#94A3B8' },
  { tier: 1, name: 'VIP I', icon: '🥉', minXp: 100, nextXp: 300, coinBonusPct: 25, color: '#F59E0B' },
  { tier: 2, name: 'VIP II', icon: '🥈', minXp: 300, nextXp: 700, coinBonusPct: 40, color: '#E2E8F0' },
  { tier: 3, name: 'VIP III', icon: '👑', minXp: 700, nextXp: 1500, coinBonusPct: 60, color: '#FACC15' },
  { tier: 4, name: 'DIAMOND VIP', icon: '💎', minXp: 1500, nextXp: 3000, coinBonusPct: 80, color: '#38BDF8' },
  { tier: 5, name: 'MYTHIC WHALE', icon: '🐋', minXp: 3000, nextXp: null, coinBonusPct: 100, color: '#F43F5E' },
];

export function getVipTier(vipXp: number, isVip: boolean): VipTierInfo {
  const effectiveXp = isVip ? Math.max(100, vipXp) : vipXp;
  let current = VIP_TIERS[0];
  for (const t of VIP_TIERS) {
    if (effectiveXp >= t.minXp) current = t;
  }
  return current;
}

export const DAILY_CALENDAR: DailyCalendarDay[] = [
  { day: 1, label: '+250🪙 +25💎', icon: '🎁', coins: 250, gems: 25 },
  { day: 2, label: '+350🪙 +1🎟️', icon: '🎟️', coins: 350, gems: 20, tickets: 1 },
  { day: 3, label: '+450🪙 +40💎', icon: '💎', coins: 450, gems: 40 },
  { day: 4, label: '+500🪙 +2☢️', icon: '☢️', coins: 500, gems: 30, nukes: 2 },
  { day: 5, label: '+650🪙 +2🎟️', icon: '🎰', coins: 650, gems: 45, tickets: 2 },
  { day: 6, label: '+850🪙 +75💎', icon: '🔥', coins: 850, gems: 75 },
  { day: 7, label: 'MEGA CHEST!', icon: '👑', coins: 1500, gems: 180, tickets: 3, nukes: 2 },
];

export const WHEEL_WEDGES: WheelWedge[] = [
  { id: 'w-coins-sm', label: '+250 Coins', shortLabel: '250🪙', icon: '🪙', color: '#0284C7', weight: 22, coins: 250 },
  { id: 'w-gems-sm', label: '+45 Gems', shortLabel: '45💎', icon: '💎', color: '#7C3AED', weight: 18, gems: 45 },
  { id: 'w-nukes', label: '+2 Tactical Nukes', shortLabel: '2☢️', icon: '☢️', color: '#16A34A', weight: 14, consumableId: 'td-nuke', consumableQty: 2 },
  { id: 'w-coins-lg', label: '+650 Coins', shortLabel: '650🪙', icon: '💰', color: '#EA580C', weight: 14, coins: 650 },
  { id: 'w-ticket', label: '+2 Gacha Keys', shortLabel: '2🎟️', icon: '🎟️', color: '#DB2777', weight: 12, tickets: 2 },
  { id: 'w-zappers', label: '+3 Bug Zappers', shortLabel: '3⚡', icon: '⚡', color: '#0891B2', weight: 10, consumableId: 'sd-bug-zapper', consumableQty: 3 },
  { id: 'w-gems-lg', label: '+150 Gems', shortLabel: '150💎', icon: '💠', color: '#4F46E5', weight: 7, gems: 150 },
  { id: 'w-jackpot', label: 'JACKPOT +500💎 +1000🪙!', shortLabel: '500💎!', icon: '👑', color: '#D97706', weight: 3, gems: 500, coins: 1000, skinId: 'galaxy-astral', isJackpot: true },
];

export const GACHA_CRATES: GachaCrateDef[] = [
  {
    id: 'bronze',
    name: 'Arcade Loot Crate',
    icon: '📦',
    tagline: 'Coins, Boost Crates & a chance for Rare Skins!',
    priceCoins: 220,
    accentFrom: '#92400E',
    accentTo: '#D97706',
    oddsLabel: '60% Boosts • 30% Coins/Gems • 10% Rare Skin',
  },
  {
    id: 'epic',
    name: 'Epic Vault Chest',
    icon: '🧰',
    tagline: 'Guaranteed Gems/Boosts + 28% Epic Skin/Trail chance!',
    priceGems: 85,
    canUseTicket: true,
    accentFrom: '#6D28D9',
    accentTo: '#EC4899',
    oddsLabel: 'Use 1 🎟️ Key or 85 💎 • 28% Cosmetic Drop!',
  },
  {
    id: 'mythic',
    name: 'Mythic Dragon Vault',
    icon: '🐉',
    tagline: 'Huge Jackpots + PITY GUARANTEED Mythic Skin every 5 pulls!',
    priceGems: 220,
    accentFrom: '#B91C1C',
    accentTo: '#F59E0B',
    oddsLabel: '45% Cosmetic • Pity Guarantee at 5/5!',
  },
];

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
    id: 'frost-valkyrie',
    name: 'Frost Valkyrie',
    tagline: 'Glacier crystal plate & aurora plume',
    body: '#67E8F9',
    dark: '#155E75',
    accent: '#E0F2FE',
    cape: '#0284C7',
    glow: '#A5F3FC',
    helmetTrim: '#FFFFFF',
    priceCoins: 1100,
    badge: 'NEW',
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
    id: 'toxic-biohazard',
    name: 'Toxic Biohazard',
    tagline: 'Radioactive lime core & hazard trim',
    body: '#A3E635',
    dark: '#14532D',
    accent: '#FEF08A',
    cape: '#16A34A',
    glow: '#BEF264',
    helmetTrim: '#FACC15',
    priceGems: 75,
    badge: 'NEW',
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
    id: 'galaxy-astral',
    name: 'Galaxy Astral',
    tagline: 'Nebula indigo & starlight prism crown',
    body: '#818CF8',
    dark: '#1E1B4B',
    accent: '#F472B6',
    cape: '#6366F1',
    glow: '#C4B5FD',
    helmetTrim: '#38BDF8',
    priceGems: 240,
    badge: 'MYTHIC',
  },
  {
    id: 'diamond-billionaire',
    name: 'Diamond Tycoon',
    tagline: 'Prismatic ice-diamond billionaire flex',
    body: '#E0F2FE',
    dark: '#0369A1',
    accent: '#38BDF8',
    cape: '#0EA5E9',
    glow: '#FFFFFF',
    helmetTrim: '#BAE6FD',
    priceGems: 320,
    requiresVip: true,
    badge: 'LUXURY VIP',
  },
  {
    id: 'void-reaper',
    name: 'Void Reaper',
    tagline: 'Abyssal ultraviolet & neon soul-scythe glow',
    body: '#A855F7',
    dark: '#3B0764',
    accent: '#22D3EE',
    cape: '#581C87',
    glow: '#D8B4FE',
    helmetTrim: '#67E8F9',
    priceCoins: 1850,
    badge: 'NEW EPIC',
  },
  {
    id: 'cyber-ronin',
    name: 'Cyber Ronin',
    tagline: 'Crimson katana visor & carbon-gold alloy',
    body: '#F43F5E',
    dark: '#18181B',
    accent: '#FACC15',
    cape: '#9F1239',
    glow: '#FDA4AF',
    helmetTrim: '#FDE047',
    priceGems: 165,
    badge: 'NEW MYTHIC',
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
    id: 'emerald-matrix',
    name: 'Emerald Matrix',
    tagline: 'Digital neon-green cyber cascade',
    colors: ['#4ADE80', '#22C55E', '#A3E635', '#ECFCCB'],
    primary: '#4ADE80',
    priceCoins: 650,
    badge: 'NEW',
  },
  {
    id: 'sakura-petals',
    name: 'Sakura Petals',
    tagline: 'Drifting rose-pink blossom sparks',
    colors: ['#F472B6', '#FBCFE8', '#FDA4AF', '#FFF1F2'],
    primary: '#F472B6',
    priceCoins: 750,
    badge: 'NEW',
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
    id: 'hyper-plasma',
    name: 'Hyper Overdrive',
    tagline: 'Blazing electric-cyan & laser crimson arcs',
    colors: ['#22D3EE', '#F43F5E', '#FACC15', '#FFFFFF'],
    primary: '#22D3EE',
    priceGems: 95,
    badge: 'NEW HOT',
  },
  {
    id: 'dragon-fire',
    name: 'Dragon Inferno',
    tagline: 'Scorching magma & white-hot embers',
    colors: ['#EF4444', '#F97316', '#FACC15', '#FEF08A'],
    primary: '#F97316',
    priceGems: 65,
    badge: 'HOT',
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
  {
    id: 'cosmic-starlight',
    name: 'Cosmic Starlight',
    tagline: 'Supernova cyan, magenta & star gold',
    colors: ['#38BDF8', '#C084FC', '#F472B6', '#FEF08A', '#FFFFFF'],
    primary: '#C084FC',
    priceGems: 130,
    badge: 'MYTHIC',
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
    id: 'theme-obsidian',
    name: 'Volcanic Obsidian',
    tagline: 'Molten magma cracks & ember glow',
    previewFrom: '#7F1D1D',
    previewTo: '#18181B',
    priceCoins: 950,
    badge: 'NEW',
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
  {
    id: 'theme-diamond',
    name: 'Diamond Luxury',
    tagline: 'Frosted crystal platinum arcade shell',
    previewFrom: '#0369A1',
    previewTo: '#082F49',
    priceGems: 160,
    requiresVip: true,
    badge: 'MYTHIC VIP',
  },
];

export const GAME_UPGRADES: GameUpgradeDef[] = [
  // Global Arcade Perks
  {
    id: 'global-coin-mult',
    gameId: 'global',
    name: 'Midas Coin Magnet',
    icon: '🧲',
    description: '+15% bonus Coins from EVERY stage victory across all 13 games!',
    maxLevel: 3,
    costsCoins: [400, 950, 1800],
  },
  {
    id: 'global-gem-hunter',
    gameId: 'global',
    name: 'Gem Extractor',
    icon: '💠',
    description: '+3 bonus Gems on every single win across the entire arcade!',
    maxLevel: 2,
    costsGems: [65, 130],
  },
  // Kingshot 3D: Grand Defense
  {
    id: 'ks-gold',
    gameId: 'kingshot',
    name: 'Royal Charter Treasury',
    icon: '👑',
    description: '+25 starting Kingdom Gold per chapter level in Kingshot 3D',
    maxLevel: 5,
    costsCoins: [280, 620, 1200, 2100, 3400],
  },
  {
    id: 'ks-bow',
    gameId: 'kingshot',
    name: 'Sovereign Warbow',
    icon: '🏹',
    description: '+25% Governor arrow damage & faster skill recharge per level',
    maxLevel: 5,
    costsCoins: [340, 740, 1400, 2350, 3800],
  },
  {
    id: 'ks-masonry',
    gameId: 'kingshot',
    name: 'Stronghold Masonry',
    icon: '🧱',
    description: '+120 Max Stronghold Base HP per level in Kingshot 3D',
    maxLevel: 5,
    costsCoins: [300, 680, 1300, 2200, 3600],
  },
  {
    id: 'ks-towers',
    gameId: 'kingshot',
    name: 'Royal Ballistics',
    icon: '🏰',
    description: '+14% Tower DMG across Arrow, Cannon, Tesla & Frost towers per level',
    maxLevel: 5,
    costsCoins: [360, 780, 1500, 2500, 4000],
  },
  {
    id: 'ks-heroes',
    gameId: 'kingshot',
    name: 'Champion Command',
    icon: '⚔️',
    description: '+18% Hero DMG & HP for all recruited Kingshot Champions per level',
    maxLevel: 5,
    costsCoins: [380, 820, 1600, 2650, 4200],
  },
  {
    id: 'ks-mastery',
    gameId: 'kingshot',
    name: 'Sovereign Mastery',
    icon: '✨',
    description: '+8% Crit Chance & +10% Rebel Gold Drops per level in Kingshot 3D',
    maxLevel: 5,
    costsCoins: [420, 900, 1750, 2900, 4600],
  },
  // Hero Rescue Slash
  {
    id: 'hl-focus',
    gameId: 'hero-slash',
    name: 'Bullet-Time Focus',
    icon: '⏱️',
    description: '+25% longer katana dash range & +1 extra dash charge per level',
    maxLevel: 2,
    costsCoins: [320, 780],
  },
  {
    id: 'hl-blade',
    gameId: 'hero-slash',
    name: 'Plasma Katana Edge',
    icon: '⚔️',
    description: 'Wider parry & multi-slash arc (+30%) + deals bonus Boss slash DMG',
    maxLevel: 2,
    costsCoins: [460, 1050],
  },
  // Ricochet Sniper
  {
    id: 'rs-optic',
    gameId: 'ricochet-sniper',
    name: 'Laser Bounce Optic',
    icon: '🎯',
    description: '+1 extra laser bounce preview & +1 spare magazine bullet per level',
    maxLevel: 2,
    costsCoins: [300, 740],
  },
  {
    id: 'rs-ricochet',
    gameId: 'ricochet-sniper',
    name: 'Titanium Rounds',
    icon: '💥',
    description: '+2 extra wall ricochets & wider TNT blast shockwave',
    maxLevel: 2,
    costsCoins: [440, 980],
  },
  // Horde Survivor
  {
    id: 'hs-magnet',
    gameId: 'horde-survivor',
    name: 'XP Magnet Core',
    icon: '🧲',
    description: '+35% XP gem pickup radius & +15% XP gain per level in Horde Survivor',
    maxLevel: 3,
    costsCoins: [300, 720, 1450],
  },
  {
    id: 'hs-thrusters',
    gameId: 'horde-survivor',
    name: 'Hyper Dash Thrusters',
    icon: '⚡',
    description: '-22% Dash cooldown & +15% max HP per level in Horde Survivor',
    maxLevel: 2,
    costsCoins: [480, 1100],
  },
  // Arrow Swarm
  {
    id: 'as-quiver',
    gameId: 'arrow-swarm',
    name: 'War Quiver',
    icon: '🏹',
    description: '+6 starting arrows per level in Arrow Swarm',
    maxLevel: 3,
    costsCoins: [260, 620, 1250],
  },
  {
    id: 'as-broadheads',
    gameId: 'arrow-swarm',
    name: 'Crimson Broadheads',
    icon: '🔥',
    description: '+25% volley damage against flip-gates & Giant Bosses per level',
    maxLevel: 2,
    costsCoins: [450, 1020],
  },
  // Parking Jam Escape
  {
    id: 'pj-turbo',
    gameId: 'parking-jam',
    name: 'Turbo Nitro Engines',
    icon: '🏎️',
    description: 'Cars accelerate 30% faster & extend Combo Chain window by +1.5s',
    maxLevel: 2,
    costsCoins: [280, 680],
  },
  {
    id: 'pj-par-bonus',
    gameId: 'parking-jam',
    name: 'Valet Gold Tip',
    icon: '🪙',
    description: '+35% bonus Coins for zero-crash clears in Parking Jam Escape',
    maxLevel: 2,
    costsCoins: [420, 950],
  },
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
  // Save the Doge
  {
    id: 'sd-ink-tank',
    gameId: 'save-the-doge',
    name: 'Titanium Ink Tank',
    icon: '🖊️',
    description: '+22% longer ink shield line per level in Save the Doge',
    maxLevel: 3,
    costsCoins: [260, 620, 1250],
  },
  {
    id: 'sd-bee-slow',
    gameId: 'save-the-doge',
    name: 'Honey Decoy',
    icon: '🍯',
    description: 'Slows angry bees by 12% per level & weakens knockback',
    maxLevel: 2,
    costsCoins: [420, 960],
  },
  // Drop & Merge 2048
  {
    id: 'dm-lucky-cube',
    gameId: 'drop-merge',
    name: 'Lucky Dropper',
    icon: '🎲',
    description: 'Higher chance to spawn upgraded 8/16/32 cubes in Drop & Merge',
    maxLevel: 3,
    costsCoins: [280, 660, 1300],
  },
  {
    id: 'dm-combo-amp',
    gameId: 'drop-merge',
    name: 'Chain Shockwave',
    icon: '💥',
    description: 'Merges crack nearby Ice Crates in a wider radius + +20% score',
    maxLevel: 2,
    costsCoins: [480, 1050],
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
    id: 'ks-barrage',
    gameId: 'kingshot',
    name: 'Royal Trebuchet Barrage',
    icon: '☄️',
    description: 'Rains 16 flaming siege boulders across rebel hordes & bosses in Kingshot 3D!',
    packSize: 3,
    priceCoins: 240,
  },
  {
    id: 'ks-aegis',
    gameId: 'kingshot',
    name: 'Golden Aegis',
    icon: '🛡️',
    description: 'Grants 6s Base & Governor invulnerability shield + heals 200 Base HP in Kingshot 3D!',
    packSize: 2,
    priceCoins: 260,
  },
  {
    id: 'hl-clone',
    gameId: 'hero-slash',
    name: 'Shadow Clone Storm',
    icon: '🥷',
    description: 'Unleashes 5 automated anime phantom slashes across the arena in Hero Rescue Slash!',
    packSize: 3,
    priceCoins: 240,
  },
  {
    id: 'rs-homing',
    gameId: 'ricochet-sniper',
    name: 'Smart Homing Round',
    icon: '🚀',
    description: 'Curves mid-air around walls & shields straight into the nearest enemy in Ricochet Sniper!',
    packSize: 3,
    priceCoins: 220,
  },
  {
    id: 'hs-orbital',
    gameId: 'horde-survivor',
    name: 'Orbital Ion Beam',
    icon: '🛰️',
    description: 'Vaporizes nearby swarm waves & deals massive Boss burst in Horde Survivor!',
    packSize: 3,
    priceCoins: 240,
  },
  {
    id: 'as-fire-rain',
    gameId: 'arrow-swarm',
    name: 'Rain of Fire Arrows',
    icon: '☄️',
    description: 'Instantly grants +40 Flaming Arrows & ignites Fever Mode in Arrow Swarm!',
    packSize: 3,
    priceCoins: 220,
  },
  {
    id: 'pj-crane',
    gameId: 'parking-jam',
    name: 'Sky Crane Airlift',
    icon: '🏗️',
    description: 'Tap any trapped vehicle in Parking Jam Escape to airlift it straight off the lot!',
    packSize: 3,
    priceCoins: 210,
  },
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
    id: 'sd-bug-zapper',
    gameId: 'save-the-doge',
    name: 'Bug Zapper Bomb',
    icon: '⚡',
    description: 'Zaps & stuns the entire angry bee swarm for 3 seconds in Save the Doge!',
    packSize: 3,
    priceCoins: 200,
  },
  {
    id: 'dm-hammer',
    gameId: 'drop-merge',
    name: 'Breaker Hammer',
    icon: '🔨',
    description: 'Smash ANY cube or Ice Crate on the board in Drop & Merge 2048!',
    packSize: 3,
    priceCoins: 210,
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
    id: 'mc-swarm-surge',
    gameId: 'mob-cannon',
    name: 'Orbital Swarm Surge',
    icon: '🌊',
    description: 'Unleash 2 Giant Champions + 16 Blue Mobs instantly in Mob Cannon!',
    packSize: 3,
    priceCoins: 240,
  },
  {
    id: 'tm-hint-crystal',
    gameId: 'tower-math',
    name: 'Oracle Hint Crystals',
    icon: '🔮',
    description: 'Grants an optimal solver hint even on Hard, Insane & Nightmare!',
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
    id: 'pack-flash-starter',
    name: 'FLASH STARTER DEAL',
    tagline: 'LIMITED OFFER! 300 Gems + 800 Coins + 3 Gacha Keys + 2 Zappers!',
    icon: '⚡',
    fakePrice: '$1.99*',
    gems: 300,
    bonusCoins: 800,
    bonusTickets: 3,
    bonusZappers: 2,
    vipXp: 120,
    isFlashSale: true,
    oneTime: true,
    ribbon: '999% VALUE! LIMITED!',
    accentFrom: '#EA580C',
    accentTo: '#FACC15',
  },
  {
    id: 'pack-battle-pass',
    name: 'SEASON BATTLE PASS+',
    tagline: 'Unlocks ALL Premium Pass rewards, +250 Gems, +3 Keys & VIP XP!',
    icon: '🏆',
    fakePrice: '$9.99*',
    gems: 250,
    bonusCoins: 600,
    bonusTickets: 3,
    vipXp: 250,
    grantsBattlePass: true,
    grantsVip: true,
    ribbon: 'UNLOCKS PREMIUM TRACK',
    accentFrom: '#7C3AED',
    accentTo: '#38BDF8',
  },
  {
    id: 'pack-no-ads',
    name: 'NO-ADS EXPRESS PASS',
    tagline: 'Skip the 3s Fake Ad timer FOREVER — instant +50💎 & 2× Victory Coins!',
    icon: '🚫',
    fakePrice: '$3.99*',
    gems: 150,
    bonusCoins: 400,
    vipXp: 150,
    grantsNoAds: true,
    ribbon: 'INSTANT AD LOOT!',
    accentFrom: '#059669',
    accentTo: '#10B981',
  },
  {
    id: 'pack-vip',
    name: 'ROYAL VIP PASS',
    tagline: 'Unlocks VIP Paywall skins, +25%–100% Coins forever & Gold Crown!',
    icon: '👑',
    fakePrice: '$4.99/mo*',
    gems: 200,
    bonusCoins: 500,
    bonusTickets: 2,
    vipXp: 200,
    grantsVip: true,
    ribbon: 'UNLOCKS VIP PAYWALL',
    accentFrom: '#D97706',
    accentTo: '#F59E0B',
  },
  {
    id: 'pack-starter',
    name: 'Pouch of Gems',
    tagline: 'Quick boost for premium skins, crates & perks',
    icon: '💎',
    fakePrice: '$0.99*',
    gems: 150,
    bonusCoins: 250,
    bonusTickets: 1,
    vipXp: 60,
    ribbon: 'POPULAR',
    accentFrom: '#0284C7',
    accentTo: '#38BDF8',
  },
  {
    id: 'pack-dragon',
    name: "Dragon's Gem Chest",
    tagline: 'Massive gem haul + coin bonus + 4 Gacha Keys',
    icon: '🐉',
    fakePrice: '$14.99*',
    gems: 750,
    bonusCoins: 1800,
    bonusTickets: 4,
    bonusHammers: 3,
    vipXp: 350,
    ribbon: '500% VALUE!',
    accentFrom: '#7C3AED',
    accentTo: '#EC4899',
  },
  {
    id: 'pack-whale',
    name: 'ULTIMATE WHALE BUNDLE',
    tagline: 'Infernal Overlord skin + VIP + 5 Nukes + 10 Keys + 2,500 Gems!',
    icon: '🐋',
    fakePrice: '$99.99*',
    gems: 2500,
    bonusCoins: 5000,
    bonusTickets: 10,
    vipXp: 1200,
    grantsVip: true,
    grantsWhale: true,
    bonusNukes: 5,
    bonusSkinId: 'infernal-overlord',
    ribbon: '800% BEST VALUE!!',
    accentFrom: '#DC2626',
    accentTo: '#F59E0B',
  },
  {
    id: 'pack-billionaire',
    name: 'BILLIONAIRE GOD PACK',
    tagline: 'Instant VIP V MYTHIC WHALE + Diamond Tycoon Skin + 9,999 Gems + 25 Keys!',
    icon: '🛸',
    fakePrice: '$499.99*',
    gems: 9999,
    bonusCoins: 25000,
    bonusTickets: 25,
    vipXp: 3500,
    grantsVip: true,
    grantsWhale: true,
    grantsBattlePass: true,
    grantsNoAds: true,
    bonusNukes: 10,
    bonusZappers: 10,
    bonusHammers: 10,
    bonusSkinId: 'diamond-billionaire',
    ribbon: '9999% CEO EDITION!!',
    accentFrom: '#0F172A',
    accentTo: '#38BDF8',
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
    premiumCoins: 300,
    premiumGems: 60,
    premiumTickets: 1,
  },
  {
    id: 'ach-five-wins',
    title: 'Arcade Regular',
    desc: 'Clear 5 different stages across the arcade',
    icon: '⭐',
    rewardCoins: 350,
    rewardGems: 45,
    premiumCoins: 600,
    premiumGems: 90,
    premiumTickets: 2,
  },
  {
    id: 'ach-doge-hero',
    title: 'Good Boy Protector',
    desc: 'Save the Doge on Stage 1 or higher',
    icon: '🐶',
    rewardCoins: 300,
    rewardGems: 40,
    premiumCoins: 550,
    premiumGems: 85,
    premiumTickets: 1,
  },
  {
    id: 'ach-merge-master',
    title: 'Chain Reaction Architect',
    desc: 'Clear Stage 1 of Drop & Merge 2048',
    icon: '🧊',
    rewardCoins: 300,
    rewardGems: 40,
    premiumCoins: 550,
    premiumGems: 85,
    premiumTickets: 1,
  },
  {
    id: 'ach-td-winner',
    title: 'Siege Commander',
    desc: 'Beat Map 1 of Siege Defense',
    icon: '🏰',
    rewardCoins: 400,
    rewardGems: 60,
    premiumCoins: 750,
    premiumGems: 120,
    premiumTickets: 2,
  },
  {
    id: 'ach-shopaholic',
    title: 'Dripped Out',
    desc: 'Unlock any custom Skin, Trail, or Theme in the Shop',
    icon: '🎨',
    rewardCoins: 250,
    rewardGems: 40,
    premiumCoins: 500,
    premiumGems: 80,
    premiumTickets: 1,
  },
  {
    id: 'ach-ad-watcher',
    title: 'Ad Survivor',
    desc: 'Survive watching a 3-second fake mobile ad',
    icon: '📺',
    rewardCoins: 200,
    rewardGems: 50,
    premiumCoins: 450,
    premiumGems: 100,
    premiumTickets: 1,
  },
  {
    id: 'ach-gacha-roller',
    title: 'Dopamine Roller',
    desc: 'Spin the Lucky Wheel or open a Gacha Crate',
    icon: '🎰',
    rewardCoins: 250,
    rewardGems: 45,
    premiumCoins: 500,
    premiumGems: 95,
    premiumTickets: 2,
  },
  {
    id: 'ach-hardcore',
    title: 'Insane Conqueror',
    desc: 'Win any stage on INSANE, NIGHTMARE, or MYTHIC difficulty',
    icon: '💀',
    rewardCoins: 600,
    rewardGems: 100,
    premiumCoins: 1200,
    premiumGems: 220,
    premiumTickets: 3,
  },
  {
    id: 'ach-kingshot-gov',
    title: 'Sovereign Governor',
    desc: 'Defend your Kingdom and clear Chapter 1+ of Kingshot 3D: Grand Defense',
    icon: '👑',
    rewardCoins: 400,
    rewardGems: 60,
    premiumCoins: 800,
    premiumGems: 130,
    premiumTickets: 2,
  },
  {
    id: 'ach-kingshot-ch5',
    title: 'Stronghold Marshal',
    desc: 'Conquer Chapter 5 (or 5+ Chapters) in Kingshot 3D: Grand Defense',
    icon: '🏰',
    rewardCoins: 650,
    rewardGems: 95,
    premiumCoins: 1300,
    premiumGems: 200,
    premiumTickets: 3,
  },
  {
    id: 'ach-kingshot-mythic',
    title: 'Mythic Sovereign',
    desc: 'Clear any Chapter of Kingshot 3D on 🔥 MYTHIC difficulty',
    icon: '🔥',
    rewardCoins: 1200,
    rewardGems: 200,
    premiumCoins: 2500,
    premiumGems: 420,
    premiumTickets: 4,
  },
  {
    id: 'ach-slash-parry',
    title: 'Blade Sovereign',
    desc: 'Clear Stage 1 or higher in Hero Rescue Slash',
    icon: '⚔️',
    rewardCoins: 350,
    rewardGems: 50,
    premiumCoins: 650,
    premiumGems: 100,
    premiumTickets: 2,
  },
  {
    id: 'ach-ricochet-ace',
    title: 'Trick-Shot Legend',
    desc: 'Clear Stage 1 or higher in Ricochet Sniper',
    icon: '🎯',
    rewardCoins: 350,
    rewardGems: 50,
    premiumCoins: 650,
    premiumGems: 100,
    premiumTickets: 2,
  },
  {
    id: 'ach-horde-slayer',
    title: 'Horde Breaker',
    desc: 'Survive and defeat the Boss on Stage 1+ of Horde Survivor',
    icon: '⚡',
    rewardCoins: 350,
    rewardGems: 50,
    premiumCoins: 650,
    premiumGems: 100,
    premiumTickets: 2,
  },
  {
    id: 'ach-arrow-sniper',
    title: 'Bullseye Marksman',
    desc: 'Clear Stage 1 or higher in Arrow Swarm',
    icon: '🏹',
    rewardCoins: 300,
    rewardGems: 45,
    premiumCoins: 550,
    premiumGems: 90,
    premiumTickets: 1,
  },
  {
    id: 'ach-parking-pro',
    title: 'Gridlock Genius',
    desc: 'Clear Stage 1 or higher in Parking Jam Escape',
    icon: '🚗',
    rewardCoins: 300,
    rewardGems: 45,
    premiumCoins: 550,
    premiumGems: 90,
    premiumTickets: 1,
  },
  {
    id: 'ach-fifteen-clears',
    title: 'Arcade Warlord',
    desc: 'Clear 15 different stages across all 10 games',
    icon: '🔥',
    rewardCoins: 800,
    rewardGems: 120,
    premiumCoins: 1600,
    premiumGems: 260,
    premiumTickets: 3,
    premiumSkinId: 'galaxy-astral',
  },
  {
    id: 'ach-twentyfive-clears',
    title: 'Arcade Sovereign',
    desc: 'Conquer 25 different stages across the 10-game arcade',
    icon: '👑',
    rewardCoins: 1400,
    rewardGems: 220,
    premiumCoins: 2800,
    premiumGems: 450,
    premiumTickets: 5,
    premiumSkinId: 'cyber-ronin',
  },
  {
    id: 'ach-vip-whale',
    title: 'Certified Whale',
    desc: 'Unlock Royal VIP Pass in the Gem Vault',
    icon: '🐋',
    rewardCoins: 600,
    rewardGems: 100,
    premiumCoins: 1500,
    premiumGems: 300,
    premiumTickets: 4,
  },
];

export function getUnitSkin(id?: string): UnitSkinPalette {
  return UNIT_SKINS.find((s) => s.id === id) || UNIT_SKINS[0];
}

export function getTrailSkin(id?: string): TrailSkinPalette {
  return TRAIL_SKINS.find((s) => s.id === id) || TRAIL_SKINS[0];
}
