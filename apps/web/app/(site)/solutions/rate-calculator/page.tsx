import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui';
import { RateCalculator } from './calculator';

export const metadata: Metadata = buildMetadata({
  path: '/solutions/rate-calculator',
  title: 'Developer rate calculator: monthly contract cost',
  description: 'Work out the monthly and total cost of hiring contract developers for your project, including tax. Set the monthly rate, number of developers and months.',
});

export default function RateCalculatorPage() {
  return (
    <div className="container" style={{ padding: '32px 20px 60px', maxWidth: 860 }}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Hire developers', href: '/search' }, { label: 'Rate calculator' }]} />
      <h1>Developer rate calculator</h1>
      <p className="lede">Enter the monthly rate you were quoted to see the cost of a project. Rates are agreed with the company in the chat, so use this to plan a budget.</p>
      <RateCalculator />
    </div>
  );
}
