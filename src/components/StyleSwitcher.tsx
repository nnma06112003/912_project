import { useEffect, useRef } from 'react';
import { CakeSlice, Check, Palette, Sparkles, X } from 'lucide-react';
import {
  BACKGROUND_STYLES,
  CAKE_STYLES,
  getBackgroundStyleById,
  getCakeStyleById,
  type BackgroundStyleId,
  type CakeStyleId,
} from '../config/sceneStyles';

interface StyleSwitcherProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  cakeStyle: CakeStyleId;
  onSelectCakeStyle: (id: CakeStyleId) => void;
  backgroundStyle: BackgroundStyleId;
  onSelectBackgroundStyle: (id: BackgroundStyleId) => void;
}

export function StyleSwitcher({
  open,
  onToggle,
  onClose,
  cakeStyle,
  onSelectCakeStyle,
  backgroundStyle,
  onSelectBackgroundStyle,
}: StyleSwitcherProps) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const activeCake = getCakeStyleById(cakeStyle);
  const activeBg = getBackgroundStyleById(backgroundStyle);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, onClose]);

  const recommendedBg = activeCake.recommendedBackground;
  const isAlreadyMatched = backgroundStyle === recommendedBg;

  return (
    <div ref={anchorRef} className="style-switcher-anchor">
      <button
        type="button"
        className={`pill-btn ${open ? 'active' : ''}`}
        onClick={onToggle}
        aria-expanded={open}
        aria-controls="style-switcher-panel"
      >
        <Palette size={15} />
        <span className="label-desktop">Cake & Scene</span>
        <span className="label-mobile">Style</span>
        <span className="btn-swatch-pair" aria-hidden="true">
          <span
            className="btn-swatch-dot"
            style={{ background: activeCake.swatches[1] }}
          />
          <span
            className="btn-swatch-dot"
            style={{ background: activeBg.swatchGradient }}
          />
        </span>
      </button>

      {open && (
        <section
          id="style-switcher-panel"
          className="style-panel"
          aria-label="Customize cake and background style"
        >
          <div className="style-panel-header">
            <div className="style-panel-title-wrap">
              <CakeSlice size={15} color="#f2ca7d" />
              <h2 className="style-panel-title">Customize Surprise</h2>
            </div>
            <button
              type="button"
              className="style-panel-close"
              onClick={onClose}
              aria-label="Close style switcher"
            >
              <X size={15} />
            </button>
          </div>

          <div className="style-section">
            <div className="style-section-label">Cake Style</div>
            <div className="cake-options-grid" role="radiogroup" aria-label="Cake style">
              {CAKE_STYLES.map((cake) => {
                const selected = cake.id === cakeStyle;
                return (
                  <button
                    key={cake.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`cake-option-card ${selected ? 'selected' : ''}`}
                    onClick={() => onSelectCakeStyle(cake.id)}
                  >
                    <div className="cake-swatch-stack" aria-hidden="true">
                      {cake.swatches.map((color, idx) => (
                        <span
                          key={idx}
                          className="cake-swatch-bar"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                    <div className="cake-option-text">
                      <div className="cake-option-name">{cake.name}</div>
                      <div className="cake-option-subtitle">{cake.subtitle}</div>
                    </div>
                    {selected && (
                      <span className="option-check" aria-hidden="true">
                        <Check size={13} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="style-section">
            <div className="style-section-row">
              <span className="style-section-label">Background Style</span>
              {!isAlreadyMatched && (
                <button
                  type="button"
                  className="match-mood-btn"
                  onClick={() => onSelectBackgroundStyle(recommendedBg)}
                  title="Pair with the recommended background for this cake"
                >
                  <Sparkles size={11} />
                  <span>Match Cake</span>
                </button>
              )}
            </div>
            <div className="bg-options-grid" role="radiogroup" aria-label="Background style">
              {BACKGROUND_STYLES.map((bg) => {
                const selected = bg.id === backgroundStyle;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`bg-option-chip ${selected ? 'selected' : ''}`}
                    onClick={() => onSelectBackgroundStyle(bg.id)}
                    title={bg.subtitle}
                  >
                    <span
                      className="bg-swatch-orb"
                      style={{ background: bg.swatchGradient }}
                      aria-hidden="true"
                    />
                    <span className="bg-option-name">{bg.name}</span>
                    {selected && (
                      <span className="option-check" aria-hidden="true">
                        <Check size={12} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
