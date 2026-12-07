// Outils d'affichage des montants en euros.

const euroFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  // « negative » : pas de signe pour un montant arrondi à zéro (évite « -0 € »).
  signDisplay: 'negative',
});

const euroCentsFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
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

const ratePercentFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'percent',
  maximumFractionDigits: 2,
});

// Intl sépare les milliers (et le signe %) par une espace fine insécable (U+202F). Avec des chiffres
// proportionnels, elle devient presque invisible (« 1234 € » à côté de « 12 345 € ») : tous les textes
// passent par ici pour recevoir une espace insécable normale (U+00A0), la même partout.
const NARROW_NO_BREAK_SPACE = new RegExp(String.fromCharCode(0x202f), 'g');
const NO_BREAK_SPACE = String.fromCharCode(0xa0);

function withFrenchSpaces(text: string): string {
  return text.replace(NARROW_NO_BREAK_SPACE, NO_BREAK_SPACE);
}

// Refuse les valeurs qui ne sont pas des nombres finis plutôt que d'afficher « NaN € ».
function assertFinite(value: number, what: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${what} invalide : ${value}`);
  }
}

// Montants masqués : choisis avec le bouton « œil » de la barre du haut, le temps de montrer l'écran à quelqu'un.
// Les textes de montants deviennent « ••• € » ; les pourcentages et les champs de saisie ne changent pas.
// L'application règle ce choix avant d'afficher les écrans (src/app/privacy.ts).
export const HIDDEN_AMOUNT = '••• €';

let amountsHidden = false;

export function setAmountsHidden(value: boolean): void {
  amountsHidden = value;
}

// Un montant écrit dans un texte libre (l'avis de Claude) : chiffres, séparateurs, unité éventuelle, puis € ou « euros ».
// Masquer un peu trop large (« en 2027, 500 € ») est sans danger ; un montant écrit sans € n'est pas reconnu.
const AMOUNT_IN_TEXT = /[-+−]?\d[\d\s.,]*(?:(?:k|K|M|millions?|milliers?)\s?)?(?:€|euros?\b|EUR\b)/g;

/** Texte libre où chaque montant en euros devient « ••• € » quand les montants sont masqués. */
export function maskAmountsInText(text: string): string {
  return amountsHidden ? text.replace(AMOUNT_IN_TEXT, HIDDEN_AMOUNT) : text;
}

/** Formate un montant en euros, arrondi à l'euro, à la française (ex. « 1 234 € »). */
export function formatEuro(amount: number): string {
  assertFinite(amount, 'Montant');
  if (amountsHidden) {
    return HIDDEN_AMOUNT;
  }
  return withFrenchSpaces(euroFormatter.format(amount));
}

/**
 * Formate un montant au centime près, sans centimes s'il est rond (ex. « 9,99 € », « 1 250 € »).
 * Pour le budget, où les parts de chacun doivent retomber exactement sur le total.
 */
export function formatEuroCents(amount: number): string {
  assertFinite(amount, 'Montant');
  if (amountsHidden) {
    return HIDDEN_AMOUNT;
  }
  const cents = Math.round(amount * 100);
  return withFrenchSpaces(
    cents % 100 === 0 ? euroFormatter.format(cents / 100) : euroCentsFormatter.format(cents / 100),
  );
}

/** Formate une variation en euros avec son signe (ex. « +1 234 € », « -850 € », « 0 € »). */
export function formatSignedEuro(amount: number): string {
  assertFinite(amount, 'Montant');
  if (amountsHidden) {
    return HIDDEN_AMOUNT;
  }
  return withFrenchSpaces(signedEuroFormatter.format(amount));
}

/** Formate une variation en pourcentage avec son signe (ex. 0,021 → « +2,1 % »). */
export function formatSignedPercent(ratio: number): string {
  assertFinite(ratio, 'Pourcentage');
  return withFrenchSpaces(signedPercentFormatter.format(ratio));
}

/** Formate une part d'un total, arrondie à l'unité (ex. 0,374 → « 37 % »). */
export function formatShare(ratio: number): string {
  assertFinite(ratio, 'Part');
  return withFrenchSpaces(shareFormatter.format(ratio));
}

/** Formate un taux avec jusqu'à 2 décimales (ex. 0,015 → « 1,5 % »), pour les rendements supposés. */
export function formatRate(ratio: number): string {
  assertFinite(ratio, 'Taux');
  return withFrenchSpaces(ratePercentFormatter.format(ratio));
}

/** Formate un montant de façon courte pour les axes des graphiques (ex. 48 250 → « 48 k € »). */
export function formatCompactEuro(amount: number): string {
  assertFinite(amount, 'Montant');
  if (amountsHidden) {
    return HIDDEN_AMOUNT;
  }
  return withFrenchSpaces(compactEuroFormatter.format(amount));
}

/**
 * Montant à mettre dans un champ de saisie (ex. 1234,5 → « 1234,5 »), sans séparateur de milliers.
 * Pas d'Intl ici : il écrit parfois le signe moins typographique (U+2212), que l'on veut éviter dans un champ.
 */
export function formatAmountInput(amount: number): string {
  assertFinite(amount, 'Montant');
  return String(Math.round(amount * 100) / 100).replace('.', ',');
}

const AMOUNT_INPUT = /^-?\d+(?:[.,]\d{1,2})?$/;

/**
 * Lit un montant saisi à la française : « 1 234,56 », « 1234.56 », « 1 234 € » ou « -50 ».
 * Renvoie null si le texte est vide ou n'est pas un montant.
 */
export function parseAmountInput(text: string): number | null {
  // Espaces (y compris insécables et fines) et symbole euro ignorés ; signe moins typographique accepté.
  const compact = text.replace(/[\s  €]/g, '').replace('−', '-');
  if (!AMOUNT_INPUT.test(compact)) {
    return null;
  }
  return Number(compact.replace(',', '.'));
}
