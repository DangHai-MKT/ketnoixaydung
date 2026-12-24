import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTs} from '../seller/load-typescript.mjs';
const {contactInput,contactEmail} = await import(await loadTs(new URL('../../lib/site/contact.ts',import.meta.url)));
const input = {name:'Khách liên hệ',email:'customer@example.invalid',phone:'0973248749',topic:'projects',
  message:'Tôi cần hỗ trợ tìm thông tin dự án.',requestId:'12345678-1234-1234-1234-123456789012',website:''};

test('Contact validation accepts optional phone and rejects forged recipients and headers',()=>{
  assert.equal(contactEmail,'info@ketnoixaydung.vn');
  assert.equal(contactInput(input).topic,'projects');
  assert.equal(contactInput({...input,phone:''}).phone,'');
  for (const changes of [{email:'a@example.invalid\r\nBcc:x@example.invalid'},{to:'x@example.invalid'},
    {message:'a'.repeat(3001)},{topic:'unknown'},{requestId:'bad'},{name:'Name\nHeader'},{phone:'javascript:bad'}]) {
    assert.throws(()=>contactInput({...input,...changes}));
  }
});
