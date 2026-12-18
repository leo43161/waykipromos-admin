// Íconos del panel: SVG inline, sin dependencias. Trazo de 1.8 y heredan el color (currentColor).
// Se usan en el menú (Marco) y en los accesos rápidos del inicio (Panel). Decorativos: aria-hidden.

export type IcoName =
  | 'inicio' | 'canjear' | 'canjes' | 'comercios' | 'promociones'
  | 'visitantes' | 'reportes' | 'usuarios' | 'actividad' | 'cuenta'
  | 'mas' | 'flecha';

const TRAZOS: Record<IcoName, React.ReactNode> = {
  inicio: <path d="M3.5 11 12 3.5l8.5 7.5M5.5 9.5V20h13V9.5M10 20v-5h4v5" />,
  canjear: <><rect x="3.5" y="3.5" width="6" height="6" rx="1" /><rect x="14.5" y="3.5" width="6" height="6" rx="1" /><rect x="3.5" y="14.5" width="6" height="6" rx="1" /><path d="M14.5 14.5h3v3M20.5 17.5v3M14.5 20.5h3" /></>,
  canjes: <><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a1.5 1.5 0 0 0 0 3V16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3.5a1.5 1.5 0 0 0 0-3V8z" /><path d="M14.5 6v12" strokeDasharray="2 2.5" /></>,
  comercios: <><path d="M4 10v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9" /><path d="M3 10 4.6 4.5h14.8L21 10" /><path d="M3 10a2.4 2.4 0 0 0 4.5 0 2.4 2.4 0 0 0 4.5 0 2.4 2.4 0 0 0 4.5 0 2.4 2.4 0 0 0 4.5 0" /><path d="M9.5 20v-5h5v5" /></>,
  promociones: <><path d="M3.5 11 11 3.5h7.5V11L11 18.5 3.5 11z" /><circle cx="14.5" cy="7.5" r="1.4" /></>,
  visitantes: <><circle cx="9" cy="8" r="3" /><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0" /><path d="M15.5 5.3a3 3 0 0 1 0 5.6M16.5 19.5a5.5 5.5 0 0 0-2.8-4.8" /></>,
  reportes: <><path d="M4 20h16" /><path d="M6 20v-7M12 20V5M18 20v-9" /></>,
  usuarios: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2.1" /><path d="M5.3 16.2c.6-1.6 2-2.4 3.2-2.4s2.6.8 3.2 2.4" /><path d="M14.5 10h3.5M14.5 13h3.5" /></>,
  actividad: <path d="M3 12h3.5l2-6 4 13 2.5-7H21" />,
  cuenta: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="9.5" r="3" /><path d="M6.5 18.5a6 6 0 0 1 11 0" /></>,
  mas: <path d="M12 5v14M5 12h14" />,
  flecha: <path d="M5 12h13M12 6l6 6-6 6" />,
};

export default function Ico({ name, size = 24, className }: { name: IcoName; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TRAZOS[name]}
    </svg>
  );
}
