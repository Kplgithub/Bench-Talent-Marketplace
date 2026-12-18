import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { ClientSettingsForm, PasswordForm } from '@/components/settings-forms';
import { BillingDetailsForm } from '@/components/billing-details-form';
import { InvoiceLink } from '@/app/company/billing/buy';

const ITEM: Record<string, string> = { client_hire: 'Hiring fee', screening: 'Developer screening' };

export default async function ClientSettingsPage() {
  const [me, inv] = await Promise.all([api<any>('/api/client/me'), api<any>('/api/client/invoices')]);
  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p>Your details are never shown to companies.</p></div></div>
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <ClientSettingsForm profile={me.profile} />
        <PasswordForm />
      </div>

      <section className="card" id="invoices" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Invoices</h2>
        {inv.invoices.length === 0 ? <p className="muted">When you pay a hiring fee, its GST invoice shows up here.</p> : (
          <div className="table-wrap"><table className="table invoice-table">
            <thead><tr><th>Number</th><th>Date</th><th>Item</th><th>Amount</th><th></th></tr></thead>
            <tbody>{inv.invoices.map((i: any) => <tr key={i.id}><td className="inv-no">{i.number}</td><td className="inv-date">{formatDate(i.issuedAt)}</td><td className="inv-item">{ITEM[i.purpose] ?? 'Payment'}</td><td className="inv-amt">{formatINR(i.amountPaise)}</td><td className="inv-act"><InvoiceLink id={i.id} scope="client" /></td></tr>)}</tbody>
          </table></div>
        )}
      </section>

      <BillingDetailsForm path="/api/client/billing-details" initial={inv.billingDetails} />
    </>
  );
}
