import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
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
import { BirthdayAudioPlayer } from './components/BirthdayAudioPlayer';
import { BirthdayLetterModal } from './components/BirthdayLetterModal';
import { StyleSwitcher } from './components/StyleSwitcher';
import { WebcamPip } from './components/WebcamPip';
import { birthdayConfig } from './config/birthdayConfig';
import {
  DEFAULT_BACKGROUND_STYLE,
  DEFAULT_CAKE_STYLE,
  getBackgroundStyleById,
  isBackgroundStyleId,
  isCakeStyleId,
  type BackgroundStyleId,
  type CakeStyleId,
} from './config/sceneStyles';
import { useBlowDetector } from './cv/useBlowDetector';
import { CakeScene } from './scene/CakeScene';
import { buildExtinguishOrder, computeLitCandles } from './scene/candleState';

const CAKE_STYLE_STORAGE_KEY = 'birthday-cake:cake-style';
const BG_STYLE_STORAGE_KEY = 'birthday-cake:bg-style';

function readStoredCakeStyle(): CakeStyleId {
  try {
    const saved = window.localStorage.getItem(CAKE_STYLE_STORAGE_KEY);
    return isCakeStyleId(saved) ? saved : DEFAULT_CAKE_STYLE;
  } catch {
    return DEFAULT_CAKE_STYLE;
  }
}

function readStoredBackgroundStyle(): BackgroundStyleId {
  try {
    const saved = window.localStorage.getItem(BG_STYLE_STORAGE_KEY);
    return isBackgroundStyleId(saved) ? saved : DEFAULT_BACKGROUND_STYLE;
  } catch {
    return DEFAULT_BACKGROUND_STYLE;
  }
}

export function App() {
  const candleCount = Math.max(1, birthdayConfig.candleCount);
  const extinguishOrder = useMemo(() => buildExtinguishOrder(candleCount), [candleCount]);

  const detector = useBlowDetector();

  const [litCandles, setLitCandles] = useState<boolean[]>(() => Array(candleCount).fill(true));
  const [blowProgress, setBlowProgress] = useState(0);
  const [isManualBlowing, setIsManualBlowing] = useState(false);
  const [muted, setMuted] = useState(!birthdayConfig.audio.enabledByDefault);
  const [letterOpen, setLetterOpen] = useState(false);
  const [cakeStyle, setCakeStyle] = useState<CakeStyleId>(readStoredCakeStyle);
  const [backgroundStyle, setBackgroundStyle] = useState<BackgroundStyleId>(
    readStoredBackgroundStyle
  );
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);

  const activeBg = getBackgroundStyleById(backgroundStyle);

  // Sync mobile browser chrome theme-color with active scene sky/ocean
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    meta.setAttribute('content', backgroundStyle === 'wildflower-meadow' ? '#b5dcf7' : '#2c90b0');
  }, [backgroundStyle]);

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

  // Persist selected cake & background styles
  useEffect(() => {
    try {
      window.localStorage.setItem(CAKE_STYLE_STORAGE_KEY, cakeStyle);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [cakeStyle]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BG_STYLE_STORAGE_KEY, backgroundStyle);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [backgroundStyle]);

  // Keyboard fallback: Hold Space to blow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
        e.preventDefault();
        setIsManualBlowing(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setIsManualBlowing(false);
      }
    };
    const onWindowBlur = () => {
      setIsManualBlowing(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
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
            if (nextLit.every((v) => !v)) {
              celebratedRef.current = true;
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
    };
  }, []);

  const handleRelight = useCallback(() => {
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
    if (detector.cameraStatus === 'ready' || detector.cameraStatus === 'initializing') {
      detector.disableCamera();
    } else {
      void detector.enableCamera();
    }
  };

  const handleToggleMic = () => {
    void detector.toggleMicAssist();
  };

  const handleToggleMute = () => {
    setMuted((m) => !m);
  };

  const progressPct = Math.round((allExtinguished ? 1 : blowProgress) * 100);

  const shellStyle = {
    background: activeBg.pageBackground,
    '--hud-heading': activeBg.hud.headingColor,
    '--hud-heading-accent': activeBg.hud.headingAccent,
    '--hud-subtitle': activeBg.hud.subtitleColor,
    '--hud-eyebrow-bg': activeBg.hud.eyebrowBg,
    '--hud-eyebrow-border': activeBg.hud.eyebrowBorder,
    '--hud-eyebrow-text': activeBg.hud.eyebrowText,
  } as CSSProperties;

  return (
    <div
      className={`app-shell ${activeBg.isLight ? 'light-theme' : ''}`}
      style={shellStyle}
    >
      {/* 3D Interactive Scene */}
      <div className="canvas-layer">
        <CakeScene
          litCandles={litCandles}
          blowIntensity={effectiveIntensity}
          allExtinguished={allExtinguished}
          cakeStyle={cakeStyle}
          backgroundStyle={backgroundStyle}
        />
      </div>

      {/* Top HUD */}
      <header className="top-bar">
        <div className="title-block">
          <h1 className="main-heading">
            {birthdayConfig.headline}, <span>{birthdayConfig.recipientName}</span>
          </h1>
          <p className="subtitle">{birthdayConfig.subtitle}</p>
        </div>

        <div className="controls-cluster">
          <StyleSwitcher
            open={styleMenuOpen}
            onToggle={() => setStyleMenuOpen((open) => !open)}
            onClose={() => setStyleMenuOpen(false)}
            cakeStyle={cakeStyle}
            onSelectCakeStyle={setCakeStyle}
            backgroundStyle={backgroundStyle}
            onSelectBackgroundStyle={setBackgroundStyle}
          />

          <button
            type="button"
            className={`pill-btn ${detector.cameraStatus === 'ready' ? 'active' : ''}`}
            onClick={handleToggleCamera}
          >
            {detector.cameraStatus === 'ready' ? <Camera size={15} /> : <CameraOff size={15} />}
            <span className="label-desktop">
              {detector.cameraStatus === 'ready' ? 'Camera CV On' : 'Enable Camera CV'}
            </span>
            <span className="label-mobile">
              {detector.cameraStatus === 'ready' ? 'Cam On' : 'Camera'}
            </span>
          </button>

          <button
            type="button"
            className={`pill-btn ${detector.micAssistEnabled ? 'active' : ''}`}
            onClick={handleToggleMic}
            title="Optional microphone wind assist"
          >
            {detector.micAssistEnabled ? <Mic size={15} /> : <MicOff size={15} />}
            <span className="label-desktop">Mic Assist</span>
            <span className="label-mobile">Mic</span>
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
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore if pointer capture is unsupported
                  }
                  setIsManualBlowing(true);
                }}
                onPointerUp={() => setIsManualBlowing(false)}
                onPointerCancel={() => setIsManualBlowing(false)}
                onLostPointerCapture={() => setIsManualBlowing(false)}
              >
                <Wind size={15} />
                <span className="label-desktop">Hold Space or Press & Hold to Blow</span>
                <span className="label-mobile">Press & Hold to Blow</span>
              </button>
            ) : (
              <button type="button" className="hold-blow-btn" onClick={handleRelight}>
                <RotateCcw size={15} />
                <span>Relight Candles & Blow Again</span>
              </button>
            )}
          </div>

          <div className="hint-caption">
            <span className="label-desktop">
              Drag anywhere to spin 360° • Scroll or pinch to zoom
            </span>
            <span className="label-mobile">Drag to spin 360° • Pinch to zoom</span>
          </div>
        </div>

        <BirthdayAudioPlayer muted={muted} />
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
