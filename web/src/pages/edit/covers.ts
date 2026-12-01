import { supabase } from '../../lib/supabase';
import { withThumbs } from '../../lib/images';

// Efface du stockage les jaquettes d'un jeu ou d'une version supprimés
export async function removeCovers(paths: string[] | null) {
  // (cinquante jaquettes et leurs vignettes par envoi)
  for (let i = 0; i < (paths?.length ?? 0); i += 50) {
    await supabase.storage.from('covers').remove(withThumbs(paths!.slice(i, i + 50)));
  }
}
