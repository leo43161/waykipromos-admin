'use client';

// Reportes del Ente: el observatorio de la demo. Un solo pedido (GET /panel/reportes) con el período y los filtros;
// cifras, gráfico diario y diez grupos: seis del perfil de viaje (visitantes) y cuatro de cupones (con sus canjes).
// "Descargar CSV" baja lo mismo que se ve (GET /panel/exportar/reportes con los mismos filtros).

import { useState } from 'react';
import Barras from '@/components/Barras';
import GraficoDiario from '@/components/GraficoDiario';
import { api, apiLista, type ComercioApi, type ItemReporte, type Opcion, type ReporteApi } from '@/lib/api';
import { descargarCsv } from '@/lib/descargar';
import { diaTucuman, dia, numero, porcentaje } from '@/lib/formato';
import { getToken } from '@/lib/sesion';
import { mensajeDe, useCarga } from '@/lib/useCarga';
import g from './Gestion.module.css';
import s from './Panel.module.css';

type Grupo = keyof ReporteApi['grupos'];
const DE_VISITANTES: [Grupo, string, string][] = [
  ['procedencia', '¿De dónde vienen?', 'Provincia o país donde viven'],
  ['rango_edad', '¿Qué edades tienen?', 'Rango de edad'],
  ['duracion', '¿Cuánto se quedan?', 'Noches en Tucumán'],
  ['compania', '¿Con quién viajan?', 'Cómo está armado el grupo'],
  ['motivo', '¿Por qué vienen?', 'Motivo principal del viaje'],
  ['medio', '¿Cómo nos conocieron?', 'Por dónde llegaron a Wayki Promo'],
];
const DE_CUPONES: [Grupo, string, string][] = [
  ['categoria', 'Categorías', 'Cupones guardados por categoría'],
  ['localidad', 'Los beneficios en el territorio', 'Cupones guardados por localidad del comercio'],
  ['comercio', 'Los comercios que más se mueven', 'Cupones guardados por comercio'],
  ['promocion', 'Las promociones más elegidas', 'Cupones guardados por promoción'],
];

export default function Reportes() {
  const opciones = useCarga(async () => {
    const [categorias, localidades, comercios] = await Promise.all([
      api<Opcion[]>('catalogos', 'GET', '/categorias'),
      api<Opcion[]>('catalogos', 'GET', '/localidades'),
      apiLista<ComercioApi>('comercios', '/panel/comercios?limite=100', getToken()).then((r) => r.datos),
    ]);
    return { categorias, localidades: [...localidades].sort((a, b) => a.nombre.localeCompare(b.nombre)), comercios };
  }, []).dato;
  const [desde, setDesde] = useState(diaTucuman(29));
  const [hasta, setHasta] = useState(diaTucuman());
  const [categoria, setCategoria] = useState('');
  const [localidad, setLocalidad] = useState('');
  const [comercio, setComercio] = useState('');
  const [exportando, setExportando] = useState(false);
  const [errorCsv, setErrorCsv] = useState<string | null>(null);

  const p = new URLSearchParams({ desde, hasta });
  if (categoria) p.set('categoria_id', categoria);
  if (localidad) p.set('localidad_id', localidad);
  if (comercio) p.set('comercio_id', comercio);
  const ruta = `/panel/reportes?${p}`;
  const { dato: r, error, cargando } = useCarga(() => api<ReporteApi>('ente', 'GET', ruta, { token: getToken() }), [ruta]);
  const t = r?.totales;

  async function exportar() {
    setExportando(true); setErrorCsv(null);
    try { await descargarCsv('reportes', p); } catch (e) { setErrorCsv(mensajeDe(e)); } finally { setExportando(false); }
  }
  const atajo = (n: number) => { setDesde(diaTucuman(n - 1)); setHasta(diaTucuman()); };
  const grupo = (k: Grupo): ItemReporte[] => r?.grupos[k] ?? [];

  return (
    <main id="contenido" className={`${g.main} content-width`}>
      <div className={g.cabecera}>
        <div>
          <h1>Reportes</h1>
          <p>De dónde vienen, cuánto se quedan y qué eligen los visitantes: información para acompañar al destino.</p>
        </div>
        <button type="button" className="btn secondary" onClick={exportar} disabled={exportando || !r}>{exportando ? 'Preparando…' : 'Descargar CSV'}</button>
      </div>
      {errorCsv && <p className="form-error" role="alert">{errorCsv}</p>}

      <div className={g.filtros} role="search" aria-label="Filtros del reporte">
        <label className="field">Desde <input type="date" value={desde} max={hasta} onChange={(e) => e.target.value && setDesde(e.target.value)} /></label>
        <label className="field">Hasta <input type="date" value={hasta} min={desde} max={diaTucuman()} onChange={(e) => e.target.value && setHasta(e.target.value)} /></label>
        <label className="field">Categoría
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Todas</option>
            {opciones?.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        <label className="field">Localidad
          <select value={localidad} onChange={(e) => setLocalidad(e.target.value)}>
            <option value="">Todas</option>
            {opciones?.localidades.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
          </select>
        </label>
        <label className="field">Comercio
          <select value={comercio} onChange={(e) => setComercio(e.target.value)}>
            <option value="">Todos</option>
            {opciones?.comercios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
      </div>
      <div className={s.periodos} role="group" aria-label="Períodos rápidos">
        {[7, 30, 90, 365].map((n) => (
          <button key={n} type="button" aria-pressed={desde === diaTucuman(n - 1) && hasta === diaTucuman()} onClick={() => atajo(n)}>
            {n === 365 ? 'Último año' : `${n} días`}
          </button>
        ))}
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      <p className={g.contador} aria-live="polite">{cargando ? 'Cargando…' : r && `Del ${dia(r.periodo.desde)} al ${dia(r.periodo.hasta)}`}</p>

      {r && t && (
        <>
          <ul className={s.cifras}>
            <li><small>Visitantes con cupón</small><strong>{numero(t.visitantes)}</strong></li>
            <li><small>Cupones guardados</small><strong>{numero(t.emitidos)}</strong></li>
            <li><small>Canjes</small><strong>{numero(t.canjeados)}</strong><span>{porcentaje(t.tasa_canje)} de los cupones</span></li>
            <li><small>Promociones activas</small><strong>{numero(t.promociones_activas)}</strong></li>
            <li><small>Comercios activos</small><strong>{numero(t.comercios_activos)}</strong></li>
          </ul>

          <section className="panel" aria-labelledby="dia-titulo">
            <h2 id="dia-titulo" className={s.titulito}>Del cupón a la visita, día por día</h2>
            <GraficoDiario desde={r.periodo.desde} hasta={r.periodo.hasta} serie={r.serie} />
          </section>

          <h2 className={s.subtitulo}>Quiénes nos visitan</h2>
          <div className={s.dos}>
            {DE_VISITANTES.map(([k, titulo, sub]) => (
              <section key={k} className="panel" aria-labelledby={`g-${k}`}>
                <h3 id={`g-${k}`} className={s.titulito}>{titulo} <small className={g.contador}>{sub}</small></h3>
                <Barras items={grupo(k)} total={t.visitantes} />
              </section>
            ))}
          </div>

          <h2 className={s.subtitulo}>Qué eligen</h2>
          <div className={s.dos}>
            {DE_CUPONES.map(([k, titulo, sub]) => (
              <section key={k} className="panel" aria-labelledby={`g-${k}`}>
                <h3 id={`g-${k}`} className={s.titulito}>{titulo} <small className={g.contador}>{sub}</small></h3>
                <Barras items={grupo(k)} total={t.emitidos} conCanjes />
              </section>
            ))}
          </div>

          <aside className="panel" aria-labelledby="lectura-titulo">
            <h2 id="lectura-titulo" className={s.titulito}>Cómo leer este reporte</h2>
            <ul className={s.lectura}>
              <li><strong>Cupones guardados</strong>: los que los visitantes guardaron entre esas fechas. <strong>Canjes</strong>: los que se usaron en el local entre esas fechas.</li>
              <li>Los grupos de <strong>quiénes nos visitan</strong> cuentan personas, una sola vez cada una, entre las que guardaron un cupón en el período. &quot;Sin responder&quot; = todavía no hizo la encuesta.</li>
              <li>Los grupos de <strong>qué eligen</strong> cuentan cupones guardados en el período; al lado, cuántos de ellos ya se canjearon.</li>
              <li>Los porcentajes son sobre el total de visitantes o de cupones del período.</li>
            </ul>
          </aside>
        </>
      )}
    </main>
  );
}
