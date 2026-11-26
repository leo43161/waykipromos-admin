import type { Metadata } from 'next';
import MiCuenta from '@/components/MiCuenta';

export const metadata: Metadata = { title: 'Mi cuenta' };

export default function CuentaPage() {
  return <MiCuenta />;
}
