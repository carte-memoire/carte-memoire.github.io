import { test } from 'node:test';
import assert from 'node:assert/strict';
import { namesMatch, pickMedia, r2Key, releaseRegions, romRegions } from './screenscraper-images.mjs';

const rel = (zone, ...codes) => ({ zone, release_region: codes.map((code) => ({ region: { code } })) });
const media = (type, region, extra = {}) => ({ type, region, url: `https://x/mediaJeu.php?media=${type}(${region})`, ...extra });

test('régions : la version européenne de base prend « eu », une version nationale seulement son pays', () => {
  assert.deepEqual(releaseRegions(rel('PAL', 'europe')), ['eu']);
  assert.deepEqual(releaseRegions(rel('PAL', 'FR')), ['fr']);
  assert.deepEqual(releaseRegions(rel('PAL', 'ES')), ['sp']);
  assert.deepEqual(releaseRegions(rel('PAL', 'GB')), ['uk']);
  assert.deepEqual(releaseRegions(rel('NTSC-U', 'north-america')), ['us']);
  assert.deepEqual(releaseRegions(rel('NTSC-J', 'JP')), ['jp']);
});

test('régions : les larges avant les pays, sans doublon', () => {
  assert.deepEqual(releaseRegions(rel('PAL', 'FR', 'europe')), ['eu', 'fr']);
  assert.deepEqual(releaseRegions(rel('NTSC-U', 'US', 'north-america')), ['us']);
});

test('régions : sans région précisée, celle de la zone ; sinon rien de sûr', () => {
  assert.deepEqual(releaseRegions(rel('PAL')), ['eu']);
  assert.deepEqual(releaseRegions(rel('NTSC-J')), ['jp']);
  assert.deepEqual(releaseRegions(rel(null)), []);
  // Belgique : pas de région chez ScreenScraper, et surtout pas « eu » à la place
  assert.deepEqual(releaseRegions(rel('PAL', 'BE')), []);
});

test("image : jamais celle d'une autre région", () => {
  const medias = [media('box-2D', 'eu'), media('box-2D', 'us')];
  assert.equal(pickMedia(medias, 'box-2D', ['fr']), null);
  assert.equal(pickMedia(medias, 'box-2D', ['jp']), null);
  assert.equal(pickMedia(medias, 'box-2D', ['eu']).region, 'eu');
  assert.equal(pickMedia(medias, 'box-2D-back', ['eu']), null);
});

test('image : la première région de la version qui en a une', () => {
  const medias = [media('box-2D', 'fr'), media('box-2D', 'eu')];
  assert.equal(pickMedia(medias, 'box-2D', ['eu', 'fr']).region, 'eu');
  assert.equal(pickMedia([media('box-2D', 'fr')], 'box-2D', ['eu', 'fr']).region, 'fr');
});

test('CD : le premier disque, ou un disque non numéroté, jamais seulement le 2e', () => {
  const discs = [media('support-2D', 'eu', { support: '2' }), media('support-2D', 'eu', { support: '1' })];
  assert.equal(pickMedia(discs, 'support-2D', ['eu']).support, '1');
  assert.equal(pickMedia([media('support-2D', 'us')], 'support-2D', ['us']).region, 'us');
  assert.equal(pickMedia([media('support-2D', 'eu', { support: '2' })], 'support-2D', ['eu']), null);
});

test('régions des disques rangés sous un jeu, d\'après les noms de fichiers', () => {
  const r = romRegions(['Namco Museum Vol. 2 (USA).chd', 'Namco Museum Vol. 2 (Japan).chd', 'namco museum 2.cue', 'Ridge Racer - High Spec (Japan, Asia).cue']);
  assert.deepEqual([...r].sort(), ['asi', 'jp', 'us']);
});

test('contrôle du nom', () => {
  assert.equal(namesMatch(['Riven - The Sequel To Myst'], ['Riven: The Sequel to Myst']), true);
  assert.equal(namesMatch(['Legend of Dragoon, The'], ['The Legend of Dragoon']), true);
  assert.equal(namesMatch(['Buggy', 'Team Losi RC Racer'], ['Team Losi RC Racer']), true);
  assert.equal(namesMatch(['Egypt 1156 B.C. - Tomb of the Pharaoh'], ['Égypte 1156 av. J.-C. : L\'Énigme de la tombe royale', 'Egypt 1156 B.C.: Tomb of the Pharaoh']), true);
  assert.equal(namesMatch(['Crash Bandicoot'], ['Gran Turismo']), false);
  assert.equal(namesMatch(['Spawn - The Eternal'], ['Tekken 3']), false);
});

test('clé dans le seau : console, version, type et empreinte', () => {
  assert.equal(r2Key('ps1', 12, 'front', '0FA10A018590E827F764F1D4F3D4DC21'), 'ps1/12/front-0fa10a01.webp');
  assert.equal(r2Key('ps1', 12, 'back', '0FA10A018590E827F764F1D4F3D4DC21', 'avif'), 'ps1/12/back-0fa10a01.avif');
  assert.throws(() => r2Key('ps1', 12, 'back', '0fa10a01', 'png'), /Format/);
  assert.throws(() => r2Key('ps1', 12, 'front', ''), /md5/);
});
