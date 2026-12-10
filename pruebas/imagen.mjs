// Chequeos de lib/imagen.ts (las partes puras: encuadre y renombrar). Node 22.18+ importa el .ts directo.
// Uso, desde projects/admin:   node pruebas/imagen.mjs      (sale con código 1 si algo falla)

const { encuadre, renombrar } = await import('../lib/imagen.ts');

let fallos = 0;
const ok = (c, m) => { if (!c) { console.error('✗', m); fallos++; } else console.log('✓', m); };
const red = (n) => Math.round(n);

// cover: 1000x1000 en 1200x800 → escala max(1.2, 0.8)=1.2 → 1200x1200, se recorta el alto (y negativo)
let r = encuadre(1000, 1000, 1200, 800, 'cover');
ok(red(r.w) === 1200 && red(r.h) === 1200 && r.x === 0 && r.y === -200, 'cover llena y recorta el alto');

// cover: 1000x500 en 1200x800 → escala max(1.2, 1.6)=1.6 → 1600x800, se recortan los lados (x negativo)
r = encuadre(1000, 500, 1200, 800, 'cover');
ok(red(r.w) === 1600 && red(r.h) === 800 && r.x === -200 && r.y === 0, 'cover recorta los lados');

// contain: 1000x1000 en 512x512 → escala 0.512 → 512x512, sin franjas
r = encuadre(1000, 1000, 512, 512, 'contain');
ok(red(r.w) === 512 && red(r.h) === 512 && r.x === 0 && r.y === 0, 'contain entra justa');

// contain: 1000x500 (2:1) en 512x512 → escala min(0.512, 1.024)=0.512 → 512x256, franjas arriba/abajo
r = encuadre(1000, 500, 512, 512, 'contain');
ok(red(r.w) === 512 && red(r.h) === 256 && r.y === 128, 'contain centra con franjas');

ok(renombrar('foto.HEIC', 'image/jpeg') === 'foto.jpg', 'renombra a jpg');
ok(renombrar('mi logo.png', 'image/png') === 'mi logo.png', 'conserva base y png');
ok(renombrar('sin-extension', 'image/webp') === 'sin-extension.webp', 'agrega extension si no tenia');
ok(renombrar('', 'image/jpeg') === 'imagen.jpg', 'nombre vacio → imagen');

if (fallos) { console.error(`\n${fallos} fallo(s)`); process.exit(1); }
console.log('\nOK: encuadre y renombrar');
