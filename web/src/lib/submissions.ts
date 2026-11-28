import { supabase } from './supabase';

// Statut d'une proposition qu'on vient d'envoyer. Il est relu après coup : l'envoi renvoie
// la proposition telle qu'elle a été créée (« en attente »), avant que la base ne l'applique
// d'office pour un modérateur ou un membre de confiance (déclencheur après l'ajout,
// supabase/migrations/20261128100000_moderator_edits_direct.sql).
export async function submissionStatus(id: number): Promise<'pending' | 'approved'> {
  const { data } = await supabase.from('submission').select('status').eq('id', id).maybeSingle();
  return (data as { status: string } | null)?.status === 'approved' ? 'approved' : 'pending';
}
