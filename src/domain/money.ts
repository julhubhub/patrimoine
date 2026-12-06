// Outils d'affichage des montants en euros.

const euroFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  // « negative » : pas de signe pour un montant arrondi à zéro (évite « -0 € »).
  signDisplay: 'negative',
});

/**
 * Formate un montant en euros, arrondi à l'euro, à la française (ex. « 1 234 € »).
 * Refuse les valeurs qui ne sont pas des nombres finis plutôt que d'afficher « NaN € ».
 */
export function formatEuro(amount: number): string {
  if (!Number.isFinite(amount)) {
    throw new RangeError(`Montant invalide : ${amount}`);
  }
  return euroFormatter.format(amount);
}
