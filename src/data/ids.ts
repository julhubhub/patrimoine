/** Nouvel identifiant unique (accepté par la base : lettres, chiffres et tirets). */
export function newId(): string {
  return crypto.randomUUID();
}
