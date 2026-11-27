import type { Metadata } from 'next';
import { AppShell } from '../../components/app-shell';
import { DriverApp } from '../../components/driver/driver-app';

export const metadata: Metadata = { title: 'Driver' };

export default function DriverPage() {
  return <AppShell><DriverApp /></AppShell>;
}
