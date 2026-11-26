'use client';

// Actividad: quién hizo qué en el panel. El Ente ve todo; el encargado, lo de su comercio (lo filtra el servidor).
// Contrato: GET /panel/actividad (accion, usuario_id, comercio_id solo Ente, desde, hasta, pagina, limite) y
// GET /panel/exportar/actividad con los mismos filtros. Los códigos de acción son los del contrato (Configuración).

import { useState } from 'react';
import Link from 'next/link';
import { useSesion } from '@/components/Marco';
import { apiLista, type ActividadApi, type ComercioApi, type UsuarioApi } from '@/lib/api';
import { descargarCsv } from '@/lib/descargar';
import { diaTucuman, fechaHora, numero } from '@/lib/formato';
import { ROLES } from '@/lib/roles';
import { getToken } from '@/lib/sesion';
import { mensajeDe, useCarga } from '@/lib/useCarga';
import s from './Gestion.module.css';

const ACCIONES: [string, [string, string][]][] = [
  ['Cupones', [['CUPON_CANJEADO', 'Canje de un cupón']]],
  ['Promociones', [['PROMOCION_CREADA', 'Promoción creada'], ['PROMOCION_EDITADA', 'Promoción editada'], ['PROMOCION_ESTADO', 'Promoción: cambio de estado'], ['PROMOCION_IMAGEN', 'Promoción: foto nueva']]],
  ['Comercios', [['COMERCIO_CREADO', 'Comercio dado de alta'], ['COMERCIO_EDITADO', 'Comercio editado'], ['COMERCIO_ESTADO', 'Comercio: autorizado o suspendido']]],
  ['Usuarios', [['USUARIO_CREADO', 'Usuario creado'], ['USUARIO_EDITADO', 'Usuario editado'], ['USUARIO_ESTADO', 'Usuario: activado, bloqueado o de baja'], ['USUARIO_PASSWORD', 'Usuario: contraseña nueva']]],
];
const NOMBRE: Record<string, string> = Object.fromEntries(ACCIONES.flatMap(([, xs]) => xs));
const FICHA: Record<string, string> = { promocion: '/promociones/?id=', comercio: '/comercios/?id=' };

export default function Actividad() {
  const sesion = useSesion();
  const esEnte = sesion.rol === 'admin_ente' || sesion.rol === 'superadmin';
  const opciones = useCarga(async () => {
    const [usuarios, comercios] = await Promise.all([
      apiLista<UsuarioApi>('usuarios', '/panel/usuarios?limite=100', getToken()).then((r) => r.datos),
      esEnte ? apiLista<ComercioApi>('comercios', '/panel/comercios?limite=100', getToken()).then((r) => r.datos) : [],
    ]);
    return { usuarios: [...usuarios].sort((a, b) => a.nombre.localeCompare(b.nombre)), comercios };
  }, []).dato;
  const [accion, setAccion] = useState('');
  const [usuario, setUsuario] = useState('');
  const [comercio, setComercio] = useState('');
  const [dias, setDias] = useState('');
  const [pagina, setPagina] = useState(1);
  const [exportando, setExportando] = useState(false);
  const [errorCsv, setErrorCsv] = useState<string | null>(null);

  const p = new URLSearchParams({ pagina: String(pagina), limite: '20' });
  if (accion) p.set('accion', accion);
  if (usuario) p.set('usuario_id', usuario);
  if (comercio) p.set('comercio_id', comercio);
  if (dias) { p.set('desde', diaTucuman(Number(dias) - 1)); p.set('hasta', diaTucuman()); }
  const ruta = `/panel/actividad?${p}`;
  const { dato, error, cargando } = useCarga(() => apiLista<ActividadApi>('ente', ruta, getToken()), [ruta]);
  const total = dato?.meta.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / 20));
  const cambiar = (f: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { f(e.target.value); setPagina(1); };

  async function exportar() {
    setExportando(true); setErrorCsv(null);
    try { await descargarCsv('actividad', p); } catch (e) { setErrorCsv(mensajeDe(e)); } finally { setExportando(false); }
  }

  return (
    <main id="contenido" className={`${s.main} content-width`}>
      <div className={s.cabecera}>
        <div>
          <h1>Actividad</h1>
          <p>{esEnte
            ? 'Quién hizo qué en el panel: canjes, altas, cambios de estado y contraseñas nuevas.'
            : 'Lo que pasó en tu comercio: canjes, cambios en tus promociones y en tu equipo.'}</p>
        </div>
        <button type="button" className="btn secondary" onClick={exportar} disabled={exportando || !total}>{exportando ? 'Preparando…' : 'Exportar CSV'}</button>
      </div>
      {errorCsv && <p className="form-error" role="alert">{errorCsv}</p>}

      <div className={s.filtros} role="search">
        <label className="field">Qué pasó
          <select value={accion} onChange={cambiar(setAccion)}>
            <option value="">Todo</option>
            {ACCIONES.map(([grupo, xs]) => (
              <optgroup key={grupo} label={grupo}>{xs.map(([codigo, nombre]) => <option key={codigo} value={codigo}>{nombre}</option>)}</optgroup>
            ))}
          </select>
        </label>
        <label className="field">Quién
          <select value={usuario} onChange={cambiar(setUsuario)}>
            <option value="">Todos</option>
            {opciones?.usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>
        </label>
        {esEnte && (
          <label className="field">Comercio
            <select value={comercio} onChange={cambiar(setComercio)}>
              <option value="">Todos</option>
              {opciones?.comercios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
        )}
        <label className="field">Cuándo
          <select value={dias} onChange={cambiar(setDias)}>
            <option value="">Siempre</option><option value="1">Hoy</option><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option>
          </select>
        </label>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      <p className={s.contador} aria-live="polite">{cargando ? 'Cargando…' : `${numero(total)} ${total === 1 ? 'movimiento' : 'movimientos'}`}</p>

      <div className={s.tablaCaja}>
        <table className={s.tabla}>
          <thead><tr><th>Cuándo</th><th>Qué pasó</th><th>Quién</th>{esEnte && <th>Comercio</th>}</tr></thead>
          <tbody>
            {dato?.datos.map((a) => {
              const ficha = a.entidad && FICHA[a.entidad.tipo];
              return (
                <tr key={a.id}>
                  <td className={s.cuando}>{fechaHora(a.ocurrido_el)}</td>
                  <td>
                    <div className={s.nombre}>
                      {ficha ? <Link href={`${ficha}${a.entidad!.id}`}>{a.descripcion}</Link> : <span>{a.descripcion}</span>}
                      <small>{NOMBRE[a.accion] ?? a.accion}</small>
                    </div>
                  </td>
                  <td>{a.usuario
                    ? <div className={s.nombre}><span>{a.usuario.nombre}</span><small>{ROLES[a.usuario.rol]?.nombre}</small></div>
                    : <span className="muted">Sistema</span>}</td>
                  {esEnte && <td>{a.comercio?.nombre ?? '—'}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
        {dato && !dato.datos.length && <p className={s.vacio}>{accion || usuario || comercio || dias ? 'No hay movimientos con esos filtros.' : 'Todavía no hay movimientos.'}</p>}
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
