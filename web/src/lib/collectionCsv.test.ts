import { describe, expect, it } from 'vitest';
import { canMatch, EXPORT_HEADERS, mapColumns, parsePlatform, parseRow, TEMPLATE_ROWS, TEMPLATE_SHEET, toInsert } from './collectionCsv';
import { buildXlsx, crc32 } from './xlsx';

describe('mapColumns', () => {
  it('reconnaît les en-têtes du site', () => {
    const map = mapColumns(EXPORT_HEADERS);
    expect(map.release_id).toBe(0);
    expect(map.status).toBe(1);
    expect(map.title).toBe(2);
    expect(map.purchase_price).toBe(15);
    expect(map.notes).toBe(18);
  });
  it('reconnaît les en-têtes d’un tableur quelconque, accents et apostrophes compris', () => {
    const map = mapColumns(['Titre du jeu', 'Plateforme', 'État', "Lieu d'achat", "Prix d'achat", "Date d'achat", 'Commentaires']);
    expect(map).toEqual({ title: 0, platform: 1, condition: 2, purchase_place: 3, purchase_price: 4, purchase_date: 5, notes: 6 });
  });
  it('n’attribue jamais deux champs à la même colonne', () => {
    const map = mapColumns(['Code', 'Code']);
    expect(map.code).toBe(0);
    expect(Object.values(map).filter((i) => i === 0)).toHaveLength(1);
  });
  it('sait si les lignes pourront être rattachées à un jeu', () => {
    expect(canMatch(mapColumns(['Titre']))).toBe(true);
    expect(canMatch(mapColumns(['Code produit']))).toBe(true);
    expect(canMatch(mapColumns(['État', 'Prix']))).toBe(false);
  });
});

describe('parseRow', () => {
  const map = mapColumns(EXPORT_HEADERS);

  it('lit la ligne d’exemple du modèle', () => {
    const row = parseRow(TEMPLATE_ROWS[1], map, 2);
    expect(row.match).toEqual({ title: 'Final Fantasy VII', code: 'SCES-00868', zone: 'PAL', edition: 'Black Label', platform: 'PS1' });
    expect(row.values).toMatchObject({
      status: 'owned', condition: 'very_good', has_box: true, has_manual: true, has_media: true, has_spine_card: null,
      acquisition: 'used', purchase_place: 'Brocante', purchase_price: 15, purchase_date: '2024-05-12', trade_status: null,
      notes: 'Disque 2 un peu rayé',
    });
    expect(row.warnings).toEqual([]);
    expect(row.label).toBe('Final Fantasy VII · SCES-00868');
  });

  it('comprend les écritures courantes : oui/non, prix en euros, dates françaises, états abrégés', () => {
    const cells = ['', 'possédé', 'Crash Bandicoot', '', 'PS1', 'Europe', '', '', 'TBE', 'x', 'non', 'Oui', '', 'neuf', '', '15,50 €', '12/05/2024', 'à vendre', ''];
    const { values, warnings } = parseRow(cells, map, 3);
    expect(values).toMatchObject({ condition: 'very_good', has_box: true, has_manual: false, has_media: true, acquisition: 'new', purchase_price: 15.5, purchase_date: '2024-05-12', trade_status: 'for_sale' });
    expect(warnings).toEqual([]);
  });

  it('lit chaque jeu du modèle sans avertissement, avec de quoi le retrouver', () => {
    for (const [i, cells] of TEMPLATE_ROWS.slice(1).entries()) {
      const row = parseRow(cells, map, i + 2);
      expect(row.warnings).toEqual([]);
      expect(row.match.zone).toBe('PAL');
      expect(row.match.platform).toMatch(/^PS[12]$/);
    }
    expect(parseRow(TEMPLATE_ROWS[4], map, 5).values).toMatchObject({ has_box: false, has_manual: false, has_media: true, acquisition: 'gift' });
  });

  it('reconnaît un jeu recherché', () => {
    expect(parseRow(TEMPLATE_ROWS[3], map, 4).values.status).toBe('wanted');
    expect(parseRow(['', 'wishlist'], map, 5).values.status).toBe('wanted');
  });

  it('signale et ignore les valeurs incompréhensibles au lieu de bloquer la ligne', () => {
    const cells = ['', '', 'Vagrant Story', '', '', 'Mars', '', '', 'cassé', 'peut-être', '', '', '', '', '', 'cher', '31/02/2024', '', ''];
    const { values, warnings } = parseRow(cells, map, 6);
    expect(values.condition).toBeNull();
    expect(values.has_box).toBeNull();
    expect(values.purchase_price).toBeNull();
    expect(values.purchase_date).toBeNull();
    expect(warnings).toHaveLength(5);
    expect(warnings[0]).toContain('Zone');
  });

  it('refuse une date d’achat dans le futur', () => {
    const { values, warnings } = parseRow(['', '', 'Titre', '', '', '', '', '', '', '', '', '', '', '', '', '', '2999-01-01', '', ''], map, 7);
    expect(values.purchase_date).toBeNull();
    expect(warnings).toHaveLength(1);
  });
});

describe('toInsert', () => {
  it('ne garde pas les détails d’un exemplaire pour un jeu recherché', () => {
    const values = parseRow(['', 'recherché', 'Titre', '', '', '', '', '', 'Bon état', 'oui', '', '', '', '', '', '10', '', '', 'note', 'Carton 3', 'Paul', 'Poster', 'Terminé', 'Haute', '30'], mapColumns(EXPORT_HEADERS), 2).values;
    expect(toInsert(values, 42)).toEqual({
      release_id: 42, status: 'wanted', condition: null, has_box: null, has_manual: null, has_media: null, has_spine_card: null,
      acquisition: null, purchase_place: null, purchase_price: null, purchase_date: null, trade_status: null, notes: 'note',
      storage_location: null, loaned_to: null, extras: null, play_status: null, wanted_priority: 1, max_price: 30,
    });
  });
  it('lit le rangement, le prêt, le contenu en plus et la progression d’un exemplaire', () => {
    const values = parseRow(['', 'possédé', 'Titre', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Meuble salon', 'Paul', "Poster, carte d'enregistrement", 'Fini à 100 %', 'Haute', '30'], mapColumns(EXPORT_HEADERS), 2);
    expect(toInsert(values.values, 7)).toMatchObject({ storage_location: 'Meuble salon', loaned_to: 'Paul', extras: ['poster', 'registration_card'], play_status: 'completed', wanted_priority: null, max_price: null });
    expect(values.warnings).toEqual([]);
  });
});

describe('fichiers d’autres applications de collection', () => {
  it('reconnaît la console sous tous ses noms, et la zone qu’elle dit', () => {
    expect(parsePlatform('Sony PlayStation 2')).toEqual({ code: 'PS2', zone: null });
    expect(parsePlatform('PAL Playstation 2')).toEqual({ code: 'PS2', zone: 'PAL' });
    expect(parsePlatform('JP Super Famicom')).toEqual({ code: 'SNES', zone: 'NTSC-J' });
    expect(parsePlatform('Super Famicom')).toEqual({ code: 'SNES', zone: 'NTSC-J' });
    expect(parsePlatform('Sega Genesis')).toEqual({ code: 'MD', zone: 'NTSC-U' });
    expect(parsePlatform('Nintendo Entertainment System')).toEqual({ code: 'NES', zone: null });
    expect(parsePlatform('Game Boy Color')).toEqual({ code: 'GBC', zone: null });
    expect(parsePlatform('PS1')).toEqual({ code: 'PS1', zone: null });
    expect(parsePlatform('')).toBeNull();
    expect(parsePlatform('Xbox 360')).toBeUndefined();
  });
  it('lit une ligne à la façon de CLZ Games', () => {
    const header = ['Title', 'Platform', 'Region', 'Barcode', 'Collection Status', 'Completeness', 'Purchase Price', 'Purchase Store', 'Notes'];
    const map = mapColumns(header);
    expect(map).toMatchObject({ title: 0, platform: 1, zone: 2, barcode: 3, status: 4, completeness: 5, purchase_price: 6, purchase_place: 7, notes: 8 });
    const row = parseRow(['Final Fantasy VII', 'PlayStation', 'PAL', '4 006381 333931', 'For Trade', 'CIB', '25.00', 'Micromania', ''], map, 2);
    expect(row.match).toMatchObject({ title: 'Final Fantasy VII', platform: 'PS1', zone: 'PAL', barcode: '4006381333931' });
    expect(row.values).toMatchObject({ status: 'owned', trade_status: 'for_trade', has_box: true, has_manual: true, has_media: true, purchase_price: 25, purchase_place: 'Micromania' });
    expect(row.sold).toBe(false);
  });
  it('« Wish List » : recherché ; « Sold » : vendu, pas importé ; « New » : sous blister', () => {
    const map = mapColumns(['Title', 'Collection Status', 'Completeness']);
    expect(parseRow(['Vagrant Story', 'Wish List', ''], map, 2).values.status).toBe('wanted');
    expect(parseRow(['Vagrant Story', 'Sold', ''], map, 3).sold).toBe(true);
    expect(parseRow(['Vagrant Story', 'In Collection', 'New'], map, 4).values).toMatchObject({ status: 'owned', condition: 'sealed', has_box: true });
    expect(parseRow(['Vagrant Story', 'In Collection', 'Loose'], map, 5).values).toMatchObject({ has_box: false, has_manual: false, has_media: true });
  });
  it('lit une ligne à la façon de PriceCharting (console-name, product-name)', () => {
    const map = mapColumns(['id', 'console-name', 'product-name', 'condition-string']);
    expect(map).toMatchObject({ platform: 1, title: 2 });
    const row = parseRow(['123', 'JP Playstation 2', 'Gran Turismo 4', 'Loose'], map, 2);
    expect(row.match).toMatchObject({ title: 'Gran Turismo 4', platform: 'PS2', zone: 'NTSC-J' });
  });
  it('un code-barres illisible est signalé, pas envoyé', () => {
    const row = parseRow(['Crash Bandicoot', '12345'], mapColumns(['Titre', 'Code-barres']), 2);
    expect(row.match.barcode).toBeUndefined();
    expect(row.warnings).toHaveLength(1);
  });
});

describe('modèle Excel', () => {
  const map = mapColumns(EXPORT_HEADERS);

  it('ne propose dans ses listes que des valeurs que l’import comprend', () => {
    expect(TEMPLATE_SHEET.choices.length).toBe(13);
    for (const { column, values } of TEMPLATE_SHEET.choices) {
      for (const value of values) {
        const cells = EXPORT_HEADERS.map((_, i) => (i === column ? value : i === 2 ? 'Ico' : ''));
        expect(parseRow(cells, map, 2).warnings, `${EXPORT_HEADERS[column]} : ${value}`).toEqual([]);
      }
    }
  });

  it('écrit une archive zip valide', () => {
    const file = buildXlsx(TEMPLATE_SHEET);
    const view = new DataView(file.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const nameLength = view.getUint16(26, true);
    const size = view.getUint32(18, true);
    const data = file.slice(30 + nameLength, 30 + nameLength + size);
    expect(crc32(data)).toBe(view.getUint32(14, true));
    expect(view.getUint32(file.length - 22, true)).toBe(0x06054b50);
  });
});
