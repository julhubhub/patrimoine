// Outils d'affichage des montants en euros.

const euroFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  // « negative » : pas de signe pour un montant arrondi à zéro (évite « -0 € »).
  signDisplay: 'negative',
});

// « exceptZero » : un signe + ou - devant toute valeur non nulle, pour afficher une variation.
const signedEuroFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
});

const signedPercentFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});

const shareFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'percent',
  maximumFractionDigits: 0,
});

const compactEuroFormatter = new Intl.NumberFormat('fr-FR', {
  notation: 'compact',
  style: 'currency',
  currency: 'EUR',
});

// Refuse les valeurs qui ne sont pas des nombres finis plutôt que d'afficher « NaN € ».
function assertFinite(value: number, what: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${what} invalide : ${value}`);
  }
}

/** Formate un montant en euros, arrondi à l'euro, à la française (ex. « 1 234 € »). */
export function formatEuro(amount: number): string {
  assertFinite(amount, 'Montant');
  return euroFormatter.format(amount);
}

/** Formate une variation en euros avec son signe (ex. « +1 234 € », « -850 € », « 0 € »). */
export function formatSignedEuro(amount: number): string {
  assertFinite(amount, 'Montant');
  return signedEuroFormatter.format(amount);
}

/** Formate une variation en pourcentage avec son signe (ex. 0,021 → « +2,1 % »). */
export function formatSignedPercent(ratio: number): string {
  assertFinite(ratio, 'Pourcentage');
  return signedPercentFormatter.format(ratio);
}

/** Formate une part d'un total, arrondie à l'unité (ex. 0,374 → « 37 % »). */
export function formatShare(ratio: number): string {
  assertFinite(ratio, 'Part');
  return shareFormatter.format(ratio);
}

/** Formate un montant de façon courte pour les axes des graphiques (ex. 48 250 → « 48 k € »). */
export function formatCompactEuro(amount: number): string {
  assertFinite(amount, 'Montant');
  return compactEuroFormatter.format(amount);
}
