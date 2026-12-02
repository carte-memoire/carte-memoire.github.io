import { describe, expect, it } from 'vitest';
import { ACCENT_IDS, ACCENTS, cardStyleValue, cleanCardStyle, contrast, DEFAULT_CARD_STYLE, MAX_COVERS, sameCardStyle } from './cardStyle';
import { CARD_FONTS, CARD_THEMES, styledTheme } from '../components/cardThemes';

const ids = CARD_THEMES.map((t) => t.id);

describe('cleanCardStyle', () => {
  it('garde un style connu', () => {
    expect(cleanCardStyle({ v: 1, theme: 'synthwave', font: 'playfair', accent: 'or', covers: ['12', '57'] }, ids))
      .toEqual({ theme: 'synthwave', font: 'playfair', accent: 'or', covers: ['12', '57'] });
  });

  it('remplace les valeurs inconnues par celles d’office', () => {
    expect(cleanCardStyle({ theme: 'disparu', font: 'comic', accent: '#ff0000', covers: 'tout' }, ids)).toEqual(DEFAULT_CARD_STYLE);
  });

  it('neuf jaquettes au plus, sans doublon ni valeur étrange', () => {
    const covers = ['1', '2', '2', 3, '', '4', '5', '6', '7', '8', '9', '10', '11'];
    expect(cleanCardStyle({ covers }, ids)?.covers).toEqual(['1', '2', '4', '5', '6', '7', '8', '9', '10']);
    expect(cleanCardStyle({ covers: [] }, ids)?.covers).toBeNull();
    expect(MAX_COVERS).toBe(9);
  });

  it('rien de lisible : null', () => {
    expect(cleanCardStyle(null, ids)).toBeNull();
    expect(cleanCardStyle('synthwave', ids)).toBeNull();
    expect(cleanCardStyle([1, 2], ids)).toBeNull();
  });
});

describe('cardStyleValue / sameCardStyle', () => {
  it('versionné, sans jaquettes quand elles sont automatiques', () => {
    expect(cardStyleValue(DEFAULT_CARD_STYLE)).toEqual({ v: 1, theme: 'classique', font: 'design', accent: null });
    expect(cardStyleValue({ ...DEFAULT_CARD_STYLE, covers: ['3'] })).toMatchObject({ covers: ['3'] });
  });

  it('le même style, et ce qui change', () => {
    expect(sameCardStyle(DEFAULT_CARD_STYLE, { ...DEFAULT_CARD_STYLE })).toBe(true);
    expect(sameCardStyle(DEFAULT_CARD_STYLE, { ...DEFAULT_CARD_STYLE, font: 'pixel' })).toBe(false);
    expect(sameCardStyle({ ...DEFAULT_CARD_STYLE, covers: ['1', '2'] }, { ...DEFAULT_CARD_STYLE, covers: ['2', '1'] })).toBe(false);
  });
});

describe('les designs', () => {
  it('ont chacun leur identifiant, et le design d’office existe', () => {
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(DEFAULT_CARD_STYLE.theme);
  });

  it('pseudo et chiffres lisibles sur leur fond (contraste ≥ 3, grands textes)', () => {
    for (const t of CARD_THEMES) {
      if (t.id === 'fanzine') continue; // chiffres sur des autocollants : vérifiés plus bas
      for (const color of [t.colors.name, ...t.colors.stats]) expect(contrast(color, t.paper), `${t.id} ${color}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('chaque couleur au choix reste lisible sur chaque design', () => {
    for (const t of CARD_THEMES) {
      for (const id of ACCENT_IDS) {
        const s = styledTheme(t, { font: 'design', accent: id });
        if (t.fixedColors) { expect(s.colors).toEqual(t.colors); continue; }
        if (t.id === 'fanzine') {
          // Les autocollants et le surligneur prennent la couleur ; les chiffres restent noirs
          expect(s.stickers).toEqual([ACCENTS[id].bright, ACCENTS[id].bright, ACCENTS[id].bright, ACCENTS[id].bright]);
          expect(contrast('#111111', ACCENTS[id].bright), id).toBeGreaterThanOrEqual(4.5);
          continue;
        }
        for (const color of [s.colors.name, ...s.colors.stats]) expect(contrast(color, t.paper), `${t.id} ${id}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('une police choisie remplace celle du design, « celle du design » ne change rien', () => {
    const synthwave = CARD_THEMES.find((t) => t.id === 'synthwave')!;
    expect(styledTheme(synthwave, { font: 'design', accent: null })).toBe(synthwave);
    expect(styledTheme(synthwave, { font: 'pixel', accent: null }).pixel).toBe(true);
    const playfair = styledTheme(synthwave, { font: 'playfair', accent: null });
    expect(playfair.pixel).toBe(false);
    expect(playfair.titleFont).toBe(playfair.font);
    expect(CARD_FONTS.map((f) => f.id)).toEqual(['design', 'bungee', 'orbitron', 'playfair', 'vt323', 'pixel', 'system']);
  });
});
