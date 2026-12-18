import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maskContactDetails, formatINR, slugify, isValidGstin, isValidCin, normalizeRegNumber } from '@benchhire/shared';
import { extractYears, extractRole, roleFit, experienceFit, skillFit } from '../src/services/search';
import { devForVisitor, devForClient } from '../src/services/developers';
import { strengthScore } from '../src/services/company';

test('contact details are masked in free text', () => {
  const out = maskContactDetails('Call me on +91 98200 11011 or mail rohit@example.com, linkedin.com/in/rohit, https://cal.com/x');
  assert.ok(!out.includes('98200'));
  assert.ok(!out.includes('rohit@example.com'));
  assert.ok(!out.includes('linkedin.com'));
  assert.ok(!out.includes('cal.com'));
  assert.equal(maskContactDetails('Can he start on Monday at 10?'), 'Can he start on Monday at 10?');
});

test('years of experience are read from phrases', () => {
  assert.deepEqual(extractYears('Senior Java Developer with 5+ years'), { min: 5, max: null });
  assert.deepEqual(extractYears('3-5 yrs React'), { min: 3, max: 5 });
  assert.deepEqual(extractYears('junior angular developer'), { min: 0, max: 2 });
  assert.deepEqual(extractYears('Hire Angular developer'), { min: null, max: null });
});

test('role is read from a phrase or a JD', () => {
  assert.equal(extractRole('Hire Angular developer', [{ id: 1, name: 'Angular', slug: 'angular', synonyms: [], is_popular: true, has_landing: true }]), 'Angular developer');
  assert.equal(extractRole('Role: Senior Flutter Engineer\nWe need...', []), 'Senior Flutter Engineer');
});

test('role, experience and skill fit', () => {
  assert.equal(roleFit('Angular developer', 'Senior Angular Developer'), 1);
  assert.equal(roleFit('Angular developer', 'React Developer'), 0.75);
  assert.equal(roleFit('Angular developer', 'DevOps Engineer'), 0.3);
  assert.equal(experienceFit(4, null, 50), 1);
  assert.equal(experienceFit(4, null, 24), 0.5);
  assert.equal(skillFit([1, 2], [{ skillId: 1, years: 4 }], 4), 0.5);
  assert.equal(skillFit([1], [{ skillId: 1, years: 1 }], 4), 0.625);
});

test('visitor payload never contains private or company fields', () => {
  const dev = { id: 'x', name: 'A', exp_months: 30, skills: [{ skillId: 1, name: 'Angular', years: 2 }], email: 'e', resume_key: 'r', education: [{}], projects: [{}], role_title: 'Dev', company_id: 'c' };
  const v = devForVisitor(dev, 80);
  assert.deepEqual(Object.keys(v).sort(), ['availability', 'expMonths', 'featured', 'id', 'matchPercent', 'name', 'rates', 'skills', 'verified']);
  const c = devForClient(dev, { id: 'c', name: 'Co', slug: 'co', contact_person: 'P', rating_avg: 4, review_count: 1, verified: true, work_email: 'w', linkedin_url: 'l' });
  assert.equal((c as any).mobile, undefined);
  assert.equal((c as any).email, undefined);
  assert.equal((c as any).resumeKey, undefined);
  assert.equal(c.company?.name, 'Co');
  assert.equal((c.company as any).linkedin_url, undefined);
});

test('company strength rewards complete profiles and reviews', () => {
  assert.ok(strengthScore(100, 5, 10, 10) > strengthScore(50, 5, 10, 10));
  assert.ok(strengthScore(100, 5, 10, 10) > strengthScore(100, 3, 10, 10));
  assert.ok(strengthScore(100, 0, 0, 0) < strengthScore(100, 4, 1, 0));
});

test('formatting helpers', () => {
  assert.equal(formatINR(99900), '₹999');
  assert.equal(slugify('Node.js'), 'nodejs');
  assert.equal(slugify('C#'), 'csharp');
  assert.equal(slugify('.NET'), 'net');
});

test('chat guard catches phone numbers, emails, links and handles in any form, but not normal hiring talk', async () => {
  const { detectContactPatterns: d } = await import('@benchhire/shared');
  assert.ok(d('call me at 98765 43210').includes('phone'));
  assert.ok(d('my no is nine eight seven six five four three two one zero').includes('spelled_number'));
  assert.ok(d('double nine eight seven six five four three two').includes('spelled_number'));
  assert.ok(d('rahul@gmail.com').includes('email'));
  assert.ok(d('reach me rahul at gmail dot com').includes('email_words'));
  assert.ok(d('see www.example.com').includes('link'));
  assert.ok(d('visit mycompany.in').includes('link'));
  assert.ok(d('lets talk on whatsapp').includes('off_platform_app'));
  assert.ok(d('insta @rahul_dev').includes('social_handle'));
  assert.ok(d('3210', ['9876', '54']).includes('split_number'));
  for (const ok of ['We can start on 12 Jan with 2 developers for 3 months at 150000', 'Is the developer available for 6 months?', 'I have 5 years in React and 3 in Node', 'Budget is 1,50,000 per month', 'Interview on 2027-01-05 at 10:30?']) {
    assert.deepEqual(d(ok), [], ok);
  }
});

test('GST and CIN numbers are checked', () => {
  assert.ok(isValidGstin('27AAPFU0939F1ZV'));
  assert.ok(isValidGstin('27aaacb1234c1zf'));
  assert.ok(!isValidGstin('27AAPFU0939F1ZA'), 'wrong check digit');
  assert.ok(!isValidGstin('27AAPFU0939F1Z'));
  assert.ok(isValidCin('U72200MH2015PTC123456'));
  assert.ok(isValidCin('l17110mh1973plc019786'));
  assert.ok(!isValidCin('U72200MH2015PTC12345'));
  assert.equal(normalizeRegNumber(' u72200-mh2015 ptc123456 '), 'U72200MH2015PTC123456');
});

test('GST invoice maths and words', async () => {
  const { gstBreakup, amountInWords } = await import('../src/services/invoice');
  const { gstinStateCode } = await import('@benchhire/shared');
  assert.deepEqual(gstBreakup(99900, 17982, '27', '27'), { gstPercent: 18, supply: 'intra', cgstPaise: 8991, sgstPaise: 8991, igstPaise: 0 });
  assert.deepEqual(gstBreakup(99900, 17982, '27', '29'), { gstPercent: 18, supply: 'inter', cgstPaise: 0, sgstPaise: 0, igstPaise: 17982 });
  assert.equal(gstBreakup(1001, 181, '07', '07').cgstPaise + gstBreakup(1001, 181, '07', '07').sgstPaise, 181, 'odd paise are not lost');
  assert.equal(gstBreakup(99900, 17982, '27', '').supply, 'intra', 'buyer state unknown = seller state');
  assert.equal(gstBreakup(99900, 17982, '', '29').supply, 'inter', 'seller state not set = IGST');
  assert.equal(amountInWords(117882), 'Rupees One Thousand One Hundred Seventy Eight and Eighty Two Paise Only');
  assert.equal(amountInWords(589882), 'Rupees Five Thousand Eight Hundred Ninety Eight and Eighty Two Paise Only');
  assert.equal(amountInWords(1250000000), 'Rupees One Crore Twenty Five Lakh Only');
  assert.equal(gstinStateCode('27ABCDE1234F1Z5'), '27');
  assert.equal(gstinStateCode('27ABCDE1234F1Z'), null);
});

test('interview slots follow the developer time zone, skip other days and need two hours notice', async () => {
  const { zonedToUtc, slotStarts } = await import('../src/services/interviews');
  // 11:00 in India is 05:30 UTC.
  assert.equal(new Date(zonedToUtc(2026, 11, 21, 11 * 60, 'Asia/Kolkata')).toISOString(), '2026-12-21T05:30:00.000Z');
  // New York in July is UTC-4, in December UTC-5.
  assert.equal(new Date(zonedToUtc(2026, 6, 1, 9 * 60, 'America/New_York')).toISOString(), '2026-07-01T13:00:00.000Z');
  assert.equal(new Date(zonedToUtc(2026, 11, 1, 9 * 60, 'America/New_York')).toISOString(), '2026-12-01T14:00:00.000Z');
  // Friday 18 Dec 2026, 10:00 IST. Mondays only, 11:00 to 12:00, 30 min.
  const now = Date.parse('2026-12-18T04:30:00Z');
  const s = slotStarts({ days: [1], from: '11:00', to: '12:00', slotMinutes: 30, timeZone: 'Asia/Kolkata' }, now).map((x) => new Date(x).toISOString());
  assert.deepEqual(s, ['2026-12-21T05:30:00.000Z', '2026-12-21T06:00:00.000Z', '2026-12-28T05:30:00.000Z', '2026-12-28T06:00:00.000Z']);
  // Today, Friday: the 11:00 slot (1 hour away) is too soon, 12:00 (2 hours away) is the first.
  const fri = slotStarts({ days: [5], from: '11:00', to: '14:00', slotMinutes: 60, timeZone: 'Asia/Kolkata' }, now).map((x) => new Date(x).toISOString());
  assert.equal(fri[0], '2026-12-18T06:30:00.000Z');
});

test('only video-call links are accepted for interviews', async () => {
  const { isMeetingLink, newMeetingLink } = await import('@benchhire/shared');
  assert.ok(isMeetingLink('https://meet.google.com/abc-defg-hij'));
  assert.ok(isMeetingLink('https://us02web.zoom.us/j/123456'));
  assert.ok(isMeetingLink('https://teams.microsoft.com/l/meetup-join/x'));
  assert.ok(!isMeetingLink('https://wa.me/919876543210'));
  assert.ok(!isMeetingLink('https://meet.google.com.evil.example/x'));
  assert.ok(!isMeetingLink('http://meet.google.com/abc'));
  assert.ok(!isMeetingLink('https://calendly.com/rohit'));
  const link = newMeetingLink('Unbench');
  assert.match(link, /^https:\/\/meet\.jit\.si\/Unbench-[a-z]{4}-[a-z]{4}-[a-z]{4}$/);
  assert.ok(isMeetingLink(link));
});
