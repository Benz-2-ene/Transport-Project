import type { Metadata } from 'next';
import { AppShell } from '../../components/app-shell';
import { WalletApp } from '../../components/wallet-app';

export const metadata: Metadata = { title: 'Wallet' };

export default function WalletPage() {
  return <AppShell><WalletApp /></AppShell>;
}
