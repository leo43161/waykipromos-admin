import type { Metadata } from 'next';
import Canjes from '@/components/Canjes';

export const metadata: Metadata = { title: 'Canjes' };

export default function CanjesPage() {
  return <Canjes />;
}
