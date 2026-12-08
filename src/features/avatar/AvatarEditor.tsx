// L'atelier de l'avatar : silhouette, coiffure, couleurs et accessoire, avec un aperçu en direct
// et les paliers débloqués par le niveau. Enregistré dans les réglages du foyer (fiche de la personne).
import { useId, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { SaveStatus, useSaveAction } from '../../components/forms';
import { Icon } from '../../components/Icon';
import {
  ACCESSORIES,
  AVATAR_BASES,
  AVATAR_TIERS,
  BASE_LABELS,
  defaultLook,
  HAIR_COLORS,
  HAIR_STYLE_LABELS,
  HAIR_STYLES,
  OUTFIT_COLORS,
  SKIN_TONES,
  type AvatarLook,
} from '../../domain/avatar';
import type { Person } from '../../domain/types';
import { Avatar } from './Avatar';

interface AvatarEditorProps {
  person: Person;
  level: number;
  position: number;
  onClose: () => void;
}

export function AvatarEditor({ person, level, position, onClose }: AvatarEditorProps) {
  const { data, actions } = useApp();
  const [look, setLook] = useState<AvatarLook>(() => person.avatar ?? defaultLook('f'));
  const save = useSaveAction();
  const change = (patch: Partial<AvatarLook>) => {
    setLook((current) => ({ ...current, ...patch }));
    if (save.state.kind !== 'idle') {
      save.reset();
    }
  };

  async function submit() {
    const settings = data.settings;
    if (settings === null) {
      return;
    }
    const people = settings.people.map((item) => (item.id === person.id ? { ...item, avatar: look } : item));
    if (await save.run(() => actions.saveSettings({ ...settings, people }))) {
      onClose();
    }
  }

  return (
    <section className="card avatar-editor" aria-label={`Avatar de ${person.name}`}>
      <div className="avatar-editor-preview">
        <Avatar look={look} level={level} size={120} position={position} />
        <ol className="avatar-tiers" aria-label="Évolution avec le niveau">
          {AVATAR_TIERS.map((tier) => (
            <li key={tier.tier} className={level >= tier.level ? 'avatar-tier-open' : 'avatar-tier-locked'}>
              <Avatar look={look} level={Math.max(tier.level, 1)} size={44} position={position} />
              <span className="avatar-tier-level">Niv. {tier.level}</span>
              <span className="avatar-tier-name">
                {tier.outfit}
                {level < tier.level && <span className="sr-only"> (pas encore débloqué)</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <ChipGroup
        legend="Silhouette"
        options={AVATAR_BASES.map((base) => ({ value: base, label: BASE_LABELS[base] }))}
        value={look.base}
        onChange={(base) => change({ base })}
      />
      <ChipGroup
        legend="Coiffure"
        options={HAIR_STYLES.map((style) => ({ value: style, label: HAIR_STYLE_LABELS[style] }))}
        value={look.hairStyle}
        onChange={(hairStyle) => change({ hairStyle })}
      />
      <SwatchGroup legend="Cheveux" colors={HAIR_COLORS} value={look.hair} onChange={(hair) => change({ hair })} />
      <SwatchGroup legend="Peau" colors={SKIN_TONES} value={look.skin} onChange={(skin) => change({ skin })} />
      <SwatchGroup legend="Tenue" colors={OUTFIT_COLORS} value={look.outfit} onChange={(outfit) => change({ outfit })} />
      <ChipGroup
        legend="Accessoire"
        options={ACCESSORIES.map((item) => ({
          value: item.id,
          label: level >= item.level ? item.label : `${item.label} · niv. ${item.level}`,
          disabled: level < item.level,
        }))}
        value={look.accessory}
        onChange={(accessory) => change({ accessory })}
      />

      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={submit} disabled={save.state.kind === 'saving'}>
          <Icon name="check" size={18} />
          Enregistrer l’avatar
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Annuler
        </button>
        <SaveStatus state={save.state} savedText="Avatar enregistré" />
      </div>
    </section>
  );
}

interface ChipOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

function ChipGroup<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="avatar-field">
      <legend>{legend}</legend>
      <div className="avatar-options">
        {options.map((option) => (
          <label key={option.value} className={`avatar-chip${option.disabled === true ? ' avatar-chip-locked' : ''}`}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            <span>
              {option.disabled === true && <span aria-hidden="true">🔒 </span>}
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function SwatchGroup({
  legend,
  colors,
  value,
  onChange,
}: {
  legend: string;
  colors: readonly { color: string; label: string }[];
  value: number;
  onChange: (value: number) => void;
}) {
  const name = useId();
  return (
    <fieldset className="avatar-field">
      <legend>{legend}</legend>
      <div className="avatar-options">
        {colors.map((item, index) => (
          <label key={item.color} className="avatar-swatch" title={item.label}>
            <input type="radio" name={name} checked={index === value} onChange={() => onChange(index)} />
            <span style={{ background: item.color }} aria-hidden="true" />
            <span className="sr-only">{item.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
