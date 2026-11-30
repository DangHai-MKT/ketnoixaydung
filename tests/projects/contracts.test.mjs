import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTs } from '../seller/load-typescript.mjs';
const { publicProject } = await import(await loadTs(new URL('../../lib/projects/contracts.ts', import.meta.url)));
test('public allowlist removes private fields and unsafe public JSON keys; bigint serializes exactly', () => {
  const row = { id: 'project', slug: 'test', publishedAt: null, sellerId: 'SECRET', privateData: 'SECRET' };
  const version = { id: 'version', versionNo: 1, title: 'Tin', category: 'industrial', provinceCode: null, districtName: null, projectStage: null, sizeMinSqm: null, sizeMaxSqm: null, publicSummary: 'Công khai', publicData: { technicalSummary: 'An toàn', contactPhone: 'SECRET' }, pricePoints: 9007199254740993n, privateData: 'SECRET' };
  const serialized = JSON.stringify(publicProject(row, version));
  assert.ok(!serialized.includes('SECRET')); assert.equal(JSON.parse(serialized).pricePoints, '9007199254740993');
});
