import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {loadTs} from '../seller/load-typescript.mjs';
const {progressInput,progressFreshness,milestoneDue}=await import(await loadTs(new URL('../../lib/projects/progress.ts',import.meta.url)));
const base=()=>({requestId:randomUUID(),versionId:randomUUID(),basedOnId:null,stage:'Đang thi công',work:'Đang thi công phần móng.'});
test('Progress accepts backwards moves and pauses without inferring completion',()=>{
  for(const stage of ['Đang thi công','Tạm dừng','Khởi động lại','Đã hủy'])assert.equal(progressInput({...base(),stage}).stage,stage);
  assert.equal(progressFreshness('2026-01-01','Đang thi công',new Date('2026-12-03')),'stale');
  assert.equal(progressFreshness('2026-01-01','Đã hoàn thành',new Date('2026-12-03')),'current');
  assert.equal(progressFreshness('2026-11-03','Đang thi công',new Date('2026-12-03')),'remind');
});
test('Confirmation cannot modify fields and does not require a made-up stage',()=>{
  assert(progressInput({requestId:randomUUID(),versionId:randomUUID(),confirm:true}).confirm);
  assert.throws(()=>progressInput({...base(),confirm:true}));
  assert.throws(()=>progressInput({...base(),pricePoints:'1'}));
});
test('Progress validates dates and blocks public contact leaks',()=>{
  assert.throws(()=>progressInput({...base(),nextDate:'2026-02-31',nextStep:'Thi công kết cấu'}));
  assert.throws(()=>progressInput({...base(),nextDate:'2026-12-10'}));
  assert.throws(()=>progressInput({...base(),work:'Gọi 0912345678 để biết thêm'}));
  assert.throws(()=>progressInput({...base(),nextStep:'Gửi qa@example.com'}));
});
test('Milestones are evaluated at the end of the Vietnam day or period',()=>{
  assert.equal(milestoneDue('2026-11-12').toISOString(),'2026-11-12T16:59:59.000Z');
  assert.equal(milestoneDue('2026-02').toISOString(),'2026-02-28T16:59:59.000Z');
  assert.equal(milestoneDue('02/2026').toISOString(),'2026-02-28T16:59:59.000Z');
  assert.equal(milestoneDue('12/11/2026').toISOString(),'2026-11-12T16:59:59.000Z');
  assert.equal(milestoneDue('2026').toISOString(),'2026-12-31T16:59:59.000Z');
  assert.equal(milestoneDue('đầu quý sau'),null);assert.equal(milestoneDue('2026-02-31'),null);
});
