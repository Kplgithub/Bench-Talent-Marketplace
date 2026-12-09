import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maskContactDetails, formatINR, slugify } from '@benchhire/shared';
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

test('review counts are read from the rating data a profile page publishes', async () => {
  const { parseRatingFromHtml } = await import('../src/services/review-fetch');
  const ld = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"X","aggregateRating":{"@type":"AggregateRating","ratingValue":"4.8","reviewCount":"1,234","bestRating":"5"}}</script></head></html>`;
  assert.deepEqual(parseRatingFromHtml(ld), { count: 1234, rating: 4.8 });
  const graph = `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":"LocalBusiness","aggregateRating":{"ratingValue":9.2,"ratingCount":57,"bestRating":10}}]}</script>`;
  assert.deepEqual(parseRatingFromHtml(graph), { count: 57, rating: 4.6 });
  const micro = `<div itemscope itemtype="https://schema.org/AggregateRating"><meta itemprop="ratingValue" content="4.9"><span itemprop="reviewCount">38</span></div>`;
  assert.deepEqual(parseRatingFromHtml(micro), { count: 38, rating: 4.9 });
  assert.equal(parseRatingFromHtml('<html><body>4.9 stars from 38 reviews</body></html>'), null);
  const related = `<script type="application/ld+json">{"@type":"Organization","name":"Own","aggregateRating":{"ratingValue":5,"reviewCount":3},"subOrganization":[{"@type":"Organization","name":"Other","aggregateRating":{"ratingValue":4.7,"reviewCount":90}}]}</script>`;
  assert.deepEqual(parseRatingFromHtml(related), { count: 3, rating: 5 });
});
