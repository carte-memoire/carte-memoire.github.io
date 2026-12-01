import { useEffect, useRef, useState } from 'react';
import type { CollectionItem } from '../lib/types';
import { formatNumber, formatPrice } from '../lib/format';
import { locale, tr } from '../lib/i18n';

// La collection dans le temps (onglet Statistiques) : deux graphiques d'une seule série
// chacun, un seul axe : le nombre d'exemplaires cumulé, mois après mois (courbe), et les
// dépenses de chaque mois (barres). Un exemplaire compte à sa date d'achat, sinon à la date
// où il a été ajouté. Au-delà de trois ans, les mois deviennent des années.

interface Point { key: string; label: string; value: number }

// Une photo mensuelle de la cote (public.my_value_history)
export interface ValueMonth { month: string; value: number; copies: number; valued_copies: number }

const monthLabel = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
const monthLong = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
// Graduations : des euros ronds (« 3 000 € »)
const wholeEuros = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

function datedOf(item: CollectionItem): string | null {
  return item.purchase_date ?? item.created_at?.slice(0, 10) ?? null;
}

// Les périodes, de la plus ancienne à aujourd'hui : mois, ou années au-delà de 36 mois
function periods(items: CollectionItem[]): { keys: string[]; byYear: boolean; keyOf: (date: string) => string } {
  const dates = items.map(datedOf).filter((d): d is string => Boolean(d)).sort();
  if (!dates.length) return { keys: [], byYear: false, keyOf: (d) => d.slice(0, 7) };
  const now = new Date().toISOString().slice(0, 7);
  const first = dates[0].slice(0, 7);
  const months: string[] = [];
  for (let [y, m] = first.split('-').map(Number); `${y}-${String(m).padStart(2, '0')}` <= now; m === 12 ? (y++, m = 1) : m++) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  if (months.length <= 36) return { keys: months, byYear: false, keyOf: (d) => d.slice(0, 7) };
  return { keys: [...new Set(months.map((k) => k.slice(0, 4)))], byYear: true, keyOf: (d) => d.slice(0, 4) };
}

function labelOf(key: string, long = false): string {
  if (key.length === 4) return key;
  const date = new Date(`${key}-01T00:00:00Z`);
  return (long ? monthLong : monthLabel).format(date);
}

// Le graphique : courbe ou barres, axe vertical à gauche, étiquettes en bas espacées pour ne
// jamais se chevaucher, infobulle au survol (souris, doigt ou clavier) et tableau des valeurs
function Chart({ id, title, points, kind, color, format, tick = format }: {
  id: string; title: string; points: Point[]; kind: 'line' | 'bar'; color: string; format: (n: number) => string; tick?: (n: number) => string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const height = 200;
  const pad = { left: 44, right: 12, top: 12, bottom: 28 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = Math.max(1, ...points.map((p) => p.value));
  // Graduations rondes : 3 ou 4 lignes
  const rawStep = max / 3;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * magnitude).find((s) => s >= rawStep) ?? rawStep;
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const band = plotW / Math.max(1, points.length);
  const x = (i: number) => pad.left + band * i + band / 2;
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(plotW / 58))));

  const pick = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const i = Math.floor((clientX - rect.left - pad.left) / band);
    setActive(i >= 0 && i < points.length ? i : null);
  };

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const shown = active !== null ? points[active] : null;

  return (
    <figure className="time-chart" aria-labelledby={`${id}-title`}>
      <figcaption id={`${id}-title`}>{title}</figcaption>
      <div ref={box} className="time-chart-plot" onPointerMove={(e) => pick(e.clientX)} onPointerLeave={() => setActive(null)}
        tabIndex={0} role="img" aria-label={tr('{0}, de {1} à {2} : voir le tableau des valeurs dessous', title, points[0]?.label ?? '', points.at(-1)?.label ?? '')}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') setActive((a) => Math.min(points.length - 1, (a ?? -1) + 1));
          else if (e.key === 'ArrowLeft') setActive((a) => Math.max(0, (a ?? points.length) - 1));
          else if (e.key === 'Escape') setActive(null);
        }} onBlur={() => setActive(null)}>
        <svg width={width} height={height} aria-hidden="true">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} className="time-chart-grid" />
              <text x={pad.left - 8} y={y(t)} className="time-chart-tick" textAnchor="end" dominantBaseline="middle">{tick(t)}</text>
            </g>
          ))}
          {kind === 'bar' && points.map((p, i) => {
            if (!p.value) return null;
            const w = Math.max(2, band - 2);
            const h = Math.max(2, y(0) - y(p.value));
            const x0 = x(i) - w / 2;
            const r = Math.min(4, w / 2, h);
            return (
              <path key={p.key} fill={color} opacity={active === null || active === i ? 1 : 0.45}
                d={`M${x0},${y(0)} V${y(0) - h + r} Q${x0},${y(0) - h} ${x0 + r},${y(0) - h} H${x0 + w - r} Q${x0 + w},${y(0) - h} ${x0 + w},${y(0) - h + r} V${y(0)} Z`} />
            );
          })}
          {kind === 'line' && points.length > 0 && (
            <>
              <path d={area} fill={color} opacity={0.12} />
              <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            </>
          )}
          {/* Le repère du survol : une ligne verticale et, sur la courbe, un point */}
          {shown && (
            <>
              <line x1={x(active!)} x2={x(active!)} y1={pad.top} y2={y(0)} className="time-chart-cross" />
              {kind === 'line' && <circle cx={x(active!)} cy={y(shown.value)} r={5} fill={color} className="time-chart-dot" />}
            </>
          )}
          <line x1={pad.left} x2={width - pad.right} y1={y(0)} y2={y(0)} className="time-chart-axis" />
          {points.map((p, i) => (i % labelEvery === 0 || i === points.length - 1) && (i === points.length - 1 || points.length - 1 - i >= labelEvery / 2) && (
            <text key={p.key} x={x(i)} y={height - 8} className="time-chart-tick" textAnchor="middle">{p.label}</text>
          ))}
        </svg>
        {shown && (
          <div className="time-chart-tip" style={{ left: Math.min(width - 150, Math.max(0, x(active!) - 70)) }}>
            <strong>{format(shown.value)}</strong>
            <span>{labelOf(shown.key, true)}</span>
          </div>
        )}
      </div>
      <details className="time-chart-table">
        <summary>{tr('Voir les valeurs')}</summary>
        <table>
          <thead><tr><th scope="col">{tr('Période')}</th><th scope="col">{title}</th></tr></thead>
          <tbody>{points.map((p) => <tr key={p.key}><td>{labelOf(p.key, true)}</td><td>{format(p.value)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

export function TimeCharts({ owned, values, history }: { owned: CollectionItem[]; values: Map<number, number>; history: ValueMonth[] }) {
  const { keys, byYear, keyOf } = periods(owned);
  if (keys.length < 2) return null;
  const added = new Map<string, number>();
  const spent = new Map<string, number>();
  const worth = new Map<string, number>();
  for (const item of owned) {
    const date = datedOf(item);
    if (!date) continue;
    const k = keyOf(date);
    added.set(k, (added.get(k) ?? 0) + 1);
    if (item.purchase_price !== null) spent.set(k, (spent.get(k) ?? 0) + Number(item.purchase_price));
    if (values.has(item.id)) worth.set(k, (worth.get(k) ?? 0) + (values.get(item.id) ?? 0));
  }
  let total = 0;
  const cumulative = keys.map((k) => { total += added.get(k) ?? 0; return { key: k, label: labelOf(k), value: total }; });
  const spending = keys.map((k) => ({ key: k, label: labelOf(k), value: Math.round((spent.get(k) ?? 0) * 100) / 100 }));
  const anySpending = spending.some((p) => p.value > 0);
  // La valeur de tes jeux au fil de leur arrivée, chacun à son prix médian d'aujourd'hui
  let sum = 0;
  const valueToday = keys.map((k) => { sum += worth.get(k) ?? 0; return { key: k, label: labelOf(k), value: Math.round(sum) }; });
  const anyValue = sum > 0;
  // La vraie cote, mois après mois : les photos mensuelles (à partir de deux mois)
  const cote = history.map((h) => ({ key: h.month.slice(0, 7), label: labelOf(h.month.slice(0, 7)), value: Number(h.value) }));
  const since = history[0] ? labelOf(history[0].month.slice(0, 7), true) : '';
  return (
    <div className="time-charts">
      <h3>{tr('Dans le temps')}</h3>
      <p className="hint">
        {byYear ? tr('Année par année. ') : tr('Mois par mois. ')}
        {tr("Un exemplaire compte à sa date d'achat, sinon à la date où tu l'as ajouté.")}
      </p>
      <div className="time-charts-grid">
        <Chart id="time-copies" title={tr('Exemplaires dans ta collection')} points={cumulative} kind="line" color="#2fd6a6" format={(n) => formatNumber(n)} />
        {anySpending && <Chart id="time-spent" title={byYear ? tr('Dépenses par année') : tr('Dépenses par mois')} points={spending} kind="bar" color="#ff86d9" format={(n) => formatPrice(n)} tick={(n) => wholeEuros.format(n)} />}
        {anyValue && (
          <Chart id="time-worth" title={tr("Valeur de tes jeux, aux prix d'aujourd'hui")} points={valueToday} kind="line" color="#f1c75b"
            format={(n) => wholeEuros.format(n)} />
        )}
        {cote.length >= 2 && (
          <Chart id="time-cote" title={tr('Cote de ta collection, mois après mois')} points={cote} kind="line" color="#7db7ff"
            format={(n) => wholeEuros.format(n)} />
        )}
      </div>
      {anyValue && (
        <p className="hint">
          {tr("« Aux prix d'aujourd'hui » : chaque jeu compte, depuis son arrivée, pour le prix médian payé par les membres aujourd'hui (seulement les jeux qui en ont un).")}
          {' '}
          {cote.length >= 2
            ? tr('La cote, elle, est notée chaque mois depuis {0} : elle suit aussi l’évolution des prix.', since)
            : tr('La cote de ta collection est notée chaque mois depuis {0} (à chaque visite de Ma collection) : sa courbe apparaîtra dès le mois prochain.', since || labelOf(new Date().toISOString().slice(0, 7), true))}
        </p>
      )}
    </div>
  );
}
