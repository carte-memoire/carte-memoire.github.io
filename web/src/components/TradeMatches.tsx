import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from './Avatar';
import { Cover } from './Cover';
import { supabase } from '../lib/supabase';
import { conditionLabel, gamePath, tradeStatusLabel, zoneLabel } from '../lib/format';
import { tr } from '../lib/i18n';
import type { ItemCondition, TradeStatus, Zone } from '../lib/types';

// Un exemplaire proposé par un autre membre, qui correspond à un de mes jeux recherchés
// (public.trade_matches : collections publiques seulement, ni prix ni notes)
export interface TradeMatch {
  offer_id: number;
  release_id: number;
  game_id: number;
  game_title: string;
  game_slug: string | null;
  local_title: string;
  platform: string;
  zone: Zone | null;
  edition_name: string | null;
  cover_path: string | null;
  same_release: boolean;
  member: string;
  avatar: string | null;
  trade_contact: string | null;
  trade_status: TradeStatus;
  condition: ItemCondition | null;
  has_box: boolean | null;
  has_manual: boolean | null;
  has_media: boolean | null;
}

// Ce que contient l'exemplaire : « boîte, notice, disque » (ce qui est connu)
export function contentsLabel(item: { has_box: boolean | null; has_manual: boolean | null; has_media: boolean | null }): string {
  if (item.has_box && item.has_manual && item.has_media) return tr('complet');
  return [item.has_box && tr('boîte'), item.has_manual && tr('notice'), item.has_media && tr('jeu')].filter(Boolean).join(', ');
}

// Mes recherches proposées par d'autres membres ; `refresh` : la collection a changé
export function useTradeMatches(signedIn: boolean, refresh: unknown): TradeMatch[] {
  const [matches, setMatches] = useState<TradeMatch[]>([]);
  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    supabase.rpc('trade_matches').then(({ data, error }) => {
      if (active) setMatches(error ? [] : ((data as TradeMatch[] | null) ?? []));
    });
    return () => { active = false; };
  }, [signedIn, refresh]);
  return matches;
}

// Onglet « Recherchés » de Ma collection : les membres qui ont ce que je cherche
export function TradeMatches({ matches }: { matches: TradeMatch[] }) {
  if (!matches.length) {
    return (
      <p className="notice trade-matches-empty">
        {tr('Quand un membre proposera à l’échange ou à la vente un jeu que tu cherches, il apparaîtra ici.')}
      </p>
    );
  }
  return (
    <section className="panel trade-matches" aria-labelledby="trade-matches-title">
      <h2 id="trade-matches-title">
        {tr('{0} offre{1?s} pour tes recherches', matches.length, matches.length > 1)}
      </h2>
      <p className="muted small">{tr('Des membres proposent à l’échange ou à la vente des jeux que tu cherches. Contacte-les comme ils l’indiquent sur leur page.')}</p>
      <ul className="trade-match-list">
        {matches.map((m) => {
          const details = [conditionLabel(m.condition), contentsLabel(m)].filter(Boolean).join(' · ');
          return (
            <li key={m.offer_id} className="trade-match">
              <Link to={gamePath({ id: m.game_id, slug: m.game_slug })} className="trade-match-cover">
                <Cover images={m.cover_path ? [{ id: m.offer_id, type: 'front', path: m.cover_path }] : []} title={m.local_title} size="small" platform={m.platform} zone={m.zone} />
              </Link>
              <div className="trade-match-body">
                <Link to={gamePath({ id: m.game_id, slug: m.game_slug })} className="trade-match-title">{m.game_title}</Link>
                <span className="muted small">
                  {[m.local_title !== m.game_title ? m.local_title : null, m.platform, zoneLabel(m.zone), m.edition_name].filter(Boolean).join(' · ')}
                  {!m.same_release && <> · <em>{tr('une autre version que celle cherchée')}</em></>}
                </span>
                <span className="trade-match-offer">
                  <span className={m.trade_status === 'for_sale' ? 'badge badge-sale' : 'badge badge-trade'}>{tradeStatusLabel(m.trade_status)}</span>
                  {details && <span className="small">{details}</span>}
                </span>
                <span className="trade-match-member small">
                  <Avatar username={m.member} path={m.avatar} size="tiny" />
                  <Link to={`/membre/${encodeURIComponent(m.member)}?onglet=echanges`}>{m.member}</Link>
                  {m.trade_contact
                    ? <span className="trade-contact">{tr('Contact : {0}', m.trade_contact)}</span>
                    : <span className="muted">{tr('(pas de contact indiqué)')}</span>}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
