'use client';

// Historial de canjes. El empleado ve los suyos ("Mis canjes"); el encargado, los de su comercio; el Ente, todos.
// Lo filtra el servidor según el rol. Contrato: GET /panel/canjes (desde, hasta, comercio_id solo Ente, usuario_id
// encargado y Ente, promocion_id, pagina, limite) y GET /panel/exportar/canjes con los mismos filtros.
// Sin fechas, la API usa los últimos 30 días; el período máximo es un año.

import { useState } from 'react';
import Link from 'next/link';
import { useSesion } from '@/components/Marco';
import { apiLista, type CanjeApi, type ComercioApi, type PromocionGestionApi, type UsuarioApi } from '@/lib/api';
import { descargarCsv } from '@/lib/descargar';
import { diaTucuman, fechaHora, numero } from '@/lib/formato';
import { getToken } from '@/lib/sesion';
import { mensajeDe, useCarga } from '@/lib/useCarga';
import s from './Gestion.module.css';

const PERIODOS: [string, string][] = [['1', 'Hoy'], ['7', 'Últimos 7 días'], ['30', 'Últimos 30 días'], ['90', 'Últimos 90 días'], ['365', 'Último año']];

export default function Canjes() {
  const sesion = useSesion();
  const esEnte = sesion.rol === 'admin_ente' || sesion.rol === 'superadmin';
  const esEmpleado = sesion.rol === 'empleado';
  // Las listas de los filtros: el empleado no tiene (solo ve lo suyo y no puede listar promociones ni usuarios).
  const opciones = useCarga(async () => {
    if (esEmpleado) return { usuarios: [], promociones: [], comercios: [] };
    const [usuarios, promociones, comercios] = await Promise.all([
      apiLista<UsuarioApi>('usuarios', '/panel/usuarios?limite=100', getToken()).then((r) => r.datos),
      apiLista<PromocionGestionApi>('promociones', '/panel/promociones?limite=100', getToken()).then((r) => r.datos),
      esEnte ? apiLista<ComercioApi>('comercios', '/panel/comercios?limite=100', getToken()).then((r) => r.datos) : [],
    ]);
    const canjean = usuarios.filter((u) => u.rol === 'empleado' || u.rol === 'encargado')
      .map((u) => ({ id: u.id, nombre: u.nombre, comercio: u.comercio?.id ?? null }));
    // El encargado también canjea, pero "Mi equipo" lista solo a sus empleados.
    if (!esEnte && !canjean.some((u) => u.id === sesion.id)) canjean.push({ id: sesion.id, nombre: sesion.nombre, comercio: sesion.comercioId });
    return {
      usuarios: canjean.sort((a, b) => a.nombre.localeCompare(b.nombre)),
      promociones: [...promociones].sort((a, b) => a.titulo.localeCompare(b.titulo)),
      comercios,
    };
  }, []).dato;
  const [dias, setDias] = useState('30');
  const [usuario, setUsuario] = useState('');
  const [promocion, setPromocion] = useState('');
  const [comercio, setComercio] = useState('');
  const [pagina, setPagina] = useState(1);
  const [exportando, setExportando] = useState(false);
  const [errorCsv, setErrorCsv] = useState<string | null>(null);

  const p = new URLSearchParams({ desde: diaTucuman(Number(dias) - 1), hasta: diaTucuman(), pagina: String(pagina), limite: '20' });
  if (usuario) p.set('usuario_id', usuario);
  if (promocion) p.set('promocion_id', promocion);
  if (comercio) p.set('comercio_id', comercio);
  const ruta = `/panel/canjes?${p}`;
  const { dato, error, cargando } = useCarga(() => apiLista<CanjeApi>('canje', ruta, getToken()), [ruta]);
  const total = dato?.meta.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / 20));
  const cambiar = (f: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { f(e.target.value); setPagina(1); };
  // Con un comercio elegido, las listas de personas y promociones se acotan a ese comercio.
  const usuarios = opciones?.usuarios.filter((u) => !comercio || u.comercio === Number(comercio)) ?? [];
  const promociones = opciones?.promociones.filter((x) => !comercio || x.comercio.id === Number(comercio)) ?? [];

  async function exportar() {
    setExportando(true); setErrorCsv(null);
    try { await descargarCsv('canjes', p); } catch (e) { setErrorCsv(mensajeDe(e)); } finally { setExportando(false); }
  }

  return (
    <main id="contenido" className={`${s.main} content-width`}>
      <div className={s.cabecera}>
        <div>
          <h1>{esEmpleado ? 'Mis canjes' : 'Canjes'}</h1>
          <p>{esEmpleado ? 'Los cupones que canjeaste.'
            : esEnte ? 'Todos los cupones canjeados: dónde, de qué promoción y quién los canjeó.'
              : 'Los cupones canjeados en tu comercio y quién los canjeó.'}</p>
        </div>
        <button type="button" className="btn secondary" onClick={exportar} disabled={exportando || !total}>{exportando ? 'Preparando…' : 'Exportar CSV'}</button>
      </div>
      {errorCsv && <p className="form-error" role="alert">{errorCsv}</p>}

      <div className={s.filtros} role="search">
        <label className="field">Cuándo
          <select value={dias} onChange={cambiar(setDias)}>
            {PERIODOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
        {esEnte && (
          <label className="field">Comercio
            <select value={comercio} onChange={(e) => { setComercio(e.target.value); setUsuario(''); setPromocion(''); setPagina(1); }}>
              <option value="">Todos</option>
              {opciones?.comercios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
        )}
        {!esEmpleado && (
          <>
            <label className="field">Promoción
              <select value={promocion} onChange={cambiar(setPromocion)}>
                <option value="">Todas</option>
                {promociones.map((x) => <option key={x.id} value={x.id}>{esEnte && !comercio ? `${x.titulo} · ${x.comercio.nombre}` : x.titulo}</option>)}
              </select>
            </label>
            <label className="field">Canjeó
              <select value={usuario} onChange={cambiar(setUsuario)}>
                <option value="">Cualquiera</option>
                {usuarios.map((u) => <option key={u.id} value={u.id}>{u.id === sesion.id ? `${u.nombre} (vos)` : u.nombre}</option>)}
              </select>
            </label>
          </>
        )}
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      <p className={s.contador} aria-live="polite">{cargando ? 'Cargando…' : `${numero(total)} ${total === 1 ? 'canje' : 'canjes'}`}</p>

      <div className={s.tablaCaja}>
        <table className={s.tabla}>
          <thead>
            <tr>
              <th>Cuándo</th><th>Promoción</th><th>Código</th><th>Visitante</th>
              {!esEmpleado && <th>Canjeó</th>}{esEnte && <th>Comercio</th>}<th>Observaciones</th>
            </tr>
          </thead>
          <tbody>
            {dato?.datos.map((c) => (
              <tr key={c.id}>
                <td className={s.cuando}>{fechaHora(c.canjeado_el)}</td>
                <td>
                  <div className={s.nombre}>
                    {esEmpleado ? <span>{c.promocion.titulo}</span> : <Link href={`/promociones/?id=${c.promocion.id}`}>{c.promocion.titulo}</Link>}
                    <small>{c.promocion.descuento_visual}</small>
                  </div>
                </td>
                <td className={s.cuando}>{c.codigo}</td>
                <td>{c.turista.nombre}</td>
                {!esEmpleado && <td>{c.usuario.nombre}</td>}
                {esEnte && <td>{c.comercio.nombre}</td>}
                <td>{c.observaciones ?? <span className="muted">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {dato && !dato.datos.length && <p className={s.vacio}>{usuario || promocion || comercio ? 'No hay canjes con esos filtros en este período.' : 'No hay canjes en este período.'}</p>}
      </div>

      {paginas > 1 && (
        <nav className={s.paginas} aria-label="Páginas">
          <span>Página {pagina} de {paginas}</span>
          <div>
            <button type="button" className="btn secondary" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
            <button type="button" className="btn secondary" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
          </div>
        </nav>
      )}
    </main>
  );
}
