import { removeCoverFiles } from '../../lib/images';

// Efface du stockage les jaquettes d'un jeu ou d'une version supprimés
export async function removeCovers(paths: string[] | null) {
  await removeCoverFiles(paths ?? []);
}
