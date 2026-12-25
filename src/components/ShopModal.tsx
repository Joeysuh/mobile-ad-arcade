import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../engine/audio';
import { GAME_CATALOG } from '../engine/catalog';
import {
  ACHIEVEMENTS,
  CABINET_THEMES,
  CONSUMABLES,
  DAILY_CALENDAR,
  GACHA_CRATES,
  GAME_UPGRADES,
  GEM_PACKS,
  GachaCrateDef,
  GemPackDef,
  TRAIL_SKINS,
  UNIT_SKINS,
  WHEEL_WEDGES,
  WheelWedge,
  getVipTier,
} from '../engine/shop';
import { ArcadeProgress, getTodayKey } from '../engine/storage';
import { GameId, GameMeta } from '../engine/types';
import './shop.css';

export interface GachaRewardResult {
  title: string;
  subtitle: string;
  icon: string;
  rarity: 'common' | 'epic' | 'mythic';
}

export interface ShopModalProps {
  progress: ArcadeProgress;
  initialTab?: ShopTab;
  onClose: () => void;
  onSelectUnitSkin: (skinId: string) => void;
  onSelectTrailSkin: (trailId: string) => void;
  onSelectTheme: (themeId: string) => void;
  onBuyUpgrade: (upgradeId: string) => void;
  onBuyConsumable: (consumableId: string) => void;
  onPurchaseGemPack: (packId: string) => void;
  onClaimDailyChest: () => void;
  onSmashPiggyBank: () => void;
  onClaimAchievement: (achId: string, track: 'free' | 'premium') => void;
  onSpinWheelResult: (wedge: WheelWedge, usedFree: boolean, usedTicket: boolean) => void;
  onOpenCrate: (crateId: GachaCrateDef['id'], useTicket: boolean) => GachaRewardResult | null;
  onOpenFakeAd: () => void;
  isAchievementUnlocked: (achId: string) => boolean;
}

export type ShopTab = 'skins' | 'boosts' | 'gacha' | 'vault' | 'pass';

interface ToastState {
  message: string;
  tone: 'success' | 'warn';
}

export default function ShopModal({
  progress,
  initialTab = 'skins',
  onClose,
  onSelectUnitSkin,
  onSelectTrailSkin,
  onSelectTheme,
  onBuyUpgrade,
  onBuyConsumable,
  onPurchaseGemPack,
  onClaimDailyChest,
  onSmashPiggyBank,
  onClaimAchievement,
  onSpinWheelResult,
  onOpenCrate,
  onOpenFakeAd,
  isAchievementUnlocked,
}: ShopModalProps) {
  const [activeTab, setActiveTab] = useState<ShopTab>(initialTab);
  const [boostFilter, setBoostFilter] = useState<'all' | 'global' | GameId>('all');
  const [checkoutPack, setCheckoutPack] = useState<GemPackDef | null>(null);
  const [piggyConfirmOpen, setPiggyConfirmOpen] = useState(false);
  const [gachaReveal, setGachaReveal] = useState<GachaRewardResult | null>(null);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Lucky Wheel animation state
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);

  // Live Flash Sale countdown (4m 59s rolling parody urgency!)
  const [flashSec, setFlashSec] = useState(299);

  const toastTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const wheelTimerRef = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const todayKey = getTodayKey();
  const hasFreeSpinToday = progress.freeSpinDate !== todayKey;
  const vipInfo = getVipTier(progress.vipXp, progress.isVip);

  useEffect(() => {
    const id = window.setInterval(() => {
      setFlashSec((prev) => (prev <= 1 ? 299 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const gameMetaById = useMemo(() => {
    const map = new Map<GameId, GameMeta>();
    for (const meta of GAME_CATALOG) map.set(meta.id, meta);
    return map;
  }, []);

  const claimablePassCount = useMemo(() => {
    let count = 0;
    for (const ach of ACHIEVEMENTS) {
      if (!isAchievementUnlocked(ach.id)) continue;
      if (!progress.claimedAchievements.includes(ach.id)) count += 1;
      if (progress.hasBattlePass && !progress.claimedPremiumPass.includes(ach.id)) count += 1;
    }
    return count;
  }, [
    isAchievementUnlocked,
    progress.claimedAchievements,
    progress.claimedPremiumPass,
    progress.hasBattlePass,
  ]);

  const showToast = useCallback((message: string, tone: 'success' | 'warn' = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const triggerShake = useCallback((id: string) => {
    setShakeId(null);
    window.requestAnimationFrame(() => setShakeId(id));
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => {
      setShakeId(null);
      shakeTimerRef.current = null;
    }, 380);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (gachaReveal) setGachaReveal(null);
        else if (piggyConfirmOpen) setPiggyConfirmOpen(false);
        else if (checkoutPack) setCheckoutPack(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkoutPack, gachaReveal, piggyConfirmOpen, onClose]);

  const switchTab = (tab: ShopTab) => {
    audio.unlock();
    audio.playPop(true);
    setActiveTab(tab);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  };

  const jumpToVault = (reason: string) => {
    audio.unlock();
    audio.playPop(false);
    setActiveTab('vault');
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    showToast(reason, 'warn');
  };

  const handleUnitSkinAction = (skinId: string) => {
    const skin = UNIT_SKINS.find((s) => s.id === skinId);
    if (!skin) return;
    audio.unlock();
    const owned = progress.ownedSkins.includes(skin.id);
    if (owned) {
      if (progress.equippedUnitSkin === skin.id) return;
      onSelectUnitSkin(skin.id);
      showToast(`✨ Equipped ${skin.name}!`);
      return;
    }
    if (skin.requiresWhale && !progress.isWhale) {
      jumpToVault('🐋 Unlock Ultimate Whale Bundle in the Vault!');
      return;
    }
    if (skin.requiresVip && !progress.isVip) {
      jumpToVault('👑 Unlock Royal VIP Pass in the Vault!');
      return;
    }
    const cCost = skin.priceCoins || 0;
    const gCost = skin.priceGems || 0;
    if (progress.coins < cCost || progress.gems < gCost) {
      audio.playGateNegative();
      triggerShake(`skin-${skin.id}`);
      showToast(
        gCost > 0
          ? `Need ${gCost} 💎 — Watch a 3s Fake Ad or Spin in 🎰 GACHA!`
          : `Need ${cCost} 🪙 — Claim Daily Calendar in 💎 VAULT!`,
        'warn'
      );
      return;
    }
    onSelectUnitSkin(skin.id);
    showToast(`🎉 Unlocked & equipped ${skin.name}!`);
  };

  const handleTrailAction = (trailId: string) => {
    const trail = TRAIL_SKINS.find((t) => t.id === trailId);
    if (!trail) return;
    audio.unlock();
    const owned = progress.ownedTrails.includes(trail.id);
    if (owned) {
      if (progress.equippedTrailSkin === trail.id) return;
      onSelectTrailSkin(trail.id);
      showToast(`✨ Equipped ${trail.name} FX!`);
      return;
    }
    if (trail.requiresVip && !progress.isVip) {
      jumpToVault('👑 Unlock Royal VIP Pass in the Vault!');
      return;
    }
    const cCost = trail.priceCoins || 0;
    const gCost = trail.priceGems || 0;
    if (progress.coins < cCost || progress.gems < gCost) {
      audio.playGateNegative();
      triggerShake(`trail-${trail.id}`);
      showToast(`Not enough funds! Grab loot in 💎 VAULT or 🎰 GACHA!`, 'warn');
      return;
    }
    onSelectTrailSkin(trail.id);
    showToast(`🎉 Unlocked ${trail.name} trail FX!`);
  };

  const handleThemeAction = (themeId: string) => {
    const theme = CABINET_THEMES.find((t) => t.id === themeId);
    if (!theme) return;
    audio.unlock();
    const owned = progress.ownedThemes.includes(theme.id);
    if (owned) {
      if (progress.equippedTheme === theme.id) return;
      onSelectTheme(theme.id);
      showToast(`🎨 Cabinet switched to ${theme.name}!`);
      return;
    }
    if (theme.requiresVip && !progress.isVip) {
      jumpToVault('👑 Unlock Royal VIP Pass in the Vault!');
      return;
    }
    const cCost = theme.priceCoins || 0;
    const gCost = theme.priceGems || 0;
    if (progress.coins < cCost || progress.gems < gCost) {
      audio.playGateNegative();
      triggerShake(`theme-${theme.id}`);
      showToast(`Not enough funds! Visit 💎 VAULT for free loot!`, 'warn');
      return;
    }
    onSelectTheme(theme.id);
    showToast(`🎉 Unlocked ${theme.name} cabinet!`);
  };

  const handleConsumableClick = (consumableId: string) => {
    const item = CONSUMABLES.find((c) => c.id === consumableId);
    if (!item) return;
    audio.unlock();
    const cCost = item.priceCoins || 0;
    const gCost = item.priceGems || 0;
    if (progress.coins < cCost || progress.gems < gCost) {
      audio.playGateNegative();
      triggerShake(`cons-${item.id}`);
      showToast(`Not enough funds! Visit 💎 VAULT for free loot!`, 'warn');
      return;
    }
    onBuyConsumable(item.id);
    showToast(`${item.icon} +${item.packSize} ${item.name} added!`);
  };

  const handleUpgradeClick = (upgradeId: string) => {
    const upg = GAME_UPGRADES.find((u) => u.id === upgradeId);
    if (!upg) return;
    audio.unlock();
    const curLvl = progress.upgrades[upg.id] || 0;
    if (curLvl >= upg.maxLevel) return;
    if (upg.requiresVip && !progress.isVip) {
      jumpToVault('👑 Requires Royal VIP Pass in the Vault!');
      return;
    }
    const cCost = upg.costsCoins ? upg.costsCoins[curLvl] || 0 : 0;
    const gCost = upg.costsGems ? upg.costsGems[curLvl] || 0 : 0;
    if (progress.coins < cCost || progress.gems < gCost) {
      audio.playGateNegative();
      triggerShake(`upg-${upg.id}`);
      showToast(`Need more ${gCost > 0 ? 'Gems 💎' : 'Coins 🪙'} — Visit 💎 VAULT!`, 'warn');
      return;
    }
    onBuyUpgrade(upg.id);
    showToast(`⚡ ${upg.name} upgraded to LVL ${curLvl + 1}!`);
  };

  const handleConfirmPack = () => {
    if (!checkoutPack) return;
    audio.unlock();
    audio.playJackpot();
    const pack = checkoutPack;
    onPurchaseGemPack(pack.id);
    setCheckoutPack(null);
    showToast(
      `🎉 ${pack.name} UNLOCKED! +${pack.gems.toLocaleString()} 💎 +${pack.bonusCoins.toLocaleString()} 🪙`
    );
  };

  // Weighted Lucky Wheel Spin!
  const handleSpinWheel = (mode: 'free' | 'ticket' | 'gems') => {
    if (wheelSpinning) return;
    audio.unlock();
    if (mode === 'free' && !hasFreeSpinToday) return;
    if (mode === 'ticket' && progress.tickets < 1) {
      audio.playGateNegative();
      showToast('Need 1 🎟️ Key! Claim Daily Calendar or Vault packs!', 'warn');
      return;
    }
    if (mode === 'gems' && progress.gems < 40) {
      audio.playGateNegative();
      showToast('Need 40 💎! Watch a 3s Fake Ad in 💎 VAULT!', 'warn');
      return;
    }

    const totalWeight = WHEEL_WEDGES.reduce((s, w) => s + w.weight, 0);
    let r = Math.random() * totalWeight;
    let pickIdx = 0;
    for (let i = 0; i < WHEEL_WEDGES.length; i++) {
      r -= WHEEL_WEDGES[i].weight;
      if (r <= 0) {
        pickIdx = i;
        break;
      }
    }
    const chosen = WHEEL_WEDGES[pickIdx];
    const segAngle = 360 / WHEEL_WEDGES.length;
    // Align chosen wedge center under the top 12 o'clock pointer (0 deg)
    const targetMod = (360 - (pickIdx * segAngle + segAngle / 2)) % 360;
    const currentMod = ((wheelAngle % 360) + 360) % 360;
    const delta = ((targetMod - currentMod) + 360) % 360;
    const nextAngle = wheelAngle + 360 * 5 + delta;

    setWheelSpinning(true);
    setWheelAngle(nextAngle);

    // Ticking SFX ramp
    for (let t = 0; t < 16; t++) {
      const delay = t * t * 11;
      window.setTimeout(() => audio.playSlotTick(0.95 + t * 0.02), delay);
    }

    wheelTimerRef.current = window.setTimeout(() => {
      setWheelSpinning(false);
      onSpinWheelResult(chosen, mode === 'free', mode === 'ticket');
      if (chosen.isJackpot) audio.playJackpot();
      else audio.playWin();
      setGachaReveal({
        title: chosen.isJackpot ? '👑 WHEEL JACKPOT!!' : chosen.label,
        subtitle: chosen.isJackpot
          ? 'UNBELIEVABLE! +500 💎 +1,000 🪙 + Galaxy Astral Skin!'
          : 'Added directly to your Arcade Wallet!',
        icon: chosen.icon,
        rarity: chosen.isJackpot ? 'mythic' : chosen.gems && chosen.gems >= 100 ? 'epic' : 'common',
      });
    }, 3150);
  };

  const handleCratePull = (crate: GachaCrateDef, useTicket: boolean) => {
    audio.unlock();
    if (useTicket && progress.tickets < 1) {
      audio.playGateNegative();
      showToast('No 🎟️ Keys left! Spin the Wheel or check 💎 VAULT!', 'warn');
      return;
    }
    if (!useTicket) {
      if (crate.priceCoins && progress.coins < crate.priceCoins) {
        audio.playGateNegative();
        triggerShake(`crate-${crate.id}`);
        showToast(`Need ${crate.priceCoins} 🪙!`, 'warn');
        return;
      }
      if (crate.priceGems && progress.gems < crate.priceGems) {
        audio.playGateNegative();
        triggerShake(`crate-${crate.id}`);
        showToast(`Need ${crate.priceGems} 💎! Watch a 3s Ad in VAULT!`, 'warn');
        return;
      }
    }
    const res = onOpenCrate(crate.id, useTicket);
    if (res) {
      if (res.rarity === 'mythic') audio.playJackpot();
      else audio.playWin();
      setGachaReveal(res);
    }
  };

  const filteredConsumables = useMemo(
    () =>
      boostFilter === 'all'
        ? CONSUMABLES
        : boostFilter === 'global'
          ? []
          : CONSUMABLES.filter((c) => c.gameId === boostFilter),
    [boostFilter]
  );

  const filteredUpgrades = useMemo(
    () =>
      boostFilter === 'all'
        ? GAME_UPGRADES
        : GAME_UPGRADES.filter((u) => u.gameId === boostFilter),
    [boostFilter]
  );

  const wheelGradient = useMemo(() => {
    const step = 360 / WHEEL_WEDGES.length;
    const stops = WHEEL_WEDGES.map(
      (w, idx) => `${w.color} ${idx * step}deg ${(idx + 1) * step}deg`
    );
    return `conic-gradient(${stops.join(', ')})`;
  }, []);

  const flashMin = String(Math.floor(flashSec / 60)).padStart(2, '0');
  const flashRem = String(flashSec % 60).padStart(2, '0');

  const claimedFreeCount = progress.claimedAchievements.length;
  const passPct = Math.round((claimedFreeCount / Math.max(1, ACHIEVEMENTS.length)) * 100);
  const nextDailyIndex = progress.dailyChestClaimed
    ? Math.max(0, (progress.dailyStreak - 1) % 7)
    : progress.dailyStreak % 7;

  return (
    <div className="shop-overlay" role="dialog" aria-modal="true" aria-label="Arcade Shop">
      {/* Sticky Shop Header */}
      <div className="shop-header">
        <div className="shop-header-top">
          <div className="shop-title-wrap">
            <h2 className="shop-title">🛒 ARCADE SHOP</h2>
            {vipInfo.tier > 0 && (
              <span className="shop-vip-pill">
                {vipInfo.icon} {vipInfo.name}
              </span>
            )}
          </div>
          <button
            type="button"
            className="shop-close-btn"
            onClick={() => {
              audio.unlock();
              audio.playPop(false);
              onClose();
            }}
            aria-label="Close Shop"
          >
            ✕
          </button>
        </div>

        <div className="shop-currency-row">
          <button
            type="button"
            className="shop-wallet-pill coins"
            onClick={() => switchTab('vault')}
            title="Get more Coins in Vault"
          >
            <span>🪙 {progress.coins.toLocaleString()}</span>
            <span className="shop-wallet-plus">+</span>
          </button>
          <button
            type="button"
            className="shop-wallet-pill gems"
            onClick={() => switchTab('vault')}
            title="Get more Gems in Vault"
          >
            <span>💎 {progress.gems.toLocaleString()}</span>
            <span className="shop-wallet-plus">+</span>
          </button>
          <button
            type="button"
            className="shop-wallet-pill tickets"
            onClick={() => switchTab('gacha')}
            title="Gacha Keys"
          >
            <span>🎟️ {progress.tickets}</span>
          </button>
        </div>

        <div className="shop-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'skins'}
            className={`shop-tab skins ${activeTab === 'skins' ? 'active' : ''}`}
            onClick={() => switchTab('skins')}
          >
            <span className="shop-tab-icon">🎨</span>
            <span>SKINS</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'boosts'}
            className={`shop-tab boosts ${activeTab === 'boosts' ? 'active' : ''}`}
            onClick={() => switchTab('boosts')}
          >
            <span className="shop-tab-icon">⚡</span>
            <span>BOOSTS</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'gacha'}
            className={`shop-tab gacha ${activeTab === 'gacha' ? 'active' : ''}`}
            onClick={() => switchTab('gacha')}
          >
            <span className="shop-tab-icon">🎰</span>
            <span>GACHA</span>
            {(hasFreeSpinToday || progress.tickets > 0) && (
              <span className="shop-tab-dot">!</span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'vault'}
            className={`shop-tab vault ${activeTab === 'vault' ? 'active' : ''}`}
            onClick={() => switchTab('vault')}
          >
            <span className="shop-tab-icon">💎</span>
            <span>VAULT</span>
            {!progress.dailyChestClaimed && <span className="shop-tab-dot">!</span>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pass'}
            className={`shop-tab pass ${activeTab === 'pass' ? 'active' : ''}`}
            onClick={() => switchTab('pass')}
          >
            <span className="shop-tab-icon">🏆</span>
            <span>PASS</span>
            {claimablePassCount > 0 && (
              <span className="shop-tab-dot">{claimablePassCount}</span>
            )}
          </button>
        </div>
      </div>

      {/* Scrollable Tab Content */}
      <div className="shop-body" ref={bodyRef}>
        {activeTab === 'skins' && (
          <>
            <section className="shop-section">
              <div className="shop-section-head">
                <h3 className="shop-section-title">🛡️ Hero &amp; Tower Skins</h3>
                <span className="shop-section-sub">
                  {progress.ownedSkins.length}/{UNIT_SKINS.length} OWNED
                </span>
              </div>

              <div className="shop-grid-2">
                {UNIT_SKINS.map((skin) => {
                  const owned = progress.ownedSkins.includes(skin.id);
                  const equipped = progress.equippedUnitSkin === skin.id;
                  const whaleLocked = !owned && Boolean(skin.requiresWhale) && !progress.isWhale;
                  const vipLocked =
                    !owned && !whaleLocked && Boolean(skin.requiresVip) && !progress.isVip;
                  const cCost = skin.priceCoins || 0;
                  const gCost = skin.priceGems || 0;
                  const canAfford = progress.coins >= cCost && progress.gems >= gCost;

                  const badgeTone = skin.requiresWhale
                    ? 'whale'
                    : skin.requiresVip
                      ? 'vip'
                      : gCost > 0
                        ? 'gems'
                        : '';

                  return (
                    <div
                      key={skin.id}
                      className={`shop-item-card ${equipped ? 'equipped' : ''} ${
                        vipLocked ? 'vip-locked' : ''
                      } ${whaleLocked ? 'whale-locked' : ''} ${
                        shakeId === `skin-${skin.id}` ? 'shake' : ''
                      }`}
                    >
                      {skin.badge && (
                        <span className={`shop-card-badge ${badgeTone}`}>{skin.badge}</span>
                      )}

                      <div
                        className="skin-preview-stage"
                        style={{
                          background: `radial-gradient(circle at 50% 42%, ${skin.dark} 0%, #090e1f 92%)`,
                        }}
                      >
                        <div className="skin-emblem-aura" style={{ background: skin.glow }} />
                        <div className="skin-hero-mini">
                          <div className="skin-cape" style={{ background: skin.cape }} />
                          <div
                            className="skin-torso"
                            style={{
                              background: `linear-gradient(180deg, ${skin.body} 0%, ${skin.dark} 100%)`,
                            }}
                          />
                          <div
                            className="skin-helmet"
                            style={{
                              background: `linear-gradient(180deg, ${skin.body} 0%, ${skin.dark} 100%)`,
                              borderColor: skin.helmetTrim,
                            }}
                          >
                            <div className="skin-crest" style={{ background: skin.accent }} />
                            <div className="skin-visor">
                              <span
                                className="skin-eye"
                                style={{
                                  background: skin.glow,
                                  boxShadow: `0 0 6px ${skin.glow}`,
                                }}
                              />
                              <span
                                className="skin-eye"
                                style={{
                                  background: skin.glow,
                                  boxShadow: `0 0 6px ${skin.glow}`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                        <div className="skin-swatch-dots">
                          <span className="skin-swatch-dot" style={{ background: skin.body }} />
                          <span className="skin-swatch-dot" style={{ background: skin.accent }} />
                          <span className="skin-swatch-dot" style={{ background: skin.cape }} />
                        </div>
                      </div>

                      <h4 className="shop-card-name">{skin.name}</h4>
                      <p className="shop-card-desc">{skin.tagline}</p>

                      {equipped ? (
                        <button type="button" className="shop-action-btn equipped" disabled>
                          EQUIPPED ✓
                        </button>
                      ) : owned ? (
                        <button
                          type="button"
                          className="shop-action-btn equip"
                          onClick={() => handleUnitSkinAction(skin.id)}
                        >
                          EQUIP
                        </button>
                      ) : whaleLocked ? (
                        <button
                          type="button"
                          className="shop-action-btn whale-lock"
                          onClick={() => handleUnitSkinAction(skin.id)}
                        >
                          🐋 WHALE BUNDLE
                        </button>
                      ) : vipLocked ? (
                        <button
                          type="button"
                          className="shop-action-btn vip-lock"
                          onClick={() => handleUnitSkinAction(skin.id)}
                        >
                          🔒 VIP PAYWALL
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`shop-action-btn ${
                            gCost > 0 ? 'buy-gems' : 'buy-coins'
                          } ${!canAfford ? 'unaffordable' : ''}`}
                          onClick={() => handleUnitSkinAction(skin.id)}
                        >
                          {gCost > 0
                            ? `💎 ${gCost.toLocaleString()}`
                            : `🪙 ${cCost.toLocaleString()}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="shop-section">
              <div className="shop-section-head">
                <h3 className="shop-section-title">✨ Trail &amp; Particle FX</h3>
                <span className="shop-section-sub">
                  {progress.ownedTrails.length}/{TRAIL_SKINS.length} OWNED
                </span>
              </div>

              <div className="shop-grid-2">
                {TRAIL_SKINS.map((trail) => {
                  const owned = progress.ownedTrails.includes(trail.id);
                  const equipped = progress.equippedTrailSkin === trail.id;
                  const vipLocked = !owned && Boolean(trail.requiresVip) && !progress.isVip;
                  const cCost = trail.priceCoins || 0;
                  const gCost = trail.priceGems || 0;
                  const canAfford = progress.coins >= cCost && progress.gems >= gCost;

                  return (
                    <div
                      key={trail.id}
                      className={`shop-item-card ${equipped ? 'equipped' : ''} ${
                        vipLocked ? 'vip-locked' : ''
                      } ${shakeId === `trail-${trail.id}` ? 'shake' : ''}`}
                    >
                      {trail.badge && (
                        <span className={`shop-card-badge ${trail.requiresVip ? 'vip' : ''}`}>
                          {trail.badge}
                        </span>
                      )}

                      <div className="trail-preview-stage">
                        <div
                          className="trail-ribbon-line"
                          style={{
                            background: `linear-gradient(90deg, ${trail.colors.join(', ')})`,
                          }}
                        />
                        <div className="trail-dots-row">
                          {trail.colors.slice(0, 6).map((color, idx) => {
                            const size = 10 + (idx % 3) * 4;
                            return (
                              <span
                                key={`${trail.id}-${idx}`}
                                className="trail-orb"
                                style={{
                                  width: `${size}px`,
                                  height: `${size}px`,
                                  background: color,
                                  boxShadow: `0 0 10px ${color}`,
                                  animationDelay: `${idx * 0.16}s`,
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>

                      <h4 className="shop-card-name">{trail.name}</h4>
                      <p className="shop-card-desc">{trail.tagline}</p>

                      {equipped ? (
                        <button type="button" className="shop-action-btn equipped" disabled>
                          EQUIPPED ✓
                        </button>
                      ) : owned ? (
                        <button
                          type="button"
                          className="shop-action-btn equip"
                          onClick={() => handleTrailAction(trail.id)}
                        >
                          EQUIP
                        </button>
                      ) : vipLocked ? (
                        <button
                          type="button"
                          className="shop-action-btn vip-lock"
                          onClick={() => handleTrailAction(trail.id)}
                        >
                          🔒 VIP PAYWALL
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`shop-action-btn ${
                            gCost > 0 ? 'buy-gems' : 'buy-coins'
                          } ${!canAfford ? 'unaffordable' : ''}`}
                          onClick={() => handleTrailAction(trail.id)}
                        >
                          {gCost > 0
                            ? `💎 ${gCost.toLocaleString()}`
                            : `🪙 ${cCost.toLocaleString()}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="shop-section">
              <div className="shop-section-head">
                <h3 className="shop-section-title">📱 Arcade Cabinet Themes</h3>
                <span className="shop-section-sub">
                  {progress.ownedThemes.length}/{CABINET_THEMES.length} OWNED
                </span>
              </div>

              <div className="shop-grid-2">
                {CABINET_THEMES.map((theme) => {
                  const owned = progress.ownedThemes.includes(theme.id);
                  const equipped = progress.equippedTheme === theme.id;
                  const vipLocked = !owned && Boolean(theme.requiresVip) && !progress.isVip;
                  const cCost = theme.priceCoins || 0;
                  const gCost = theme.priceGems || 0;
                  const canAfford = progress.coins >= cCost && progress.gems >= gCost;

                  return (
                    <div
                      key={theme.id}
                      className={`shop-item-card ${equipped ? 'equipped' : ''} ${
                        vipLocked ? 'vip-locked' : ''
                      } ${shakeId === `theme-${theme.id}` ? 'shake' : ''}`}
                    >
                      {theme.badge && (
                        <span className={`shop-card-badge ${theme.requiresVip ? 'vip' : ''}`}>
                          {theme.badge}
                        </span>
                      )}

                      <div
                        className="theme-preview-stage"
                        style={{
                          background: `linear-gradient(135deg, ${theme.previewFrom} 0%, ${theme.previewTo} 100%)`,
                        }}
                      >
                        <div className="theme-mini-phone">
                          <span className="theme-mini-bar" />
                          <span className="theme-mini-bar short" />
                          <span className="theme-mini-bar" />
                        </div>
                      </div>

                      <h4 className="shop-card-name">{theme.name}</h4>
                      <p className="shop-card-desc">{theme.tagline}</p>

                      {equipped ? (
                        <button type="button" className="shop-action-btn equipped" disabled>
                          EQUIPPED ✓
                        </button>
                      ) : owned ? (
                        <button
                          type="button"
                          className="shop-action-btn equip"
                          onClick={() => handleThemeAction(theme.id)}
                        >
                          EQUIP
                        </button>
                      ) : vipLocked ? (
                        <button
                          type="button"
                          className="shop-action-btn vip-lock"
                          onClick={() => handleThemeAction(theme.id)}
                        >
                          🔒 VIP PAYWALL
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`shop-action-btn ${
                            gCost > 0 ? 'buy-gems' : 'buy-coins'
                          } ${!canAfford ? 'unaffordable' : ''}`}
                          onClick={() => handleThemeAction(theme.id)}
                        >
                          {gCost > 0
                            ? `💎 ${gCost.toLocaleString()}`
                            : `🪙 ${cCost.toLocaleString()}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {activeTab === 'boosts' && (
          <>
            <div className="shop-filter-bar" role="group" aria-label="Filter boosts by game">
              <button
                type="button"
                className={`shop-filter-chip ${boostFilter === 'all' ? 'active' : ''}`}
                onClick={() => {
                  audio.playPop(true);
                  setBoostFilter('all');
                }}
              >
                ALL
              </button>
              <button
                type="button"
                className={`shop-filter-chip ${boostFilter === 'global' ? 'active' : ''}`}
                onClick={() => {
                  audio.playPop(true);
                  setBoostFilter('global');
                }}
              >
                🌐 GLOBAL
              </button>
              {GAME_CATALOG.map((meta) => (
                <button
                  key={meta.id}
                  type="button"
                  className={`shop-filter-chip ${boostFilter === meta.id ? 'active' : ''}`}
                  onClick={() => {
                    audio.playPop(true);
                    setBoostFilter(meta.id);
                  }}
                >
                  {meta.icon} {meta.title}
                </button>
              ))}
            </div>

            {filteredConsumables.length > 0 && (
              <section className="shop-section">
                <div className="shop-section-head">
                  <h3 className="shop-section-title">📦 Consumable Power-Up Crates</h3>
                  <span className="shop-section-sub">INSTANT IN-GAME USE</span>
                </div>

                <div className="shop-stack">
                  {filteredConsumables.map((item) => {
                    const meta = gameMetaById.get(item.gameId);
                    const ownedCount = progress.consumables[item.id] || 0;
                    const cCost = item.priceCoins || 0;
                    const gCost = item.priceGems || 0;
                    const canAfford = progress.coins >= cCost && progress.gems >= gCost;

                    return (
                      <div
                        key={item.id}
                        className={`shop-row-card ${shakeId === `cons-${item.id}` ? 'shake' : ''}`}
                      >
                        <div className="shop-row-icon">{item.icon}</div>
                        <div className="shop-row-body">
                          <div className="shop-row-top-meta">
                            {meta && (
                              <span
                                className="shop-game-badge"
                                style={{
                                  background: `linear-gradient(135deg, ${meta.accentFrom}, ${meta.accentTo})`,
                                }}
                              >
                                {meta.icon} {meta.title}
                              </span>
                            )}
                            <span className="shop-owned-chip">OWNED: {ownedCount}</span>
                            <span className="shop-pack-chip">+{item.packSize}</span>
                          </div>
                          <h4 className="shop-row-title">{item.name}</h4>
                          <p className="shop-row-desc">{item.description}</p>
                        </div>
                        <div className="shop-row-right">
                          <button
                            type="button"
                            className={`shop-action-btn ${
                              gCost > 0 ? 'buy-gems' : 'buy-coins'
                            } ${!canAfford ? 'unaffordable' : ''}`}
                            onClick={() => handleConsumableClick(item.id)}
                          >
                            {gCost > 0
                              ? `💎 ${gCost.toLocaleString()}`
                              : `🪙 ${cCost.toLocaleString()}`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="shop-section">
              <div className="shop-section-head">
                <h3 className="shop-section-title">⚡ Permanent Upgrades</h3>
                <span className="shop-section-sub">ALWAYS ACTIVE</span>
              </div>

              <div className="shop-stack">
                {filteredUpgrades.map((upg) => {
                  const meta = upg.gameId === 'global' ? null : gameMetaById.get(upg.gameId);
                  const curLvl = progress.upgrades[upg.id] || 0;
                  const isMaxed = curLvl >= upg.maxLevel;
                  const vipLocked = !isMaxed && Boolean(upg.requiresVip) && !progress.isVip;
                  const cCost = !isMaxed && upg.costsCoins ? upg.costsCoins[curLvl] || 0 : 0;
                  const gCost = !isMaxed && upg.costsGems ? upg.costsGems[curLvl] || 0 : 0;
                  const canAfford = progress.coins >= cCost && progress.gems >= gCost;

                  return (
                    <div
                      key={upg.id}
                      className={`shop-row-card ${shakeId === `upg-${upg.id}` ? 'shake' : ''}`}
                    >
                      <div className="shop-row-icon">{upg.icon}</div>
                      <div className="shop-row-body">
                        <div className="shop-row-top-meta">
                          {meta ? (
                            <span
                              className="shop-game-badge"
                              style={{
                                background: `linear-gradient(135deg, ${meta.accentFrom}, ${meta.accentTo})`,
                              }}
                            >
                              {meta.icon} {meta.title}
                            </span>
                          ) : (
                            <span
                              className="shop-game-badge"
                              style={{
                                background: 'linear-gradient(135deg, #F59E0B, #EC4899)',
                              }}
                            >
                              🌐 ALL 7 GAMES
                            </span>
                          )}
                          {upg.requiresVip && (
                            <span
                              className="shop-owned-chip"
                              style={{
                                color: '#fde047',
                                borderColor: 'rgba(250,204,21,0.5)',
                                background: 'rgba(245,158,11,0.18)',
                              }}
                            >
                              👑 VIP
                            </span>
                          )}
                        </div>
                        <h4 className="shop-row-title">{upg.name}</h4>
                        <p className="shop-row-desc">{upg.description}</p>
                        <div className="shop-pips" aria-label={`Level ${curLvl} of ${upg.maxLevel}`}>
                          {Array.from({ length: upg.maxLevel }, (_, idx) => (
                            <span
                              key={idx}
                              className={`shop-pip ${idx < curLvl ? 'filled' : ''}`}
                            />
                          ))}
                          <span className="shop-pip-label">
                            {curLvl}/{upg.maxLevel}
                          </span>
                        </div>
                      </div>
                      <div className="shop-row-right">
                        {isMaxed ? (
                          <button type="button" className="shop-action-btn maxed" disabled>
                            MAXED ★
                          </button>
                        ) : vipLocked ? (
                          <button
                            type="button"
                            className="shop-action-btn vip-lock"
                            onClick={() => handleUpgradeClick(upg.id)}
                          >
                            🔒 VIP
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={`shop-action-btn ${
                              gCost > 0 ? 'buy-gems' : 'buy-coins'
                            } ${!canAfford ? 'unaffordable' : ''}`}
                            onClick={() => handleUpgradeClick(upg.id)}
                          >
                            {gCost > 0
                              ? `💎 ${gCost.toLocaleString()}`
                              : `🪙 ${cCost.toLocaleString()}`}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {activeTab === 'gacha' && (
          <>
            {/* Animated Lucky Prize Wheel */}
            <div className="wheel-card">
              <div className="shop-section-head" style={{ marginBottom: 4 }}>
                <h3 className="shop-section-title">🎡 LUCKY PRIZE WHEEL</h3>
                <span className="shop-section-sub">JACKPOT: 500 💎 + SKIN!</span>
              </div>

              <div className="wheel-stage">
                <div className="wheel-pointer" aria-hidden="true">
                  🔻
                </div>
                <div
                  className="wheel-disc"
                  style={{
                    background: wheelGradient,
                    transform: `rotate(${wheelAngle}deg)`,
                  }}
                >
                  {WHEEL_WEDGES.map((w, idx) => {
                    const deg = idx * (360 / WHEEL_WEDGES.length) + 360 / WHEEL_WEDGES.length / 2;
                    return (
                      <span
                        key={w.id}
                        className="wheel-label"
                        style={{
                          transform: `rotate(${deg - 90}deg) translate(32px, -6px)`,
                        }}
                      >
                        {w.shortLabel}
                      </span>
                    );
                  })}
                </div>
                <div className="wheel-hub" aria-hidden="true">
                  🎰
                </div>
              </div>

              <div className="wheel-actions">
                {hasFreeSpinToday ? (
                  <button
                    type="button"
                    className="wheel-spin-btn"
                    disabled={wheelSpinning}
                    onClick={() => handleSpinWheel('free')}
                  >
                    {wheelSpinning ? 'SPINNING...' : '🎁 FREE DAILY SPIN!'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="wheel-spin-btn"
                    disabled={wheelSpinning}
                    onClick={() => handleSpinWheel('gems')}
                  >
                    {wheelSpinning ? 'SPINNING...' : '💎 SPIN (40 💎)'}
                  </button>
                )}
                <button
                  type="button"
                  className="wheel-spin-btn ticket"
                  disabled={wheelSpinning || progress.tickets <= 0}
                  onClick={() => handleSpinWheel('ticket')}
                >
                  🎟️ KEY SPIN ({progress.tickets})
                </button>
              </div>
            </div>

            {/* 3-Tier Gacha Mystery Loot Crates */}
            <section className="shop-section">
              <div className="shop-section-head">
                <h3 className="shop-section-title">🎁 Mystery Gacha Crates</h3>
                <span className="shop-section-sub">
                  MYTHIC PITY: {progress.gachaPity}/5
                </span>
              </div>

              <div className="shop-stack">
                {GACHA_CRATES.map((crate) => (
                  <div
                    key={crate.id}
                    className={`crate-card ${shakeId === `crate-${crate.id}` ? 'shake' : ''}`}
                    style={{
                      background: `linear-gradient(135deg, ${crate.accentFrom} 0%, ${crate.accentTo} 100%)`,
                    }}
                  >
                    <div className="crate-icon">{crate.icon}</div>
                    <div className="crate-body">
                      <h4 className="crate-title">{crate.name}</h4>
                      <p className="crate-desc">{crate.tagline}</p>
                      <div className="crate-odds">{crate.oddsLabel}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {crate.canUseTicket && progress.tickets > 0 && (
                        <button
                          type="button"
                          className="shop-action-btn claim"
                          onClick={() => handleCratePull(crate, true)}
                        >
                          🎟️ 1 KEY
                        </button>
                      )}
                      <button
                        type="button"
                        className={`shop-action-btn ${
                          crate.priceGems ? 'buy-gems' : 'buy-coins'
                        }`}
                        onClick={() => handleCratePull(crate, false)}
                      >
                        {crate.priceGems ? `💎 ${crate.priceGems}` : `🪙 ${crate.priceCoins}`}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {activeTab === 'vault' && (
          <>
            {/* VIP 1–5 Progress Card */}
            <div className="vip-tier-card">
              <div className="vip-tier-head">
                <span>
                  {vipInfo.icon} {vipInfo.name} STATUS
                </span>
                <span style={{ color: '#4ade80' }}>+{vipInfo.coinBonusPct}% COINS FOREVER</span>
              </div>
              <div className="vip-xp-track">
                <div
                  className="vip-xp-fill"
                  style={{
                    width: vipInfo.nextXp
                      ? `${Math.min(
                          100,
                          Math.round(
                            ((progress.vipXp - vipInfo.minXp) /
                              Math.max(1, vipInfo.nextXp - vipInfo.minXp)) *
                              100
                          )
                        )}%`
                      : '100%',
                  }}
                />
              </div>
              <div className="vip-tier-sub">
                {vipInfo.nextXp
                  ? `${progress.vipXp}/${vipInfo.nextXp} VIP XP to next tier • Every Vault pack grants VIP XP!`
                  : 'MAX MYTHIC WHALE TIER REACHED! +100% COINS ON EVERY WIN!'}
              </div>
            </div>

            {/* 7-Day Daily Streak Calendar */}
            <div className="daily-cal-card">
              <div className="daily-cal-head">
                <h3 className="daily-cal-title">
                  📅 7-DAY STREAK (DAY {(progress.dailyStreak % 7) + (progress.dailyChestClaimed ? 0 : 1)}/7)
                </h3>
                {progress.dailyChestClaimed ? (
                  <span className="shop-owned-chip">✓ CLAIMED TODAY</span>
                ) : (
                  <button
                    type="button"
                    className="vault-banner-cta"
                    style={{ padding: '5px 10px', fontSize: 11 }}
                    onClick={() => {
                      onClaimDailyChest();
                      showToast(`🎁 Day ${nextDailyIndex + 1} Streak Claimed!`);
                    }}
                  >
                    CLAIM FREE!
                  </button>
                )}
              </div>
              <div className="daily-cal-grid">
                {DAILY_CALENDAR.map((d, idx) => {
                  const isClaimed =
                    idx < (progress.dailyChestClaimed ? ((progress.dailyStreak - 1) % 7) + 1 : progress.dailyStreak % 7);
                  const isToday = !progress.dailyChestClaimed && idx === nextDailyIndex;
                  return (
                    <div
                      key={d.day}
                      className={`daily-day-cell ${isClaimed ? 'claimed' : ''} ${
                        isToday ? 'today' : ''
                      }`}
                    >
                      <span className="daily-day-num">D{d.day}</span>
                      <span className="daily-day-icon">{isClaimed ? '✅' : d.icon}</span>
                    </div>
                  );
                })}
              </div>
              <div className="vip-tier-sub" style={{ textAlign: 'center' }}>
                Today: <strong style={{ color: '#fde047' }}>{DAILY_CALENDAR[nextDailyIndex].label}</strong>
              </div>
            </div>

            {/* Piggy Bank Smasher */}
            <div className="piggy-card">
              <div className="piggy-icon">🐷</div>
              <div className="piggy-body">
                <h3 className="piggy-title">GEM PIGGY BANK</h3>
                <p className="piggy-sub">
                  {progress.piggyGems}/500 💎 saved from stage wins!
                </p>
                <div className="piggy-bar">
                  <div
                    className="piggy-bar-fill"
                    style={{ width: `${Math.min(100, (progress.piggyGems / 500) * 100)}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                className="piggy-btn"
                disabled={progress.piggyGems <= 0}
                onClick={() => {
                  audio.unlock();
                  audio.playPop(true);
                  setPiggyConfirmOpen(true);
                }}
              >
                SMASH! $2.99*
              </button>
            </div>

            {/* Watch 3s Fake Ad Banner */}
            <div className="vault-banner fakead">
              <div className="vault-banner-icon bounce">📺</div>
              <div className="vault-banner-body">
                <h3 className="vault-banner-title">
                  {progress.hasNoAdsPass ? 'INSTANT AD REWARD (NO-ADS!)' : 'WATCH 3s FAKE AD'}
                </h3>
                <p className="vault-banner-sub">
                  FREE +50 💎 &amp; +200 🪙 — Unlimited!
                  {progress.adsWatched > 0 ? ` (${progress.adsWatched} watched)` : ''}
                </p>
              </div>
              <button
                type="button"
                className="vault-banner-cta"
                onClick={() => {
                  audio.unlock();
                  audio.playPop(true);
                  onOpenFakeAd();
                }}
              >
                {progress.hasNoAdsPass ? '⚡ CLAIM' : '▶ WATCH'}
              </button>
            </div>

            {/* Flash Sale Countdown + Gem & Whale Packs */}
            <section className="shop-section">
              <div className="flash-sale-strip">
                <span>🔥 LIMITED FLASH SALE • 999% VALUE!</span>
                <span className="flash-timer-pill">
                  ⏱️ 00:{flashMin}:{flashRem}
                </span>
              </div>

              <div className="shop-section-head">
                <h3 className="shop-section-title">👑 VIP, Passes &amp; Gem Vault</h3>
                <span className="shop-section-sub">PARODY $0.00 STORE</span>
              </div>

              <div className="shop-stack">
                {GEM_PACKS.map((pack) => {
                  const alreadyBoughtOneTime =
                    pack.oneTime && progress.purchasedPackIds.includes(pack.id);
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      className="gem-pack-card"
                      disabled={alreadyBoughtOneTime}
                      style={{
                        opacity: alreadyBoughtOneTime ? 0.55 : 1,
                        background: `linear-gradient(135deg, ${pack.accentFrom} 0%, ${pack.accentTo} 100%)`,
                      }}
                      onClick={() => {
                        audio.unlock();
                        audio.playPop(true);
                        setCheckoutPack(pack);
                      }}
                    >
                      {pack.ribbon && <span className="gem-pack-ribbon">{pack.ribbon}</span>}
                      <div className="gem-pack-icon">{pack.icon}</div>
                      <div className="gem-pack-body">
                        <h4 className="gem-pack-title">
                          <span>{pack.name}</span>
                          {alreadyBoughtOneTime && <span className="gem-loot-chip">CLAIMED ✓</span>}
                          {pack.grantsBattlePass && progress.hasBattlePass && (
                            <span className="gem-loot-chip">ACTIVE ✓</span>
                          )}
                          {pack.grantsNoAds && progress.hasNoAdsPass && (
                            <span className="gem-loot-chip">ACTIVE ✓</span>
                          )}
                        </h4>
                        <p className="gem-pack-tagline">{pack.tagline}</p>
                        <div className="gem-pack-loot">
                          <span className="gem-loot-chip">💎 +{pack.gems.toLocaleString()}</span>
                          <span className="gem-loot-chip">
                            🪙 +{pack.bonusCoins.toLocaleString()}
                          </span>
                          {pack.bonusTickets && (
                            <span className="gem-loot-chip">🎟️ +{pack.bonusTickets}</span>
                          )}
                          <span className="gem-loot-chip">+{pack.vipXp} VIP XP</span>
                        </div>
                      </div>
                      <span className="gem-pack-price-pill">
                        {alreadyBoughtOneTime ? 'DONE' : pack.fakePrice}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="vault-footnote">
                * 100% Parody Demo Store — Every pack is FREE ($0.00 real cost) for fun!
              </div>
            </section>
          </>
        )}

        {activeTab === 'pass' && (
          <>
            <div className="pass-summary-card">
              <div className="pass-summary-top">
                <span>🏆 SEASON 1 BATTLE PASS</span>
                <span style={{ color: '#fde047' }}>
                  {claimedFreeCount}/{ACHIEVEMENTS.length} TIERS
                </span>
              </div>
              <div className="pass-progress-track">
                <div className="pass-progress-fill" style={{ width: `${passPct}%` }} />
              </div>
              {!progress.hasBattlePass && (
                <button
                  type="button"
                  className="checkout-confirm-btn"
                  style={{ marginTop: 10, padding: '8px 12px', fontSize: 13 }}
                  onClick={() => {
                    const bp = GEM_PACKS.find((p) => p.id === 'pack-battle-pass');
                    if (bp) setCheckoutPack(bp);
                  }}
                >
                  👑 UNLOCK PREMIUM TRACK ($9.99* → $0.00 FREE!)
                </button>
              )}
            </div>

            <div className="shop-stack">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = isAchievementUnlocked(ach.id);
                const freeClaimed = progress.claimedAchievements.includes(ach.id);
                const premClaimed = progress.claimedPremiumPass.includes(ach.id);
                const canClaimFree = unlocked && !freeClaimed;
                const canClaimPrem = unlocked && progress.hasBattlePass && !premClaimed;

                return (
                  <div
                    key={ach.id}
                    className={`shop-row-card ${canClaimFree || canClaimPrem ? 'ach-ready' : ''}`}
                    style={{ flexDirection: 'column', alignItems: 'stretch' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="shop-row-icon">{ach.icon}</div>
                      <div className="shop-row-body">
                        <h4 className="shop-row-title">{ach.title}</h4>
                        <p className="shop-row-desc">{ach.desc}</p>
                      </div>
                    </div>

                    <div className="pass-track-row">
                      {/* Free Track */}
                      <div className="pass-track-pill">
                        <span>
                          FREE: +{ach.rewardCoins}🪙 +{ach.rewardGems}💎
                        </span>
                        <button
                          type="button"
                          className="pass-mini-btn"
                          disabled={!canClaimFree}
                          onClick={() => {
                            onClaimAchievement(ach.id, 'free');
                            showToast(`🏆 Free Track! +${ach.rewardCoins}🪙 +${ach.rewardGems}💎`);
                          }}
                        >
                          {freeClaimed ? '✓' : unlocked ? 'CLAIM' : 'LOCKED'}
                        </button>
                      </div>

                      {/* Premium Battle Pass Track */}
                      <div className="pass-track-pill premium">
                        <span>
                          👑 +{ach.premiumGems}💎
                          {ach.premiumTickets ? ` +${ach.premiumTickets}🎟️` : ''}
                        </span>
                        <button
                          type="button"
                          className="pass-mini-btn premium"
                          disabled={!canClaimPrem && progress.hasBattlePass}
                          onClick={() => {
                            if (!progress.hasBattlePass) {
                              const bp = GEM_PACKS.find((p) => p.id === 'pack-battle-pass');
                              if (bp) setCheckoutPack(bp);
                              return;
                            }
                            onClaimAchievement(ach.id, 'premium');
                            showToast(
                              `👑 Premium Loot! +${ach.premiumCoins}🪙 +${ach.premiumGems}💎`
                            );
                          }}
                        >
                          {premClaimed
                            ? '✓'
                            : !progress.hasBattlePass
                              ? '🔒 PASS'
                              : unlocked
                                ? 'CLAIM'
                                : 'LOCKED'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Parody Simulated Checkout Sheet */}
      {checkoutPack && (
        <div
          className="checkout-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              audio.playPop(false);
              setCheckoutPack(null);
            }
          }}
        >
          <div className="checkout-sheet" role="dialog" aria-label="Simulated Store Checkout">
            <div className="checkout-store-bar">
              <span className="checkout-store-brand">
                <span>📱</span>
                <span>ARCADE PAY • ONE-TAP DEMO STORE</span>
              </span>
              <button
                type="button"
                className="checkout-cancel-x"
                onClick={() => {
                  audio.playPop(false);
                  setCheckoutPack(null);
                }}
                aria-label="Cancel simulated purchase"
              >
                ✕
              </button>
            </div>

            <div
              className="checkout-pack-hero"
              style={{
                background: `linear-gradient(135deg, ${checkoutPack.accentFrom} 0%, ${checkoutPack.accentTo} 100%)`,
              }}
            >
              <div className="checkout-pack-icon">{checkoutPack.icon}</div>
              <div>
                <h4 className="gem-pack-title">{checkoutPack.name}</h4>
                <p className="gem-pack-tagline" style={{ marginBottom: 0 }}>
                  {checkoutPack.tagline}
                </p>
              </div>
            </div>

            <ul className="checkout-items-list">
              <li>💎 +{checkoutPack.gems.toLocaleString()} Premium Gems</li>
              <li>🪙 +{checkoutPack.bonusCoins.toLocaleString()} Bonus Coins</li>
              <li>👑 +{checkoutPack.vipXp} VIP Tier XP</li>
              {checkoutPack.bonusTickets && (
                <li>🎟️ +{checkoutPack.bonusTickets} Gacha &amp; Wheel Keys</li>
              )}
              {checkoutPack.grantsBattlePass && (
                <li>🏆 Unlocks Premium Season Battle Pass Track!</li>
              )}
              {checkoutPack.grantsNoAds && (
                <li>🚫 Instant Fake Ad Rewards Forever (0s Wait!)</li>
              )}
              {checkoutPack.grantsVip && (
                <li>👑 Royal VIP Pass (+25%–100% Coins &amp; VIP Skins!)</li>
              )}
              {checkoutPack.bonusNukes && (
                <li>☢️ +{checkoutPack.bonusNukes} Tactical Nukes</li>
              )}
            </ul>

            <div className="checkout-price-row">
              <span>TOTAL DUE</span>
              <span>
                <span className="checkout-price-strike">{checkoutPack.fakePrice}</span>
                <strong className="checkout-price-free">$0.00 FREE</strong>
              </span>
            </div>

            <div className="checkout-disclaimer">
              🎮 SIMULATED DEMO STORE — $0.00 REAL COST
            </div>

            <button type="button" className="checkout-confirm-btn" onClick={handleConfirmPack}>
              💳 SIMULATE PURCHASE (FREE!)
            </button>
          </div>
        </div>
      )}

      {/* Piggy Bank Smash Confirmation */}
      {piggyConfirmOpen && (
        <div
          className="checkout-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPiggyConfirmOpen(false);
          }}
        >
          <div className="checkout-sheet" role="dialog" aria-label="Smash Piggy Bank">
            <div className="checkout-store-bar">
              <span className="checkout-store-brand">🐷 SMASH GEM PIGGY BANK</span>
              <button
                type="button"
                className="checkout-cancel-x"
                onClick={() => setPiggyConfirmOpen(false)}
              >
                ✕
              </button>
            </div>
            <ul className="checkout-items-list">
              <li>💎 Collect all {progress.piggyGems} saved Gems immediately!</li>
              <li>👑 +120 VIP Tier XP bonus!</li>
            </ul>
            <div className="checkout-price-row">
              <span>TOTAL DUE</span>
              <span>
                <span className="checkout-price-strike">$2.99*</span>
                <strong className="checkout-price-free">$0.00 FREE</strong>
              </span>
            </div>
            <button
              type="button"
              className="checkout-confirm-btn"
              onClick={() => {
                audio.playExplosion();
                audio.playJackpot();
                onSmashPiggyBank();
                setPiggyConfirmOpen(false);
                showToast(`🐷 SMASHED! Collected +${progress.piggyGems} 💎!`);
              }}
            >
              🔨 SMASH PIGGY BANK (FREE!)
            </button>
          </div>
        </div>
      )}

      {/* Gacha / Wheel Loot Reveal Modal */}
      {gachaReveal && (
        <div
          className="checkout-backdrop"
          onClick={() => {
            audio.playPop(true);
            setGachaReveal(null);
          }}
        >
          <div className="crate-reveal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: 54, lineHeight: 1, marginBottom: 8 }}>{gachaReveal.icon}</div>
            <div
              style={{
                fontFamily: 'Fredoka, sans-serif',
                fontSize: 11,
                color:
                  gachaReveal.rarity === 'mythic'
                    ? '#fde047'
                    : gachaReveal.rarity === 'epic'
                      ? '#f472b6'
                      : '#7dd3fc',
                letterSpacing: '0.08em',
                marginBottom: 4,
              }}
            >
              {gachaReveal.rarity.toUpperCase()} DROP!
            </div>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'Fredoka, sans-serif', fontSize: 22 }}>
              {gachaReveal.title}
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: 12.5, color: '#cbd5e1', fontWeight: 700 }}>
              {gachaReveal.subtitle}
            </p>
            <button
              type="button"
              className="checkout-confirm-btn"
              onClick={() => {
                audio.playPop(true);
                setGachaReveal(null);
              }}
            >
              AWESOME! ✨
            </button>
          </div>
        </div>
      )}

      {/* Floating Feedback Toast */}
      {toast && (
        <div className={`shop-toast ${toast.tone === 'warn' ? 'warn' : ''}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
