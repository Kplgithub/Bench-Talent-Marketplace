import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { GST_STATES, gstinStateCode, gstStateName, normalizeGstin } from '@benchhire/shared';
import { one } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { getInvoiceSettings, type InvoiceSettings } from '../lib/settings';
import { getSiteSettings } from './content';
import { sendTemplate } from '../lib/email';

/* ------------------------------------------------------------------------ */
/* GST breakup                                                               */
/* ------------------------------------------------------------------------ */

export interface Party { name: string; contact?: string; email?: string; address?: string; gstin?: string; stateCode?: string; state?: string }

export interface GstBreakup {
  gstPercent: number;
  /** 'intra' = same state (CGST + SGST), 'inter' = different state (IGST). */
  supply: 'intra' | 'inter';
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

/** Rate is read back from the amounts actually charged, so a later change of the GST setting never alters an old invoice. */
export function gstBreakup(subtotalPaise: number, taxPaise: number, sellerState: string | null | undefined, buyerState: string | null | undefined): GstBreakup {
  const gstPercent = subtotalPaise > 0 ? Math.round(((taxPaise * 100) / subtotalPaise) * 2) / 2 : 0;
  // GST rule: when the buyer's state is not known, the place of supply is the seller's state.
  const intra = !!sellerState && sellerState === (buyerState || sellerState);
  if (intra) {
    const cgst = Math.floor(taxPaise / 2);
    return { gstPercent, supply: 'intra', cgstPaise: cgst, sgstPaise: taxPaise - cgst, igstPaise: 0 };
  }
  return { gstPercent, supply: 'inter', cgstPaise: 0, sgstPaise: 0, igstPaise: taxPaise };
}

/** Buyer state: from the GSTIN when there is one, else the state the buyer picked. */
export function buyerStateCode(gstin: string | null | undefined, picked: string | null | undefined): string {
  return gstinStateCode(gstin) ?? (picked || '');
}

export async function sellerParty(s?: InvoiceSettings): Promise<Party> {
  const inv = s ?? (await getInvoiceSettings());
  const site = await getSiteSettings();
  const gstin = normalizeGstin(inv.gstin);
  const stateCode = gstinStateCode(gstin) ?? inv.stateCode ?? '';
  return { name: inv.legalName || site.siteName, email: inv.email || site.contactEmail, address: inv.address, gstin, stateCode, state: gstStateName(stateCode) };
}

/** Everything the invoice needs, saved with the invoice when the payment is recorded. */
export async function gstSnapshot(billedTo: Party, subtotalPaise: number, taxPaise: number) {
  const s = await getInvoiceSettings();
  const seller = await sellerParty(s);
  const gstin = normalizeGstin(billedTo.gstin);
  const stateCode = buyerStateCode(gstin, billedTo.stateCode);
  const buyer: Party = { ...billedTo, gstin, stateCode, state: gstStateName(stateCode) };
  return { seller, billedTo: buyer, sacCode: s.sacCode, placeOfSupply: buyer.state || seller.state || '', ...gstBreakup(subtotalPaise, taxPaise, seller.stateCode, stateCode) };
}

/* ------------------------------------------------------------------------ */
/* Reading an invoice                                                        */
/* ------------------------------------------------------------------------ */

export type Viewer = { companyId: string } | { clientUserId: string } | { admin: true };

export async function loadInvoice(id: string, who: Viewer) {
  const where = 'companyId' in who ? 'AND i.company_id=$2' : 'clientUserId' in who ? 'AND i.client_user_id=$2 AND i.company_id IS NULL' : '';
  const params = 'companyId' in who ? [id, who.companyId] : 'clientUserId' in who ? [id, who.clientUserId] : [id];
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Invoice not found.');
  const inv = await one(`SELECT i.*, o.slots, o.razorpay_payment_id, o.paid_at, o.purpose FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.id=$1 ${where}`, params);
  if (!inv) throw notFound('Invoice not found.');
  return invoiceView(inv);
}

/** One shape for the popup, the PDF and the email. Invoices made before GST details existed get them filled in now. */
export async function invoiceView(inv: any) {
  const d = inv.data ?? {};
  const subtotalPaise = d.subtotalPaise ?? inv.amount_paise;
  const taxPaise = d.taxPaise ?? 0;
  let gst = d.seller ? { seller: d.seller, billedTo: d.billedTo, sacCode: d.sacCode, placeOfSupply: d.placeOfSupply, gstPercent: d.gstPercent, supply: d.supply, cgstPaise: d.cgstPaise, sgstPaise: d.sgstPaise, igstPaise: d.igstPaise } : null;
  if (!gst) gst = await gstSnapshot(d.billedTo ?? { name: '' }, subtotalPaise, taxPaise);
  return {
    id: inv.id as string, number: inv.number as string, amountPaise: inv.amount_paise as number, issuedAt: inv.issued_at, paidAt: inv.paid_at ?? null,
    paymentId: inv.razorpay_payment_id ?? d.paymentId ?? null, purpose: inv.purpose ?? null,
    lines: (d.lines ?? []) as { description: string; quantity: number; unitPaise: number; totalPaise: number }[],
    subtotalPaise, taxPaise, ...gst,
  };
}

export type InvoiceView = Awaited<ReturnType<typeof invoiceView>>;

/* ------------------------------------------------------------------------ */
/* PDF                                                                       */
/* ------------------------------------------------------------------------ */

const INK = '#141416';
const MUTED = '#6B6F76';
const LINE = '#E4DDD2';
const ACCENT = '#B0643A';

/** Helvetica has no rupee sign, so amounts are written "Rs. 1,234.00". */
export function rs(paise: number) {
  return 'Rs. ' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function below100(n: number) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''); }
function below1000(n: number) { return (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? below100(n % 100) : ''); }
/** Indian numbering: crore, lakh, thousand. */
export function amountInWords(paise: number): string {
  let n = Math.floor(paise / 100);
  const p = paise % 100;
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(below1000(crore) + ' Crore');
  if (lakh) parts.push(below100(lakh) + ' Lakh');
  if (thousand) parts.push(below100(thousand) + ' Thousand');
  if (n) parts.push(below1000(n));
  const rupees = parts.length ? parts.join(' ') : 'Zero';
  return `Rupees ${rupees}${p ? ` and ${below100(p)} Paise` : ''} Only`;
}

function fmtDate(d: any) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

export function renderInvoicePdf(v: InvoiceView, footerNote = ''): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `Invoice ${v.number}`, Author: v.seller?.name ?? '' } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const L = 48, R = doc.page.width - 48, W = R - L;
    const seller: Party = v.seller ?? { name: '' };
    const buyer: Party = v.billedTo ?? { name: '' };

    // Header: seller on the left, title and number on the right.
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(20).text(seller.name || 'Invoice', L, 48, { width: W * 0.6 });
    doc.font('Helvetica').fontSize(9).fillColor(MUTED);
    const sellerLines = [seller.address, seller.state ? `State: ${seller.state} (${seller.stateCode})` : '', seller.gstin ? `GSTIN: ${seller.gstin}` : '', seller.email].filter(Boolean) as string[];
    doc.text(sellerLines.join('\n'), L, doc.y + 4, { width: W * 0.6 });
    const afterSeller = doc.y;

    doc.font('Helvetica-Bold').fontSize(14).fillColor(ACCENT).text(seller.gstin ? 'TAX INVOICE' : 'INVOICE', L + W * 0.6, 50, { width: W * 0.4, align: 'right' });
    doc.font('Helvetica').fontSize(9).fillColor(INK);
    const meta = [`Invoice no: ${v.number}`, `Invoice date: ${fmtDate(v.issuedAt)}`, `Paid on: ${fmtDate(v.paidAt)}`, v.paymentId ? `Payment ref: ${v.paymentId}` : '', v.placeOfSupply ? `Place of supply: ${v.placeOfSupply}` : ''].filter(Boolean);
    doc.text(meta.join('\n'), L + W * 0.5, 72, { width: W * 0.5, align: 'right', lineGap: 2 });

    let y = Math.max(afterSeller, doc.y) + 18;
    doc.moveTo(L, y).lineTo(R, y).lineWidth(0.8).strokeColor(LINE).stroke();
    y += 12;

    // Billed to
    doc.font('Helvetica-Bold').fontSize(8).fillColor(MUTED).text('BILLED TO', L, y);
    doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text(buyer.name || '-', L, y + 12, { width: W * 0.6 });
    doc.font('Helvetica').fontSize(9).fillColor(INK);
    const buyerLines = [buyer.contact && buyer.contact !== buyer.name ? `Attn: ${buyer.contact}` : '', buyer.address, buyer.state ? `State: ${buyer.state} (${buyer.stateCode})` : '', buyer.gstin ? `GSTIN: ${buyer.gstin}` : 'GSTIN: Unregistered', buyer.email].filter(Boolean) as string[];
    doc.text(buyerLines.join('\n'), L, doc.y + 2, { width: W * 0.6, lineGap: 1 });
    y = doc.y + 20;

    // Lines table
    const cols = [
      { h: 'Description', w: W * 0.46, a: 'left' as const },
      { h: 'SAC', w: W * 0.12, a: 'left' as const },
      { h: 'Qty', w: W * 0.08, a: 'right' as const },
      { h: 'Rate', w: W * 0.16, a: 'right' as const },
      { h: 'Amount', w: W * 0.18, a: 'right' as const },
    ];
    const row = (vals: string[], yy: number, bold = false) => {
      let x = L;
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(INK);
      let h = 0;
      vals.forEach((val, i) => {
        const c = cols[i];
        doc.text(val, x + 6, yy, { width: c.w - 12, align: c.a });
        h = Math.max(h, doc.heightOfString(val, { width: c.w - 12 }));
        x += c.w;
      });
      return h;
    };
    doc.rect(L, y, W, 22).fill('#F4EFE7');
    row(cols.map((c) => c.h), y + 7, true);
    y += 22;
    for (const l of v.lines) {
      const h = row([l.description, v.sacCode ?? '', String(l.quantity), rs(l.unitPaise), rs(l.totalPaise)], y + 8);
      y += h + 16;
      doc.moveTo(L, y).lineTo(R, y).lineWidth(0.5).strokeColor(LINE).stroke();
    }

    // Totals
    y += 10;
    const tx = L + W * 0.5, tw = W * 0.5;
    const total = (label: string, val: string, bold = false) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9).fillColor(INK);
      doc.text(label, tx, y, { width: tw * 0.6 });
      doc.text(val, tx + tw * 0.6, y, { width: tw * 0.4, align: 'right' });
      y += bold ? 20 : 15;
    };
    total('Taxable value', rs(v.subtotalPaise));
    if (v.supply === 'intra') {
      total(`CGST @ ${v.gstPercent / 2}%`, rs(v.cgstPaise));
      total(`SGST @ ${v.gstPercent / 2}%`, rs(v.sgstPaise));
    } else {
      total(`IGST @ ${v.gstPercent}%`, rs(v.igstPaise));
    }
    doc.moveTo(tx, y).lineTo(R, y).lineWidth(0.8).strokeColor(INK).stroke();
    y += 6;
    total('Total paid', rs(v.amountPaise), true);

    doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(`Amount in words: ${amountInWords(v.amountPaise)}`, L, y + 6, { width: W });
    if (v.purpose === 'unlock') {
      doc.moveDown(0.6).text('This amount is held for the shortlist. If the client does not hire, it is refunded in full to the same account.', { width: W });
    }
    if (!seller.gstin) doc.moveDown(0.6).text('Seller GSTIN not added yet.', { width: W });

    if (footerNote) doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(footerNote, L, doc.page.height - 80, { width: W, align: 'center' });
    doc.end();
  });
}

export async function invoicePdf(v: InvoiceView) {
  const s = await getInvoiceSettings();
  return renderInvoicePdf(v, s.note);
}

export const invoiceFilename = (number: string) => `${number}.pdf`;

/** PDF ready to attach to an email. Never throws: the email still goes without it. */
export async function invoiceAttachment(invoiceId: string | null | undefined) {
  if (!invoiceId) return undefined;
  try {
    const v = await loadInvoice(invoiceId, { admin: true });
    return [{ filename: invoiceFilename(v.number), content: await invoicePdf(v), contentType: 'application/pdf' }];
  } catch (e) {
    console.error('[invoice] pdf failed', e);
    return undefined;
  }
}

/** Sends the invoice PDF by email (Billing page "Email me", and client payments). */
export async function emailInvoice(v: InvoiceView, to: string, name: string) {
  const attachments = [{ filename: invoiceFilename(v.number), content: await invoicePdf(v), contentType: 'application/pdf' }];
  await sendTemplate('invoice_issued', to, { name, invoiceNumber: v.number, amount: rs(v.amountPaise).replace('Rs. ', '₹'), date: fmtDate(v.issuedAt) }, attachments);
}

/* ------------------------------------------------------------------------ */
/* Route helpers                                                             */
/* ------------------------------------------------------------------------ */

/** Buyer GST details from a form. GSTIN is optional; when given it must be valid and its state wins. */
export function parseBillingDetails(body: any) {
  const gstin = normalizeGstin(typeof body?.gstin === 'string' ? body.gstin : '');
  if (gstin && !gstinStateCode(gstin)) throw badRequest('This GSTIN does not look right. It has 15 characters, like 27ABCDE1234F1Z5.');
  const address = String(body?.billingAddress ?? '').trim().slice(0, 400);
  const picked = String(body?.billingState ?? '');
  const state = gstinStateCode(gstin) ?? (GST_STATES.some((s) => s.code === picked) ? picked : '');
  return { gstin: gstin || null, billingAddress: address || null, billingState: state || null };
}

export async function sendPdf(res: Response, v: InvoiceView, inline = false) {
  const pdf = await invoicePdf(v);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${invoiceFilename(v.number)}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(pdf);
}
