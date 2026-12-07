import type { Metadata } from 'next';
import { CollectionPage } from '@/components/CollectionPage';

export const revalidate = 60;
export const metadata: Metadata = { title: 'Alle stukken' };

export default function Page() {
  return <CollectionPage slug="all" />;
}
