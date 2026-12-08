// La boutique de l'avatar : les pièces, les rayons, l'essayage en direct, l'achat et le port d'un objet.
// Chaque personne a sa garde-robe (un document à son nom) : deux achats en même temps ne s'écrasent pas.
// Décision : docs/DECISIONS.md (« La boutique de l'avatar »).
import { useId, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { SaveStatus, useSaveAction } from '../../components/forms';
import { defaultLook } from '../../domain/avatar';
import {
  buyState,
  coinsOf,
  emptyWardrobe,
  RARITY_LABELS,
  SHOP_ITEMS,
  SHOP_SLOTS,
  SLOT_LABELS,
  visibleItems,
  withPurchase,
  withWorn,
  type ShopItem,
  type ShopSlot,
  type Wardrobe,
} from '../../domain/shop';
import type { Person } from '../../domain/types';
import { Avatar } from '../avatar/Avatar';
import { itemBadge, itemHint, wornTitle } from './shopText';
import './shop.css';

interface ShopPanelProps {
  person: Person;
  position: number;
  level: number;
  xp: number;
  onClose: () => void;
}

export function ShopPanel({ person, position, level, xp, onClose }: ShopPanelProps) {
  const { data, actions, canWrite } = useApp();
  const save = useSaveAction();
  const tabsName = useId();
  const [slot, setSlot] = useState<ShopSlot>('background');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const wardrobe: Wardrobe =
    data.wardrobes?.find((item) => item.personId === person.id) ?? emptyWardrobe(person.id);
  const coins = coinsOf(xp, wardrobe);
  const worn = visibleItems(wardrobe, level);
  // Sans avatar créé, le même point de départ que l'atelier.
  const look = person.avatar ?? defaultLook('f');
  const selected = SHOP_ITEMS.find((item) => item.id === selectedId && item.slot === slot) ?? null;
  // L'essayage : l'objet choisi remplace celui du rayon, le temps de regarder.
  const preview = selected === null ? worn : { ...worn, [selected.slot]: selected.id };
  const state = selected === null ? null : buyState(selected, wardrobe, level, xp);

  function choose(next: ShopSlot) {
    setSlot(next);
    setSelectedId(null);
    save.reset();
  }

  async function store(next: Wardrobe) {
    await save.run(() => actions.saveWardrobe(next));
  }

  return (
    <section className="card shop" aria-label={`Boutique de ${person.name}`}>
      <div className="shop-head">
        <h2 className="hq-title">La boutique</h2>
        <p className="shop-coins">
          <span aria-hidden="true">🪙</span> {Math.max(0, coins.balance)} pièce{Math.max(0, coins.balance) > 1 ? 's' : ''}
        </p>
      </div>
      <p className="muted shop-intro">
        Une pièce pour 10 XP gagnée, et un objet offert à certains niveaux. Rien n’est payant en vrai : un objet acheté
        reste à vous.
      </p>
      {coins.balance < 0 && (
        <p className="muted shop-intro">
          Vos achats dépassent les pièces gagnées depuis le nouveau départ : les prochaines XP combleront l’écart.
        </p>
      )}

      <div className="shop-preview">
        <Avatar look={look} level={level} size={120} position={position} items={preview} />
        {wornTitle(preview.title) !== null && <p className="shop-title-preview">{wornTitle(preview.title)}</p>}
        <div className="shop-selected" aria-live="polite">
          {selected === null ? (
            <p className="muted">Touchez un objet pour l’essayer.</p>
          ) : (
            <>
              <p className="shop-selected-name">
                {selected.label} <span className={`shop-rarity is-${selected.rarity}`}>{RARITY_LABELS[selected.rarity]}</span>
              </p>
              {state !== null && itemHint(selected, state, xp, wardrobe) !== null && (
                <p className="muted">{itemHint(selected, state, xp, wardrobe)}</p>
              )}
              {canWrite && state !== null && (
                <SelectedActions
                  item={selected}
                  state={state}
                  isWorn={worn[selected.slot] === selected.id}
                  saving={save.state.kind === 'saving'}
                  onBuy={() => void store(withPurchase(wardrobe, selected.id, level, xp))}
                  onWear={() => void store(withWorn(wardrobe, selected.slot, selected.id, level))}
                  onRemove={() => void store(withWorn(wardrobe, selected.slot, null, level))}
                />
              )}
            </>
          )}
          <SaveStatus state={save.state} />
        </div>
      </div>

      <fieldset className="shop-tabs">
        <legend className="sr-only">Rayon</legend>
        {SHOP_SLOTS.map((value) => (
          <label key={value} className="avatar-chip">
            <input type="radio" name={tabsName} value={value} checked={slot === value} onChange={() => choose(value)} />
            <span>{SLOT_LABELS[value]}</span>
          </label>
        ))}
      </fieldset>

      <ul className="shop-grid" aria-label={SLOT_LABELS[slot]}>
        {SHOP_ITEMS.filter((item) => item.slot === slot).map((item) => {
          const itemState = buyState(item, wardrobe, level, xp);
          const isWorn = worn[item.slot] === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                className={`shop-item is-${itemState}${isWorn ? ' is-worn' : ''}`}
                aria-pressed={selectedId === item.id}
                onClick={() => {
                  setSelectedId(item.id);
                  save.reset();
                }}
              >
                {item.rarity !== 'common' && (
                  <span className={`shop-rarity is-${item.rarity}`} aria-hidden="true">
                    {RARITY_LABELS[item.rarity]}
                  </span>
                )}
                {item.slot === 'title' ? (
                  <span className="shop-item-title" aria-hidden="true">
                    « {item.label} »
                  </span>
                ) : (
                  <Avatar
                    look={look}
                    level={level}
                    size={58}
                    position={position}
                    items={{ ...worn, [item.slot]: item.id }}
                  />
                )}
                <span className="shop-item-name">{item.label}</span>
                <span className="shop-item-state">{itemBadge(item, itemState, isWorn)}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <button type="button" className="btn btn-ghost btn-small" onClick={onClose}>
        Fermer la boutique
      </button>
    </section>
  );
}

function SelectedActions({
  item,
  state,
  isWorn,
  saving,
  onBuy,
  onWear,
  onRemove,
}: {
  item: ShopItem;
  state: ReturnType<typeof buyState>;
  isWorn: boolean;
  saving: boolean;
  onBuy: () => void;
  onWear: () => void;
  onRemove: () => void;
}) {
  if (state === 'ok') {
    return (
      <button type="button" className="btn btn-primary btn-small" disabled={saving} onClick={onBuy}>
        Acheter pour <span aria-hidden="true">🪙</span> {item.price} pièces
      </button>
    );
  }
  if (state === 'owned') {
    return isWorn ? (
      <button type="button" className="btn btn-secondary btn-small" disabled={saving} onClick={onRemove}>
        Retirer
      </button>
    ) : (
      <button type="button" className="btn btn-primary btn-small" disabled={saving} onClick={onWear}>
        Porter
      </button>
    );
  }
  return null;
}
