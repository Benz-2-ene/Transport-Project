import type { Metadata } from 'next';
import { AppShell } from '../../components/app-shell';
import { CompanyApp } from '../../components/company/company-app';

export const metadata: Metadata = { title: 'Business' };

export default function CompanyPage() {
  return <AppShell><CompanyApp /></AppShell>;
}
