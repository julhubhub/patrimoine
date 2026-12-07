// Petites règles de français pour les textes construits avec un prénom.

/** « de Louis », mais « d’Emma » : élision devant une voyelle ou un h (presque toujours muet dans un prénom). */
export function ofName(name: string): string {
  const trimmed = name.trim();
  return /^[aeiouyàâäéèêëîïôöùûüh]/i.test(trimmed) ? `d’${trimmed}` : `de ${trimmed}`;
}
