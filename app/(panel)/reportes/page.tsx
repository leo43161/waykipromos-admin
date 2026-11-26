import type { Metadata } from 'next';
import Reportes from '@/components/Reportes';

export const metadata: Metadata = { title: 'Reportes' };

export default function ReportesPage() {
  return <Reportes />;
}
