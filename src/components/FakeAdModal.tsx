import { useEffect, useRef, useState } from 'react';
import { audio } from '../engine/audio';
import './shop.css';

export interface FakeAdModalProps {
  onComplete: () => void;
  onCancel: () => void;
}

const SPOOF_SLOGANS = [
  'ONLY 0.01% CAN REACH LVL 2!',
  'MY WIFE LEFT ME BECAUSE MY POWER WAS ONLY 5!',
  'FREE 99999999 GEMS DOWNLOAD NOW!!',
];

const STAGE_GAGS = [
  'CHOSE -999 GATE?! 💀',
  'POWER: 5 vs 9999 😭',
  'IQ -400 PLAY!! 😂',
  'GOBLIN LAUGHS AT YOU 👹',
];

export default function FakeAdModal({ onComplete, onCancel }: FakeAdModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(3);
  const [sloganIndex, setSloganIndex] = useState(0);
  const [jkToastVisible, setJkToastVisible] = useState(false);
  const [tapPop, setTapPop] = useState<{ id: number; text: string } | null>(null);

  const completedRef = useRef(false);
  const jkTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const gagIdxRef = useRef(0);

  useEffect(() => {
    const countdownId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(countdownId);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const sloganId = window.setInterval(() => {
      setSloganIndex((prev) => (prev + 1) % SPOOF_SLOGANS.length);
    }, 1100);

    return () => {
      window.clearInterval(countdownId);
      window.clearInterval(sloganId);
      if (jkTimerRef.current !== null) window.clearTimeout(jkTimerRef.current);
      if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
    };
  }, []);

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
    const text = STAGE_GAGS[gagIdxRef.current % STAGE_GAGS.length];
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
        <span className="fakead-sponsor-chip">📺 PARODY AD • 100% FAKE</span>

        <div className="fakead-timer-group">
          <span className={`fakead-countdown-chip ${secondsLeft === 0 ? 'ready' : ''}`}>
            {secondsLeft > 0 ? `Reward in ${secondsLeft}s...` : '✓ Reward Ready!'}
          </span>
          {secondsLeft > 0 && (
            <button
              type="button"
              className="fakead-skip-x"
              onClick={handleSkip}
              title="Skip without reward"
              aria-label="Skip ad without reward"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Rotating Spoof Slogan */}
      <div className="fakead-slogan-box">
        <span className="fakead-slogan-tag">🔥 VIRAL MOBILE AD SIMULATOR 🔥</span>
        <h2 key={sloganIndex} className="fakead-slogan-text">
          “{SPOOF_SLOGANS[sloganIndex]}”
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
          <div className="fakead-gate good">+1000 ⚔️</div>
          <div className="fakead-gate bad">
            -999 💀
            <span className="fakead-dumb-hand" aria-hidden="true">
              👆
            </span>
          </div>
        </div>

        <div className="fakead-battle-row">
          <div className="fakead-fighter">
            <span className="fakead-power-tag knight">LVL 5</span>
            <div className="fakead-knight-sprite" aria-hidden="true">
              🤺
            </div>
          </div>

          <div className="fakead-vs-bolt">VS</div>

          <div className="fakead-fighter">
            <span className="fakead-power-tag goblin">🔥 9999</span>
            <div className="fakead-goblin-sprite" aria-hidden="true">
              👹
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
              👑
            </div>
            <div>
              <div className="fakead-app-name">HEROES OF MATH GOBLIN 99</div>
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
            🎁 CLAIM +50 💎 &amp; +200 🪙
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
