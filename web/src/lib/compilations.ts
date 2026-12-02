// Compilations : une version (release) qui contient plusieurs jeux. release.game_id est le
// premier jeu ; la liste complète, dans l'ordre de la boîte, est dans release_game (vide pour une
// version ordinaire). Une compilation apparaît sur la fiche de chacun de ses jeux.
// Lu à part et sans erreur bloquante : tant que la base n'a pas la table (migration
// 20261128103100 pas encore envoyée), le site s'en passe.
import { supabase } from './supabase';
import { RELEASE_FIELDS } from './queries';
import type { Release } from './types';

export interface CompilationGame { id: number; title: string; slug: string | null }

// Les jeux de chaque compilation parmi ces versions, dans l'ordre de la boîte
export async function compilationLists(releaseIds: number[]): Promise<Map<number, CompilationGame[]>> {
  const lists = new Map<number, CompilationGame[]>();
  if (releaseIds.length === 0) return lists;
  const { data, error } = await supabase.from('release_game').select('release_id, position, game(id, title, slug)')
    .in('release_id', releaseIds).order('position');
  if (error) return lists;
  for (const row of (data ?? []) as unknown as { release_id: number; game: CompilationGame | null }[]) {
    if (row.game) lists.set(row.release_id, [...(lists.get(row.release_id) ?? []), row.game]);
  }
  return lists;
}

// Les compilations rangées sous un autre jeu qui contiennent celui-ci (à ajouter à ses versions)
export async function compilationsContaining(gameId: number): Promise<Release[]> {
  const { data, error } = await supabase.from('release_game').select(`release(${RELEASE_FIELDS})`).eq('game_id', gameId);
  if (error) return [];
  return ((data ?? []) as unknown as { release: Release | null }[])
    .map((x) => x.release)
    .filter((r): r is Release => r !== null && r.game_id !== gameId);
}
