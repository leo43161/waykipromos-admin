'use client';

// Inicio del panel (GET /panel/resumen). El empleado ve sus canjes de hoy; el encargado, los números de su comercio;
// el Ente, los de todo el programa, en el período elegido.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Barras from '@/components/Barras';
import GraficoDiario from '@/components/GraficoDiario';
import Ico, { type IcoName } from '@/components/Ico';
import { useSesion } from '@/components/Marco';
import { api, ErrorApi, type ResumenApi, type Rol } from '@/lib/api';
import { asset } from '@/lib/asset';
import { diaTucuman, fechaHora, hora, numero, porcentaje } from '@/lib/formato';
import { CANJEAN, ROLES } from '@/lib/roles';
import { getToken } from '@/lib/sesion';
import s from './Panel.module.css';

const PERIODOS = [7, 30, 90];
type Resumen = Exclude<ResumenApi, { rol: 'empleado' }>;

// Accesos rápidos del inicio: lo que más se usa, con botones grandes para quien no está acostumbrado a la compu.
// Los "fuerte" son las acciones de cargar (crean algo); los otros llevan a buscar/administrar lo que ya existe.
type Acceso = { href: string; icono: IcoName; titulo: string; nota: string; fuerte?: boolean };
function accesosDe(rol: Rol): Acceso[] {
  if (rol === 'admin_ente' || rol === 'superadmin') return [
    { href: '/comercios/?nuevo', icono: 'comercios', titulo: 'Cargar un comercio', nota: 'Sumá un comercio adherido', fuerte: true },
    { href: '/promociones/?nueva', icono: 'promociones', titulo: 'Cargar una promoción', nota: 'Un beneficio nuevo con cupones', fuerte: true },
    { href: '/comercios/', icono: 'flecha', titulo: 'Ver comercios', nota: 'Buscar, editar y suspender' },
    { href: '/promociones/', icono: 'flecha', titulo: 'Ver promociones', nota: 'Revisar y pausar beneficios' },
  ];
  if (rol === 'encargado') return [
    { href: '/promociones/?nueva', icono: 'promociones', titulo: 'Cargar una promoción', nota: 'Un beneficio nuevo con cupones', fuerte: true },
    { href: '/promociones/', icono: 'flecha', titulo: 'Mis promociones', nota: 'Revisar y pausar las tuyas' },
    { href: '/usuarios/', icono: 'usuarios', titulo: 'Mi equipo', nota: 'Dar acceso a tus empleados' },
  ];
  return [];
}

function AccesosRapidos({ accesos }: { accesos: Acceso[] }) {
  return (
    <section aria-labelledby="accesos-titulo">
      <h2 id="accesos-titulo" className={s.accesosTitulo}>¿Qué querés hacer?</h2>
      <div className={s.accesos}>
        {accesos.map((a) => (
          <Link key={a.href} href={a.href} className={`${s.acceso} ${a.fuerte ? s.accesoFuerte : ''}`}>
            <span className={s.accesoIcono}><Ico name={a.icono} size={28} /></span>
            <span className={s.accesoTexto}><strong>{a.titulo}</strong><small>{a.nota}</small></span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function Panel() {
  const sesion = useSesion();
  const rol = ROLES[sesion.rol];
  const esEnte = sesion.rol === 'admin_ente' || sesion.rol === 'superadmin';
  const accesos = accesosDe(sesion.rol);
  const [dias, setDias] = useState(30);
  const [datos, setDatos] = useState<ResumenApi | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    const q = sesion.rol === 'empleado' ? '' : `?desde=${diaTucuman(dias - 1)}&hasta=${diaTucuman()}`;
    api<ResumenApi>('sesion', 'GET', `/panel/resumen${q}`, { token: getToken() })
      .then((r) => { if (vigente) { setDatos(r); setError(null); } })
      .catch((e) => { if (vigente) setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar el resumen.'); });
    return () => { vigente = false; };
  }, [dias, sesion.rol]);

  return (
    <main id="contenido" className={`${s.main} content-width`}>
      <section className={s.saludo}>
        <div>
          <p className={s.rol}>{esEnte ? 'Ente Tucumán Turismo' : `${rol.nombre}${sesion.prestador ? ` en ${sesion.prestador}` : ''}`}</p>
          <h1>Hola, {sesion.nombre.split(' ')[0]}</h1>
          <p className="muted">{esEnte ? 'Una mirada a los beneficios, los comercios y quienes nos visitan.' : rol.quien}</p>
        </div>
        <img src={asset('/wayki-promo/mascota/wayki-busto.png')} alt="" width={546} height={456} className={s.wayki} />
      </section>

      {CANJEAN.includes(sesion.rol) && (!sesion.comercioEstado || sesion.comercioEstado === 'AUTORIZADO') && <Link href="/canjear/" className={`btn accent ${s.canjear}`}>Canjear un cupón</Link>}

      {accesos.length > 0 && <AccesosRapidos accesos={accesos} />}

      {error && <p className="form-error" role="alert">{error}</p>}
      {datos?.rol === 'empleado' && <CanjesDeHoy datos={datos} />}
      {datos && datos.rol !== 'empleado' && <Resumen datos={datos} dias={dias} setDias={setDias} esEnte={esEnte} />}
    </main>
  );
}

function CanjesDeHoy({ datos }: { datos: Extract<ResumenApi, { rol: 'empleado' }> }) {
  return (
    <section className="panel" aria-labelledby="hoy-titulo">
      <h2 id="hoy-titulo" className={s.subtitulo}>Tus canjes de hoy: {numero(datos.canjes_hoy)}</h2>
      {datos.ultimos_canjes.length ? (
        <ul className={s.filas}>
          {datos.ultimos_canjes.map((c) => (
            <li key={c.id}>
              <span><strong>{c.promocion.titulo}</strong><small>{c.turista.nombre} · {c.codigo}</small></span>
              <span className={s.cifra}>{hora(c.canjeado_el)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="muted">Todavía no canjeaste cupones hoy.</p>}
      <Link href="/canjes/" className={`${s.verTodo} ${s.alPie}`}>Ver todos mis canjes</Link>
    </section>
  );
}

function Resumen({ datos, dias, setDias, esEnte }: { datos: Resumen; dias: number; setDias: (n: number) => void; esEnte: boolean }) {
  const t = datos.totales;
  return (
    <>
      <div className={s.cabecera}>
        <h2 className={s.subtitulo}>{esEnte ? 'El programa en números' : 'Tu comercio en números'}</h2>
        <div className={s.periodos} role="group" aria-label="Período">
          {PERIODOS.map((n) => (
            <button key={n} type="button" aria-pressed={dias === n} onClick={() => setDias(n)}>{n} días</button>
          ))}
        </div>
      </div>

      <ul className={s.cifras}>
        <li><small>Visitantes con cupón</small><strong>{numero(t.visitantes)}</strong></li>
        <li><small>Cupones guardados</small><strong>{numero(t.emitidos)}</strong></li>
        <li><small>Canjes</small><strong>{numero(t.canjeados)}</strong><span>{porcentaje(t.tasa_canje)} de los cupones</span></li>
        <li><small>Promociones activas</small><strong>{numero(t.promociones_activas)}</strong></li>
        {esEnte && <li><small>Comercios activos</small><strong>{numero(t.comercios_activos)}</strong></li>}
      </ul>

      <section className="panel" aria-labelledby="dia-titulo">
        <h3 id="dia-titulo" className={s.titulito}>Del cupón a la visita, día por día</h3>
        <GraficoDiario desde={datos.periodo.desde} hasta={datos.periodo.hasta} serie={datos.serie} />
      </section>

      <div className={s.dos}>
        <section className="panel" aria-labelledby="cat-titulo">
          <h3 id="cat-titulo" className={s.titulito}>Cupones guardados por categoría</h3>
          <Barras items={datos.categorias} total={t.emitidos} vacio="Sin cupones en este período." />
        </section>

        <section className="panel" aria-labelledby="top-titulo">
          <h3 id="top-titulo" className={s.titulito}>Las promociones más elegidas</h3>
          {datos.promociones_top.length ? (
            <table className={s.tabla}>
              <thead><tr><th>Promoción</th><th>Cupones</th><th>Canjes</th></tr></thead>
              <tbody>{datos.promociones_top.map((p) => (
                <tr key={p.id ?? p.etiqueta}><td>{p.etiqueta}</td><td>{numero(p.cantidad)}</td><td>{numero(p.canjeados ?? 0)}</td></tr>
              ))}</tbody>
            </table>
          ) : <p className="muted">Sin cupones en este período.</p>}
        </section>
      </div>

      <section className="panel" aria-labelledby="act-titulo">
        <div className={s.seccionCabecera}>
          <h3 id="act-titulo" className={s.titulito}>Últimos movimientos</h3>
          <Link href="/actividad/" className={s.verTodo}>Ver toda la actividad</Link>
        </div>
        {datos.actividad.length ? (
          <ul className={s.filas}>
            {datos.actividad.map((a) => (
              <li key={a.id}>
                <span><strong>{a.descripcion}</strong>{a.comercio && <small>{a.comercio.nombre}</small>}</span>
                <span className={s.cifra}>{fechaHora(a.ocurrido_el)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="muted">Todavía no hay movimientos.</p>}
      </section>
    </>
  );
}
