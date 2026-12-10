'use client';

// Input de imagen reutilizable para TODO el panel. Toma el archivo, lo recorta/reescala/comprime según el tipo
// (lib/imagen.ts) y entrega el File ya listo por onElegir. Muestra "Procesando…", una vista previa y los errores.

import { useState } from 'react';
import { ImagenError, PRESETS, procesarImagen, type TipoImagen } from '@/lib/imagen';
import s from './Gestion.module.css';

export default function EntradaImagen({ tipo, etiqueta, ayuda, actualUrl, onElegir }: {
  tipo: TipoImagen;
  etiqueta: string;
  ayuda?: string;
  actualUrl?: string | null; // url de la imagen ya guardada (para mostrarla antes de elegir una nueva)
  onElegir: (f: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = PRESETS[tipo];
  const muestra = preview ?? actualUrl ?? null;

  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = ''; // permite volver a elegir el mismo archivo
    setError(null);
    if (!file) return;
    setProcesando(true);
    try {
      const listo = await procesarImagen(file, tipo);
      setPreview((url) => { if (url) URL.revokeObjectURL(url); return URL.createObjectURL(listo); });
      onElegir(listo);
    } catch (err) {
      onElegir(null);
      setError(err instanceof ImagenError ? err.message : 'No pudimos procesar la imagen.');
    } finally {
      setProcesando(false);
    }
  }

  return (
    <div className={s.imagen}>
      <span className={s.imagenEtiqueta}>{etiqueta}{ayuda && <small>{ayuda}</small>}</span>
      <div className={s.imagenFila}>
        {muestra && <img className={tipo === 'logo' ? s.imagenMiniCuad : s.imagenMini} src={muestra} alt="" width={tipo === 'logo' ? 72 : 108} height={72} />}
        <label className="btn secondary">
          {procesando ? 'Procesando…' : muestra ? 'Cambiar imagen' : 'Elegir imagen'}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={elegir} disabled={procesando} />
        </label>
      </div>
      {error && <p className={s.errorCampo} role="alert">{error}</p>}
    </div>
  );
}
