import type { Metadata } from 'next';
import { getSiteInfo, seoFor } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { Icon } from '@/components/ui';
import { ContactForm } from './form';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await seoFor('/contact');
  return { title: seo?.title || 'Contact', description: seo?.description || 'Contact the team by email, phone or the form on this page.', alternates: { canonical: `${SITE_URL}/contact` } };
}

export default async function ContactPage() {
  const info = await getSiteInfo();
  return (
    <section className="section" style={{ paddingTop: 48 }}>
      <div className="container split" style={{ alignItems: 'flex-start' }}>
        <div>
          <h1>Contact us</h1>
          <p className="lede">Whether you are a client with a question about a developer, a company that wants to list its bench, or you need help with your account, we are happy to hear from you.</p>
          <dl className="kv" style={{ marginTop: 24 }}>
            <dt><Icon name="mail" size={16} /> Email</dt><dd><a href={`mailto:${info.site.contactEmail}`}>{info.site.contactEmail}</a></dd>
            <dt><Icon name="phone" size={16} /> Phone</dt><dd><a href={`tel:${info.site.contactPhone.replace(/\s/g, '')}`}>{info.site.contactPhone}</a></dd>
            {info.site.address && <><dt><Icon name="pin" size={16} /> Address</dt><dd>{info.site.address}</dd></>}
          </dl>
        </div>
        <div className="card"><ContactForm /></div>
      </div>
    </section>
  );
}
