// Lecture d'une archive ZIP (un fichier .xlsx en est une), sans bibliothèque.
// Le « répertoire central », en fin de fichier, liste les fichiers de l'archive. Chacun est stocké tel quel
// (méthode 0) ou compressé (méthode 8, « deflate »), que le navigateur sait décompresser (DecompressionStream).

/** Erreur de lecture du fichier importé, avec un message prêt à afficher. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

export const NOT_A_WORKBOOK =
  'Ce fichier n’est pas un classeur Excel lisible. Format attendu : .xlsx (Excel, ou Google Sheets → Télécharger → Microsoft Excel).';

/** Au-delà, on refuse de décompresser : un classeur de suivi pèse quelques Mo tout au plus. */
const MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024;

export interface ZipEntry {
  name: string;
  flags: number;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

const END_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Les fichiers de l'archive, lus dans le répertoire central. */
export function listZipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = viewOf(bytes);
  // Fin du répertoire central : 22 octets, suivis d'un commentaire de 65 535 octets au plus.
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i -= 1) {
    if (view.getUint32(i, true) === END_SIGNATURE) {
      end = i;
      break;
    }
  }
  if (end < 0) {
    throw new ImportError(NOT_A_WORKBOOK);
  }
  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];
  for (let n = 0; n < count; n += 1) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== CENTRAL_SIGNATURE) {
      throw new ImportError(NOT_A_WORKBOOK);
    }
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    entries.push({
      flags: view.getUint16(offset + 8, true),
      method: view.getUint16(offset + 10, true),
      compressedSize: view.getUint32(offset + 20, true),
      uncompressedSize: view.getUint32(offset + 24, true),
      localHeaderOffset: view.getUint32(offset + 42, true),
      name: decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength)),
    });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

/** Contenu d'un fichier de l'archive, en texte (UTF-8). */
export async function readZipText(bytes: Uint8Array, entry: ZipEntry): Promise<string> {
  if ((entry.flags & 1) !== 0) {
    throw new ImportError('Ce classeur est protégé par un mot de passe : enregistrez-en une copie sans mot de passe.');
  }
  if (entry.uncompressedSize > MAX_UNCOMPRESSED_BYTES) {
    throw new ImportError('Ce classeur est trop volumineux pour être lu ici.');
  }
  const view = viewOf(bytes);
  const local = entry.localHeaderOffset;
  if (local + 30 > bytes.length || view.getUint32(local, true) !== LOCAL_SIGNATURE) {
    throw new ImportError(NOT_A_WORKBOOK);
  }
  // Les tailles du répertoire central font foi : l'en-tête local peut les laisser à 0 (drapeau 8).
  const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
  const data = bytes.slice(start, start + entry.compressedSize);
  if (data.length !== entry.compressedSize) {
    throw new ImportError(NOT_A_WORKBOOK);
  }
  if (entry.method === 0) {
    return new TextDecoder().decode(data);
  }
  if (entry.method !== 8) {
    throw new ImportError(NOT_A_WORKBOOK);
  }
  try {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).text();
  } catch {
    // Données abîmées : le détail technique n'aiderait pas, le message dit quoi faire.
    throw new ImportError(NOT_A_WORKBOOK);
  }
}
