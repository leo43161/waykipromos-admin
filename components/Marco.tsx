'use client';

// Marco de todas las pantallas del panel: sesión, barra de arriba y menú según el rol.
// Sin sesión vuelve al login; una sección que el rol no tiene vuelve al inicio. Es comodidad de UI:
// la protección real es que la API rechace cada pedido sin sesión o sin permiso.

import { createContext, use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Brand from '@/components/Brand';
import Ico from '@/components/Ico';
import { ROLES, SECCIONES } from '@/lib/roles';
import { getSesion, irAlLogin, salir, validarSesion, type SesionStaff } from '@/lib/sesion';
import s from './Marco.module.css';

const SesionCtx = createContext<SesionStaff | null>(null);
/** La sesión del usuario del panel (dentro del Marco siempre existe). */
export const useSesion = () => use(SesionCtx)!;

const sinBarra = (r: string) => r.replace(/\/+$/, '');

const NO_AUTORIZADO: Record<string, string> = { SUSPENDIDO: 'está suspendido', PENDIENTE: 'todavía no está autorizado', RECHAZADO: 'no fue autorizado' };

/** Comercio suspendido (o sin autorizar): se avisa en todas las pantallas, con el motivo que cargó el Ente. */
function AvisoComercio({ sesion }: { sesion: SesionStaff }) {
  return (
    <div className={s.aviso}>
      <p>
        <strong>{sesion.prestador ?? 'Tu comercio'} {NO_AUTORIZADO[sesion.comercioEstado!] ?? 'no está autorizado'}.</strong>
        {sesion.comercioMotivo && <> Motivo: {sesion.comercioMotivo}.</>}
      </p>
      <p>Mientras tanto no se pueden canjear cupones y sus promociones no aparecen en la app. Para resolverlo, comunicate con el Ente Tucumán Turismo.</p>
    </div>
  );
}

export default function Marco({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const ruta = sinBarra(usePathname());
  const [sesion, setSesion] = useState<SesionStaff | null>(null);

  useEffect(() => {
    const guardada = getSesion();
    if (!guardada) return irAlLogin(router);
    setSesion(guardada);
    // GET /panel/sesion: si lo bloquearon o le cambiaron el rol, se ve al abrir.
    validarSesion().then((confirmada) => (confirmada ? setSesion(confirmada) : irAlLogin(router)));
  }, [router]);

  const seccion = SECCIONES.find((x) => sinBarra(x.ruta) === ruta);
  const permitida = !!sesion && (!seccion || seccion.roles.includes(sesion.rol));
  useEffect(() => {
    if (sesion && !permitida) router.replace('/panel/');
  }, [sesion, permitida, router]);

  // Celular: el menú es una franja que se desliza; que se vea la sección actual, no siempre "Inicio".
  const menuRef = useRef<HTMLElement>(null);
  useEffect(() => {
    menuRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [ruta, sesion]);

  if (!sesion || !permitida) return null;
  const menu = SECCIONES.filter((x) => x.roles.includes(sesion.rol));

  return (
    <SesionCtx value={sesion}>
      <header className={s.barra}>
        <Brand label="Panel" />
        <div className={s.quien}>
          <span><strong>{sesion.nombre}</strong><small>{ROLES[sesion.rol].nombre}{sesion.prestador && ` · ${sesion.prestador}`}</small></span>
          <button type="button" className="btn ghost" onClick={() => { salir(); router.replace('/'); }}>Salir</button>
        </div>
      </header>
      {sesion.comercioEstado && sesion.comercioEstado !== 'AUTORIZADO' && <AvisoComercio sesion={sesion} />}
      <div className={s.cuerpo}>
        {menu.length > 1 && (
          <nav ref={menuRef} className={s.menu} aria-label="Secciones del panel">
            {menu.map((x) => (
              <Link key={x.ruta} href={x.ruta} aria-current={x === seccion ? 'page' : undefined}>
                <Ico name={x.icono} size={20} className={s.icono} />
                {x.nombrePara?.[sesion.rol] ?? x.nombre}
              </Link>
            ))}
          </nav>
        )}
        <div className={s.contenido}>{children}</div>
      </div>
    </SesionCtx>
  );
}
