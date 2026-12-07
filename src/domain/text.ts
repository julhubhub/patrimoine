// Petites règles de français pour les textes construits avec un prénom.

/** « Alex », « Alex et Sam », « Alex, Sam et Charlie ». */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) {
    return names[0] ?? '';
  }
  return `${names.slice(0, -1).join(', ')} et ${names.at(-1) ?? ''}`;
}

/** Un nom entre guillemets français, avec des espaces insécables pour qu'ils ne restent pas seuls en bout de ligne. */
export function quote(text: string): string {
  return `«\u00a0${text}\u00a0»`;
}

/** « de Louis », mais « d’Emma » : élision devant une voyelle ou un h (presque toujours muet dans un prénom). */
export function ofName(name: string): string {
  const trimmed = name.trim();
  return /^[aeiouyàâäéèêëîïôöùûüh]/i.test(trimmed) ? `d’${trimmed}` : `de ${trimmed}`;
}
