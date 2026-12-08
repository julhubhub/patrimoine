// L'espace ouvert au QG et au Bilan : celui de la personne qui regarde.
// Avec claude.ai, la page reconnaît chacun grâce à un jeton anonyme (Person.userId). Sinon, ou tant que ce
// n'est pas relié, le dernier espace choisi est retenu dans le navigateur, donc sur chaque appareil.
import { useSyncExternalStore } from 'react';
import type { HouseholdSettings, Person } from '../domain/types';

const STORAGE_KEY = 'patrimoine.space';
const CHANGE_EVENT = 'patrimoine:space';

export type SpaceStore = Pick<Storage, 'getItem' | 'setItem'>;

const browserStore = (): SpaceStore => window.localStorage;

/** La personne reliée au compte claude.ai qui regarde, ou null. */
export function personOfViewer(people: readonly Person[], viewerId: string | null): Person | null {
  if (viewerId === null) {
    return null;
  }
  return people.find((person) => person.userId === viewerId) ?? null;
}

/** Relie le compte claude.ai à une personne (et le retire de l'autre : un compte, une personne). */
export function linkViewer(settings: HouseholdSettings, personId: string, viewerId: string): HouseholdSettings {
  return {
    ...settings,
    people: settings.people.map((person) => {
      if (person.id === personId) {
        return { ...person, userId: viewerId };
      }
      if (person.userId === viewerId) {
        const { userId: _removed, ...rest } = person;
        return rest;
      }
      return person;
    }),
  };
}

/** L'espace à ouvrir : celui de la personne reconnue, sinon le dernier choisi, sinon la première personne. */
export function spaceOf(people: readonly Person[], viewerId: string | null, remembered: string | null): string | null {
  const viewer = personOfViewer(people, viewerId);
  if (viewer !== null) {
    return viewer.id;
  }
  if (remembered !== null && people.some((person) => person.id === remembered)) {
    return remembered;
  }
  return people[0]?.id ?? null;
}

export function loadSpace(getStore: () => SpaceStore = browserStore): string | null {
  try {
    return getStore().getItem(STORAGE_KEY);
  } catch (error) {
    console.warn('Espace : stockage du navigateur illisible.', error);
    return null;
  }
}

let current: string | null | undefined;

/** Retient l'espace choisi sur cet appareil (le QG et le Bilan suivent). */
export function saveSpace(personId: string, getStore: () => SpaceStore = browserStore): void {
  try {
    getStore().setItem(STORAGE_KEY, personId);
  } catch (error) {
    console.warn('Espace : choix non retenu pour la prochaine visite.', error);
  }
  current = personId;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

function snapshot(): string | null {
  if (current === undefined) {
    current = loadSpace();
  }
  return current;
}

/** Le dernier espace choisi sur cet appareil, mis à jour dès qu'il change. */
export function useRememberedSpace(): string | null {
  return useSyncExternalStore(subscribe, snapshot);
}
