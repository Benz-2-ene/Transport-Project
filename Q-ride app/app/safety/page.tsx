import type { Metadata } from 'next';
import { AppShell } from '../../components/app-shell';
import { SafetyCentre } from '../../components/safety-centre';

export const metadata: Metadata = { title: 'Safety Centre' };

export default function SafetyPage() {
  return <AppShell><SafetyCentre /></AppShell>;
}
