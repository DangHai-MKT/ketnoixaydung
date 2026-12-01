import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTs} from '../seller/load-typescript.mjs';
const {notificationEmailTemplate,sendResendNotification}=await import(await loadTs(new URL('../../lib/notifications/email-templates.ts',import.meta.url)));
test('Email templates use approved group destinations and omit source event details',()=>{
  for(const [type,path] of [['seller.review.request_changes','/seller/application'],['project.review.approve','/seller/projects']]) {
    const template=notificationEmailTemplate(type,'https://market.example.com');
    assert.ok(template.text.includes('https://market.example.com'+path));
    assert.match(template.subject,/Kết Nối Xây Dựng/);
  }
  assert.equal(notificationEmailTemplate('refund.completed','https://market.example.com'),null);
  const project='/projects/abbbbbbb-cccc-dddd-eeee-ffffffffffff';
  assert.match(notificationEmailTemplate('project.watch.published','https://market.example.com',project).text,/market\.example\.com\/projects\//);
  assert.doesNotMatch(notificationEmailTemplate('project.watch.published','https://market.example.com','//bad.invalid').text,/bad\.invalid/);
});
test('Resend transport reuses the requested key and classifies temporary and permanent failures safely',async()=>{
  const payload={from:'test@example.invalid',to:['person@example.invalid'],subject:'Thử',text:'Nội dung'};
  const key='notification-email/test';
  const accepted=await sendResendNotification('fake',payload,key,async(url,request)=>{
    assert.equal(url,'https://api.resend.com/emails');
    assert.equal(request.headers['Idempotency-Key'],key);
    assert.deepEqual(JSON.parse(request.body),payload);
    return Response.json({id:'test-accepted'});
  });
  assert.deepEqual(accepted,{status:'accepted',providerId:'test-accepted'});
  for(const status of [429,503,403]) {
    const result=await sendResendNotification('fake',payload,key,async()=>new Response('secret',{status}));
    assert.equal(result.status,status===403?'failed':'retry');
    assert.ok(!JSON.stringify(result).includes('secret'));
  }
});

test('Seller approval email clearly confirms approval and links to the seller login without trusting event hrefs',()=>{
 const message=notificationEmailTemplate('seller.approval.confirmed','https://ketnoixaydung.vn','https://bad.invalid/');
 assert.match(message.subject,/Hồ sơ người bán đã được duyệt/);
 assert.match(message.text,/đã được phê duyệt/);
 assert.ok(message.text.includes('https://ketnoixaydung.vn/login?next=%2Fseller'));
 assert.ok(message.html.includes('Truy cập tài khoản người bán'));
 assert.ok(message.html.includes('href="https://ketnoixaydung.vn/login?next=%2Fseller"'));
 assert.ok(!JSON.stringify(message).includes('bad.invalid'));
});
