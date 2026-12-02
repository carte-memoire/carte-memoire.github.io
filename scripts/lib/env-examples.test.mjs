// Garde-fou : les modèles .env.*.example sont suivis par git, ils ne doivent
// contenir AUCUNE valeur secrète (deux fois, des identifiants y ont été écrits
// au lieu de la copie ignorée par git). Seules quelques valeurs publiques sont permises.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const ROOT = join(import.meta.dirname, '..', '..');
const PUBLIC_VALUES = new Set(['SS_SOFTNAME', 'R2_BUCKET']);

for (const file of readdirSync(ROOT).filter((f) => /^\.env(\..+)?\.example$/.test(f))) {
  test(`${file} ne contient aucune valeur secrète`, () => {
    const filled = readFileSync(join(ROOT, file), 'utf8').split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && /^[A-Z0-9_]+=.+/.test(l))
      .map((l) => l.slice(0, l.indexOf('=')))
      .filter((k) => !PUBLIC_VALUES.has(k) && !k.startsWith('VITE_SUPABASE'));
    assert.deepEqual(filled, [], `valeurs remplies dans ${file} : ${filled.join(', ')} — à déplacer dans la copie sans « .example »`);
  });
}
