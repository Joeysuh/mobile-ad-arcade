// Deep Hero Customization, Clash Royale Arena Leagues, Trophy Road & Chest Slots

export type ItemRarity = 'common' | 'rare' | 'epic' | 'mythic';

export type HeadgearId =
  | 'royal-crown'
  | 'viking-horns'
  | 'spartan-crest'
  | 'cyber-visor'
  | 'dragon-horns'
  | 'halo-diadem'
  | 'phantom-hood';

export type WeaponId =
  | 'royal-bow'
  | 'flame-greatsword'
  | 'frost-halberd'
  | 'thunder-crossbow'
  | 'golden-scepter'
  | 'obsidian-katana';

export type MountId =
  | 'white-warhorse'
  | 'midnight-destrier'
  | 'armored-charger'
  | 'frost-direwolf'
  | 'flame-pegasus'
  | 'golden-lion';

export type EmoteId =
  | 'royal-salute'
  | 'crown-flex'
  | 'dragon-roar'
  | 'gg-thumbs'
  | 'skull-taunt'
  | 'diamond-flex';

export interface CustomPartDef<T extends string = string> {
  id: T;
  name: string;
  tagline: string;
  rarity: ItemRarity;
  accent: string;
  secondary: string;
  atkBonusPct?: number;
  hpBonus?: number;
  speedBonusPct?: number;
  critBonusPct?: number;
  priceCoins?: number;
  priceGems?: number;
}

export interface EmoteDef {
  id: EmoteId;
  name: string;
  icon: string;
  shout: string;
  bg: string;
  rarity: ItemRarity;
  priceCoins?: number;
  priceGems?: number;
}

export interface HeroCustomizationLoadout {
  playerName: string;
  headgear: CustomPartDef<HeadgearId>;
  weapon: CustomPartDef<WeaponId>;
  mount: CustomPartDef<MountId>;
  emote: EmoteDef;
  atkBonusPct: number;
  hpBonus: number;
  speedBonusPct: number;
  critBonusPct: number;
  powerRating: number;
}

export interface ChestSlot {
  id: string;
  tier: 'wooden' | 'silver' | 'golden' | 'magical' | 'legendary';
  name: string;
  icon: string;
  coinsMin: number;
  coinsMax: number;
  gemsMin: number;
  gemsMax: number;
  ticketsChance: number;
  colorFrom: string;
  colorTo: string;
}

export interface ArenaLeague {
  arena: number;
  name: string;
  minTrophies: number;
  icon: string;
  accentFrom: string;
  accentTo: string;
}

export interface TrophyMilestone {
  trophies: number;
  title: string;
  icon: string;
  coins: number;
  gems: number;
  tickets?: number;
  unlockHeadgear?: HeadgearId;
  unlockMount?: MountId;
}

export const RARITY_COLORS: Record<ItemRarity, { border: string; bg: string; label: string }> = {
  common: { border: '#94A3B8', bg: 'rgba(148,163,184,0.18)', label: 'COMMON' },
  rare: { border: '#38BDF8', bg: 'rgba(56,189,248,0.2)', label: 'RARE' },
  epic: { border: '#C084FC', bg: 'rgba(192,132,252,0.22)', label: 'EPIC' },
  mythic: { border: '#FACC15', bg: 'rgba(250,204,21,0.24)', label: 'MYTHIC' },
};

export const HEADGEAR_ITEMS: CustomPartDef<HeadgearId>[] = [
  {
    id: 'royal-crown',
    name: 'Royal Crown',
    tagline: 'Starter sovereign gold diadem (+5% ATK)',
    rarity: 'common',
    accent: '#FACC15',
    secondary: '#B45309',
    atkBonusPct: 5,
    hpBonus: 15,
  },
  {
    id: 'viking-horns',
    name: 'Viking Horns',
    tagline: 'Iron warhelm with ivory horns (+35 HP, +6% ATK)',
    rarity: 'rare',
    accent: '#E2E8F0',
    secondary: '#64748B',
    atkBonusPct: 6,
    hpBonus: 35,
    priceCoins: 180,
  },
  {
    id: 'spartan-crest',
    name: 'Spartan Crest',
    tagline: 'Crimson plumed bronze helm (+10% CRIT, +25 HP)',
    rarity: 'rare',
    accent: '#EF4444',
    secondary: '#D97706',
    critBonusPct: 10,
    hpBonus: 25,
    priceCoins: 260,
  },
  {
    id: 'phantom-hood',
    name: 'Phantom Hood',
    tagline: 'Shadow ranger cowl (+10% SPD, +12% CRIT)',
    rarity: 'epic',
    accent: '#10B981',
    secondary: '#064E3B',
    speedBonusPct: 10,
    critBonusPct: 12,
    priceCoins: 380,
  },
  {
    id: 'cyber-visor',
    name: 'Cyber Visor',
    tagline: 'Holographic targeting HUD (+14% ATK, +14% CRIT)',
    rarity: 'epic',
    accent: '#38BDF8',
    secondary: '#1E3A8A',
    atkBonusPct: 14,
    critBonusPct: 14,
    priceGems: 55,
  },
  {
    id: 'dragon-horns',
    name: 'Dragonlord Horns',
    tagline: 'Blazing obsidian drake crown (+18% ATK, +60 HP)',
    rarity: 'mythic',
    accent: '#F97316',
    secondary: '#7F1D1D',
    atkBonusPct: 18,
    hpBonus: 60,
    priceGems: 95,
  },
  {
    id: 'halo-diadem',
    name: 'Celestial Halo',
    tagline: 'Radiant mythic ring (+20% ATK, +12% SPD, +65 HP)',
    rarity: 'mythic',
    accent: '#FEF08A',
    secondary: '#EAB308',
    atkBonusPct: 20,
    speedBonusPct: 12,
    hpBonus: 65,
    priceGems: 130,
  },
];

export const WEAPON_ITEMS: CustomPartDef<WeaponId>[] = [
  {
    id: 'royal-bow',
    name: 'Royal Longbow',
    tagline: 'Balanced golden yew bow (+5% ATK)',
    rarity: 'common',
    accent: '#F59E0B',
    secondary: '#78350F',
    atkBonusPct: 5,
  },
  {
    id: 'thunder-crossbow',
    name: 'Storm Crossbow',
    tagline: 'Rapid lightning bolts (+10% ATK, +12% CRIT)',
    rarity: 'rare',
    accent: '#38BDF8',
    secondary: '#0369A1',
    atkBonusPct: 10,
    critBonusPct: 12,
    priceCoins: 240,
  },
  {
    id: 'frost-halberd',
    name: 'Glacier Halberd',
    tagline: 'Chilling polearm strikes (+12% ATK, +35 HP)',
    rarity: 'rare',
    accent: '#7DD3FC',
    secondary: '#0284C7',
    atkBonusPct: 12,
    hpBonus: 35,
    priceCoins: 320,
  },
  {
    id: 'flame-greatsword',
    name: 'Inferno Greatsword',
    tagline: 'Molten shockwave blade (+18% ATK, +10% CRIT)',
    rarity: 'epic',
    accent: '#F97316',
    secondary: '#DC2626',
    atkBonusPct: 18,
    critBonusPct: 10,
    priceGems: 60,
  },
  {
    id: 'obsidian-katana',
    name: 'Obsidian Katana',
    tagline: 'Razor crit edge (+16% ATK, +22% CRIT, +8% SPD)',
    rarity: 'mythic',
    accent: '#C084FC',
    secondary: '#4C1D95',
    atkBonusPct: 16,
    critBonusPct: 22,
    speedBonusPct: 8,
    priceGems: 105,
  },
  {
    id: 'golden-scepter',
    name: 'Imperium Scepter',
    tagline: 'Emperor relic (+24% ATK, +16% CRIT, +50 HP)',
    rarity: 'mythic',
    accent: '#FACC15',
    secondary: '#B45309',
    atkBonusPct: 24,
    critBonusPct: 16,
    hpBonus: 50,
    priceGems: 140,
  },
];

export const MOUNT_ITEMS: CustomPartDef<MountId>[] = [
  {
    id: 'white-warhorse',
    name: 'White Warhorse',
    tagline: 'Classic Kingshot royal charger',
    rarity: 'common',
    accent: '#F8FAFC',
    secondary: '#94A3B8',
    speedBonusPct: 4,
  },
  {
    id: 'midnight-destrier',
    name: 'Midnight Destrier',
    tagline: 'Shadow warsteed with glowing eyes (+10% SPD)',
    rarity: 'rare',
    accent: '#334155',
    secondary: '#0F172A',
    speedBonusPct: 10,
    hpBonus: 25,
    priceCoins: 220,
  },
  {
    id: 'armored-charger',
    name: 'Ironclad Charger',
    tagline: 'Barded steel warhorse (+65 HP, +6% SPD)',
    rarity: 'rare',
    accent: '#CBD5E1',
    secondary: '#2563EB',
    hpBonus: 65,
    speedBonusPct: 6,
    priceCoins: 340,
  },
  {
    id: 'frost-direwolf',
    name: 'Frost Direwolf',
    tagline: 'Savage arctic alpha wolf (+14% SPD, +10% CRIT)',
    rarity: 'epic',
    accent: '#BAE6FD',
    secondary: '#0284C7',
    speedBonusPct: 14,
    critBonusPct: 10,
    priceGems: 65,
  },
  {
    id: 'golden-lion',
    name: 'Sovereign Lion',
    tagline: 'Armored golden mane beast (+12% ATK, +75 HP)',
    rarity: 'mythic',
    accent: '#F59E0B',
    secondary: '#92400E',
    atkBonusPct: 12,
    hpBonus: 75,
    speedBonusPct: 10,
    priceGems: 110,
  },
  {
    id: 'flame-pegasus',
    name: 'Flame Pegasus',
    tagline: 'Winged solar stallion (+18% SPD, +12% ATK, +60 HP)',
    rarity: 'mythic',
    accent: '#FB923C',
    secondary: '#DC2626',
    speedBonusPct: 18,
    atkBonusPct: 12,
    hpBonus: 60,
    priceGems: 150,
  },
];

export const EMOTE_ITEMS: EmoteDef[] = [
  {
    id: 'royal-salute',
    name: 'Royal Salute',
    icon: '👑',
    shout: 'FOR THE CROWN!',
    bg: '#1D4ED8',
    rarity: 'common',
  },
  {
    id: 'gg-thumbs',
    name: 'King Thumbs Up',
    icon: '👍',
    shout: 'WELL PLAYED!',
    bg: '#15803D',
    rarity: 'common',
    priceCoins: 120,
  },
  {
    id: 'crown-flex',
    name: 'Crown Flex',
    icon: '😎',
    shout: 'TOO EASY!',
    bg: '#B45309',
    rarity: 'rare',
    priceCoins: 200,
  },
  {
    id: 'dragon-roar',
    name: 'Dragon Roar',
    icon: '🔥',
    shout: 'FEEL THE WRATH!',
    bg: '#DC2626',
    rarity: 'epic',
    priceGems: 35,
  },
  {
    id: 'skull-taunt',
    name: 'Goblin Laugh',
    icon: '💀',
    shout: 'HEHEHEHA!',
    bg: '#6D28D9',
    rarity: 'epic',
    priceGems: 45,
  },
  {
    id: 'diamond-flex',
    name: 'Whale Flex',
    icon: '💎',
    shout: 'MAXED OUT!',
    bg: '#0284C7',
    rarity: 'mythic',
    priceGems: 75,
  },
];

export const ARENA_LEAGUES: ArenaLeague[] = [
  { arena: 1, name: 'Sunmeadow Camp', minTrophies: 0, icon: '🏕️', accentFrom: '#15803D', accentTo: '#4ADE80' },
  { arena: 2, name: 'Timberbridge Pass', minTrophies: 120, icon: '🌉', accentFrom: '#0369A1', accentTo: '#38BDF8' },
  { arena: 3, name: 'Frostpine Keep', minTrophies: 300, icon: '❄️', accentFrom: '#1D4ED8', accentTo: '#60A5FA' },
  { arena: 4, name: 'Crimson Arena', minTrophies: 550, icon: '🔥', accentFrom: '#B91C1C', accentTo: '#FB923C' },
  { arena: 5, name: 'Obsidian Sanctum', minTrophies: 900, icon: '🔮', accentFrom: '#6D28D9', accentTo: '#E879F9' },
  { arena: 6, name: 'Crownfall Legend', minTrophies: 1400, icon: '👑', accentFrom: '#B45309', accentTo: '#FACC15' },
];

export const TROPHY_MILESTONES: TrophyMilestone[] = [
  { trophies: 60, title: 'Recruit Pouch', icon: '🪙', coins: 200, gems: 20 },
  { trophies: 150, title: 'Bridge Bounty', icon: '🎟️', coins: 300, gems: 35, tickets: 1 },
  { trophies: 300, title: 'Frostpine Armory', icon: '🪖', coins: 450, gems: 50, unlockHeadgear: 'viking-horns' },
  { trophies: 500, title: 'Warlord Crate', icon: '💎', coins: 650, gems: 80, tickets: 2 },
  { trophies: 750, title: 'Shadow Steed', icon: '🐴', coins: 800, gems: 100, unlockMount: 'midnight-destrier' },
  { trophies: 1050, title: 'Citadel Treasury', icon: '👑', coins: 1200, gems: 150, tickets: 3 },
  { trophies: 1500, title: 'Grand Sovereign', icon: '🐉', coins: 2000, gems: 250, tickets: 5 },
];

export function getArenaForTrophies(trophies: number): {
  current: ArenaLeague;
  next: ArenaLeague | null;
} {
  let current = ARENA_LEAGUES[0];
  let next: ArenaLeague | null = ARENA_LEAGUES[1] || null;
  for (let i = 0; i < ARENA_LEAGUES.length; i++) {
    if (trophies >= ARENA_LEAGUES[i].minTrophies) {
      current = ARENA_LEAGUES[i];
      next = ARENA_LEAGUES[i + 1] || null;
    }
  }
  return { current, next };
}

export function createChest(tier: ChestSlot['tier'], idSuffix: string): ChestSlot {
  if (tier === 'legendary') {
    return {
      id: `chest-${Date.now()}-${idSuffix}`,
      tier,
      name: "King's Chest",
      icon: '👑',
      coinsMin: 450,
      coinsMax: 750,
      gemsMin: 60,
      gemsMax: 110,
      ticketsChance: 0.9,
      colorFrom: '#B45309',
      colorTo: '#FACC15',
    };
  }
  if (tier === 'magical') {
    return {
      id: `chest-${Date.now()}-${idSuffix}`,
      tier,
      name: 'Magical Chest',
      icon: '🔮',
      coinsMin: 260,
      coinsMax: 420,
      gemsMin: 35,
      gemsMax: 65,
      ticketsChance: 0.65,
      colorFrom: '#6D28D9',
      colorTo: '#EC4899',
    };
  }
  if (tier === 'golden') {
    return {
      id: `chest-${Date.now()}-${idSuffix}`,
      tier,
      name: 'Golden Chest',
      icon: '🧰',
      coinsMin: 160,
      coinsMax: 260,
      gemsMin: 18,
      gemsMax: 34,
      ticketsChance: 0.35,
      colorFrom: '#C2410C',
      colorTo: '#F59E0B',
    };
  }
  if (tier === 'silver') {
    return {
      id: `chest-${Date.now()}-${idSuffix}`,
      tier,
      name: 'Silver Chest',
      icon: '🛡️',
      coinsMin: 90,
      coinsMax: 150,
      gemsMin: 10,
      gemsMax: 20,
      ticketsChance: 0.18,
      colorFrom: '#334155',
      colorTo: '#94A3B8',
    };
  }
  return {
    id: `chest-${Date.now()}-${idSuffix}`,
    tier: 'wooden',
    name: 'Wooden Chest',
    icon: '📦',
    coinsMin: 55,
    coinsMax: 100,
    gemsMin: 5,
    gemsMax: 12,
    ticketsChance: 0.08,
    colorFrom: '#78350F',
    colorTo: '#B45309',
  };
}

export function rollVictoryChest(difficulty: string, suffix: string): ChestSlot {
  const r = Math.random();
  if (difficulty === 'nightmare' || r > 0.92) return createChest('legendary', suffix);
  if (difficulty === 'insane' || r > 0.72) return createChest('magical', suffix);
  if (difficulty === 'hard' || r > 0.4) return createChest('golden', suffix);
  return createChest('silver', suffix);
}

export function resolveHeroCustomization(
  playerName: string,
  headgearId: string,
  weaponId: string,
  mountId: string,
  emoteId: string
): HeroCustomizationLoadout {
  const headgear = HEADGEAR_ITEMS.find((h) => h.id === headgearId) || HEADGEAR_ITEMS[0];
  const weapon = WEAPON_ITEMS.find((w) => w.id === weaponId) || WEAPON_ITEMS[0];
  const mount = MOUNT_ITEMS.find((m) => m.id === mountId) || MOUNT_ITEMS[0];
  const emote = EMOTE_ITEMS.find((e) => e.id === emoteId) || EMOTE_ITEMS[0];

  const atkBonusPct =
    (headgear.atkBonusPct || 0) + (weapon.atkBonusPct || 0) + (mount.atkBonusPct || 0);
  const hpBonus = (headgear.hpBonus || 0) + (weapon.hpBonus || 0) + (mount.hpBonus || 0);
  const speedBonusPct =
    (headgear.speedBonusPct || 0) + (weapon.speedBonusPct || 0) + (mount.speedBonusPct || 0);
  const critBonusPct =
    (headgear.critBonusPct || 0) + (weapon.critBonusPct || 0) + (mount.critBonusPct || 0);

  const powerRating = Math.round(
    100 + atkBonusPct * 6 + hpBonus * 1.4 + speedBonusPct * 5 + critBonusPct * 5
  );

  return {
    playerName: playerName.trim() || 'Governor',
    headgear,
    weapon,
    mount,
    emote,
    atkBonusPct,
    hpBonus,
    speedBonusPct,
    critBonusPct,
    powerRating,
  };
}
