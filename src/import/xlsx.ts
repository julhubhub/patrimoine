// Lecture d'un classeur Excel (.xlsx) : le nom de chaque feuille et la valeur de chaque case (texte ou nombre).
// Un .xlsx est une archive ZIP de fichiers XML (format « Office Open XML ») ; on n'en lit que le strict nécessaire.
// Pour une case calculée par une formule, Excel enregistre aussi son dernier résultat : c'est lui qu'on lit.
import { ImportError, listZipEntries, NOT_A_WORKBOOK, readZipText } from './zip';

export type CellValue = string | number | null;

export interface Sheet {
  name: string;
  /** rows[ligne][colonne], à partir de 0 ; null pour une case vide. */
  rows: CellValue[][];
}

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Remplace les « &amp; », « &#233; »… d'un texte XML par les caractères qu'ils désignent. */
export function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_, code: string) => {
    if (code.startsWith('#x')) {
      return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
    }
    if (code.startsWith('#')) {
      return String.fromCodePoint(Number(code.slice(1)));
    }
    return ENTITIES[code] ?? '';
  });
}

function attribute(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return match?.[1] === undefined ? undefined : decodeXml(match[1]);
}

/** « A » → 0, « Z » → 25, « AA » → 26 (lettres de colonne d'une référence comme « AB12 »). */
export function columnIndex(reference: string): number {
  let index = 0;
  for (const letter of reference.replace(/[^A-Z]/g, '')) {
    index = index * 26 + (letter.charCodeAt(0) - 64);
  }
  return index - 1;
}

/** Texte d'un élément qui peut être découpé en morceaux mis en forme (<r><t>…</t></r>). */
function runsText(xml: string): string {
  return [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(([, text = '']) => decodeXml(text)).join('');
}

function readSharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map(([, item = '']) => runsText(item));
}

function cellValue(attributes: string, body: string, shared: readonly string[]): CellValue {
  const type = attribute(attributes, 't');
  if (type === 'inlineStr') {
    return runsText(body);
  }
  const raw = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body)?.[1];
  if (raw === undefined || type === 'e') {
    // Case vide, ou formule en erreur (#REF!, #DIV/0!…).
    return null;
  }
  if (type === 's') {
    return shared[Number(raw)] ?? null;
  }
  if (type === 'str' || type === 'b') {
    return decodeXml(raw);
  }
  const number = Number(raw);
  return Number.isFinite(number) ? number : null;
}

function readSheetRows(xml: string, shared: readonly string[]): CellValue[][] {
  const rows: CellValue[][] = [];
  const start = xml.indexOf('<sheetData');
  const end = xml.indexOf('</sheetData>');
  if (start < 0 || end < 0) {
    return rows;
  }
  const data = xml.slice(start, end);
  for (const [, rowAttributes = '', rowBody = ''] of data.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const rowNumber = Number(attribute(rowAttributes, 'r'));
    const rowIndex = Number.isInteger(rowNumber) && rowNumber > 0 ? rowNumber - 1 : rows.length;
    const cells: CellValue[] = [];
    for (const [, cellAttributes = '', cellBody = ''] of rowBody.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const reference = attribute(cellAttributes, 'r');
      const column = reference === undefined ? cells.length : columnIndex(reference);
      cells[column] = cellValue(cellAttributes, cellBody, shared);
    }
    rows[rowIndex] = Array.from(cells, (value) => value ?? null);
  }
  // Lignes absentes du fichier (vides) : listes vides. Les lignes vides de la fin sont retirées.
  const filled = Array.from(rows, (row) => row ?? []);
  while (filled.length > 0 && (filled.at(-1) ?? []).every((value) => value === null)) {
    filled.pop();
  }
  return filled;
}

// « worksheets/sheet1.xml » est relatif au dossier « xl/ » ; « /xl/worksheets/sheet1.xml » part de la racine.
function sheetPath(target: string): string {
  return target.startsWith('/') ? target.slice(1) : `xl/${target}`.replace(/[^/]+\/\.\.\//g, '');
}

/** Les feuilles du classeur, dans l'ordre des onglets. */
export async function readWorkbook(bytes: Uint8Array): Promise<Sheet[]> {
  const entries = new Map(listZipEntries(bytes).map((entry) => [entry.name, entry]));
  const text = async (name: string): Promise<string | null> => {
    const entry = entries.get(name);
    return entry === undefined ? null : readZipText(bytes, entry);
  };
  const workbook = await text('xl/workbook.xml');
  if (workbook === null) {
    throw new ImportError(NOT_A_WORKBOOK);
  }
  const relations = new Map<string, string>();
  for (const tag of ((await text('xl/_rels/workbook.xml.rels')) ?? '').match(/<Relationship\b[^>]*>/g) ?? []) {
    const id = attribute(tag, 'Id');
    const target = attribute(tag, 'Target');
    if (id !== undefined && target !== undefined) {
      relations.set(id, target);
    }
  }
  const shared = readSharedStrings((await text('xl/sharedStrings.xml')) ?? '');
  const sheets: Sheet[] = [];
  for (const tag of workbook.match(/<sheet\b[^>]*>/g) ?? []) {
    const name = attribute(tag, 'name');
    const target = relations.get(attribute(tag, 'r:id') ?? '');
    const xml = target === undefined ? null : await text(sheetPath(target));
    if (name !== undefined && xml !== null) {
      sheets.push({ name, rows: readSheetRows(xml, shared) });
    }
  }
  if (sheets.length === 0) {
    throw new ImportError(NOT_A_WORKBOOK);
  }
  return sheets;
}
