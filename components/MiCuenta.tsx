'use client';

// Mi cuenta (todos los roles): sus datos y cambiar la contraseña (contrato: PUT /panel/password, etapa "sesion").
// Sirve sobre todo para dejar la contraseña temporal que le dio el Ente o su encargado.

import { useState } from 'react';
import { useSesion } from '@/components/Marco';
import { api, ErrorApi } from '@/lib/api';
import { ROLES } from '@/lib/roles';
import { getToken } from '@/lib/sesion';
import { mensajeDe } from '@/lib/useCarga';
import s from './Gestion.module.css';

export default function MiCuenta() {
  const sesion = useSesion();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [listo, setListo] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const actual = String(f.get('actual')), nueva = String(f.get('nueva'));
    setError(null); setCampos({}); setListo(false);
    if (nueva.length < 10) return setCampos({ nueva: 'Tiene que tener al menos 10 caracteres.' });
    if (nueva !== f.get('repetir')) return setCampos({ repetir: 'No coincide con la nueva.' });
    setEnviando(true);
    try {
      await api('sesion', 'PUT', '/panel/password', { cuerpo: { actual, nueva }, token: getToken() });
      form.reset();
      setListo(true);
    } catch (err) {
      setError(mensajeDe(err));
      if (err instanceof ErrorApi && err.detalles) setCampos(err.detalles as Record<string, string>);
    } finally {
      setEnviando(false);
    }
  }

  const err = (k: string) => campos[k] && <span className={s.errorCampo} id={`${k}-error`}>{campos[k]}</span>;
  return (
    <main id="contenido" className={`${s.main} content-width`}>
      <div className={s.cabecera}>
        <div>
          <h1>Mi cuenta</h1>
          <p>Tus datos de acceso al panel.</p>
        </div>
      </div>

      <section className="panel" aria-labelledby="datos-titulo">
        <h2 id="datos-titulo" className={s.titulito}>Tus datos</h2>
        <dl className={s.datos}>
          <div><dt>Nombre</dt><dd>{sesion.nombre}</dd></div>
          <div><dt>Usuario</dt><dd>{sesion.usuario}</dd></div>
          <div><dt>Rol</dt><dd>{ROLES[sesion.rol].nombre}</dd></div>
          {sesion.prestador && <div><dt>Comercio</dt><dd>{sesion.prestador}</dd></div>}
        </dl>
        <p className="small-note" style={{ marginTop: 12 }}>Tu nombre y tu usuario los cambia quien te dio el acceso.</p>
      </section>

      <section className="panel" aria-labelledby="clave-titulo">
        <h2 id="clave-titulo" className={s.titulito}>Cambiar la contraseña</h2>
        <form className={s.form} style={{ maxWidth: 420 }} onSubmit={enviar} noValidate>
          {/* el usuario oculto ayuda al gestor de contraseñas a guardar la nueva para esta cuenta */}
          <input type="text" name="usuario" value={sesion.usuario} autoComplete="username" readOnly hidden />
          <label className="field">Contraseña actual
            <input name="actual" type="password" autoComplete="current-password" required aria-invalid={!!campos.actual} aria-describedby={campos.actual ? 'actual-error' : undefined} />{err('actual')}
          </label>
          <label className="field">Contraseña nueva <small>Mínimo 10 caracteres</small>
            <input name="nueva" type="password" autoComplete="new-password" required minLength={10} aria-invalid={!!campos.nueva} aria-describedby={campos.nueva ? 'nueva-error' : undefined} />{err('nueva')}
          </label>
          <label className="field">Repetí la nueva
            <input name="repetir" type="password" autoComplete="new-password" required aria-invalid={!!campos.repetir} aria-describedby={campos.repetir ? 'repetir-error' : undefined} />{err('repetir')}
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {listo && <p className={s.listo} role="status">Listo: cambiaste tu contraseña. La próxima vez que ingreses, usá la nueva.</p>}
          <div className={s.botones} style={{ justifyContent: 'flex-start' }}>
            <button className="btn primary" disabled={enviando}>{enviando ? 'Guardando…' : 'Cambiar la contraseña'}</button>
          </div>
        </form>
      </section>
    </main>
  );
}
