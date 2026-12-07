// Morceaux de formulaire partagés : champ avec libellé, choix d'un mois, état d'un enregistrement.
import { useCallback, useId, useState, type ReactNode } from 'react';
import { writeErrorMessage } from '../data/store';
import type { MonthKey } from '../domain/month';
import { Icon } from './Icon';

/** Ce que reçoit le champ de saisie pour être relié à son libellé, son aide et son erreur. */
export interface FieldControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: (control: FieldControlProps) => ReactNode;
}

/** Un champ : libellé, aide et message d'erreur reliés à la saisie (lus par les lecteurs d'écran). */
export function Field({ label, hint, error, optional = false, children }: FieldProps) {
  const id = useId();
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  const errorId = error === undefined ? undefined : `${id}-error`;
  const describedBy = [hintId, errorId].filter((value) => value !== undefined).join(' ');
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
        {optional && <span className="field-optional"> (facultatif)</span>}
      </label>
      {children({
        id,
        'aria-describedby': describedBy === '' ? undefined : describedBy,
        'aria-invalid': error === undefined ? undefined : true,
      })}
      {hint !== undefined && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} className="field-error">
          <Icon name="alert" size={16} />
          {error}
        </p>
      )}
    </div>
  );
}

export const MONTH_NAMES = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

interface MonthSelectProps {
  legend: string;
  value: MonthKey;
  onChange: (month: MonthKey) => void;
  fromYear: number;
  toYear: number;
  hint?: string;
  error?: string;
}

/** Choix d'un mois en deux listes (mois, année) : marche sur tous les navigateurs, au clavier comme au doigt. */
export function MonthSelect({ legend, value, onChange, fromYear, toYear, hint, error }: MonthSelectProps) {
  const id = useId();
  const [yearText = '', monthText = '01'] = value.split('-');
  const year = Number(yearText);
  const years: number[] = [];
  for (let current = Math.min(fromYear, year); current <= Math.max(toYear, year); current += 1) {
    years.push(current);
  }
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  const errorId = error === undefined ? undefined : `${id}-error`;
  const describedBy = [hintId, errorId].filter((item) => item !== undefined).join(' ');
  const invalid = error === undefined ? undefined : true;
  return (
    <fieldset className="field month-select" aria-describedby={describedBy === '' ? undefined : describedBy}>
      <legend className="field-label">{legend}</legend>
      <div className="month-select-row">
        <select
          className="input"
          aria-label={`${legend} : mois`}
          aria-invalid={invalid}
          value={monthText}
          onChange={(event) => onChange(`${yearText}-${event.target.value}`)}
        >
          {MONTH_NAMES.map((name, index) => {
            const key = String(index + 1).padStart(2, '0');
            return (
              <option key={key} value={key}>
                {name}
              </option>
            );
          })}
        </select>
        <select
          className="input"
          aria-label={`${legend} : année`}
          aria-invalid={invalid}
          value={yearText}
          onChange={(event) => onChange(`${event.target.value}-${monthText}`)}
        >
          {years.map((option) => (
            <option key={option} value={String(option)}>
              {option}
            </option>
          ))}
        </select>
      </div>
      {hint !== undefined && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} className="field-error">
          <Icon name="alert" size={16} />
          {error}
        </p>
      )}
    </fieldset>
  );
}

export type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'error'; message: string };

/** Lance un enregistrement et garde son état (en cours, fait, erreur) pour l'afficher. */
export function useSaveAction() {
  const [state, setState] = useState<SaveState>({ kind: 'idle' });
  const run = useCallback(async (task: () => Promise<void>): Promise<boolean> => {
    setState({ kind: 'saving' });
    try {
      await task();
      setState({ kind: 'saved' });
      return true;
    } catch (error) {
      // L'erreur n'est pas cachée : son message s'affiche à côté du bouton.
      setState({ kind: 'error', message: writeErrorMessage(error) });
      return false;
    }
  }, []);
  const reset = useCallback(() => setState({ kind: 'idle' }), []);
  return { state, run, reset };
}

/** État d'un enregistrement, annoncé aux lecteurs d'écran. */
export function SaveStatus({ state, savedText = 'Enregistré' }: { state: SaveState; savedText?: string }) {
  return (
    <div className="save-status" aria-live="polite">
      {state.kind === 'saving' && <span className="muted">Enregistrement…</span>}
      {state.kind === 'saved' && (
        <span className="save-ok">
          <Icon name="check" size={16} />
          {savedText}
        </span>
      )}
      {state.kind === 'error' && (
        <span className="field-error" role="alert">
          <Icon name="alert" size={16} />
          {state.message}
        </span>
      )}
    </div>
  );
}

/** Titre d'écran (le seul h1 de la page) et phrase d'introduction. */
export function PageHead({ title, intro, children }: { title: string; intro?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1 id="page-title" className="page-title" tabIndex={-1}>
          {title}
        </h1>
        {intro !== undefined && <p className="page-intro">{intro}</p>}
      </div>
      {children}
    </div>
  );
}
