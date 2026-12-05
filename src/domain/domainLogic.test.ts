import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeDomainQuery,
  isValidDomainLabel,
  evaluateSandboxAvailability,
  calculateOrderQuote,
  canTransitionOrderStatus,
  sanitizeText,
  tldToId
} from './domainLogic';

test('normalizeDomainQuery strips protocols, www, paths, and detects TLD', () => {
  assert.deepEqual(normalizeDomainQuery('https://www.TechBangkok.com/about'), {
    label: 'techbangkok',
    requestedTld: '.com'
  });
  assert.deepEqual(normalizeDomainQuery('siam-cloud.co.th'), {
    label: 'siam-cloud',
    requestedTld: '.co.th'
  });
  assert.deepEqual(normalizeDomainQuery('  MyStartup  '), {
    label: 'mystartup',
    requestedTld: null
  });
});

test('isValidDomainLabel enforces RFC-like label boundaries', () => {
  assert.equal(isValidDomainLabel('hg94k-cloud'), true);
  assert.equal(isValidDomainLabel('a'), false);
  assert.equal(isValidDomainLabel('-bad'), false);
  assert.equal(isValidDomainLabel('bad-'), false);
});

test('evaluateSandboxAvailability returns deterministic available and taken states', () => {
  const taken = evaluateSandboxAvailability('google', '.com');
  assert.equal(taken.available, false);

  const available = evaluateSandboxAvailability('techbangkok', '.com');
  assert.equal(available.available, true);
});

test('calculateOrderQuote computes multi-year domain + optional addons accurately', () => {
  // 450 * 2 years = 900; Domain Privacy included so +0; Website Setup +2500 => 3400
  assert.equal(
    calculateOrderQuote(450, 2, ['DNS Management', 'Domain Privacy', 'Website Setup'], true),
    3400
  );
  // 850 * 1 year = 850; Domain Privacy not included (+150 * 1) => 1000
  assert.equal(
    calculateOrderQuote(850, 1, ['Domain Privacy'], false),
    1000
  );
});

test('canTransitionOrderStatus restricts customer vs admin state transitions', () => {
  assert.equal(canTransitionOrderStatus('pending', 'cancelled', 'customer'), true);
  assert.equal(canTransitionOrderStatus('pending', 'approved', 'customer'), false);
  assert.equal(canTransitionOrderStatus('approved', 'cancelled', 'customer'), false);
  assert.equal(canTransitionOrderStatus('pending', 'approved', 'admin'), true);
  assert.equal(canTransitionOrderStatus('pending', 'rejected', 'admin'), true);
});

test('sanitizeText strips angle brackets and truncates', () => {
  assert.equal(sanitizeText(' <script>alert(1)</script> ', 15), 'scriptalert(1)/');
});

test('tldToId converts TLD extensions to valid Firestore document IDs', () => {
  assert.equal(tldToId('.co.th'), 'co-th');
  assert.equal(tldToId('.com'), 'com');
});
