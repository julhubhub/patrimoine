import { describe, expect, it } from 'vitest';
import { makeWorkbook, makeZip } from './testing';
import { columnIndex, decodeXml, readWorkbook } from './xlsx';
import { ImportError, listZipEntries, NOT_A_WORKBOOK, readZipText } from './zip';

describe('zip', () => {
  it('lit des fichiers stockés, compressés, avec ou sans tailles reportées', async () => {
    const bytes = await makeZip([
      { name: 'a.txt', text: 'Bonjour é' },
      { name: 'b/c.xml', text: '<x>' + 'répété '.repeat(200) + '</x>', deflate: true },
      { name: 'd.txt', text: 'fin', deflate: true, dataDescriptor: true },
    ]);
    const entries = listZipEntries(bytes);
    expect(entries.map((entry) => entry.name)).toEqual(['a.txt', 'b/c.xml', 'd.txt']);
    const [a, b, d] = entries;
    expect(a && (await readZipText(bytes, a))).toBe('Bonjour é');
    expect(b && (await readZipText(bytes, b))).toBe('<x>' + 'répété '.repeat(200) + '</x>');
    expect(d && (await readZipText(bytes, d))).toBe('fin');
  });

  it('refuse un fichier qui n’est pas une archive', () => {
    expect(() => listZipEntries(new TextEncoder().encode('Ceci est un CSV;1;2;3'))).toThrow(ImportError);
    expect(() => listZipEntries(new Uint8Array(0))).toThrow(NOT_A_WORKBOOK);
  });

  it('refuse un classeur protégé par mot de passe', async () => {
    const bytes = await makeZip([{ name: 'a.txt', text: 'secret' }]);
    const [entry] = listZipEntries(bytes);
    await expect(readZipText(bytes, { ...entry!, flags: entry!.flags | 1 })).rejects.toThrow(/mot de passe/);
  });
});

describe('decodeXml et columnIndex', () => {
  it('décode les entités', () => {
    expect(decodeXml('Caisse d&apos;épargne &amp; co &#233;t&#xE9; &lt;3')).toBe('Caisse d\'épargne & co été <3');
  });

  it('convertit les lettres de colonne', () => {
    expect(columnIndex('A1')).toBe(0);
    expect(columnIndex('Z9')).toBe(25);
    expect(columnIndex('AA10')).toBe(26);
    expect(columnIndex('AV1')).toBe(47);
  });
});

describe('readWorkbook', () => {
  it('lit les feuilles, les textes et les nombres', async () => {
    const bytes = await makeWorkbook([
      { name: 'Résumé', rows: [['Titre']] },
      {
        name: 'Capital',
        rows: [
          ['Personne', 'Compte', 'Capital mars 2025'],
          ['Alex', 'Livret A', 1234.5],
          [null, 'Caution', null, 'après un trou'],
        ],
      },
    ]);
    const sheets = await readWorkbook(bytes);
    expect(sheets.map((sheet) => sheet.name)).toEqual(['Résumé', 'Capital']);
    expect(sheets[1]?.rows).toEqual([
      ['Personne', 'Compte', 'Capital mars 2025'],
      ['Alex', 'Livret A', 1234.5],
      [null, 'Caution', null, 'après un trou'],
    ]);
  });

  it('lit les formules (dernier résultat), le texte en ligne, les erreurs et les cases vides', async () => {
    const sheet = `<worksheet><sheetData>
      <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" s="3"/><c r="C1"><f>A2*2</f><v>246</v></c></row>
      <row r="3"><c r="A3" t="inlineStr"><is><t>Texte</t></is></c><c r="B3" t="str"><f>A3</f><v>Texte &amp; co</v></c><c r="D3" t="e"><v>#REF!</v></c></row>
      <row r="4"/>
    </sheetData></worksheet>`;
    const bytes = await makeZip([
      {
        name: 'xl/workbook.xml',
        text: '<workbook xmlns:r="r"><sheets><sheet name="Données" sheetId="1" r:id="rId9"/></sheets></workbook>',
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        text: '<Relationships><Relationship Id="rId9" Type="t" Target="/xl/worksheets/feuille.xml"/></Relationships>',
      },
      { name: 'xl/sharedStrings.xml', text: '<sst><si><r><t>Livret </t></r><r><t xml:space="preserve">A</t></r></si></sst>' },
      { name: 'xl/worksheets/feuille.xml', text: sheet, deflate: true },
    ]);
    const [data] = await readWorkbook(bytes);
    expect(data?.rows).toEqual([['Livret A', null, 246], [], ['Texte', 'Texte & co', null, null]]);
  });

  it('refuse une archive qui n’est pas un classeur', async () => {
    const bytes = await makeZip([{ name: 'content.xml', text: '<office:document/>' }]);
    await expect(readWorkbook(bytes)).rejects.toThrow(NOT_A_WORKBOOK);
  });
});
