import { useCallback, useEffect, useMemo, useState } from 'react';
import { GAME_CATALOG } from './engine/catalog';
import { audio } from './engine/audio';
import {
  ACHIEVEMENTS,
  CABINET_THEMES,
  CONSUMABLES,
  GAME_UPGRADES,
  GEM_PACKS,
  TRAIL_SKINS,
  UNIT_SKINS,
  getTrailSkin,
  getUnitSkin,
} from './engine/shop';
import { ArcadeProgress, loadProgress, saveProgress } from './engine/storage';
import { Difficulty, GameHudState, GameId, PlayerLoadout } from './engine/types';
import ShopModal from './components/ShopModal';
import FakeAdModal from './components/FakeAdModal';
import TowerDefense from './games/TowerDefense';
import BridgeBlitz from './games/BridgeBlitz';
import MobCannon from './games/MobCannon';
import TowerMath from './games/TowerMath';
import PullThePin from './games/PullThePin';

interface ResultState {
  outcome: 'won' | 'lost';
  coins: number;
  score: number;
  vipBonus?: number;
  reason?: string;
}

const TOTAL_ARCADE_LEVELS = GAME_CATALOG.reduce((sum, g) => sum + g.maxLevel, 0);

function getCommanderRank(completedCount: number): { label: string; icon: string } {
  if (completedCount >= 30) return { label: 'GRAND OVERLORD', icon: '👑' };
  if (completedCount >= 18) return { label: 'SWARM LORD', icon: '🔥' };
  if (completedCount >= 8) return { label: 'WAR TACTICIAN', icon: '⚡' };
  if (completedCount >= 2) return { label: 'CHALLENGER', icon: '🛡️' };
  return { label: 'ROOKIE', icon: '🎮' };
}

const DIFF_META: Record<Difficulty, { label: string; bonus: string }> = {
  normal: { label: 'NORMAL', bonus: '1×' },
  hard: { label: 'HARD', bonus: '1.5×' },
  insane: { label: 'INSANE', bonus: '2×' },
};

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
  const [fakeAdOpen, setFakeAdOpen] = useState(false);
  const [hud, setHud] = useState<GameHudState>({
    phase: 'ready',
    level: 1,
    maxLevel: 5,
    score: 0,
    coinsEarned: 0,
  });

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

  const rank = getCommanderRank(totalCompleted);

  const isAchievementUnlocked = useCallback(
    (achId: string): boolean => {
      switch (achId) {
        case 'ach-first-win':
          return progress.totalWins >= 1 || totalCompleted >= 1;
        case 'ach-five-wins':
          return totalCompleted >= 5;
        case 'ach-td-winner':
          return (progress.completedLevels['tower-defense'] || []).includes(1);
        case 'ach-shopaholic':
          return (
            progress.ownedSkins.length > 1 ||
            progress.ownedTrails.length > 1 ||
            progress.ownedThemes.length > 1
          );
        case 'ach-ad-watcher':
          return progress.adsWatched >= 1;
        case 'ach-vip-whale':
          return progress.isVip;
        default:
          return false;
      }
    },
    [progress, totalCompleted]
  );

  const shopBadgeCount = useMemo(() => {
    let count = 0;
    if (!progress.dailyChestClaimed) count += 1;
    for (const ach of ACHIEVEMENTS) {
      if (
        isAchievementUnlocked(ach.id) &&
        !progress.claimedAchievements.includes(ach.id)
      ) {
        count += 1;
      }
    }
    return count;
  }, [progress.dailyChestClaimed, progress.claimedAchievements, isAchievementUnlocked]);

  const loadout: PlayerLoadout = useMemo(
    () => ({
      unitSkin: getUnitSkin(progress.equippedUnitSkin),
      trailSkin: getTrailSkin(progress.equippedTrailSkin),
      isVip: progress.isVip,
      upgrades: progress.upgrades,
      consumables: progress.consumables,
    }),
    [
      progress.equippedUnitSkin,
      progress.equippedTrailSkin,
      progress.isVip,
      progress.upgrades,
      progress.consumables,
    ]
  );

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
    audio.playWin();
    setProgress((prev) => {
      const ownedSkins = [...prev.ownedSkins];
      if (pack.grantsWhale && !ownedSkins.includes('infernal-overlord')) {
        ownedSkins.push('infernal-overlord');
      }
      return {
        ...prev,
        gems: prev.gems + pack.gems,
        coins: prev.coins + pack.bonusCoins,
        isVip: prev.isVip || Boolean(pack.grantsVip),
        isWhale: prev.isWhale || Boolean(pack.grantsWhale),
        ownedSkins,
        equippedUnitSkin: pack.grantsWhale ? 'infernal-overlord' : prev.equippedUnitSkin,
        consumables: pack.bonusNukes
          ? {
              ...prev.consumables,
              'td-nuke': (prev.consumables['td-nuke'] || 0) + pack.bonusNukes,
            }
          : prev.consumables,
      };
    });
  };

  const handleClaimDailyChest = () => {
    audio.unlock();
    setProgress((prev) => {
      if (prev.dailyChestClaimed) return prev;
      audio.playWin();
      return {
        ...prev,
        coins: prev.coins + 250,
        gems: prev.gems + 25,
        dailyChestClaimed: true,
      };
    });
  };

  const handleClaimAchievement = (achId: string) => {
    const ach = ACHIEVEMENTS.find((a) => a.id === achId);
    if (!ach || !isAchievementUnlocked(achId)) return;
    audio.unlock();
    setProgress((prev) => {
      if (prev.claimedAchievements.includes(achId)) return prev;
      audio.playCoin();
      return {
        ...prev,
        coins: prev.coins + ach.rewardCoins,
        gems: prev.gems + ach.rewardGems,
        claimedAchievements: [...prev.claimedAchievements, achId],
      };
    });
  };

  const handleCompleteFakeAd = () => {
    audio.unlock();
    audio.playWin();
    setFakeAdOpen(false);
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
      const vipBonus = progress.isVip ? Math.round(baseCoins * 0.25) : 0;
      const totalCoins = baseCoins + vipBonus;
      setResult({ outcome: 'won', coins: totalCoins, score, vipBonus });
      setProgress((prev) => {
        const currentUnlocked = prev.unlockedLevels[activeGameId] || 1;
        const nextUnlocked = Math.min(
          activeMeta.maxLevel,
          Math.max(currentUnlocked, activeLevel + 1)
        );
        const existingCompleted = prev.completedLevels[activeGameId] || [];
        const isFirstClear = !existingCompleted.includes(activeLevel);
        const nextCompleted = isFirstClear
          ? [...existingCompleted, activeLevel].sort((a, b) => a - b)
          : existingCompleted;
        const bestScore = Math.max(prev.highScores[activeGameId] || 0, score);
        return {
          ...prev,
          coins: prev.coins + totalCoins,
          gems: prev.gems + (isFirstClear ? 10 : 2), // earn gems on every win too!
          totalWins: (prev.totalWins || 0) + 1,
          unlockedLevels: {
            ...prev.unlockedLevels,
            [activeGameId]: nextUnlocked,
          },
          completedLevels: {
            ...prev.completedLevels,
            [activeGameId]: nextCompleted,
          },
          highScores: {
            ...prev.highScores,
            [activeGameId]: bestScore,
          },
        };
      });
    },
    [activeGameId, activeMeta, activeLevel, progress.isVip]
  );

  const handleLose = useCallback((reason?: string) => {
    setResult({ outcome: 'lost', coins: 0, score: 0, reason });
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

  useEffect(() => {
    if (!activeGameId || shopOpen || fakeAdOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        handleRestart();
      } else if (e.key === 'Escape' && activeGameId !== 'tower-defense') {
        goHome();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGameId, handleRestart, shopOpen, fakeAdOpen]);

  const activeCompleted = activeGameId
    ? progress.completedLevels[activeGameId] || []
    : [];

  return (
    <div className={`arcade-shell ${progress.equippedTheme}`}>
      <div className={`phone-frame ${progress.equippedTheme}`}>
        {!activeGameId || !activeMeta ? (
          <div className="hub-container">
            <div className="hub-topbar">
              <div className={`brand-pill ${progress.isVip ? 'vip' : ''}`}>
                {progress.isVip ? '👑 VIP ' : ''}
                {rank.icon} {rank.label}
              </div>
              <div className="topbar-right">
                <div className="gem-badge" title="Premium Gems">
                  💎 {progress.gems.toLocaleString()}
                </div>
                <div className="coin-badge" title="Total Coins">
                  🪙 {progress.coins.toLocaleString()}
                </div>
                <button
                  className="icon-btn"
                  onClick={toggleSound}
                  title={progress.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                  aria-label="Toggle sound"
                >
                  {progress.soundEnabled ? '🔊' : '🔇'}
                </button>
              </div>
            </div>

            <div className="hub-hero">
              <div className="hub-hero-row">
                <div>
                  <h1 className="hub-title">REAL AD GAMES</h1>
                  <p className="hub-subtitle">
                    ⭐ {totalCompleted}/{TOTAL_ARCADE_LEVELS} cleared • Skin:{' '}
                    <span style={{ color: loadout.unitSkin.glow }}>
                      {loadout.unitSkin.name}
                    </span>
                  </p>
                </div>
                <button
                  className="shop-cta-btn"
                  onClick={() => {
                    audio.unlock();
                    audio.playPop(true);
                    setShopOpen(true);
                  }}
                >
                  <span>🛒 SHOP</span>
                  {shopBadgeCount > 0 && (
                    <span className="shop-notif">{shopBadgeCount}</span>
                  )}
                </button>
              </div>

              <div className="difficulty-bar" role="group" aria-label="Difficulty">
                {(['normal', 'hard', 'insane'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    className={`diff-pill ${d} ${progress.difficulty === d ? 'active' : ''}`}
                    onClick={() => setDifficulty(d)}
                  >
                    <span>{DIFF_META[d].label}</span>
                    <span className="diff-bonus">{DIFF_META[d].bonus} 🪙</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="game-grid">
              {GAME_CATALOG.map((game) => {
                const completed = (progress.completedLevels[game.id] || []).length;
                const unlocked = progress.unlockedLevels[game.id] || 1;
                const best = progress.highScores[game.id] || 0;
                return (
                  <button
                    key={game.id}
                    className={`game-card ${game.featured ? 'featured' : ''}`}
                    style={{
                      background: `linear-gradient(135deg, ${game.accentFrom} 0%, ${game.accentTo} 100%)`,
                    }}
                    onClick={() => launchGame(game.id)}
                  >
                    <div className="game-card-icon">{game.icon}</div>
                    <div className="game-card-body">
                      <span className="game-card-tag">{game.adTagline}</span>
                      <h2 className="game-card-title">{game.title}</h2>
                      <p className="game-card-desc">{game.subtitle}</p>
                      <div className="game-card-meta">
                        <span>
                          LVL {unlocked}/{game.maxLevel}
                        </span>
                        <span>• ⭐ {completed}/{game.maxLevel}</span>
                        {best > 0 && <span>• BEST {best.toLocaleString()}</span>}
                      </div>
                    </div>
                    <div className="play-pill">PLAY</div>
                  </button>
                );
              })}
            </div>

            <div className="hub-footer">
              Unlock Universal Skins, Boosts &amp; VIP in 🛒 SHOP • Press R to retry
            </div>
          </div>
        ) : (
          <>
            <div className="game-topbar">
              <button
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
                      {progress.difficulty.toUpperCase()}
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
                  className="icon-btn"
                  onClick={() => {
                    audio.unlock();
                    audio.playPop(true);
                    setShopOpen(true);
                  }}
                  title="Open Shop"
                  aria-label="Open Shop"
                >
                  🛒
                </button>
                <button
                  className="icon-btn"
                  onClick={handleRestart}
                  title="Restart Level (R)"
                  aria-label="Restart Level"
                >
                  🔄
                </button>
                <button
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

              {activeGameId === 'tower-defense' && (
                <TowerDefense
                  level={activeLevel}
                  soundEnabled={progress.soundEnabled}
                  difficulty={progress.difficulty}
                  loadout={loadout}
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
                  onConsumeItem={handleConsumeItem}
                  onHudChange={setHud}
                  onWin={handleWin}
                  onLose={handleLose}
                  restartSignal={restartSignal}
                />
              )}

              {result && (
                <div className="result-overlay">
                  <div className="result-card">
                    <div className="result-emoji">
                      {result.outcome === 'won' ? '🏆' : '💥'}
                    </div>
                    <h2 className={`result-title ${result.outcome}`}>
                      {result.outcome === 'won' ? 'VICTORY!' : 'DEFEAT!'}
                    </h2>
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
                          +{result.coins} 🪙
                          {result.vipBonus ? ` (+${result.vipBonus} VIP)` : ''}
                        </div>
                        <div className="stat-chip">
                          SCORE {result.score.toLocaleString()}
                        </div>
                      </div>
                    )}

                    <div className="result-actions">
                      {result.outcome === 'won' ? (
                        <button
                          className="glossy-btn primary"
                          onClick={handleNextLevel}
                        >
                          {activeLevel < activeMeta.maxLevel
                            ? `NEXT LEVEL (${activeLevel + 1}) ▶`
                            : 'PLAY AGAIN FROM LVL 1 ▶'}
                        </button>
                      ) : (
                        <button
                          className="glossy-btn retry"
                          onClick={handleRestart}
                        >
                          TRY AGAIN 🔄
                        </button>
                      )}
                      <button
                        className="glossy-btn secondary"
                        onClick={() => setShopOpen(true)}
                      >
                        🛒 UPGRADES &amp; SKINS
                      </button>
                      <button className="glossy-btn secondary" onClick={goHome}>
                        ALL AD GAMES
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="game-bottom-hint">
              <span>{activeMeta.controlsHint}</span>
              <div className="level-switcher" title="Jump to any level">
                {Array.from({ length: activeMeta.maxLevel }, (_, idx) => {
                  const lvl = idx + 1;
                  const done = activeCompleted.includes(lvl);
                  return (
                    <button
                      key={lvl}
                      className={`lvl-dot ${lvl === activeLevel ? 'active' : ''} ${done ? 'cleared' : ''}`}
                      onClick={() => handleSelectLevel(lvl)}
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
            onClose={() => setShopOpen(false)}
            onSelectUnitSkin={handleSelectUnitSkin}
            onSelectTrailSkin={handleSelectTrailSkin}
            onSelectTheme={handleSelectTheme}
            onBuyUpgrade={handleBuyUpgrade}
            onBuyConsumable={handleBuyConsumable}
            onPurchaseGemPack={handlePurchaseGemPack}
            onClaimDailyChest={handleClaimDailyChest}
            onClaimAchievement={handleClaimAchievement}
            onOpenFakeAd={() => setFakeAdOpen(true)}
            isAchievementUnlocked={isAchievementUnlocked}
          />
        )}

        {fakeAdOpen && (
          <FakeAdModal
            onComplete={handleCompleteFakeAd}
            onCancel={() => setFakeAdOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
