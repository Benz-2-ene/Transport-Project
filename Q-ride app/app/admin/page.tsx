import type { Metadata } from 'next';
import { AppShell } from '../../components/app-shell';
import { AdminApp } from '../../components/admin/admin-app';
import { LAGOS_PRICING } from '../../lib/domain/pricing';
import { getConfig } from '../../lib/server/config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Admin' };

/** Server component: configuration is read on the server and passed down as display data only. */
export default async function AdminPage() {
  const commission = await getConfig('commission');
  const pricing = {
    cityCode: LAGOS_PRICING.cityCode,
    surgeCap: LAGOS_PRICING.surgeCap,
    pricingVersion: LAGOS_PRICING.pricingVersion,
    negotiation: { minRatio: LAGOS_PRICING.negotiation.minRatio, maxRatio: LAGOS_PRICING.negotiation.maxRatio },
    categories: Object.values(LAGOS_PRICING.categories),
  };
  return <AppShell><AdminApp pricing={pricing} commissionRate={commission.rate} /></AppShell>;
}
