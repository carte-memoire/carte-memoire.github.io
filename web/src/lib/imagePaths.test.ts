import { describe, expect, it } from 'vitest';
import { discImages, discNumber, isR2Path, r2Url, supabaseFiles, thumbPath } from './imagePaths';

describe('images rangées dans Cloudflare R2 ou dans Supabase', () => {
  it('reconnaît les images de R2 à leur préfixe', () => {
    expect(isR2Path('r2/ps1/12/front-0fa10a01.webp')).toBe(true);
    expect(isR2Path('releases/12/front.webp')).toBe(false);
    expect(isR2Path('submissions/42-abc.webp')).toBe(false);
    // un dossier qui commence par « r2 » sans être le préfixe
    expect(isR2Path('r2d2/front.webp')).toBe(false);
  });

  it("fabrique l'adresse publique sans le préfixe, avec ou sans « / » final", () => {
    expect(r2Url('r2/ps1/12/front-0fa10a01.webp', 'https://images.carte-memoire.app'))
      .toBe('https://images.carte-memoire.app/ps1/12/front-0fa10a01.webp');
    expect(r2Url('r2/ps1/12/back-ab.webp', 'https://pub-x.r2.dev/'))
      .toBe('https://pub-x.r2.dev/ps1/12/back-ab.webp');
  });

  it("encode chaque morceau du chemin, en gardant les « / »", () => {
    expect(r2Url('r2/essai/une image#1.webp', 'https://i.example')).toBe('https://i.example/essai/une%20image%231.webp');
  });

  it('la vignette suit la même règle partout', () => {
    expect(thumbPath('r2/ps1/12/front-0fa10a01.webp')).toBe('r2/ps1/12/front-0fa10a01-240.webp');
    expect(thumbPath('releases/12/front.webp')).toBe('releases/12/front-240.webp');
  });

  it('seules les images de Supabase sont à retirer de son stockage, avec leurs vignettes', () => {
    expect(supabaseFiles(['releases/1/front.webp', 'r2/ps1/2/front-aa.webp', 'submissions/3.webp'])).toEqual([
      'releases/1/front.webp', 'releases/1/front-240.webp', 'submissions/3.webp', 'submissions/3-240.webp',
    ]);
    expect(supabaseFiles(['r2/ps1/2/front-aa.webp'])).toEqual([]);
  });
});

describe('disques des jeux sur plusieurs CD', () => {
  it('lit le numéro du disque dans le chemin', () => {
    expect(discNumber('r2/ps1/12/disc-0fa10a01.avif')).toBe(1);
    expect(discNumber('r2/ps1/12/disc2-0fa10a01.avif')).toBe(2);
    expect(discNumber('r2/ps1/12/disc4-0fa10a01.avif')).toBe(4);
    // image d'un membre (sans numéro), ou dossier qui ressemble à un numéro
    expect(discNumber('releases/12/6a1b9f2e-3c4d.webp')).toBe(1);
    expect(discNumber('r2/ps1/disc2-x/front-aa.webp')).toBe(1);
  });

  it('range les images de disque dans l’ordre, sans les autres images', () => {
    const images = [
      { id: 5, type: 'disc', path: 'r2/ps1/12/disc3-cc.avif' },
      { id: 1, type: 'front', path: 'r2/ps1/12/front-aa.webp' },
      { id: 2, type: 'disc', path: 'r2/ps1/12/disc-aa.avif' },
      { id: 9, type: 'disc', path: 'r2/ps1/12/disc2-bb.avif' },
    ];
    expect(discImages(images).map((i) => i.id)).toEqual([2, 9, 5]);
    expect(discImages([{ id: 1, type: 'front', path: 'a.webp' }])).toEqual([]);
  });
});
