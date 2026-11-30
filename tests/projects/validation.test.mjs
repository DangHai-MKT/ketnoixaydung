import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTs } from '../seller/load-typescript.mjs';
const validation = await import(await loadTs(new URL('../../lib/projects/validation.ts', import.meta.url)));
test('POINT prices are nonnegative bounded integers with precise bigint arithmetic', () => {
  assert.equal(validation.priceInput('1000'), 1000n);
  assert.equal(validation.priceInput('9007199254740993', '9223372036854775807'), 9007199254740993n);
  for (const price of ['-1', '1.5', '1e3', '1,000', '9223372036854775808', '1000000001', 1000]) assert.throws(() => validation.priceInput(price));
});
test('zero price is a valid free project',()=>{assert.equal(validation.priceInput('0'),0n);assert.equal(validation.projectInput({title:'Dự án miễn phí',category:'industrial',pricePoints:'0'}).pricePoints,0n);});

test('public and protected fields are distinct; no arbitrary identity or status assignment', () => {
  const base = { title: 'Dự án kiểm thử', category: 'industrial', pricePoints: '1000' };
  assert.ok(validation.projectInput(base));
  for (const field of ['sellerId', 'approvedAt', 'status']) assert.throws(() => validation.projectInput({ ...base, [field]: 'forged' }));
  assert.throws(() => validation.projectInput({ ...base, publicData: { contactPhone: 'secret' } }));
  assert.throws(() => validation.projectInput({ ...base, privateData: { constructor: 'forged' } }));
  assert.throws(() => validation.projectInput({ ...base, sizeMinSqm: '10.01', sizeMaxSqm: '9.99' }));
  assert.throws(() => validation.projectInput({ ...base, sizeMinSqm: '1000000000000' }));
});
test('automatic checks fail incomplete drafts and do not claim a content verification', () => {
  const input = validation.projectInput({ title: 'Dự án kiểm thử', category: 'industrial', pricePoints: '1000' });
  assert.ok(validation.autoCheck(input, []).length >= 4);
  for (const publicSummary of ['', 'Mô tả ngắn']) assert.deepEqual(validation.autoCheck({ ...input, publicSummary, provinceCode: 'HN', projectStage: 'Chuẩn bị', privateData: { contactPerson: 'Nội dung bảo vệ' }, rightsConfirmed: true, rightsDeclaration: 'Có quyền hợp lệ.' }, []), []);
});
