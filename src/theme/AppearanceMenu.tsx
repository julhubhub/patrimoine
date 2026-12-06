import { useEffect, useId, useRef, useState, type FocusEvent } from 'react';
import { SegmentedControl, type SegmentOption } from '../components/SegmentedControl';
import { applyAppearance, PALETTES, saveAppearance, type Appearance, type ColorMode } from './appearance';
import './appearance.css';

const MODE_OPTIONS: readonly SegmentOption<ColorMode>[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

/** Bouton « Apparence » : choix de la palette et du mode clair / sombre, retenus sur cet appareil. */
export function AppearanceMenu({ initial }: { initial: Appearance }) {
  const [appearance, setAppearance] = useState(initial);
  const [saveFailed, setSaveFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const titleId = useId();
  const paletteGroup = useId();

  // Panneau ouvert : un clic en dehors ou la touche Échap le referment.
  useEffect(() => {
    if (!open) {
      return;
    }
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  // Le focus quitte le menu (touche Tab) : le panneau se referme aussi.
  const closeOnFocusLeave = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
      setOpen(false);
    }
  };

  const choose = (next: Appearance) => {
    setAppearance(next);
    applyAppearance(document.documentElement, next);
    setSaveFailed(!saveAppearance(next));
  };

  return (
    <div className="appearance" ref={containerRef} onBlur={closeOnFocusLeave}>
      <button
        ref={buttonRef}
        type="button"
        className="appearance-button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <svg className="appearance-icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 2.75a7.25 7.25 0 0 1 0 14.5z" fill="currentColor" />
        </svg>
        <span className="appearance-button-text">Apparence</span>
      </button>
      {open && (
        <div id={panelId} className="appearance-panel" role="group" aria-labelledby={titleId}>
          <h2 id={titleId} className="appearance-title">
            Apparence
          </h2>
          <fieldset className="theme-picker">
            <legend className="appearance-label">Thème</legend>
            <div className="theme-options">
              {PALETTES.map((palette) => (
                <label key={palette.id} className="theme-option">
                  <input
                    type="radio"
                    name={paletteGroup}
                    value={palette.id}
                    checked={palette.id === appearance.palette}
                    onChange={() => choose({ ...appearance, palette: palette.id })}
                  />
                  <span className="theme-option-body">
                    {/* Aperçu dessiné avec les vraies couleurs du thème (voir themes.css). */}
                    <span className="theme-swatch" data-palette={palette.id} aria-hidden="true">
                      <span className="theme-swatch-card">
                        <span className="theme-swatch-accent" />
                        <span className="theme-swatch-line" />
                      </span>
                    </span>
                    <span className="theme-option-name">
                      {palette.label}
                      <svg className="theme-option-check" viewBox="0 0 16 16" aria-hidden="true">
                        <path
                          d="M3.5 8.5l3 3 6-7"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span className="theme-option-desc">{palette.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            {/* Titre visible ; le nom lu par les lecteurs d'écran est la légende du choix ci-dessous. */}
            <p className="appearance-label" aria-hidden="true">
              Mode
            </p>
            <SegmentedControl
              legend="Mode"
              options={MODE_OPTIONS}
              value={appearance.mode}
              onChange={(mode) => choose({ ...appearance, mode })}
            />
            <p className="appearance-hint">Auto suit le réglage de Claude ou de votre appareil.</p>
          </div>
          {saveFailed && (
            <p className="appearance-hint" role="status">
              Ce navigateur refuse d'enregistrer le choix : il ne sera pas retenu à la prochaine visite.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
