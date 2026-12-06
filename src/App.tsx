import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Flame,
  MailOpen,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { birthdayAudio } from './audio/birthdayAudio';
import { BirthdayLetterModal } from './components/BirthdayLetterModal';
import { WebcamPip } from './components/WebcamPip';
import { birthdayConfig } from './config/birthdayConfig';
import { useBlowDetector } from './cv/useBlowDetector';
import { CakeScene } from './scene/CakeScene';
import { buildExtinguishOrder, computeLitCandles } from './scene/candleState';

export function App() {
  const candleCount = Math.max(1, birthdayConfig.candleCount);
  const extinguishOrder = useMemo(() => buildExtinguishOrder(candleCount), [candleCount]);

  const detector = useBlowDetector();

  const [litCandles, setLitCandles] = useState<boolean[]>(() => Array(candleCount).fill(true));
  const [blowProgress, setBlowProgress] = useState(0);
  const [isManualBlowing, setIsManualBlowing] = useState(false);
  const [muted, setMuted] = useState(!birthdayConfig.audio.enabledByDefault);
  const [letterOpen, setLetterOpen] = useState(false);

  const blowProgressRef = useRef(0);
  const litCandlesRef = useRef<boolean[]>(litCandles);
  const celebratedRef = useRef(false);
  const letterTimerRef = useRef<number | null>(null);

  const litCount = litCandles.filter(Boolean).length;
  const allExtinguished = litCount === 0;

  const effectiveBlowing =
    !allExtinguished && (detector.isBlowing || isManualBlowing);
  const effectiveIntensity = allExtinguished
    ? 0
    : Math.max(detector.blowIntensity, isManualBlowing ? 0.92 : 0);

  // Sync audio mute state
  useEffect(() => {
    birthdayAudio.setMuted(muted);
  }, [muted]);

  // Keyboard fallback: Hold Space to blow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
        e.preventDefault();
        birthdayAudio.unlock();
        setIsManualBlowing(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setIsManualBlowing(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Progressive candle extinguishing loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      if (!celebratedRef.current) {
        const prev = blowProgressRef.current;
        let next = prev;

        if (effectiveBlowing) {
          const speedBoost = 0.65 + effectiveIntensity * 0.65;
          next = Math.min(1, prev + (dt / birthdayConfig.blowDurationSeconds) * speedBoost);
        } else if (prev > 0 && prev < 1) {
          // Gentle decay only of uncommitted progress; already-out candles stay out
          next = Math.max(0, prev - dt * 0.08);
        }

        if (Math.abs(next - prev) > 0.001) {
          blowProgressRef.current = next;
          setBlowProgress(next);

          const { nextLit, newlyExtinguished } = computeLitCandles(
            litCandlesRef.current,
            next,
            extinguishOrder
          );

          if (newlyExtinguished > 0) {
            litCandlesRef.current = nextLit;
            setLitCandles(nextLit);
            birthdayAudio.playCandleOutSound();

            if (nextLit.every((v) => !v)) {
              celebratedRef.current = true;
              birthdayAudio.playBirthdayMelody();
              if (letterTimerRef.current !== null) {
                window.clearTimeout(letterTimerRef.current);
              }
              letterTimerRef.current = window.setTimeout(() => {
                setLetterOpen(true);
              }, 1150);
            }
          }
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [effectiveBlowing, effectiveIntensity, extinguishOrder]);

  useEffect(() => {
    return () => {
      if (letterTimerRef.current !== null) {
        window.clearTimeout(letterTimerRef.current);
      }
      birthdayAudio.stopMelody();
    };
  }, []);

  const handleRelight = useCallback(() => {
    birthdayAudio.unlock();
    birthdayAudio.stopMelody();
    birthdayAudio.playRelightSound();
    if (letterTimerRef.current !== null) {
      window.clearTimeout(letterTimerRef.current);
      letterTimerRef.current = null;
    }
    const fresh = Array(candleCount).fill(true);
    litCandlesRef.current = fresh;
    blowProgressRef.current = 0;
    celebratedRef.current = false;
    setLitCandles(fresh);
    setBlowProgress(0);
    setLetterOpen(false);
  }, [candleCount]);

  const handleToggleCamera = () => {
    birthdayAudio.unlock();
    if (detector.cameraStatus === 'ready' || detector.cameraStatus === 'initializing') {
      detector.disableCamera();
    } else {
      void detector.enableCamera();
    }
  };

  const handleToggleMic = () => {
    birthdayAudio.unlock();
    void detector.toggleMicAssist();
  };

  const handleToggleMute = () => {
    birthdayAudio.unlock();
    setMuted((m) => !m);
  };

  const progressPct = Math.round((allExtinguished ? 1 : blowProgress) * 100);

  return (
    <div className="app-shell">
      {/* 3D Interactive Scene */}
      <div className="canvas-layer">
        <CakeScene
          litCandles={litCandles}
          blowIntensity={effectiveIntensity}
          allExtinguished={allExtinguished}
        />
      </div>

      {/* Top HUD */}
      <header className="top-bar">
        <div className="title-block">
          <div className="eyebrow">
            <Sparkles size={13} />
            <span>360° Birthday Surprise</span>
          </div>
          <h1 className="main-heading">
            {birthdayConfig.headline}, <span>{birthdayConfig.recipientName}</span>
          </h1>
          <p className="subtitle">{birthdayConfig.subtitle}</p>
        </div>

        <div className="controls-cluster">
          <button
            type="button"
            className={`pill-btn ${detector.cameraStatus === 'ready' ? 'active' : ''}`}
            onClick={handleToggleCamera}
          >
            {detector.cameraStatus === 'ready' ? <Camera size={15} /> : <CameraOff size={15} />}
            <span>{detector.cameraStatus === 'ready' ? 'Camera CV On' : 'Enable Camera CV'}</span>
          </button>

          <button
            type="button"
            className={`pill-btn ${detector.micAssistEnabled ? 'active' : ''}`}
            onClick={handleToggleMic}
            title="Optional microphone wind assist"
          >
            {detector.micAssistEnabled ? <Mic size={15} /> : <MicOff size={15} />}
            <span>Mic Assist</span>
          </button>

          <button
            type="button"
            className="pill-btn"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          {litCount < candleCount && (
            <button type="button" className="pill-btn" onClick={handleRelight}>
              <RotateCcw size={15} />
              <span>Relight</span>
            </button>
          )}

          {allExtinguished && !letterOpen && (
            <button
              type="button"
              className="pill-btn primary-glow"
              onClick={() => setLetterOpen(true)}
            >
              <MailOpen size={15} />
              <span>Read Wish Letter</span>
            </button>
          )}
        </div>
      </header>

      {/* Bottom HUD & Webcam PiP */}
      <footer className="bottom-bar">
        <div className="blow-hud">
          <div className="blow-hud-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Flame size={15} color={allExtinguished ? '#f2ca7d' : '#ff9f6e'} />
              <span>
                {allExtinguished
                  ? 'Happy Birthday! Make a wish ✨'
                  : effectiveBlowing
                    ? 'Blowing out candles...'
                    : 'Ready for your wish'}
              </span>
            </span>
            <span className="candle-counter">
              {litCount} / {candleCount} lit
            </span>
          </div>

          <div className="progress-track" aria-label="Blow progress">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="blow-actions-row">
            {!allExtinguished ? (
              <button
                type="button"
                className={`hold-blow-btn ${isManualBlowing ? 'blowing' : ''}`}
                onPointerDown={() => {
                  birthdayAudio.unlock();
                  setIsManualBlowing(true);
                }}
                onPointerUp={() => setIsManualBlowing(false)}
                onPointerLeave={() => setIsManualBlowing(false)}
                onPointerCancel={() => setIsManualBlowing(false)}
              >
                <Wind size={15} />
                <span>Hold Space or Press & Hold to Blow</span>
              </button>
            ) : (
              <button type="button" className="hold-blow-btn" onClick={handleRelight}>
                <RotateCcw size={15} />
                <span>Relight Candles & Blow Again</span>
              </button>
            )}
          </div>

          <div className="hint-caption">
            <span>Drag anywhere to spin 360° • Scroll or pinch to zoom</span>
          </div>
        </div>

        <WebcamPip detector={detector} />
      </footer>

      <BirthdayLetterModal
        open={letterOpen}
        onClose={() => setLetterOpen(false)}
        onRelight={handleRelight}
      />
    </div>
  );
}

export default App;
