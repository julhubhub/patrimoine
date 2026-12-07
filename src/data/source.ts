// Choix de la source de données : la base de la page Claude dans la version publiée (« vite build »),
// les données fictives partout ailleurs (développement, tests, page de démonstration « --mode demo »).
import { createClaudeStore } from './claudeStore';
import { getClaudeRuntime } from './claudeRuntime';
import { emptyRaw, encodeAppData, type RawData } from './codec';
import { demoData } from './demoData';
import { createMemoryStore } from './memoryStore';
import type { DocStore } from './store';

/**
 * Variantes de démonstration, choisies avec « ?demo=… » dans l'adresse, pour essayer chaque état :
 * normal, empty (personnes seulement : ni compte ni budget), new (premier lancement), error, slow (2 s),
 * readonly (lecture seule).
 */
export type DemoVariant = 'normal' | 'empty' | 'new' | 'error' | 'slow' | 'readonly';

const VARIANTS: readonly DemoVariant[] = ['normal', 'empty', 'new', 'error', 'slow', 'readonly'];

export function readDemoVariant(search: string): DemoVariant {
  const value = new URLSearchParams(search).get('demo');
  return VARIANTS.find((variant) => variant === value) ?? 'normal';
}

function demoRaw(variant: DemoVariant): RawData {
  if (variant === 'new') {
    return emptyRaw();
  }
  if (variant === 'empty') {
    return encodeAppData({ ...demoData, accounts: [], months: [], budget: [], goals: [], analyses: [] });
  }
  return encodeAppData(demoData);
}

export function createDemoStore(variant: DemoVariant): DocStore {
  return createMemoryStore(demoRaw(variant), {
    access: variant === 'readonly' ? 'read' : 'write',
    delayMs: variant === 'slow' ? 2000 : 0,
    failWith: variant === 'error' ? 'Erreur simulée : les données de démonstration sont volontairement indisponibles.' : undefined,
  });
}

/** La source de données de l'application. */
export function createAppStore(): DocStore {
  if (import.meta.env.MODE === 'production') {
    return createClaudeStore(getClaudeRuntime());
  }
  return createDemoStore(readDemoVariant(window.location.search));
}
