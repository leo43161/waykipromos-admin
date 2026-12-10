// Procesa imágenes en el navegador ANTES de subirlas: recorta al aspecto de cada tipo, reescala al tamaño
// definido y comprime. Sin dependencias (Canvas nativo). El backend igual valida tipo y tamaño por seguridad.
// Se usa desde components/EntradaImagen.tsx, que es el input de imagen de todo el panel.

export type TipoImagen = 'promocion' | 'logo';

type Preset = {
  ancho: number;
  alto: number;
  modo: 'cover' | 'contain'; // cover: recorta para llenar; contain: entra entera, con fondo si sobra
  tipo: 'image/jpeg' | 'image/png' | 'image/webp';
  calidad: number; // 0..1 (jpeg/webp)
  fondo: string | null; // relleno en modo contain; null = transparente
};

/** Tamaños predefinidos por tipo de imagen. Agregar un tipo nuevo acá lo habilita en todos los inputs. */
export const PRESETS: Record<TipoImagen, Preset> = {
  promocion: { ancho: 1200, alto: 800, modo: 'cover', tipo: 'image/jpeg', calidad: 0.82, fondo: '#ffffff' },
  logo: { ancho: 512, alto: 512, modo: 'contain', tipo: 'image/png', calidad: 0.92, fondo: null },
};

const FORMATOS = ['image/jpeg', 'image/png', 'image/webp'];

export class ImagenError extends Error {}

/** Posición y tamaño donde dibujar la imagen dentro del lienzo destino (centrada). Función pura: se testea sola. */
export function encuadre(iw: number, ih: number, ancho: number, alto: number, modo: 'cover' | 'contain') {
  const escala = modo === 'cover' ? Math.max(ancho / iw, alto / ih) : Math.min(ancho / iw, alto / ih);
  const w = iw * escala;
  const h = ih * escala;
  return { x: (ancho - w) / 2, y: (alto - h) / 2, w, h };
}

/** Conserva el nombre base pero con la extensión del formato de salida. */
export function renombrar(nombre: string, tipo: Preset['tipo']) {
  const ext = tipo === 'image/png' ? 'png' : tipo === 'image/webp' ? 'webp' : 'jpg';
  const base = nombre.replace(/\.[^.]+$/, '').trim() || 'imagen';
  return `${base}.${ext}`;
}

async function leer(file: File): Promise<ImageBitmap> {
  try {
    // imageOrientation respeta la rotación EXIF de las fotos de celular.
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    try {
      return await createImageBitmap(file);
    } catch {
      throw new ImagenError('No pudimos leer esa imagen. Usá JPG, PNG o WebP (el HEIC del iPhone no sirve acá).');
    }
  }
}

/** Recorta al aspecto del tipo, reescala al preset y comprime. Devuelve un File listo para subir. */
export async function procesarImagen(file: File, tipo: TipoImagen): Promise<File> {
  if (!FORMATOS.includes(file.type)) throw new ImagenError('La imagen tiene que ser JPG, PNG o WebP.');
  const p = PRESETS[tipo];
  const img = await leer(file);
  try {
    const lienzo = document.createElement('canvas');
    lienzo.width = p.ancho;
    lienzo.height = p.alto;
    const ctx = lienzo.getContext('2d');
    if (!ctx) throw new ImagenError('Tu navegador no pudo procesar la imagen.');
    if (p.fondo) { ctx.fillStyle = p.fondo; ctx.fillRect(0, 0, p.ancho, p.alto); }
    const r = encuadre(img.width, img.height, p.ancho, p.alto, p.modo);
    ctx.drawImage(img, r.x, r.y, r.w, r.h);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, p.tipo, p.calidad));
    if (!blob) throw new ImagenError('No pudimos procesar la imagen. Probá con otra.');
    return new File([blob], renombrar(file.name, p.tipo), { type: p.tipo });
  } finally {
    img.close();
  }
}
