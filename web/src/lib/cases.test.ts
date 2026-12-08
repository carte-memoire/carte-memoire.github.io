import { describe, expect, it } from 'vitest';
import { backSpineShare, BOX_MM, CASE_RATIO, caseFormatFor, exhibitBox, exhibitSpan, hasFoldedBack, hasSpineCard, isCartridge, isDoubleCase, platformCase, ps1BackRatio } from './cases';

describe('boîtier selon la console et la zone', () => {
  it('une version japonaise NES (Famicom) prend la boîte en largeur', () => {
    expect(caseFormatFor('NES', 'standard', 'NTSC-J')).toBe('carton-jp');
    expect(platformCase('NES', 'NTSC-J')).toBe('carton-jp');
  });
  it('les versions américaines et européennes gardent la boîte debout', () => {
    expect(caseFormatFor('NES', 'standard', 'NTSC-U')).toBe('carton');
    expect(caseFormatFor('NES', 'standard', 'PAL')).toBe('carton');
    expect(caseFormatFor('NES', 'standard')).toBe('carton');
  });
  it('Super Nintendo : couchée en Amérique et en Europe, haute et étroite au Japon', () => {
    expect(caseFormatFor('SNES', 'standard', 'NTSC-U')).toBe('carton-snes');
    expect(caseFormatFor('SNES', 'standard', 'PAL')).toBe('carton-snes');
    expect(caseFormatFor('SNES', 'standard', 'NTSC-J')).toBe('carton-sfc');
  });
  it('Game Boy : presque carrée en Amérique et en Europe, en hauteur au Japon', () => {
    expect(caseFormatFor('GB', 'standard', 'PAL')).toBe('carton-gb');
    expect(caseFormatFor('GB', 'standard', 'NTSC-J')).toBe('carton-gb-jp');
    expect(caseFormatFor('GBC', 'standard', 'NTSC-U')).toBe('carton-gb');
    expect(caseFormatFor('GBC', 'standard', 'NTSC-J')).toBe('carton-gb-jp');
    expect(caseFormatFor('GBA', 'standard', 'PAL')).toBe('carton-gb');
    expect(caseFormatFor('GBA', 'standard', 'NTSC-J')).toBe('carton-gba-jp');
    expect(caseFormatFor('MD', 'standard', 'PAL')).toBe('boitier-md');
    expect(caseFormatFor('MD', 'standard', 'NTSC-J')).toBe('boitier-md');
    expect(caseFormatFor('N64', 'standard', 'PAL')).toBe('carton-snes');
    expect(caseFormatFor('N64', 'standard', 'NTSC-J')).toBe('carton-n64-jp');
  });
  it('GameCube : boîtier DVD en Amérique et en Europe, petit boîtier au Japon ; un disque', () => {
    expect(caseFormatFor('GC', 'standard', 'NTSC-U')).toBe('dvd');
    expect(caseFormatFor('GC', 'standard', 'PAL')).toBe('dvd');
    expect(caseFormatFor('GC', 'standard', 'NTSC-J')).toBe('boitier-gc-jp');
    expect(isCartridge('GC')).toBe(false);
  });
  it('Dreamcast : boîtier CD (jaquette carrée) dans les trois régions, bande cartonnée au Japon ; un disque', () => {
    expect(caseFormatFor('DC', 'standard', 'PAL')).toBe('cd');
    expect(caseFormatFor('DC', 'standard', 'NTSC-J')).toBe('cd');
    expect(hasSpineCard('DC')).toBe(true);
    expect(isCartridge('DC')).toBe(false);
  });
  it('les autres consoles ne changent pas avec la zone', () => {
    expect(caseFormatFor('PS1', 'standard', 'NTSC-J')).toBe('cd');
    expect(caseFormatFor('PS2', 'standard', 'NTSC-J')).toBe('dvd');
    expect(caseFormatFor('FDS', 'standard', 'NTSC-J')).toBe('disquette');
  });
  it('un collector ou un bundle reste sans cadre', () => {
    expect(caseFormatFor('NES', 'collector', 'NTSC-J')).toBe('free');
    expect(caseFormatFor('PS1', 'bundle', 'PAL', 'Pack console')).toBe('free');
  });
  it('un pack PlayStation avec Multitap a sa grande boîte en carton', () => {
    expect(caseFormatFor('PS1', 'bundle', 'PAL', 'Multitap')).toBe('carton-multitap');
    expect(caseFormatFor('PS1', 'bundle', 'PAL', 'Multi Tap')).toBe('carton-multitap');
    expect(caseFormatFor('PS1', 'standard', 'PAL', 'Multitap')).toBe('cd');
  });
});

describe('exposition : les vraies dimensions des boîtes', () => {
  it('chaque format a ses millimètres, et sa forme en découle', () => {
    for (const [format, { w, h }] of Object.entries(BOX_MM)) expect(CASE_RATIO[format as keyof typeof BOX_MM]).toBeCloseTo(w / h);
    expect(CASE_RATIO.dvd).toBeCloseTo(135 / 190);
  });
  it('le pack avec Multitap est bien plus grand qu’un boîtier PS1, dans le sens de lecture', () => {
    const pack = exhibitBox('PS1', 'bundle', 'PAL', 'Multitap');
    const ps1 = exhibitBox('PS1', 'standard', 'PAL');
    expect(pack).toEqual({ format: 'carton-multitap', w: 378, h: 234 });
    expect(pack.w * pack.h).toBeGreaterThan(4 * ps1.w * ps1.h);
    expect(exhibitSpan(pack)).toBeGreaterThan(2.5 * exhibitSpan(ps1));
  });
  it('une boîte couchée reste couchée (Super Nintendo européenne), une Super Famicom debout', () => {
    expect(exhibitBox('SNES', 'standard', 'PAL')).toEqual({ format: 'carton-snes', w: 179, h: 127 });
    expect(exhibitBox('SNES', 'standard', 'NTSC-J')).toEqual({ format: 'carton-sfc', w: 105, h: 190 });
  });
  it('un collector ou une console inconnue : la largeur du boîtier habituel, sans format imposé', () => {
    expect(exhibitBox('PS2', 'collector', 'PAL')).toEqual({ format: null, w: 135, h: 190 });
    expect(exhibitBox('PS1', 'bundle', 'PAL', 'Pack console')).toEqual({ format: null, w: 130, h: 130 });
    expect(exhibitBox('PS5', 'standard', 'PAL').format).toBeNull();
  });
});

describe('verso PS1 avec ses deux tranches', () => {
  it('reconnaît la feuille entière à sa largeur (scan Actua Soccer, 1934 × 1433)', () => {
    // PAL : chaque tranche fait 13 mm sur une feuille de 163 mm
    expect(backSpineShare(1934 / 1433, 'PAL')).toBeCloseTo(13 / 163, 5);
    expect(backSpineShare(163 / 122, null)).toBeCloseTo(13 / 163, 5);
  });
  it('scan un peu étiré (Toshinden, 1000 × 728, plis à 74 et 926 px) : la tranche coupée couvre le pli', () => {
    const cut = backSpineShare(1000 / 728, 'PAL') * 1000;
    expect(cut).toBeGreaterThan(74);
    expect(cut).toBeLessThan(85);
  });
  it('le dos seul, ou une image carrée, n’a pas de tranches', () => {
    expect(backSpineShare(ps1BackRatio('PAL'), 'PAL')).toBe(0);
    expect(backSpineShare(ps1BackRatio('NTSC-U'), 'NTSC-U')).toBe(0);
    expect(backSpineShare(1, 'PAL')).toBe(0);
    expect(backSpineShare(2.5, 'PAL')).toBe(0);
  });
  it('seulement les boîtiers PS1, pas le pack avec Multitap', () => {
    expect(hasFoldedBack('PS1', 'standard', null)).toBe(true);
    expect(hasFoldedBack('PS1', 'bundle', 'Multitap')).toBe(false);
    expect(hasFoldedBack('PS2', 'standard', null)).toBe(false);
  });
});

describe('formats du verso PS1 au recadrage', () => {
  it('PAL : la feuille avec ses tranches aux proportions mesurées, reconnue par le boîtier 3D', async () => {
    const { backFormats } = await import('./coverPhoto');
    const spines = backFormats('PAL').find((f) => f.value === 'back-spines')!;
    expect(spines.ratio).toBeCloseTo(163 / 122, 5);
    expect(backSpineShare(spines.ratio!, 'PAL')).toBeCloseTo(13 / 163, 5);
    expect(backFormats('NTSC-U').find((f) => f.value === 'back-spines')!.ratio).toBeNull();
  });
});

describe('traits de pli au recadrage', () => {
  it('suivent la perspective des coins posés (rectangle : simple proportion)', async () => {
    const { backFormats, pointInQuad } = await import('./coverPhoto');
    const guides = backFormats('PAL').find((f) => f.value === 'back-spines')!.guides!;
    expect(guides[0]).toBeCloseTo(13 / 163, 5);
    expect(guides[1]).toBeCloseTo(150 / 163, 5);
    const quad = [{ x: 0, y: 0 }, { x: 1630, y: 0 }, { x: 1630, y: 1220 }, { x: 0, y: 1220 }] as const;
    const p = pointInQuad([...quad] as never, guides[0], 1);
    expect(p.x).toBeCloseTo(130, 5);
    expect(p.y).toBeCloseTo(1220, 5);
  });
});

describe("grille d'alignement au recadrage", () => {
  it('des cases à peu près carrées, et seulement des traits horizontaux sur une tranche', async () => {
    const { alignmentGrid } = await import('./coverPhoto');
    expect(alignmentGrid(1)).toEqual({ cols: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], rows: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6] });
    expect(alignmentGrid(0.5).cols).toEqual([1 / 3, 2 / 3]);
    expect(alignmentGrid(13 / 122).cols).toEqual([]);
    expect(alignmentGrid(13 / 122).rows).toHaveLength(5);
  });
});

describe('boîtier double des jeux PS1 sur plusieurs disques', () => {
  it('en Europe, dès 3 disques ; 2 disques restent dans le boîtier normal', () => {
    expect(isDoubleCase('PS1', 'PAL', 3, null)).toBe(true);
    expect(isDoubleCase('PS1', 'PAL', 4)).toBe(true);
    expect(isDoubleCase('PS1', 'PAL', 2, null)).toBe(false);
    expect(isDoubleCase('PS1', null, 2)).toBe(false);
  });
  it('en Amérique du Nord et au Japon, dès 2 disques', () => {
    expect(isDoubleCase('PS1', 'NTSC-U', 2)).toBe(true);
    expect(isDoubleCase('PS1', 'NTSC-J', 2)).toBe(true);
    expect(isDoubleCase('PS1', 'NTSC-U', 1)).toBe(false);
  });
  it('les exceptions notées sur la version passent avant la règle', () => {
    expect(isDoubleCase('PS1', 'PAL', 1, 'double')).toBe(true);
    expect(isDoubleCase('PS1', 'PAL', 4, 'normal')).toBe(false);
  });
  it('seulement la PS1', () => {
    expect(isDoubleCase('PS2', 'NTSC-U', 4)).toBe(false);
  });
});
