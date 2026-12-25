import { Component, ReactNode, Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { GAME_CATALOG } from './engine/catalog';
import { audio } from './engine/audio';
import {
  ACHIEVEMENTS,
  CABINET_THEMES,
  CONSUMABLES,
  DAILY_CALENDAR,
  GACHA_CRATES,
  GAME_UPGRADES,
  GEM_PACKS,
  GachaCrateDef,
  TRAIL_SKINS,
  UNIT_SKINS,
  WheelWedge,
  getTrailSkin,
  getUnitSkin,
  getVipTier,
} from './engine/shop';
import {
  ArcadeProgress,
  getTodayKey,
  getYesterdayKey,
  loadProgress,
  saveProgress,
} from './engine/storage';
import {
  Difficulty,
  GameHudState,
  GameId,
  PlayerLoadout,
  difficultyStarRank,
} from './engine/types';
import {
  EMOTE_ITEMS,
  EmoteId,
  HEADGEAR_ITEMS,
  HeadgearId,
  MOUNT_ITEMS,
  MountId,
  TROPHY_MILESTONES,
  WEAPON_ITEMS,
  WeaponId,
  resolveHeroCustomization,
  rollVictoryChest,
} from './engine/heroCustomization';
import { ClashRoyaleHub } from './components/ClashRoyaleHub';
import ShopModal, { GachaRewardResult, ShopTab } from './components/ShopModal';
import FakeAdModal from './components/FakeAdModal';

// Code-split all 13 playable games for blazing-fast initial Hub load!
const Kingshot = lazy(() => import('./games/Kingshot'));
const HeroSlash = lazy(() => import('./games/HeroSlash'));
const RicochetSniper = lazy(() => import('./games/RicochetSniper'));
const HordeSurvivor = lazy(() => import('./games/HordeSurvivor'));
const ArrowSwarm = lazy(() => import('./games/ArrowSwarm'));
const ParkingJam = lazy(() => import('./games/ParkingJam'));
const TowerDefense = lazy(() => import('./games/TowerDefense'));
const SaveTheDoge = lazy(() => import('./games/SaveTheDoge'));
const DropMerge = lazy(() => import('./games/DropMerge'));
const BridgeBlitz = lazy(() => import('./games/BridgeBlitz'));
const MobCannon = lazy(() => import('./games/MobCannon'));
const TowerMath = lazy(() => import('./games/TowerMath'));
const PullThePin = lazy(() => import('./games/PullThePin'));

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
}

class GameErrorBoundary extends Component<
  { children: ReactNode; resetKey: string; onRetry: () => void; onHome: () => void },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, isChunkError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const msg = error?.message || '';
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed');
    return { hasError: true, isChunkError };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, isChunkError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="stage-loading">
          <span style={{ fontSize: 38 }}>⚠️</span>
          <span>Stage hiccup! Tap to reload.</span>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button
              type="button"
              className="glossy-btn retry"
              style={{ width: 'auto', padding: '8px 16px', fontSize: 13 }}
              onClick={() => {
                if (this.state.isChunkError) {
                  window.location.reload();
                  return;
                }
                this.setState({ hasError: false, isChunkError: false });
                this.props.onRetry();
              }}
            >
              RETRY 🔄
            </button>
            <button
              type="button"
              className="glossy-btn secondary"
              style={{ width: 'auto', padding: '8px 16px', fontSize: 13 }}
              onClick={this.props.onHome}
            >
              HOME 🏠
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface ResultState {
  outcome: 'won' | 'lost';
  coins: number;
  gemsEarned: number;
  trophiesEarned?: number;
  score: number;
  vipBonus?: number;
  doubled?: boolean;
  reason?: string;
}

type FakeAdPurpose = 'vault' | 'double-win' | 'defeat-loot';

export default function App() {
  const [progress, setProgress] = useState<ArcadeProgress>(() => {
    const p = loadProgress();
    audio.setEnabled(p.soundEnabled);
    return p;
  });

  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [activeLevel, setActiveLevel] = useState(1);
  const [restartSignal, setRestartSignal] = useState(0);
  const [result, setResult] = useState<ResultState | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopInitialTab, setShopInitialTab] = useState<ShopTab>('skins');
  const [fakeAdPurpose, setFakeAdPurpose] = useState<FakeAdPurpose | null>(null);
  const [lootToast, setLootToast] = useState<string | null>(null);
  const [hud, setHud] = useState<GameHudState>({
    phase: 'ready',
    level: 1,
    maxLevel: 6,
    score: 0,
    coinsEarned: 0,
  });

  const showLootToast = useCallback((msg: string) => {
    setLootToast(msg);
    window.setTimeout(() => {
      setLootToast((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  const openShop = (tab: ShopTab = 'skins') => {
    audio.unlock();
    audio.playPop(true);
    setShopInitialTab(tab);
    setShopOpen(true);
  };

  const activeMeta = activeGameId
    ? GAME_CATALOG.find((g) => g.id === activeGameId) ?? null
    : null;

  const totalCompleted = useMemo(
    () =>
      Object.values(progress.completedLevels).reduce(
        (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
        0
      ),
    [progress.completedLevels]
  );

  const hasHardcoreWin = useMemo(() => {
    for (const gameDiffs of Object.values(progress.completedByDiff)) {
      for (const diffs of Object.values(gameDiffs || {})) {
        if (diffs.includes('insane') || diffs.includes('nightmare') || diffs.includes('mythic')) {
          return true;
        }
      }
    }
    return false;
  }, [progress.completedByDiff]);

  const vipInfo = getVipTier(progress.vipXp, progress.isVip);
  const todayKey = getTodayKey();
  const hasFreeSpinToday = progress.freeSpinDate !== todayKey;

  const heroCustom = useMemo(
    () =>
      resolveHeroCustomization(
        progress.playerName,
        progress.equippedHeadgear,
        progress.equippedWeapon,
        progress.equippedMount,
        progress.equippedEmote
      ),
    [
      progress.playerName,
      progress.equippedHeadgear,
      progress.equippedWeapon,
      progress.equippedMount,
      progress.equippedEmote,
    ]
  );

  const isAchievementUnlocked = useCallback(
    (achId: string): boolean => {
      switch (achId) {
        case 'ach-first-win':
          return progress.totalWins >= 1 || totalCompleted >= 1;
        case 'ach-five-wins':
          return totalCompleted >= 5;
        case 'ach-doge-hero':
          return (progress.completedLevels['save-the-doge'] || []).length >= 1;
        case 'ach-merge-master':
          return (progress.completedLevels['drop-merge'] || []).length >= 1;
        case 'ach-td-winner':
          return (progress.completedLevels['tower-defense'] || []).includes(1);
        case 'ach-shopaholic':
          return (
            progress.ownedSkins.length > 1 ||
            progress.ownedTrails.length > 1 ||
            progress.ownedThemes.length > 1 ||
            progress.ownedMounts.length > 1 ||
            progress.ownedHeadgear.length > 1 ||
            progress.ownedWeapons.length > 1
          );
        case 'ach-ad-watcher':
          return progress.adsWatched >= 1;
        case 'ach-gacha-roller':
          return progress.totalSpins >= 1 || progress.totalCratesOpened >= 1;
        case 'ach-hardcore':
          return hasHardcoreWin;
        case 'ach-kingshot-gov':
          return (progress.completedLevels.kingshot || []).length >= 1;
        case 'ach-kingshot-ch5': {
          const ksCleared = progress.completedLevels.kingshot || [];
          return ksCleared.includes(5) || ksCleared.length >= 5;
        }
        case 'ach-kingshot-mythic':
          return Object.values(progress.completedByDiff.kingshot || {}).some((diffs) =>
            diffs.includes('mythic')
          );
        case 'ach-slash-parry':
          return (progress.completedLevels['hero-slash'] || []).length >= 1;
        case 'ach-ricochet-ace':
          return (progress.completedLevels['ricochet-sniper'] || []).length >= 1;
        case 'ach-horde-slayer':
          return (progress.completedLevels['horde-survivor'] || []).length >= 1;
        case 'ach-arrow-sniper':
          return (progress.completedLevels['arrow-swarm'] || []).length >= 1;
        case 'ach-parking-pro':
          return (progress.completedLevels['parking-jam'] || []).length >= 1;
        case 'ach-fifteen-clears':
          return totalCompleted >= 15;
        case 'ach-twentyfive-clears':
          return totalCompleted >= 25;
        case 'ach-vip-whale':
          return progress.isVip;
        default:
          return false;
      }
    },
    [progress, totalCompleted, hasHardcoreWin]
  );

  const shopBadgeCount = useMemo(() => {
    let count = 0;
    if (!progress.dailyChestClaimed) count += 1;
    if (hasFreeSpinToday) count += 1;
    for (const ach of ACHIEVEMENTS) {
      if (!isAchievementUnlocked(ach.id)) continue;
      if (!progress.claimedAchievements.includes(ach.id)) count += 1;
      if (progress.hasBattlePass && !progress.claimedPremiumPass.includes(ach.id)) count += 1;
    }
    return count;
  }, [
    progress.dailyChestClaimed,
    progress.claimedAchievements,
    progress.claimedPremiumPass,
    progress.hasBattlePass,
    hasFreeSpinToday,
    isAchievementUnlocked,
  ]);

  const loadout: PlayerLoadout = useMemo(
    () => ({
      unitSkin: getUnitSkin(progress.equippedUnitSkin),
      trailSkin: getTrailSkin(progress.equippedTrailSkin),
      heroCustom,
      isVip: progress.isVip,
      vipTier: vipInfo.tier,
      upgrades: progress.upgrades,
      consumables: progress.consumables,
    }),
    [
      progress.equippedUnitSkin,
      progress.equippedTrailSkin,
      heroCustom,
      progress.isVip,
      vipInfo.tier,
      progress.upgrades,
      progress.consumables,
    ]
  );

  const handleRenamePlayer = (name: string) => {
    audio.playPop(true);
    setProgress((prev) => ({ ...prev, playerName: name.slice(0, 14) || 'Governor' }));
    showLootToast(`👑 Renamed to ${name.slice(0, 14) || 'Governor'}!`);
  };

  const handleSelectHeadgear = (id: HeadgearId) => {
    const item = HEADGEAR_ITEMS.find((h) => h.id === id);
    if (!item) return;
    audio.unlock();
    setProgress((prev) => {
      if (prev.ownedHeadgear.includes(id)) {
        audio.playPop(true);
        return { ...prev, equippedHeadgear: id };
      }
      const cCost = item.priceCoins || 0;
      const gCost = item.priceGems || 0;
      if (prev.coins < cCost || prev.gems < gCost) {
        audio.playGateNegative();
        showLootToast(`Need ${gCost ? `${gCost}💎` : `${cCost}🪙`} to unlock ${item.name}!`);
        return prev;
      }
      audio.playUpgrade();
      showLootToast(`👑 Unlocked & Equipped ${item.name}!`);
      return {
        ...prev,
        coins: prev.coins - cCost,
        gems: prev.gems - gCost,
        ownedHeadgear: [...prev.ownedHeadgear, id],
        equippedHeadgear: id,
      };
    });
  };

  const handleSelectWeapon = (id: WeaponId) => {
    const item = WEAPON_ITEMS.find((w) => w.id === id);
    if (!item) return;
    audio.unlock();
    setProgress((prev) => {
      if (prev.ownedWeapons.includes(id)) {
        audio.playPop(true);
        return { ...prev, equippedWeapon: id };
      }
      const cCost = item.priceCoins || 0;
      const gCost = item.priceGems || 0;
      if (prev.coins < cCost || prev.gems < gCost) {
        audio.playGateNegative();
        showLootToast(`Need ${gCost ? `${gCost}💎` : `${cCost}🪙`} to unlock ${item.name}!`);
        return prev;
      }
      audio.playUpgrade();
      showLootToast(`⚔️ Unlocked & Equipped ${item.name}!`);
      return {
        ...prev,
        coins: prev.coins - cCost,
        gems: prev.gems - gCost,
        ownedWeapons: [...prev.ownedWeapons, id],
        equippedWeapon: id,
      };
    });
  };

  const handleSelectMount = (id: MountId) => {
    const item = MOUNT_ITEMS.find((m) => m.id === id);
    if (!item) return;
    audio.unlock();
    setProgress((prev) => {
      if (prev.ownedMounts.includes(id)) {
        audio.playPop(true);
        return { ...prev, equippedMount: id };
      }
      const cCost = item.priceCoins || 0;
      const gCost = item.priceGems || 0;
      if (prev.coins < cCost || prev.gems < gCost) {
        audio.playGateNegative();
        showLootToast(`Need ${gCost ? `${gCost}💎` : `${cCost}🪙`} to unlock ${item.name}!`);
        return prev;
      }
      audio.playUpgrade();
      showLootToast(`🐴 Unlocked & Mounted ${item.name}!`);
      return {
        ...prev,
        coins: prev.coins - cCost,
        gems: prev.gems - gCost,
        ownedMounts: [...prev.ownedMounts, id],
        equippedMount: id,
      };
    });
  };

  const handleSelectEmote = (id: EmoteId) => {
    const item = EMOTE_ITEMS.find((e) => e.id === id);
    if (!item) return;
    audio.unlock();
    setProgress((prev) => {
      if (prev.ownedEmotes.includes(id)) {
        audio.playPop(true);
        return { ...prev, equippedEmote: id };
      }
      const cCost = item.priceCoins || 0;
      const gCost = item.priceGems || 0;
      if (prev.coins < cCost || prev.gems < gCost) {
        audio.playGateNegative();
        showLootToast(`Need ${gCost ? `${gCost}💎` : `${cCost}🪙`} to unlock ${item.name}!`);
        return prev;
      }
      audio.playUpgrade();
      showLootToast(`${item.icon} Unlocked ${item.name}!`);
      return {
        ...prev,
        coins: prev.coins - cCost,
        gems: prev.gems - gCost,
        ownedEmotes: [...prev.ownedEmotes, id],
        equippedEmote: id,
      };
    });
  };

  const handleOpenChestSlot = (slotIdx: number) => {
    const chest = progress.chestSlots[slotIdx];
    if (!chest) return;
    audio.unlock();
    audio.playWin();
    const coinsWon =
      chest.coinsMin + Math.floor(Math.random() * (chest.coinsMax - chest.coinsMin + 1));
    const gemsWon =
      chest.gemsMin + Math.floor(Math.random() * (chest.gemsMax - chest.gemsMin + 1));
    const ticketWon = Math.random() < chest.ticketsChance ? 1 : 0;

    setProgress((prev) => {
      const nextSlots = [...prev.chestSlots];
      nextSlots[slotIdx] = null;
      return {
        ...prev,
        coins: prev.coins + coinsWon,
        gems: prev.gems + gemsWon,
        tickets: prev.tickets + ticketWon,
        totalCratesOpened: prev.totalCratesOpened + 1,
        chestSlots: nextSlots,
      };
    });
    showLootToast(
      `${chest.icon} ${chest.name}: +${coinsWon}🪙 +${gemsWon}💎${ticketWon ? ' +1🎟️!' : '!'}`
    );
  };

  const handleClaimTrophyMilestone = (trophiesReq: number) => {
    const m = TROPHY_MILESTONES.find((x) => x.trophies === trophiesReq);
    if (!m) return;
    audio.unlock();
    audio.playWin();
    setProgress((prev) => {
      if (prev.trophies < m.trophies || prev.claimedTrophyMilestones.includes(m.trophies)) {
        return prev;
      }
      const ownedHeadgear = m.unlockHeadgear
        ? Array.from(new Set([...prev.ownedHeadgear, m.unlockHeadgear]))
        : prev.ownedHeadgear;
      const ownedMounts = m.unlockMount
        ? Array.from(new Set([...prev.ownedMounts, m.unlockMount]))
        : prev.ownedMounts;
      return {
        ...prev,
        coins: prev.coins + m.coins,
        gems: prev.gems + m.gems,
        tickets: prev.tickets + (m.tickets || 0),
        ownedHeadgear,
        ownedMounts,
        claimedTrophyMilestones: [...prev.claimedTrophyMilestones, m.trophies],
      };
    });
    showLootToast(`🏆 Claimed ${m.title}: +${m.coins}🪙 +${m.gems}💎!`);
  };

  useEffect(() => {
    saveProgress(progress);
    audio.setEnabled(progress.soundEnabled);
  }, [progress]);

  const toggleSound = () => {
    audio.unlock();
    setProgress((prev) => {
      const next = !prev.soundEnabled;
      audio.setEnabled(next);
      if (next) audio.playPop(true);
      return { ...prev, soundEnabled: next };
    });
  };

  const setDifficulty = (difficulty: Difficulty) => {
    audio.unlock();
    audio.playPop(true);
    setProgress((prev) => ({ ...prev, difficulty }));
  };

  const handleConsumeItem = useCallback((itemId: string) => {
    setProgress((prev) => {
      const current = prev.consumables[itemId] || 0;
      if (current <= 0) return prev;
      return {
        ...prev,
        consumables: {
          ...prev.consumables,
          [itemId]: current - 1,
        },
      };
    });
  }, []);

  // Shop handlers
  const handleSelectUnitSkin = (skinId: string) => {
    const skin = UNIT_SKINS.find((s) => s.id === skinId);
    if (!skin) return;
    audio.unlock();
    setProgress((prev) => {
      if (prev.ownedSkins.includes(skinId)) {
        audio.playPop(true);
        return { ...prev, equippedUnitSkin: skinId };
      }
      if (skin.requiresVip && !prev.isVip) return prev;
      if (skin.requiresWhale && !prev.isWhale) return prev;
      const cCost = skin.priceCoins || 0;
      const gCost = skin.priceGems || 0;
      if (prev.coins < cCost || prev.gems < gCost) {
        audio.playGateNegative();
        return prev;
      }
      audio.playUpgrade();
      return {
        ...prev,
        coins: prev.coins - cCost,
        gems: prev.gems - gCost,
        ownedSkins: [...prev.ownedSkins, skinId],
        equippedUnitSkin: skinId,
      };
    });
  };

  const handleSelectTrailSkin = (trailId: string) => {
    const trail = TRAIL_SKINS.find((t) => t.id === trailId);
    if (!trail) return;
    audio.unlock();
    setProgress((prev) => {
      if (prev.ownedTrails.includes(trailId)) {
        audio.playPop(true);
        return { ...prev, equippedTrailSkin: trailId };
      }
      if (trail.requiresVip && !prev.isVip) return prev;
      const cCost = trail.priceCoins || 0;
      const gCost = trail.priceGems || 0;
      if (prev.coins < cCost || prev.gems < gCost) {
        audio.playGateNegative();
        return prev;
      }
      audio.playUpgrade();
      return {
        ...prev,
        coins: prev.coins - cCost,
        gems: prev.gems - gCost,
        ownedTrails: [...prev.ownedTrails, trailId],
        equippedTrailSkin: trailId,
      };
    });
  };

  const handleSelectTheme = (themeId: string) => {
    const theme = CABINET_THEMES.find((t) => t.id === themeId);
    if (!theme) return;
    audio.unlock();
    setProgress((prev) => {
      if (prev.ownedThemes.includes(themeId)) {
        audio.playPop(true);
        return { ...prev, equippedTheme: themeId };
      }
      if (theme.requiresVip && !prev.isVip) return prev;
      const cCost = theme.priceCoins || 0;
      const gCost = theme.priceGems || 0;
      if (prev.coins < cCost || prev.gems < gCost) {
        audio.playGateNegative();
        return prev;
      }
      audio.playUpgrade();
      return {
        ...prev,
        coins: prev.coins - cCost,
        gems: prev.gems - gCost,
        ownedThemes: [...prev.ownedThemes, themeId],
        equippedTheme: themeId,
      };
    });
  };

  const handleBuyUpgrade = (upgradeId: string) => {
    const upg = GAME_UPGRADES.find((u) => u.id === upgradeId);
    if (!upg) return;
    audio.unlock();
    setProgress((prev) => {
      const curLvl = prev.upgrades[upgradeId] || 0;
      if (curLvl >= upg.maxLevel) return prev;
      if (upg.requiresVip && !prev.isVip) return prev;
      const cCost = upg.costsCoins ? upg.costsCoins[curLvl] || 0 : 0;
      const gCost = upg.costsGems ? upg.costsGems[curLvl] || 0 : 0;
      if (prev.coins < cCost || prev.gems < gCost) {
        audio.playGateNegative();
        return prev;
      }
      audio.playUpgrade();
      return {
        ...prev,
        coins: prev.coins - cCost,
        gems: prev.gems - gCost,
        upgrades: { ...prev.upgrades, [upgradeId]: curLvl + 1 },
      };
    });
  };

  const handleBuyConsumable = (consumableId: string) => {
    const item = CONSUMABLES.find((c) => c.id === consumableId);
    if (!item) return;
    audio.unlock();
    setProgress((prev) => {
      const cCost = item.priceCoins || 0;
      const gCost = item.priceGems || 0;
      if (prev.coins < cCost || prev.gems < gCost) {
        audio.playGateNegative();
        return prev;
      }
      audio.playCoin();
      return {
        ...prev,
        coins: prev.coins - cCost,
        gems: prev.gems - gCost,
        consumables: {
          ...prev.consumables,
          [consumableId]: (prev.consumables[consumableId] || 0) + item.packSize,
        },
      };
    });
  };

  const handlePurchaseGemPack = (packId: string) => {
    const pack = GEM_PACKS.find((p) => p.id === packId);
    if (!pack) return;
    audio.unlock();
    audio.playJackpot();
    setProgress((prev) => {
      if (pack.oneTime && prev.purchasedPackIds.includes(pack.id)) return prev;
      const ownedSkins = [...prev.ownedSkins];
      if (pack.bonusSkinId && !ownedSkins.includes(pack.bonusSkinId)) {
        ownedSkins.push(pack.bonusSkinId);
      }
      if (pack.grantsWhale && !ownedSkins.includes('infernal-overlord')) {
        ownedSkins.push('infernal-overlord');
      }
      const nextConsumables = { ...prev.consumables };
      if (pack.bonusNukes) nextConsumables['td-nuke'] = (nextConsumables['td-nuke'] || 0) + pack.bonusNukes;
      if (pack.bonusZappers) nextConsumables['sd-bug-zapper'] = (nextConsumables['sd-bug-zapper'] || 0) + pack.bonusZappers;
      if (pack.bonusHammers) nextConsumables['dm-hammer'] = (nextConsumables['dm-hammer'] || 0) + pack.bonusHammers;

      return {
        ...prev,
        gems: prev.gems + pack.gems,
        coins: prev.coins + pack.bonusCoins,
        tickets: prev.tickets + (pack.bonusTickets || 0),
        vipXp: prev.vipXp + pack.vipXp,
        isVip: prev.isVip || Boolean(pack.grantsVip) || prev.vipXp + pack.vipXp >= 100,
        isWhale: prev.isWhale || Boolean(pack.grantsWhale),
        hasBattlePass: prev.hasBattlePass || Boolean(pack.grantsBattlePass),
        hasNoAdsPass: prev.hasNoAdsPass || Boolean(pack.grantsNoAds),
        ownedSkins,
        equippedUnitSkin: pack.bonusSkinId ? pack.bonusSkinId : prev.equippedUnitSkin,
        consumables: nextConsumables,
        purchasedPackIds: prev.purchasedPackIds.includes(pack.id)
          ? prev.purchasedPackIds
          : [...prev.purchasedPackIds, pack.id],
      };
    });
  };

  const handleClaimDailyChest = () => {
    audio.unlock();
    setProgress((prev) => {
      const today = getTodayKey();
      if (prev.dailyChestDate === today) return prev;
      const yesterday = getYesterdayKey();
      const nextStreak = prev.dailyChestDate === yesterday ? prev.dailyStreak + 1 : 1;
      const dayReward = DAILY_CALENDAR[(nextStreak - 1) % DAILY_CALENDAR.length];
      audio.playWin();
      return {
        ...prev,
        coins: prev.coins + dayReward.coins,
        gems: prev.gems + dayReward.gems,
        tickets: prev.tickets + (dayReward.tickets || 0),
        consumables: dayReward.nukes
          ? {
              ...prev.consumables,
              'td-nuke': (prev.consumables['td-nuke'] || 0) + dayReward.nukes,
            }
          : prev.consumables,
        dailyChestClaimed: true,
        dailyChestDate: today,
        dailyStreak: nextStreak,
      };
    });
  };

  const handleSmashPiggyBank = () => {
    setProgress((prev) => {
      if (prev.piggyGems <= 0) return prev;
      return {
        ...prev,
        gems: prev.gems + prev.piggyGems,
        piggyGems: 0,
        vipXp: prev.vipXp + 120,
        isVip: prev.isVip || prev.vipXp + 120 >= 100,
      };
    });
  };

  const handleSpinWheelResult = (wedge: WheelWedge, usedFree: boolean, usedTicket: boolean) => {
    setProgress((prev) => {
      const today = getTodayKey();
      let gems = prev.gems;
      let tickets = prev.tickets;
      if (usedTicket) tickets = Math.max(0, tickets - 1);
      else if (!usedFree) gems = Math.max(0, gems - 40);

      const nextConsumables = { ...prev.consumables };
      if (wedge.consumableId && wedge.consumableQty) {
        nextConsumables[wedge.consumableId] =
          (nextConsumables[wedge.consumableId] || 0) + wedge.consumableQty;
      }
      const nextSkins = [...prev.ownedSkins];
      if (wedge.skinId && !nextSkins.includes(wedge.skinId)) {
        nextSkins.push(wedge.skinId);
      }

      return {
        ...prev,
        coins: prev.coins + (wedge.coins || 0),
        gems: gems + (wedge.gems || 0),
        tickets: tickets + (wedge.tickets || 0),
        consumables: nextConsumables,
        ownedSkins: nextSkins,
        freeSpinDate: usedFree ? today : prev.freeSpinDate,
        totalSpins: prev.totalSpins + 1,
      };
    });
  };

  const handleOpenCrate = (
    crateId: GachaCrateDef['id'],
    useTicket: boolean
  ): GachaRewardResult | null => {
    const crate = GACHA_CRATES.find((c) => c.id === crateId);
    if (!crate) return null;

    let coins = progress.coins;
    let gems = progress.gems;
    let tickets = progress.tickets;
    if (useTicket) {
      if (tickets < 1) return null;
      tickets -= 1;
    } else {
      if (crate.priceCoins && coins < crate.priceCoins) return null;
      if (crate.priceGems && gems < crate.priceGems) return null;
      coins -= crate.priceCoins || 0;
      gems -= crate.priceGems || 0;
    }

    const nextSkins = [...progress.ownedSkins];
    const nextTrails = [...progress.ownedTrails];
    const nextConsumables = { ...progress.consumables };
    let nextPity = progress.gachaPity;
    let reward: GachaRewardResult;

    const unownedSkins = UNIT_SKINS.filter((s) => !s.requiresWhale && !nextSkins.includes(s.id));
    const unownedTrails = TRAIL_SKINS.filter((t) => !nextTrails.includes(t.id));

    const roll = Math.random();
    const guaranteedMythic = crateId === 'mythic' && nextPity >= 4;

    if (
      guaranteedMythic ||
      (crateId === 'mythic' && roll < 0.45) ||
      (crateId === 'epic' && roll < 0.28) ||
      (crateId === 'bronze' && roll < 0.1)
    ) {
      nextPity = 0;
      if (unownedSkins.length > 0 && (Math.random() < 0.65 || unownedTrails.length === 0)) {
        const picked = unownedSkins[Math.floor(Math.random() * unownedSkins.length)];
        nextSkins.push(picked.id);
        reward = {
          title: `NEW SKIN: ${picked.name}!`,
          subtitle: `${picked.tagline} — Ready to equip in SKINS!`,
          icon: '🛡️',
          rarity: crateId === 'mythic' ? 'mythic' : 'epic',
        };
      } else if (unownedTrails.length > 0) {
        const picked = unownedTrails[Math.floor(Math.random() * unownedTrails.length)];
        nextTrails.push(picked.id);
        reward = {
          title: `NEW TRAIL: ${picked.name}!`,
          subtitle: `${picked.tagline} — Ready to equip in SKINS!`,
          icon: '✨',
          rarity: crateId === 'mythic' ? 'mythic' : 'epic',
        };
      } else {
        const dupGems = crateId === 'mythic' ? 420 : crateId === 'epic' ? 180 : 65;
        gems += dupGems;
        reward = {
          title: `💎 +${dupGems} JACKPOT GEMS!`,
          subtitle: 'Collection Duplicate Bonus!',
          icon: '💎',
          rarity: crateId === 'mythic' ? 'mythic' : 'epic',
        };
      }
    } else if (roll < 0.72) {
      if (crateId === 'mythic') nextPity += 1;
      const pick = CONSUMABLES[Math.floor(Math.random() * CONSUMABLES.length)];
      const qty = crateId === 'mythic' ? 5 : crateId === 'epic' ? 3 : 2;
      nextConsumables[pick.id] = (nextConsumables[pick.id] || 0) + qty;
      const bonusG = crateId === 'mythic' ? 95 : crateId === 'epic' ? 35 : 10;
      gems += bonusG;
      reward = {
        title: `${pick.icon} +${qty} ${pick.name}`,
        subtitle: `Plus +${bonusG} 💎 Bonus Gems!`,
        icon: pick.icon,
        rarity: crateId === 'mythic' ? 'epic' : 'common',
      };
    } else {
      if (crateId === 'mythic') nextPity += 1;
      const cGain = crateId === 'mythic' ? 1400 : crateId === 'epic' ? 550 : 320;
      const gGain = crateId === 'mythic' ? 160 : crateId === 'epic' ? 65 : 22;
      coins += cGain;
      gems += gGain;
      reward = {
        title: `💰 +${cGain} 🪙 & +${gGain} 💎`,
        subtitle: 'Vault Treasure Jackpot!',
        icon: '💰',
        rarity: crateId === 'mythic' ? 'epic' : 'common',
      };
    }

    setProgress((prev) => ({
      ...prev,
      coins,
      gems,
      tickets,
      ownedSkins: nextSkins,
      ownedTrails: nextTrails,
      consumables: nextConsumables,
      gachaPity: nextPity,
      totalCratesOpened: prev.totalCratesOpened + 1,
    }));

    return reward;
  };

  const handleClaimAchievement = (achId: string, track: 'free' | 'premium') => {
    const ach = ACHIEVEMENTS.find((a) => a.id === achId);
    if (!ach || !isAchievementUnlocked(achId)) return;
    audio.unlock();
    setProgress((prev) => {
      if (track === 'free') {
        if (prev.claimedAchievements.includes(achId)) return prev;
        audio.playCoin();
        return {
          ...prev,
          coins: prev.coins + ach.rewardCoins,
          gems: prev.gems + ach.rewardGems,
          claimedAchievements: [...prev.claimedAchievements, achId],
        };
      } else {
        if (!prev.hasBattlePass || prev.claimedPremiumPass.includes(achId)) return prev;
        audio.playJackpot();
        const nextSkins = [...prev.ownedSkins];
        if (ach.premiumSkinId && !nextSkins.includes(ach.premiumSkinId)) {
          nextSkins.push(ach.premiumSkinId);
        }
        return {
          ...prev,
          coins: prev.coins + ach.premiumCoins,
          gems: prev.gems + ach.premiumGems,
          tickets: prev.tickets + (ach.premiumTickets || 0),
          ownedSkins: nextSkins,
          claimedPremiumPass: [...prev.claimedPremiumPass, achId],
        };
      }
    });
  };

  const handleCompleteFakeAd = () => {
    audio.unlock();
    audio.playWin();
    const purpose = fakeAdPurpose;
    setFakeAdPurpose(null);

    if (purpose === 'double-win' && result && result.outcome === 'won' && !result.doubled) {
      const extraCoins = result.coins;
      setResult((prev) => (prev ? { ...prev, coins: prev.coins + extraCoins, doubled: true } : prev));
      setProgress((prev) => ({
        ...prev,
        coins: prev.coins + extraCoins,
        gems: prev.gems + 15,
        adsWatched: prev.adsWatched + 1,
      }));
      return;
    }

    setProgress((prev) => ({
      ...prev,
      gems: prev.gems + 50,
      coins: prev.coins + 200,
      adsWatched: prev.adsWatched + 1,
    }));
  };

  const launchGame = (id: GameId) => {
    audio.unlock();
    audio.playPop(true);
    const meta = GAME_CATALOG.find((g) => g.id === id)!;
    const unlocked = Math.min(progress.unlockedLevels[id] || 1, meta.maxLevel);
    setActiveGameId(id);
    setActiveLevel(unlocked);
    setResult(null);
    setRestartSignal((s) => s + 1);
    setHud({
      phase: 'ready',
      level: unlocked,
      maxLevel: meta.maxLevel,
      score: 0,
      coinsEarned: 0,
    });
  };

  const handleRestart = useCallback(() => {
    audio.unlock();
    audio.playPop(false);
    setResult(null);
    setRestartSignal((s) => s + 1);
  }, []);

  const handleSelectLevel = (lvl: number) => {
    if (!activeMeta) return;
    audio.unlock();
    audio.playPop(true);
    setActiveLevel(lvl);
    setResult(null);
    setRestartSignal((s) => s + 1);
  };

  const handleWin = useCallback(
    (coins: number, score: number) => {
      if (!activeGameId || !activeMeta) return;
      const baseCoins = Math.max(0, Math.round(coins));
      const coinMagnetMult = 1 + (progress.upgrades['global-coin-mult'] || 0) * 0.15;
      const boostedBase = Math.round(baseCoins * coinMagnetMult);
      const vipBonus = vipInfo.coinBonusPct > 0 ? Math.round(boostedBase * (vipInfo.coinBonusPct / 100)) : 0;
      const totalCoins = boostedBase + vipBonus;
      const gemHunterBonus = (progress.upgrades['global-gem-hunter'] || 0) * 3;
      const diff = progress.difficulty;

      const existingDiffsForLvl = (progress.completedByDiff[activeGameId] || {})[activeLevel] || [];
      const isFirstClearThisDiff = !existingDiffsForLvl.includes(diff);
      const diffGemBonus = isFirstClearThisDiff
        ? diff === 'mythic'
          ? 45
          : diff === 'nightmare'
            ? 28
            : diff === 'insane'
              ? 18
              : diff === 'hard'
                ? 12
                : 8
        : 3;
      const computedGems = diffGemBonus + gemHunterBonus;
      const trophiesEarned =
        diff === 'mythic'
          ? 110
          : diff === 'nightmare'
            ? 75
            : diff === 'insane'
              ? 55
              : diff === 'hard'
                ? 40
                : 30;

      setProgress((prev) => {
        const currentUnlocked = prev.unlockedLevels[activeGameId] || 1;
        const nextUnlocked = Math.min(
          activeMeta.maxLevel,
          Math.max(currentUnlocked, activeLevel + 1)
        );
        const existingCompleted = prev.completedLevels[activeGameId] || [];
        const isFirstClearAny = !existingCompleted.includes(activeLevel);
        const nextCompleted = isFirstClearAny
          ? [...existingCompleted, activeLevel].sort((a, b) => a - b)
          : existingCompleted;

        const gameDiffMap = { ...(prev.completedByDiff[activeGameId] || {}) };
        const lvlDiffs = gameDiffMap[activeLevel] || [];
        if (!lvlDiffs.includes(diff)) {
          gameDiffMap[activeLevel] = [...lvlDiffs, diff];
        }

        const bestScore = Math.max(prev.highScores[activeGameId] || 0, score);
        const piggyAdd =
          diff === 'mythic' ? 35 : diff === 'nightmare' ? 24 : diff === 'insane' ? 18 : 12;
        const nextChests = [...prev.chestSlots];
        const emptyIdx = nextChests.findIndex((c) => c === null);
        if (emptyIdx !== -1) {
          nextChests[emptyIdx] = rollVictoryChest(
            diff === 'mythic' ? 'nightmare' : diff,
            `${prev.totalWins + 1}`
          );
        }

        return {
          ...prev,
          trophies: prev.trophies + trophiesEarned,
          chestSlots: nextChests,
          coins: prev.coins + totalCoins,
          gems: prev.gems + computedGems,
          piggyGems: Math.min(500, prev.piggyGems + piggyAdd),
          totalWins: (prev.totalWins || 0) + 1,
          unlockedLevels: {
            ...prev.unlockedLevels,
            [activeGameId]: nextUnlocked,
          },
          completedLevels: {
            ...prev.completedLevels,
            [activeGameId]: nextCompleted,
          },
          completedByDiff: {
            ...prev.completedByDiff,
            [activeGameId]: gameDiffMap,
          },
          highScores: {
            ...prev.highScores,
            [activeGameId]: bestScore,
          },
        };
      });

      setResult({
        outcome: 'won',
        coins: totalCoins,
        gemsEarned: computedGems,
        trophiesEarned,
        score,
        vipBonus,
        doubled: false,
      });
    },
    [
      activeGameId,
      activeMeta,
      activeLevel,
      progress.difficulty,
      progress.upgrades,
      progress.completedByDiff,
      vipInfo.coinBonusPct,
    ]
  );

  const handleLose = useCallback((reason?: string) => {
    setResult({ outcome: 'lost', coins: 0, gemsEarned: 0, score: 0, reason });
  }, []);

  const handleNextLevel = () => {
    if (!activeMeta) return;
    audio.unlock();
    audio.playPop(true);
    const nextLvl = activeLevel < activeMeta.maxLevel ? activeLevel + 1 : 1;
    setActiveLevel(nextLvl);
    setResult(null);
    setRestartSignal((s) => s + 1);
  };

  const goHome = () => {
    audio.playPop(false);
    setActiveGameId(null);
    setResult(null);
  };

  const isGamePaused = shopOpen || fakeAdPurpose !== null;

  useEffect(() => {
    if (!activeGameId || isGamePaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        handleRestart();
      } else if (e.key === 'Escape' && activeGameId !== 'tower-defense') {
        goHome();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGameId, handleRestart, isGamePaused]);

  const activeCompleted = activeGameId ? progress.completedLevels[activeGameId] || [] : [];
  const activeDiffMap = activeGameId ? progress.completedByDiff[activeGameId] || {} : {};
  const starCount = difficultyStarRank(progress.difficulty);

  return (
    <div className={`arcade-shell ${progress.equippedTheme}`}>
      <div className={`phone-frame ${progress.equippedTheme}`}>
        {!activeGameId || !activeMeta ? (
          <ClashRoyaleHub
            progress={progress}
            unitSkin={loadout.unitSkin}
            trailSkin={loadout.trailSkin}
            heroCustom={heroCustom}
            vipInfo={vipInfo}
            totalCompleted={totalCompleted}
            hasFreeSpinToday={hasFreeSpinToday}
            shopBadgeCount={shopBadgeCount}
            lootToast={lootToast}
            isAchievementUnlocked={isAchievementUnlocked}
            onLaunchGame={launchGame}
            onSetDifficulty={setDifficulty}
            onToggleSound={toggleSound}
            onOpenShopModal={openShop}
            onOpenChestSlot={handleOpenChestSlot}
            onClaimTrophyMilestone={handleClaimTrophyMilestone}
            onClaimAchievement={handleClaimAchievement}
            onClaimDailyChest={handleClaimDailyChest}
            onBuyUpgrade={handleBuyUpgrade}
            onBuyConsumable={handleBuyConsumable}
            onSelectTheme={handleSelectTheme}
            onOpenFakeAd={() => setFakeAdPurpose('vault')}
            onRename={handleRenamePlayer}
            onSelectHeadgear={handleSelectHeadgear}
            onSelectWeapon={handleSelectWeapon}
            onSelectMount={handleSelectMount}
            onSelectEmote={handleSelectEmote}
            onSelectUnitSkin={handleSelectUnitSkin}
            onSelectTrailSkin={handleSelectTrailSkin}
          />
        ) : (
          <>
            <div className="game-topbar">
              <button
                type="button"
                className="icon-btn"
                onClick={goHome}
                title="Back to Arcade"
                aria-label="Back to Arcade"
              >
                🏠
              </button>

              <div className="game-topbar-center">
                <div className="game-topbar-title">
                  <span>{activeMeta.title}</span>
                  <span className="level-chip">
                    LVL {activeLevel}/{activeMeta.maxLevel}
                  </span>
                  {progress.difficulty !== 'normal' && (
                    <span className={`diff-mini ${progress.difficulty}`}>
                      {progress.difficulty === 'mythic'
                        ? '🔥 MYTHIC'
                        : progress.difficulty === 'nightmare'
                          ? '💀 NM'
                          : progress.difficulty.toUpperCase()}
                    </span>
                  )}
                </div>
                {typeof hud.progress === 'number' ? (
                  <div className="hud-progress-track">
                    <div
                      className="hud-progress-fill"
                      style={{
                        width: `${Math.max(0, Math.min(100, Math.round(hud.progress * 100)))}%`,
                      }}
                    />
                  </div>
                ) : hud.headline ? (
                  <div className="hud-headline">{hud.headline}</div>
                ) : null}
              </div>

              <div className="topbar-right">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => openShop('boosts')}
                  title="Open Shop (Pauses Game)"
                  aria-label="Open Shop"
                >
                  🛒
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleRestart}
                  title="Restart Level (R)"
                  aria-label="Restart Level"
                >
                  🔄
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={toggleSound}
                  title={progress.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                  aria-label="Toggle sound"
                >
                  {progress.soundEnabled ? '🔊' : '🔇'}
                </button>
              </div>
            </div>

            <div className="game-stage-wrap">
              {hud.badge && <div className="game-badge-float">{hud.badge}</div>}

              <GameErrorBoundary
                resetKey={`${activeGameId}-${activeLevel}-${restartSignal}`}
                onRetry={handleRestart}
                onHome={goHome}
              >
              <Suspense
                fallback={
                  <div className="stage-loading">
                    <span style={{ fontSize: 38 }}>{activeMeta.icon}</span>
                    <span>Loading {activeMeta.title}...</span>
                  </div>
                }
              >
                {activeGameId === 'kingshot' && (
                  <Kingshot
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'hero-slash' && (
                  <HeroSlash
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'ricochet-sniper' && (
                  <RicochetSniper
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'horde-survivor' && (
                  <HordeSurvivor
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'arrow-swarm' && (
                  <ArrowSwarm
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'parking-jam' && (
                  <ParkingJam
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'tower-defense' && (
                  <TowerDefense
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'save-the-doge' && (
                  <SaveTheDoge
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'drop-merge' && (
                  <DropMerge
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'bridge-blitz' && (
                  <BridgeBlitz
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'mob-cannon' && (
                  <MobCannon
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'tower-math' && (
                  <TowerMath
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
                {activeGameId === 'pull-the-pin' && (
                  <PullThePin
                    level={activeLevel}
                    soundEnabled={progress.soundEnabled}
                    difficulty={progress.difficulty}
                    loadout={loadout}
                    paused={isGamePaused}
                    onConsumeItem={handleConsumeItem}
                    onHudChange={setHud}
                    onWin={handleWin}
                    onLose={handleLose}
                    restartSignal={restartSignal}
                  />
                )}
              </Suspense>
              </GameErrorBoundary>

              {result && (
                <div className="result-overlay">
                  <div className="result-card">
                    <div className="result-emoji">
                      {result.outcome === 'won' ? '🏆' : '💥'}
                    </div>
                    <h2 className={`result-title ${result.outcome}`}>
                      {result.outcome === 'won' ? 'VICTORY!' : 'DEFEAT!'}
                    </h2>
                    {result.outcome === 'won' && (
                      <div className="result-stars" aria-label="Difficulty mastery stars">
                        {progress.difficulty === 'mythic'
                          ? '🔥⭐⭐⭐⭐⭐'
                          : progress.difficulty === 'nightmare'
                            ? '💀⭐⭐⭐'
                            : '⭐'.repeat(starCount)}
                      </div>
                    )}
                    <p className="result-msg">
                      {result.outcome === 'won'
                        ? activeLevel < activeMeta.maxLevel
                          ? `Level ${activeLevel} conquered on ${progress.difficulty.toUpperCase()}!`
                          : `You conquered all ${activeMeta.maxLevel} levels of ${activeMeta.title}!`
                        : result.reason || 'So close! Grab a boost in the Shop or try again!'}
                    </p>

                    {result.outcome === 'won' && (
                      <div className="result-stats">
                        <div className="stat-chip">
                          +{result.coins.toLocaleString()} 🪙
                          {result.vipBonus ? ` (+${result.vipBonus} VIP)` : ''}
                        </div>
                        <div className="stat-chip" style={{ color: '#67e8f9' }}>
                          +{result.gemsEarned} 💎
                        </div>
                        {result.trophiesEarned ? (
                          <div className="stat-chip" style={{ color: '#fde047' }}>
                            +{result.trophiesEarned} 🏆
                          </div>
                        ) : null}
                        <div className="stat-chip">
                          SCORE {result.score.toLocaleString()}
                        </div>
                      </div>
                    )}

                    <div className="result-actions">
                      {result.outcome === 'won' ? (
                        <>
                          {!result.doubled && (
                            <button
                              type="button"
                              className="glossy-btn ad-boost"
                              onClick={() => {
                                audio.unlock();
                                audio.playPop(true);
                                setFakeAdPurpose('double-win');
                              }}
                            >
                              📺 {progress.hasNoAdsPass ? 'INSTANT' : '3s AD'}: 2× COINS (+{result.coins} 🪙)
                            </button>
                          )}
                          <button
                            type="button"
                            className="glossy-btn primary"
                            onClick={handleNextLevel}
                          >
                            {activeLevel < activeMeta.maxLevel
                              ? `NEXT LEVEL (${activeLevel + 1}) ▶`
                              : 'PLAY AGAIN FROM LVL 1 ▶'}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="glossy-btn retry"
                            onClick={handleRestart}
                          >
                            TRY AGAIN 🔄
                          </button>
                          <button
                            type="button"
                            className="glossy-btn ad-boost"
                            onClick={() => {
                              audio.unlock();
                              audio.playPop(true);
                              setFakeAdPurpose('defeat-loot');
                            }}
                          >
                            📺 FREE LOOT (+50 💎 &amp; +200 🪙)
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="glossy-btn secondary"
                        onClick={() => openShop('boosts')}
                      >
                        🛒 BOOSTS, GACHA &amp; SKINS
                      </button>
                      <button type="button" className="glossy-btn secondary" onClick={goHome}>
                        ⚔️ BACK TO ARENA HUB ({GAME_CATALOG.length} GAMES)
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="game-bottom-hint">
              <span>{activeMeta.controlsHint}</span>
              <div
                className={`level-switcher ${activeMeta.maxLevel > 15 ? 'grid-10' : ''}`}
                title="Jump to any level"
              >
                {Array.from({ length: activeMeta.maxLevel }, (_, idx) => {
                  const lvl = idx + 1;
                  const done = activeCompleted.includes(lvl);
                  const diffs = activeDiffMap[lvl] || [];
                  const isMythic = diffs.includes('mythic');
                  const isMaster =
                    isMythic || diffs.includes('insane') || diffs.includes('nightmare');
                  return (
                    <button
                      key={lvl}
                      type="button"
                      className={`lvl-dot ${lvl === activeLevel ? 'active' : ''} ${
                        done ? 'cleared' : ''
                      } ${isMaster ? 'master' : ''} ${isMythic ? 'mythic' : ''}`}
                      onClick={() => handleSelectLevel(lvl)}
                      title={
                        diffs.length > 0
                          ? `Level ${lvl} cleared on: ${diffs.join(', ').toUpperCase()}`
                          : `Jump to Level ${lvl}`
                      }
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {shopOpen && (
          <ShopModal
            progress={progress}
            initialTab={shopInitialTab}
            onClose={() => setShopOpen(false)}
            onSelectUnitSkin={handleSelectUnitSkin}
            onSelectTrailSkin={handleSelectTrailSkin}
            onSelectTheme={handleSelectTheme}
            onBuyUpgrade={handleBuyUpgrade}
            onBuyConsumable={handleBuyConsumable}
            onPurchaseGemPack={handlePurchaseGemPack}
            onClaimDailyChest={handleClaimDailyChest}
            onSmashPiggyBank={handleSmashPiggyBank}
            onClaimAchievement={handleClaimAchievement}
            onSpinWheelResult={handleSpinWheelResult}
            onOpenCrate={handleOpenCrate}
            onOpenFakeAd={() => setFakeAdPurpose('vault')}
            isAchievementUnlocked={isAchievementUnlocked}
          />
        )}

        {fakeAdPurpose && (
          <FakeAdModal
            instantSkip={progress.hasNoAdsPass}
            rewardLabel={
              fakeAdPurpose === 'double-win' && result
                ? `🎁 CLAIM 2× COINS (+${result.coins} 🪙 & +15 💎)`
                : '🎁 CLAIM +50 💎 & +200 🪙'
            }
            onComplete={handleCompleteFakeAd}
            onCancel={() => setFakeAdPurpose(null)}
          />
        )}
      </div>
    </div>
  );
}
