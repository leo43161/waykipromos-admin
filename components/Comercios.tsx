'use client';

// Comercios. Ente: listado con filtros, ficha (?id=…) y alta, edición, suspensión y logo.
// Encargado: "Mi comercio", la ficha del suyo, donde cambia dirección, correo, teléfono y logo (el resto lo ignora la API).
// Contrato: GET/POST /panel/comercios, GET/PUT /panel/comercios/{id}, PATCH …/estado, POST/DELETE …/logo.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Dialogo from '@/components/Dialogo';
import EntradaImagen from '@/components/EntradaImagen';
import { useSesion } from '@/components/Marco';
import { api, apiLista, ErrorApi, type ComercioApi, type EstadoComercio, type Opcion, type UsuarioApi } from '@/lib/api';
import { fecha, fechaHora, numero } from '@/lib/formato';
import { ROLES } from '@/lib/roles';
import { getToken } from '@/lib/sesion';
import { mensajeDe, useCarga } from '@/lib/useCarga';
import s from './Gestion.module.css';

type Localidad = Opcion & { circuito_id: number | null };
const ESTADOS: Record<EstadoComercio, [string, string]> = {
  AUTORIZADO: ['Activo', s.bien], SUSPENDIDO: ['Suspendido', s.mal], PENDIENTE: ['Pendiente', s.aviso], RECHAZADO: ['Rechazado', s.neutro],
};
export const EstadoComercioBadge = ({ estado }: { estado: EstadoComercio }) => <span className={`${s.estado} ${ESTADOS[estado][1]}`}>{ESTADOS[estado][0]}</span>;

/** Categorías y localidades para filtros y formularios (etapa catalogos). */
function useCatalogos() {
  return useCarga(async () => {
    const [categorias, localidades] = await Promise.all([
      api<Opcion[]>('catalogos', 'GET', '/categorias'),
      api<Localidad[]>('catalogos', 'GET', '/localidades'),
    ]);
    return { categorias, localidades };
  }, []).dato;
}

export default function Comercios() {
  const sesion = useSesion();
  const id = Number(useSearchParams().get('id'));
  if (sesion.rol === 'encargado') return <Ficha id={sesion.comercioId!} propio />;
  return id ? <Ficha id={id} key={id} /> : <Lista />;
}

// ------------------------------------------------------------------ listado
function Lista() {
  const router = useRouter();
  const cat = useCatalogos();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('');
  const [categoria, setCategoria] = useState('');
  const [pagina, setPagina] = useState(1);
  // ?nuevo (desde los accesos rápidos del inicio) abre directo el alta.
  const sp = useSearchParams();
  const [alta, setAlta] = useState(() => sp.get('nuevo') !== null);

  useEffect(() => { // busca 300 ms después de dejar de escribir
    const t = setTimeout(() => { setQ(texto.trim()); setPagina(1); }, 300);
    return () => clearTimeout(t);
  }, [texto]);

  const params = new URLSearchParams({ pagina: String(pagina), limite: '20' });
  if (q) params.set('q', q);
  if (estado) params.set('estado', estado);
  if (categoria) params.set('categoria_id', categoria);
  const ruta = `/panel/comercios?${params}`;
  const { dato, error, cargando } = useCarga(() => apiLista<ComercioApi>('comercios', ruta, getToken()), [ruta]);
  const total = dato?.meta.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / 20));

  return (
    <main id="contenido" className={`${s.main} content-width`}>
      <div className={s.cabecera}>
        <div>
          <h1>Comercios</h1>
          <p>Los comercios adheridos a Wayki Promo: sus datos, su estado y su equipo.</p>
        </div>
        <button type="button" className="btn primary" onClick={() => setAlta(true)}>Dar de alta un comercio</button>
      </div>

      <div className={s.filtros} role="search">
        <label className="field">Buscar
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre, dirección, localidad o correo" />
        </label>
        <label className="field">Estado
          <select value={estado} onChange={(e) => { setEstado(e.target.value); setPagina(1); }}>
            <option value="">Todos</option><option value="AUTORIZADO">Activos</option><option value="SUSPENDIDO">Suspendidos</option>
          </select>
        </label>
        <label className="field">Categoría
          <select value={categoria} onChange={(e) => { setCategoria(e.target.value); setPagina(1); }}>
            <option value="">Todas</option>
            {cat?.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      <p className={s.contador} aria-live="polite">{cargando ? 'Cargando…' : `${numero(total)} ${total === 1 ? 'comercio' : 'comercios'}`}</p>

      <div className={s.tablaCaja}>
        <table className={s.tabla}>
          <thead><tr><th>Comercio</th><th>Localidad</th><th className={s.num}>Promociones</th><th className={s.num}>Cupones / canjes</th><th>Estado</th></tr></thead>
          <tbody>
            {dato?.datos.map((c) => (
              <tr key={c.id}>
                <td><div className={s.nombre}><Link href={`/comercios/?id=${c.id}`}>{c.nombre}</Link><small>{c.categoria.nombre}</small></div></td>
                <td>{c.localidad.nombre}</td>
                <td className={s.num}>{numero(c.numeros.promociones_publicadas)}</td>
                <td className={s.num}>{numero(c.numeros.cupones_emitidos)} / {numero(c.numeros.cupones_canjeados)}</td>
                <td><EstadoComercioBadge estado={c.estado} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {dato && !dato.datos.length && <p className={s.vacio}>No encontramos comercios con esos filtros.</p>}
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

      <Dialogo abierto={alta} onCerrar={() => setAlta(false)} titulo="Dar de alta un comercio">
        <FormComercio cat={cat} onListo={(c) => router.push(`/comercios/?id=${c.id}`)} onCancelar={() => setAlta(false)} />
      </Dialogo>
    </main>
  );
}

// ------------------------------------------------------------------ ficha
function Ficha({ id, propio = false }: { id: number; propio?: boolean }) {
  const cat = useCatalogos();
  const { dato: c, error, recargar } = useCarga(() => api<ComercioApi>('comercios', 'GET', `/panel/comercios/${id}`, { token: getToken() }), [id]);
  const equipo = useCarga(() => apiLista<UsuarioApi>('usuarios', `/panel/usuarios?comercio_id=${id}&limite=100`, getToken()), [id]);
  const [dialogo, setDialogo] = useState<'editar' | 'estado' | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  async function logo(archivo: File | null) {
    setLogoError(null);
    try {
      if (archivo) {
        const fd = new FormData();
        fd.append('imagen', archivo);
        await api('comercios', 'POST', `/panel/comercios/${id}/logo`, { cuerpo: fd, token: getToken() });
      } else {
        await api('comercios', 'DELETE', `/panel/comercios/${id}/logo`, { token: getToken() });
      }
      recargar();
    } catch (e) {
      setLogoError(mensajeDe(e));
    }
  }

  if (error) return <main id="contenido" className={`${s.main} content-width`}>{!propio && <Link href="/comercios/" className={s.volver}>← Comercios</Link>}<p className="form-error" role="alert">{error}</p></main>;
  if (!c) return <main id="contenido" className={`${s.main} content-width`}><p className={s.contador}>Cargando…</p></main>;
  const suspendido = c.estado === 'SUSPENDIDO';

  return (
    <main id="contenido" className={`${s.main} ${s.ficha} content-width`}>
      {!propio && <Link href="/comercios/" className={s.volver}>← Comercios</Link>}
      <div className={s.fichaCabecera}>
        <div className={s.logo}>{c.logo_url ? <img src={c.logo_url} alt={`Logo de ${c.nombre}`} width={72} height={72} /> : c.nombre[0]}</div>
        <div>
          <h1>{c.nombre}</h1>
          <span><EstadoComercioBadge estado={c.estado} /> <span className="muted">{c.categoria.nombre} · {c.localidad.nombre}</span></span>
        </div>
        <div className={s.acciones}>
          <button type="button" className="btn secondary" onClick={() => setDialogo('editar')}>Editar datos</button>
          {!propio && (
            <button type="button" className={`btn ${suspendido ? 'primary' : 'secondary'}`} onClick={() => setDialogo('estado')}>
              {suspendido ? 'Reactivar' : 'Suspender'}
            </button>
          )}
        </div>
      </div>
      {!propio && suspendido && c.motivo_estado && <p className={s.motivo}><strong>Suspendido:</strong> {c.motivo_estado}. Sus promociones no se ven en el catálogo y no se pueden canjear cupones.</p>}

      <ul className={s.cifras}>
        <li><small>Promociones publicadas</small><strong>{numero(c.numeros.promociones_publicadas)}</strong></li>
        <li><small>Cupones guardados</small><strong>{numero(c.numeros.cupones_emitidos)}</strong></li>
        <li><small>Canjes</small><strong>{numero(c.numeros.cupones_canjeados)}</strong></li>
        <li><small>Usuarios activos</small><strong>{numero(c.numeros.usuarios_activos)}</strong></li>
      </ul>

      <section className="panel" aria-labelledby="datos-titulo">
        <h2 id="datos-titulo" className={s.titulito}>Datos del comercio</h2>
        <dl className={s.datos}>
          <div><dt>CUIT</dt><dd>{c.cuit ?? 'Sin cargar'}</dd></div>
          <div><dt>Dirección</dt><dd>{c.direccion}</dd></div>
          <div><dt>Localidad</dt><dd>{c.localidad.nombre}{c.circuito && ` (${c.circuito.nombre})`}</dd></div>
          <div><dt>Correo</dt><dd>{c.email_contacto ?? 'Sin cargar'}</dd></div>
          <div><dt>Teléfono</dt><dd>{c.telefono_contacto ?? 'Sin cargar'}</dd></div>
          <div><dt>Alta</dt><dd>{fecha(c.creado_el)}</dd></div>
          {c.autorizado_el && <div><dt>Activo desde</dt><dd>{fecha(c.autorizado_el)}</dd></div>}
        </dl>
        <div className={s.acciones} style={{ marginTop: 16 }}>
          <EntradaImagen tipo="logo" etiqueta={c.logo_url ? 'Cambiar logo' : 'Subir logo'} onElegir={(f) => { if (f) logo(f); }} />
          {c.logo_url && <button type="button" className="btn ghost" onClick={() => logo(null)}>Sacar logo</button>}
        </div>
        {logoError && <p className={s.errorCampo} role="alert">{logoError}</p>}
      </section>

      <section className="panel" aria-labelledby="equipo-titulo">
        <div className={s.seccionCabecera}>
          <h2 id="equipo-titulo" className={s.titulito}>Equipo del comercio</h2>
          <Link href={propio ? '/usuarios/?nuevo' : `/usuarios/?nuevo&comercio_id=${c.id}`} className="btn secondary">Agregar persona</Link>
        </div>
        {equipo.dato?.datos.length ? (
          <div className={s.tablaCaja}>
            <table className={s.tabla}>
              <thead><tr><th>Persona</th><th>Rol</th><th>Estado</th><th>Último ingreso</th></tr></thead>
              <tbody>{equipo.dato.datos.map((u) => (
                <tr key={u.id}>
                  <td><div className={s.nombre}><strong>{u.nombre}</strong><small>{u.usuario}</small></div></td>
                  <td>{ROLES[u.rol].nombre}</td>
                  <td><span className={`${s.estado} ${u.estado === 'ACTIVO' ? s.bien : s.mal}`}>{u.estado === 'ACTIVO' ? 'Activo' : u.estado === 'BLOQUEADO' ? 'Bloqueado' : 'De baja'}</span></td>
                  <td>{u.ultimo_acceso ? fechaHora(u.ultimo_acceso) : 'Nunca'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="muted">{equipo.cargando ? 'Cargando…' : propio ? 'Todavía no cargaste empleados.' : 'Este comercio todavía no tiene usuarios. Creale el acceso al encargado.'}</p>}
      </section>

      <Dialogo abierto={dialogo === 'editar'} onCerrar={() => setDialogo(null)} titulo={propio ? 'Editar los datos de contacto' : `Editar ${c.nombre}`}>
        <FormComercio cat={cat} actual={c} propio={propio} onListo={() => { setDialogo(null); recargar(); }} onCancelar={() => setDialogo(null)} />
      </Dialogo>
      <Dialogo abierto={dialogo === 'estado'} onCerrar={() => setDialogo(null)} titulo={suspendido ? `¿Reactivar ${c.nombre}?` : `Suspender ${c.nombre}`}>
        <FormEstado comercio={c} onListo={() => { setDialogo(null); recargar(); }} onCancelar={() => setDialogo(null)} />
      </Dialogo>
    </main>
  );
}

// ------------------------------------------------------------------ formularios
function FormComercio({ cat, actual, propio = false, onListo, onCancelar }: {
  cat: { categorias: Opcion[]; localidades: Localidad[] } | null;
  actual?: ComercioApi;
  propio?: boolean; // encargado: solo dirección, correo y teléfono
  onListo: (c: ComercioApi) => void;
  onCancelar: () => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const cuerpo: Record<string, unknown> = Object.fromEntries(f); // solo los campos que muestra el formulario
    for (const k of ['categoria_id', 'localidad_id']) if (k in cuerpo) cuerpo[k] = Number(cuerpo[k]);
    setEnviando(true); setError(null); setCampos({});
    try {
      const c = actual
        ? await api<ComercioApi>('comercios', 'PUT', `/panel/comercios/${actual.id}`, { cuerpo, token: getToken() })
        : await api<ComercioApi>('comercios', 'POST', '/panel/comercios', { cuerpo, token: getToken() });
      onListo(c);
    } catch (err) {
      setError(mensajeDe(err));
      if (err instanceof ErrorApi && err.detalles) setCampos(err.detalles as Record<string, string>);
    } finally {
      setEnviando(false);
    }
  }

  const err = (k: string) => campos[k] && <span className={s.errorCampo}>{campos[k]}</span>;
  if (!cat && !propio) return <p className={s.contador}>Cargando…</p>; // los <select> necesitan sus opciones para el valor inicial
  return (
    <form className={s.form} onSubmit={enviar} noValidate>
      {!actual && !propio && <p className="small-note">Completá estos datos. El logo y el equipo los podés sumar después, desde la ficha del comercio.</p>}
      {!propio && (
        <>
          <label className="field">Nombre del comercio
            <input name="nombre" defaultValue={actual?.nombre} required maxLength={180} aria-invalid={!!campos.nombre} />{err('nombre')}
          </label>
          {!actual && (
            <label className="field">CUIT <small>11 dígitos, sin guiones ni espacios</small>
              <input name="cuit" inputMode="numeric" required maxLength={13} placeholder="30712345678" aria-invalid={!!campos.cuit} />{err('cuit')}
            </label>
          )}
          <div className={s.dosCol}>
            <label className="field">Categoría
              <select name="categoria_id" defaultValue={actual?.categoria.id ?? ''} required aria-invalid={!!campos.categoria_id}>
                <option value="" disabled>Elegí una</option>
                {cat?.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>{err('categoria_id')}
            </label>
            <label className="field">Localidad
              <select name="localidad_id" defaultValue={actual?.localidad.id ?? ''} required aria-invalid={!!campos.localidad_id}>
                <option value="" disabled>Elegí una</option>
                {[...(cat?.localidades ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
              </select>{err('localidad_id')}
            </label>
          </div>
        </>
      )}
      <label className="field">Dirección
        <input name="direccion" defaultValue={actual?.direccion} required maxLength={255} aria-invalid={!!campos.direccion} />{err('direccion')}
      </label>
      <div className={s.dosCol}>
        <label className="field">Correo de contacto <small>Opcional</small>
          <input name="email_contacto" type="email" defaultValue={actual?.email_contacto ?? ''} maxLength={160} aria-invalid={!!campos.email_contacto} />{err('email_contacto')}
        </label>
        <label className="field">Teléfono <small>Opcional</small>
          <input name="telefono_contacto" type="tel" defaultValue={actual?.telefono_contacto ?? ''} maxLength={40} />
        </label>
      </div>
      {propio && <p className="small-note">El nombre, la categoría y la localidad los cambia el Ente Tucumán Turismo. Si hay que corregir algo, avisales.</p>}
      {!actual && <p className="small-note">Queda activo al darlo de alta. Después, desde Usuarios, creale el acceso al encargado.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className={s.botones}>
        <button type="button" className="btn ghost" onClick={onCancelar}>Cancelar</button>
        <button className="btn primary" disabled={enviando}>{enviando ? 'Guardando…' : actual ? 'Guardar cambios' : 'Dar de alta'}</button>
      </div>
    </form>
  );
}

function FormEstado({ comercio, onListo, onCancelar }: { comercio: ComercioApi; onListo: () => void; onCancelar: () => void }) {
  const suspender = comercio.estado !== 'SUSPENDIDO';
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true); setError(null);
    try {
      await api('comercios', 'PATCH', `/panel/comercios/${comercio.id}/estado`, {
        cuerpo: { estado: suspender ? 'SUSPENDIDO' : 'AUTORIZADO', motivo: motivo.trim() || null }, token: getToken(),
      });
      onListo();
    } catch (err) {
      setError(mensajeDe(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className={s.form} onSubmit={enviar}>
      <p>{suspender
        ? 'Sus promociones salen del catálogo y no se pueden canjear cupones. Su personal puede seguir entrando al panel y ve el aviso.'
        : 'Sus promociones publicadas vuelven al catálogo y se pueden canjear cupones otra vez.'}</p>
      {suspender && (
        <label className="field">Motivo (lo ve el comercio)
          <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} required minLength={5} maxLength={255} placeholder="Ej.: Falta renovar la habilitación municipal" />
        </label>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className={s.botones}>
        <button type="button" className="btn ghost" onClick={onCancelar}>Cancelar</button>
        <button className={`btn ${suspender ? s.peligro : 'primary'}`} disabled={enviando || (suspender && motivo.trim().length < 5)}>
          {enviando ? 'Guardando…' : suspender ? 'Suspender comercio' : 'Reactivar comercio'}
        </button>
      </div>
    </form>
  );
}
