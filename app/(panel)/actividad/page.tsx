import type { Metadata } from 'next';
import Actividad from '@/components/Actividad';

export const metadata: Metadata = { title: 'Actividad' };

export default function ActividadPage() {
  return <Actividad />;
}
