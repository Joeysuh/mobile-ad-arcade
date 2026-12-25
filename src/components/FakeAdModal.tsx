import { useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../engine/audio';
import './shop.css';

export interface FakeAdModalProps {
  onComplete: () => void;
  onCancel: () => void;
  rewardLabel?: string;
  instantSkip?: boolean;
}

interface AdScenario {
  appName: string;
  appIcon: string;
  slogans: string[];
  goodGate: string;
  badGate: string;
  leftTag: string;
  leftSprite: string;
  rightTag: string;
  rightSprite: string;
  gags: string[];
}

const SCENARIOS: AdScenario[] = [
  {
    appName: 'HEROES OF MATH GOBLIN 99',
    appIcon: '👑',
    slogans: [
      'ONLY 0.01% CAN REACH LVL 2!',
      'MY WIFE LEFT ME BECAUSE MY POWER WAS ONLY 5!',
      'FREE 99999999 GEMS DOWNLOAD NOW!!',
    ],
    goodGate: '+1000 ⚔️',
    badGate: '-999 💀',
    leftTag: 'LVL 5',
    leftSprite: '🤺',
    rightTag: '🔥 9999',
    rightSprite: '👹',
    gags: ['CHOSE -999 GATE?! 💀', 'POWER: 5 vs 9999 😭', 'IQ -400 PLAY!! 😂', 'GOBLIN LAUGHS AT YOU 👹'],
  },
  {
    appName: 'DOGE BEE SURVIVAL 3D',
    appIcon: '🐶',
    slogans: [
      'I CANNOT PASS LEVEL 1!! 99% FAIL!!',
      'DRAW A LINE TO PROTECT GOOD BOY!!',
      'WHY DID THE BOT DRAW INTO LAVA?! 😭',
    ],
    goodGate: '🛡️ DOME',
    badGate: '🌋 LAVA',
    leftTag: 'DOGE',
    leftSprite: '🐶',
    rightTag: '🐝 ×999',
    rightSprite: '🐝',
    gags: ['DREW A TINY DOT?! 🐝', 'DOGE FELL IN LAVA!! 🔥', 'MY GRANDMA DRAWS BETTER 😂', 'BEE STUNG NOSE 99× 😭'],
  },
  {
    appName: 'CROOK TO GODFATHER TYCOON',
    appIcon: '💼',
    slogans: [
      'LVL 1 CROOK -> LVL 99 BOSS IN 2 SECONDS!',
      'THAT’S HOW ARCADE WORKS!!',
      'TAP TO STEAL 1 BILLION COINS!!',
    ],
    goodGate: '+$999M 💰',
    badGate: 'JAIL 🚓',
    leftTag: 'LVL 1',
    leftSprite: '🕵️',
    rightTag: 'LVL 99',
    rightSprite: '🤵',
    gags: ['PICKED JAIL?! 🚓', 'STOLE A LEMONADE STAND 🍋', 'LEVEL 100 WHALE!! 🐋', 'WAIT THAT ACTUALLY WORKED?! 🤯'],
  },
  {
    appName: 'ROYAL PIN DUNGEON ULTRA',
    appIcon: '📌',
    slogans: [
      'ONLY GENIUSES WITH 200 IQ SOLVE THIS!',
      'DON’T PULL THE LAVA PIN!! (PULLS LAVA PIN)',
      '100% REAL GAMEPLAY (FOR REAL THIS TIME)',
    ],
    goodGate: '💧 COOL',
    badGate: '🌋 BURN',
    leftTag: 'HERO',
    leftSprite: '🧙',
    rightTag: 'GOLD',
    rightSprite: '💰',
    gags: ['PULLED LAVA ON GOLD?! 🫠', 'HERO IS EXTRA CRISPY 🔥', 'PULL THE WATER PIN!! 💧', 'BOT HAS -900 IQ 😂'],
  },
];

export default function FakeAdModal({
  onComplete,
  onCancel,
  rewardLabel = '🎁 CLAIM +50 💎 & +200 🪙',
  instantSkip = false,
}: FakeAdModalProps) {
  const scenario = useMemo(
    () => SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)],
    []
  );
  const [secondsLeft, setSecondsLeft] = useState(instantSkip ? 0 : 3);
  const [sloganIndex, setSloganIndex] = useState(0);
  const [jkToastVisible, setJkToastVisible] = useState(false);
  const [tapPop, setTapPop] = useState<{ id: number; text: string } | null>(null);

  const completedRef = useRef(false);
  const jkTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const gagIdxRef = useRef(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        audio.playPop(false);
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  useEffect(() => {
    if (instantSkip) {
      setSecondsLeft(0);
    }
    const countdownId = instantSkip
      ? null
      : window.setInterval(() => {
          setSecondsLeft((prev) => {
            if (prev <= 1) {
              if (countdownId !== null) window.clearInterval(countdownId);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);

    const sloganId = window.setInterval(() => {
      setSloganIndex((prev) => (prev + 1) % scenario.slogans.length);
    }, 1100);

    return () => {
      if (countdownId !== null) window.clearInterval(countdownId);
      window.clearInterval(sloganId);
      if (jkTimerRef.current !== null) window.clearTimeout(jkTimerRef.current);
      if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
    };
  }, [instantSkip, scenario.slogans.length]);

  const handleFakeInstall = () => {
    audio.unlock();
    audio.playGatePositive();
    setJkToastVisible(true);
    if (jkTimerRef.current !== null) window.clearTimeout(jkTimerRef.current);
    jkTimerRef.current = window.setTimeout(() => {
      setJkToastVisible(false);
      jkTimerRef.current = null;
    }, 1700);
  };

  const handleStageTap = () => {
    audio.unlock();
    audio.playPop(true);
    const text = scenario.gags[gagIdxRef.current % scenario.gags.length];
    gagIdxRef.current += 1;
    setTapPop({ id: Date.now(), text });
    if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
    popTimerRef.current = window.setTimeout(() => {
      setTapPop(null);
      popTimerRef.current = null;
    }, 750);
  };

  const handleClaim = () => {
    if (secondsLeft > 0 || completedRef.current) return;
    completedRef.current = true;
    audio.unlock();
    onComplete();
  };

  const handleSkip = () => {
    audio.unlock();
    audio.playPop(false);
    onCancel();
  };

  return (
    <div
      className="fakead-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Parody Rewarded Ad"
    >
      {/* Top Classic Ad Bar */}
      <div className="fakead-topbar">
        <span className="fakead-sponsor-chip">
          {instantSkip ? '🚫 NO-ADS PASS • INSTANT' : '📺 PARODY AD • 100% FAKE'}
        </span>

        <div className="fakead-timer-group">
          <span className={`fakead-countdown-chip ${secondsLeft === 0 ? 'ready' : ''}`}>
            {secondsLeft > 0 ? `Reward in ${secondsLeft}s...` : '✓ Reward Ready!'}
          </span>
          <button
            type="button"
            className="fakead-skip-x"
            onClick={handleSkip}
            title="Close ad"
            aria-label="Close ad"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Rotating Spoof Slogan */}
      <div className="fakead-slogan-box">
        <span className="fakead-slogan-tag">🔥 VIRAL MOBILE AD SIMULATOR 🔥</span>
        <h2 key={sloganIndex} className="fakead-slogan-text">
          “{scenario.slogans[sloganIndex]}”
        </h2>
      </div>

      {/* Animated Playable-Ad Spoof Arena */}
      <div
        className="fakead-stage"
        onClick={handleStageTap}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleStageTap();
          }
        }}
      >
        <div className="fakead-gates-row">
          <div className="fakead-gate good">{scenario.goodGate}</div>
          <div className="fakead-gate bad">
            {scenario.badGate}
            <span className="fakead-dumb-hand" aria-hidden="true">
              👆
            </span>
          </div>
        </div>

        <div className="fakead-battle-row">
          <div className="fakead-fighter">
            <span className="fakead-power-tag knight">{scenario.leftTag}</span>
            <div className="fakead-knight-sprite" aria-hidden="true">
              {scenario.leftSprite}
            </div>
          </div>

          <div className="fakead-vs-bolt">VS</div>

          <div className="fakead-fighter">
            <span className="fakead-power-tag goblin">{scenario.rightTag}</span>
            <div className="fakead-goblin-sprite" aria-hidden="true">
              {scenario.rightSprite}
            </div>
          </div>
        </div>

        <div className="fakead-stage-caption">
          👆 Tap arena to watch the ad bot fail miserably!
        </div>

        {tapPop && (
          <div key={tapPop.id} className="fakead-tap-pop">
            {tapPop.text}
          </div>
        )}
      </div>

      {/* Fake App Store Banner + Claim Reward CTA */}
      <div className="fakead-footer">
        <div className="fakead-app-row">
          <div className="fakead-app-info">
            <div className="fakead-app-icon" aria-hidden="true">
              {scenario.appIcon}
            </div>
            <div>
              <div className="fakead-app-name">{scenario.appName}</div>
              <div className="fakead-app-stars">★★★★★ 4.9 • FREE* (TOTALLY REAL)</div>
            </div>
          </div>

          <button
            type="button"
            className="fakead-install-btn"
            onClick={handleFakeInstall}
          >
            INSTALL NOW!!!
          </button>
        </div>

        {secondsLeft === 0 ? (
          <button
            type="button"
            className="fakead-claim-btn"
            onClick={handleClaim}
          >
            {rewardLabel}
          </button>
        ) : (
          <div className="fakead-waiting-bar">
            ⏳ Surviving fake ad... Reward unlocks in {secondsLeft}s
          </div>
        )}
      </div>

      {/* JK Toast when clicking Fake Install */}
      {jkToastVisible && (
        <div className="fakead-jk-toast" role="status">
          JK! NO FAKE DOWNLOADS HERE 😂
        </div>
      )}
    </div>
  );
}
