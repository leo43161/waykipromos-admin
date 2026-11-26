// Barras horizontales de un grupo del reporte (ItemReporte[]): una sola serie, así que va el valor en la punta y no
// hace falta leyenda. Es una lista con texto: se lee igual sin ver el gráfico. "Sin responder" va en gris.
// Muestra las primeras `max`; el resto, plegado.

import type { ItemReporte } from '@/lib/api';
import { numero } from '@/lib/formato';
import s from './Barras.module.css';

export default function Barras({ items, total, conCanjes = false, max = 8, vacio = 'Sin datos en este período.' }: {
  items: ItemReporte[];
  total: number; // para el porcentaje (visitantes o cupones del período)
  conCanjes?: boolean;
  max?: number;
  vacio?: string;
}) {
  if (!items.length) return <p className="muted">{vacio}</p>;
  const tope = Math.max(1, ...items.map((i) => i.cantidad));
  const fila = (i: ItemReporte) => (
    <li key={`${i.id ?? ''}${i.etiqueta}`}>
      <span className={s.etiqueta}>{i.etiqueta}</span>
      <span className={s.barra}><i className={i.etiqueta === 'Sin responder' ? s.gris : undefined} style={{ width: `${(i.cantidad / tope) * 100}%` }} /></span>
      <span className={s.valor}>
        <strong>{numero(i.cantidad)}</strong> {total > 0 && <small>{Math.round((i.cantidad / total) * 100)} %</small>}
        {conCanjes && <small className={s.canjes}>{numero(i.canjeados ?? 0)} {i.canjeados === 1 ? 'canje' : 'canjes'}</small>}
      </span>
    </li>
  );
  return (
    <>
      <ul className={s.barras}>{items.slice(0, max).map(fila)}</ul>
      {items.length > max && (
        <details className={s.mas}>
          <summary>Ver {items.length - max} más</summary>
          <ul className={s.barras}>{items.slice(max).map(fila)}</ul>
        </details>
      )}
    </>
  );
}
