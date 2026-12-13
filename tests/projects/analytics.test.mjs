import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTs } from '../seller/load-typescript.mjs';

const { analyticsConsent, analyticsPageLocation, analyticsReferrer } = await import(await loadTs(new URL('../../lib/settings/analytics.ts', import.meta.url)));
const { settingsInput } = await import(await loadTs(new URL('../../lib/settings/validation.ts', import.meta.url)));

test('automatic measurement does not grant cookie or advertising consent', () => {
  assert.equal(analyticsConsent(null).analytics_storage, 'denied');
  assert.equal(analyticsConsent('denied').analytics_storage, 'denied');
  assert.equal(analyticsConsent('granted').analytics_storage, 'granted');
  for (const preference of [null, 'denied', 'granted']) {
    const consent = analyticsConsent(preference);
    for (const key of ['ad_storage', 'ad_user_data', 'ad_personalization']) assert.equal(consent[key], 'denied');
  }
});

test('GA4 only accepts a Measurement ID and requires enhanced measurement to be disabled', () => {
  const input = { group: 'analytics', enabled: true, measurementId: ' g-qa123456 ', enhancedMeasurementDisabled: true,
    reason: 'Cấu hình kiểm thử GA4', expectedVersion: 0 };
  assert.equal(settingsInput(input).values.measurementId, 'G-QA123456');
  for (const value of ['GTM-123456', 'G-AA;alert(1)', '']) assert.throws(() => settingsInput({ ...input, measurementId: value }));
  assert.throws(() => settingsInput({ ...input, enhancedMeasurementDisabled: false }));
  assert.throws(() => settingsInput({ ...input, script: '<script>' }));
  assert.equal(settingsInput({ ...input, enabled: false, measurementId: '', enhancedMeasurementDisabled: false }).values.enabled, false);
});

test('analytics has a narrow route allowlist and aggregates articles without sending slugs', () => {
  assert.equal(analyticsPageLocation('/projects'), 'https://ketnoixaydung.vn/projects');
  assert.equal(analyticsPageLocation('/news/private-looking-slug'), 'https://ketnoixaydung.vn/news/article');
  for (const route of ['/admin', '/account/wallet', '/seller', '/reset-password', '/login', '/projects/private', '/projects?q=phone']) {
    assert.equal(analyticsPageLocation(route), null);
  }
  assert.equal(analyticsReferrer('https://example.org/path?token=private#private'), 'https://example.org/');
  assert.equal(analyticsReferrer('https://ketnoixaydung.vn/verify-email?token=private'), '');
});
