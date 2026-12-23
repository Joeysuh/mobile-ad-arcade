import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../engine/audio';
import { GAME_CATALOG } from '../engine/catalog';
import {
  ACHIEVEMENTS,
  CABINET_THEMES,
  CONSUMABLES,
  GAME_UPGRADES,
  GEM_PACKS,
  GemPackDef,
  TRAIL_SKINS,
  UNIT_SKINS,
} from '../engine/shop';
import { ArcadeProgress } from '../engine/storage';
import { GameId, GameMeta } from '../engine/types';
import './shop.css';

export interface ShopModalProps {
  progress: ArcadeProgress;
  onClose: () => void;
  onSelectUnitSkin: (skinId: string) => void;
  onSelectTrailSkin: (trailId: string) => void;
  onSelectTheme: (themeId: string) => void;
  onBuyUpgrade: (upgradeId: string) => void;
  onBuyConsumable: (consumableId: string) => void;
  onPurchaseGemPack: (packId: string) => void;
  onClaimDailyChest: () => void;
  onClaimAchievement: (achId: string) => void;
  onOpenFakeAd: () => void;
  isAchievementUnlocked: (achId: string) => boolean;
}

type ShopTab = 'skins' | 'boosts' | 'vault' | 'pass';

interface ToastState {
  message: string;
  tone: 'success' | 'warn';
}

export default function ShopModal({
  progress,
  onClose,
  onSelectUnitSkin,
  onSelectTrailSkin,
  onSelectTheme,
  onBuyUpgrade,
  onBuyConsumable,
  onPurchaseGemPack,
  onClaimDailyChest,
  onClaimAchievement,
  onOpenFakeAd,
  isAchievementUnlocked,
}: ShopModalProps) {
  const [activeTab, setActiveTab] = useState<ShopTab>('skins');
  const [boostFilter, setBoostFilter] = useState<'all' | GameId>('all');
  const [checkoutPack, setCheckoutPack] = useState<GemPackDef | null>(null);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const gameMetaById = useMemo(() => {
    const map = new Map<GameId, GameMeta>();
    for (const meta of GAME_CATALOG) {
      map.set(meta.id, meta);
    }
    return map;
  }, []);

  const claimableAchCount = useMemo(() => {
    let count = 0;
    for (const ach of ACHIEVEMENTS) {
      if (
        isAchievementUnlocked(ach.id) &&
        !progress.claimedAchievements.includes(ach.id)
      ) {
        count += 1;
      }
    }
    return count;
  }, [isAchievementUnlocked, progress.claimedAchievements]);

  const showToast = useCallback((message: string, tone: 'success' | 'warn' = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2300);
  }, []);

  const triggerShake = useCallback((id: string) => {
    setShakeId(null);
    window.requestAnimationFrame(() => {
      setShakeId(id);
    });
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = window.setTimeout(() => {
      setShakeId(null);
      shakeTimerRef.current = null;
    }, 380);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (checkoutPack) {
          setCheckoutPack(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkoutPack, onClose]);

  const switchTab = (tab: ShopTab) => {
    audio.unlock();
    audio.playPop(true);
    setActiveTab(tab);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  };

  const jumpToVault = (reason: string) => {
    audio.unlock();
    audio.playPop(false);
    setActiveTab('vault');
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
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
          ? `Need ${gCost} 💎 — Watch a 3s Fake Ad in 💎 VAULT!`
          : `Need ${cCost} 🪙 — Claim Free Chest or play stages!`,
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
      showToast(
        gCost > 0
          ? `Need ${gCost} 💎 — Grab free gems in 💎 VAULT!`
          : `Need ${cCost} 🪙 — Grab Daily Chest in 💎 VAULT!`,
        'warn'
      );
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
      showToast(
        gCost > 0
          ? `Need ${gCost} 💎 — Visit 💎 VAULT for free gems!`
          : `Need ${cCost} 🪙 — Visit 💎 VAULT for bonus coins!`,
        'warn'
      );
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
      jumpToVault('👑 Sun Temple Gold requires Royal VIP Pass!');
      return;
    }
    const cCost = upg.costsCoins ? upg.costsCoins[curLvl] || 0 : 0;
    const gCost = upg.costsGems ? upg.costsGems[curLvl] || 0 : 0;
    if (progress.coins < cCost || progress.gems < gCost) {
      audio.playGateNegative();
      triggerShake(`upg-${upg.id}`);
      showToast(
        gCost > 0
          ? `Need ${gCost} 💎 — Watch a 3s Fake Ad in 💎 VAULT!`
          : `Need ${cCost} 🪙 — Claim Free Chest in 💎 VAULT!`,
        'warn'
      );
      return;
    }
    onBuyUpgrade(upg.id);
    showToast(`⚡ ${upg.name} upgraded to LVL ${curLvl + 1}!`);
  };

  const handleConfirmPack = () => {
    if (!checkoutPack) return;
    audio.unlock();
    audio.playWin();
    const pack = checkoutPack;
    onPurchaseGemPack(pack.id);
    setCheckoutPack(null);
    showToast(
      `🎉 ${pack.name} UNLOCKED! +${pack.gems.toLocaleString()} 💎 +${pack.bonusCoins.toLocaleString()} 🪙`
    );
  };

  const filteredConsumables = useMemo(
    () =>
      boostFilter === 'all'
        ? CONSUMABLES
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

  const claimedCount = progress.claimedAchievements.length;
  const passPct = Math.round((claimedCount / Math.max(1, ACHIEVEMENTS.length)) * 100);

  return (
    <div className="shop-overlay" role="dialog" aria-modal="true" aria-label="Arcade Shop">
      {/* Sticky Shop Header */}
      <div className="shop-header">
        <div className="shop-header-top">
          <div className="shop-title-wrap">
            <h2 className="shop-title">🛒 ARCADE SHOP</h2>
            {progress.isVip && (
              <span className="shop-vip-pill">
                {progress.isWhale ? '🐋 WHALE VIP' : '👑 VIP'}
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
            {claimableAchCount > 0 && (
              <span className="shop-tab-dot">{claimableAchCount}</span>
            )}
          </button>
        </div>
      </div>

      {/* Scrollable Tab Content */}
      <div className="shop-body" ref={bodyRef}>
        {activeTab === 'skins' && (
          <>
            {/* Hero & Tower Skins */}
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
                        <div
                          className="skin-emblem-aura"
                          style={{ background: skin.glow }}
                        />
                        <div className="skin-hero-mini">
                          <div
                            className="skin-cape"
                            style={{ background: skin.cape }}
                          />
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
                            <div
                              className="skin-crest"
                              style={{ background: skin.accent }}
                            />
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

            {/* Trail & Particle FX */}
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
                        <span
                          className={`shop-card-badge ${trail.requiresVip ? 'vip' : ''}`}
                        >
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

            {/* Arcade Cabinet Themes */}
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
                        <span
                          className={`shop-card-badge ${theme.requiresVip ? 'vip' : ''}`}
                        >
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
            {/* Game Filter Pills */}
            <div className="shop-filter-bar" role="group" aria-label="Filter boosts by game">
              <button
                type="button"
                className={`shop-filter-chip ${boostFilter === 'all' ? 'active' : ''}`}
                onClick={() => {
                  audio.unlock();
                  audio.playPop(true);
                  setBoostFilter('all');
                }}
              >
                ALL GAMES
              </button>
              {GAME_CATALOG.map((meta) => (
                <button
                  key={meta.id}
                  type="button"
                  className={`shop-filter-chip ${boostFilter === meta.id ? 'active' : ''}`}
                  onClick={() => {
                    audio.unlock();
                    audio.playPop(true);
                    setBoostFilter(meta.id);
                  }}
                >
                  {meta.icon} {meta.title}
                </button>
              ))}
            </div>

            {/* Consumable Power-Up Crates */}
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
                        className={`shop-row-card ${
                          shakeId === `cons-${item.id}` ? 'shake' : ''
                        }`}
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

            {/* Permanent Game Upgrades */}
            <section className="shop-section">
              <div className="shop-section-head">
                <h3 className="shop-section-title">⚡ Permanent Game Upgrades</h3>
                <span className="shop-section-sub">ALWAYS ACTIVE</span>
              </div>

              <div className="shop-stack">
                {filteredUpgrades.map((upg) => {
                  const meta = gameMetaById.get(upg.gameId);
                  const curLvl = progress.upgrades[upg.id] || 0;
                  const isMaxed = curLvl >= upg.maxLevel;
                  const vipLocked = !isMaxed && Boolean(upg.requiresVip) && !progress.isVip;
                  const cCost = !isMaxed && upg.costsCoins ? upg.costsCoins[curLvl] || 0 : 0;
                  const gCost = !isMaxed && upg.costsGems ? upg.costsGems[curLvl] || 0 : 0;
                  const canAfford = progress.coins >= cCost && progress.gems >= gCost;

                  return (
                    <div
                      key={upg.id}
                      className={`shop-row-card ${
                        shakeId === `upg-${upg.id}` ? 'shake' : ''
                      }`}
                    >
                      <div className="shop-row-icon">{upg.icon}</div>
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
                          {upg.requiresVip && (
                            <span className="shop-owned-chip" style={{ color: '#fde047', borderColor: 'rgba(250,204,21,0.5)', background: 'rgba(245,158,11,0.18)' }}>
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

        {activeTab === 'vault' && (
          <>
            {/* Free Daily Chest Banner */}
            <div className={`vault-banner daily ${progress.dailyChestClaimed ? 'claimed' : ''}`}>
              <div
                className={`vault-banner-icon ${!progress.dailyChestClaimed ? 'bounce' : ''}`}
              >
                {progress.dailyChestClaimed ? '✅' : '🎁'}
              </div>
              <div className="vault-banner-body">
                <h3 className="vault-banner-title">FREE DAILY CHEST</h3>
                <p className="vault-banner-sub">+250 🪙 Coins &amp; +25 💎 Gems</p>
              </div>
              {progress.dailyChestClaimed ? (
                <button type="button" className="vault-banner-cta done" disabled>
                  ✓ CLAIMED!
                </button>
              ) : (
                <button
                  type="button"
                  className="vault-banner-cta"
                  onClick={() => {
                    onClaimDailyChest();
                    showToast('🎁 Daily Chest Claimed! +250 🪙 & +25 💎');
                  }}
                >
                  CLAIM FREE!
                </button>
              )}
            </div>

            {/* Watch 3s Fake Ad Neon Green Banner */}
            <div className="vault-banner fakead">
              <div className="vault-banner-icon bounce">📺</div>
              <div className="vault-banner-body">
                <h3 className="vault-banner-title">WATCH 3s FAKE AD</h3>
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
                ▶ WATCH
              </button>
            </div>

            {/* VIP Pass & Gem / Whale Packs */}
            <section className="shop-section">
              <div className="shop-section-head">
                <h3 className="shop-section-title">👑 VIP Pass &amp; Gem Vault</h3>
                <span className="shop-section-sub">PARODY $0.00 STORE</span>
              </div>

              <div className="shop-stack">
                {GEM_PACKS.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    className="gem-pack-card"
                    style={{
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
                        {pack.grantsVip && progress.isVip && !pack.grantsWhale && (
                          <span className="gem-loot-chip">ACTIVE ✓</span>
                        )}
                        {pack.grantsWhale && progress.isWhale && (
                          <span className="gem-loot-chip">OWNED ✓</span>
                        )}
                      </h4>
                      <p className="gem-pack-tagline">{pack.tagline}</p>
                      <div className="gem-pack-loot">
                        <span className="gem-loot-chip">
                          💎 +{pack.gems.toLocaleString()}
                        </span>
                        <span className="gem-loot-chip">
                          🪙 +{pack.bonusCoins.toLocaleString()}
                        </span>
                        {pack.grantsVip && <span className="gem-loot-chip">👑 VIP</span>}
                        {pack.bonusNukes && (
                          <span className="gem-loot-chip">☢️ +{pack.bonusNukes}</span>
                        )}
                      </div>
                    </div>
                    <span className="gem-pack-price-pill">{pack.fakePrice}</span>
                  </button>
                ))}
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
                <span>🏆 SEASON PASS MILESTONES</span>
                <span style={{ color: '#fde047' }}>
                  {claimedCount}/{ACHIEVEMENTS.length} CLAIMED
                </span>
              </div>
              <div className="pass-progress-track">
                <div className="pass-progress-fill" style={{ width: `${passPct}%` }} />
              </div>
            </div>

            <div className="shop-stack">
              {ACHIEVEMENTS.map((ach) => {
                const claimed = progress.claimedAchievements.includes(ach.id);
                const unlocked = isAchievementUnlocked(ach.id);
                const canClaim = unlocked && !claimed;

                return (
                  <div
                    key={ach.id}
                    className={`shop-row-card ${canClaim ? 'ach-ready' : ''} ${
                      claimed ? 'ach-claimed' : ''
                    }`}
                  >
                    <div className="shop-row-icon">{ach.icon}</div>
                    <div className="shop-row-body">
                      <h4 className="shop-row-title">{ach.title}</h4>
                      <p className="shop-row-desc">{ach.desc}</p>
                      <div className="ach-rewards">
                        <span className="ach-reward-chip">+{ach.rewardCoins} 🪙</span>
                        <span className="ach-reward-chip gems">+{ach.rewardGems} 💎</span>
                      </div>
                    </div>
                    <div className="shop-row-right">
                      {claimed ? (
                        <button type="button" className="shop-action-btn equipped" disabled>
                          CLAIMED ✓
                        </button>
                      ) : canClaim ? (
                        <button
                          type="button"
                          className="shop-action-btn claim"
                          onClick={() => {
                            onClaimAchievement(ach.id);
                            showToast(
                              `🏆 ${ach.title}! +${ach.rewardCoins} 🪙 & +${ach.rewardGems} 💎`
                            );
                          }}
                        >
                          CLAIM!
                        </button>
                      ) : (
                        <button type="button" className="shop-action-btn in-progress" disabled>
                          IN PROGRESS
                        </button>
                      )}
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
              {checkoutPack.grantsVip && (
                <li>👑 Royal VIP Pass (+25% Coins forever &amp; VIP Paywall Skins!)</li>
              )}
              {checkoutPack.grantsWhale && (
                <li>🔥 Exclusive Infernal Overlord Skin (Auto-Equipped!)</li>
              )}
              {checkoutPack.bonusNukes && (
                <li>☢️ +{checkoutPack.bonusNukes} Tactical Nukes for Siege Defense</li>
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

            <button
              type="button"
              className="checkout-confirm-btn"
              onClick={handleConfirmPack}
            >
              💳 SIMULATE PURCHASE (FREE!)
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
