// Outils pour les tests uniquement : fabriquer une petite archive ZIP, puis un classeur .xlsx, en mémoire.
// (Le contrôle d'intégrité CRC est laissé à 0 : notre lecteur ne le vérifie pas.)

export interface ZipFile {
  name: string;
  text: string;
  /** Compresser (méthode 8) plutôt que stocker tel quel (méthode 0). */
  deflate?: boolean;
  /** Tailles reportées après les données, comme le font Google Sheets et certains outils (drapeau 8). */
  dataDescriptor?: boolean;
}

async function deflateRaw(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function makeZip(files: readonly ZipFile[]): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const raw = encoder.encode(file.text);
    const data = file.deflate === true ? await deflateRaw(raw) : raw;
    const flags = file.dataDescriptor === true ? 0x0808 : 0x0800;
    const method = file.deflate === true ? 8 : 0;

    const local = new Uint8Array(30 + name.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, flags, true);
    localView.setUint16(8, method, true);
    localView.setUint32(18, file.dataDescriptor === true ? 0 : data.length, true);
    localView.setUint32(22, file.dataDescriptor === true ? 0 : raw.length, true);
    localView.setUint16(26, name.length, true);
    local.set(name, 30);

    const entry = new Uint8Array(46 + name.length);
    const entryView = new DataView(entry.buffer);
    entryView.setUint32(0, 0x02014b50, true);
    entryView.setUint16(4, 20, true);
    entryView.setUint16(6, 20, true);
    entryView.setUint16(8, flags, true);
    entryView.setUint16(10, method, true);
    entryView.setUint32(20, data.length, true);
    entryView.setUint32(24, raw.length, true);
    entryView.setUint16(28, name.length, true);
    entryView.setUint32(42, offset, true);
    entry.set(name, 46);

    chunks.push(local, data);
    central.push(entry);
    offset += local.length + data.length;
    if (file.dataDescriptor === true) {
      const descriptor = new Uint8Array(16);
      const descriptorView = new DataView(descriptor.buffer);
      descriptorView.setUint32(0, 0x08074b50, true);
      descriptorView.setUint32(8, data.length, true);
      descriptorView.setUint32(12, raw.length, true);
      chunks.push(descriptor);
      offset += descriptor.length;
    }
  }
  const centralSize = central.reduce((size, entry) => size + entry.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);

  const parts = [...chunks, ...central, end];
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let position = 0;
  for (const part of parts) {
    result.set(part, position);
    position += part.length;
  }
  return result;
}

const MAIN_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function columnName(index: number): string {
  let name = '';
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) {
    name = String.fromCharCode(65 + ((value - 1) % 26)) + name;
  }
  return name;
}

/** Un classeur .xlsx minimal : textes en « chaînes partagées », nombres tels quels, cases nulles absentes. */
export async function makeWorkbook(
  sheets: readonly { name: string; rows: readonly (readonly (string | number | null)[])[] }[],
): Promise<Uint8Array> {
  const shared: string[] = [];
  const sharedIndex = (text: string): number => {
    const found = shared.indexOf(text);
    return found >= 0 ? found : shared.push(text) - 1;
  };
  const sheetFiles = sheets.map((sheet, sheetNumber) => {
    const rows = sheet.rows
      .map((row, rowIndex) => {
        const cells = row
          .map((value, columnIndexValue) => {
            const reference = `${columnName(columnIndexValue)}${rowIndex + 1}`;
            if (value === null) {
              return '';
            }
            return typeof value === 'number'
              ? `<c r="${reference}"><v>${value}</v></c>`
              : `<c r="${reference}" t="s"><v>${sharedIndex(value)}</v></c>`;
          })
          .join('');
        return `<row r="${rowIndex + 1}">${cells}</row>`;
      })
      .join('');
    return {
      name: `xl/worksheets/sheet${sheetNumber + 1}.xml`,
      text: `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${MAIN_NS}"><sheetData>${rows}</sheetData></worksheet>`,
      deflate: true,
    };
  });
  const workbook = `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${MAIN_NS}" xmlns:r="${REL_NS}"><sheets>${sheets
    .map((sheet, index) => `<sheet name="${escapeXml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`)
    .join('')}</sheets></workbook>`;
  const relations = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
    .map(
      (_, index) =>
        `<Relationship Id="rId${index + 1}" Type="${REL_NS}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
    )
    .join('')}</Relationships>`;
  const sharedXml = `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="${MAIN_NS}">${shared
    .map((text) => `<si><t>${escapeXml(text)}</t></si>`)
    .join('')}</sst>`;
  return makeZip([
    { name: 'xl/workbook.xml', text: workbook, deflate: true, dataDescriptor: true },
    { name: 'xl/_rels/workbook.xml.rels', text: relations },
    { name: 'xl/sharedStrings.xml', text: sharedXml, deflate: true },
    ...sheetFiles,
  ]);
}
