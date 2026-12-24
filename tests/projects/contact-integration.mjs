import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import dotenv from 'dotenv';
import pg from 'pg';

const env = dotenv.parse(readFileSync('.env.local'));
const url = new URL(env.DATABASE_URL);
assert(['localhost','127.0.0.1'].includes(url.hostname));
assert.equal(url.pathname,'/construction_marketplace_migration_test');
Object.assign(process.env,env);
process.env.RESEND_API_KEY = 'contact-test-only';
process.env.AUTH_EMAIL_FROM = 'Contact test <info@example.invalid>';
await import('../../scripts/register-typescript-runtime.mjs');
const {pool} = await import('../../db/client.ts');
const {submitContact} = await import('../../services/contact.ts');
const c = new pg.Client({connectionString:env.DATABASE_URL});
await c.connect();
const settingsId = randomUUID();
const ids = [];
let settings = [];
try {
  // Temporarily use a deterministic configuration only inside the approved local test database.
  settings = (await c.query("SELECT id,effective_to FROM system_settings WHERE setting_key='resend_email' AND effective_from<=now() AND (effective_to IS NULL OR effective_to>now())")).rows;
  await c.query('BEGIN');
  for (const row of settings) await c.query('UPDATE system_settings SET effective_to=now() WHERE id=$1',[row.id]);
  const version = (await c.query("SELECT coalesce(max(version),0)+1 AS next FROM system_settings WHERE setting_key='resend_email'")).rows[0].next;
  await c.query("INSERT INTO system_settings(id,setting_key,version,value,effective_from,change_reason) VALUES($1,'resend_email',$2,$3,now(),'Local contact test')",[settingsId,version,{enabled:true,from:'Contact test <info@example.invalid>'}]);
  await c.query('COMMIT');
  let calls = 0;
  const input = {requestId:randomUUID(),name:'QA contact',email:randomUUID()+'@example.invalid',phone:'',topic:'projects',message:'Nội dung kiểm thử form liên hệ.',website:''};
  ids.push(input.requestId);
  const transport = async (url,options)=>{
    calls++;
    assert.equal(url,'https://api.resend.com/emails');
    const payload = JSON.parse(options.body);
    assert.deepEqual(payload.to,['info@ketnoixaydung.vn']);
    assert.equal(payload.reply_to,input.email);
    assert(payload.text.includes(input.message));
    assert.equal(options.headers['Idempotency-Key'],'site-contact/'+input.requestId);
    return Response.json({id:'contact-mock-'+randomUUID()});
  };
  assert.equal((await submitContact(input,transport)).ok,true);
  assert.equal((await submitContact(input,transport)).ok,true);
  assert.equal(calls,1);
  await assert.rejects(submitContact({...input,message:'Nội dung khác không được ghi đè.'},transport),error=>error.status===409);
  const failed = {...input,requestId:randomUUID()};ids.push(failed.requestId);
  await assert.rejects(submitContact(failed,async()=>new Response('',{status:503})),error=>error.status===503);
  const third = {...input,requestId:randomUUID()};ids.push(third.requestId);
  await submitContact(third,async()=>Response.json({id:'contact-mock-'+randomUUID()}));
  const blocked = {...input,requestId:randomUUID()};ids.push(blocked.requestId);
  await assert.rejects(submitContact(blocked,()=>{throw Error('Must not send after limit');}),error=>error.status===429);
  assert.equal((await submitContact({...input,website:'https://spam.invalid'},()=>{throw Error('Must not send spam');})).ok,true);
  console.log('PASS fixed recipient, reply-to, duplicate retry, conflicting request, provider failure, spam trap. No external emails sent.');
} finally {
  await c.query('ROLLBACK').catch(()=>{});
  await c.query('BEGIN');
  await c.query('DELETE FROM system_settings WHERE id=$1',[settingsId]);
  for (const row of settings) await c.query('UPDATE system_settings SET effective_to=$2 WHERE id=$1',[row.id,row.effective_to]);
  await c.query("DELETE FROM audit_logs WHERE entity_type='site_contact' AND request_id=ANY($1::text[])",[ids]);
  await c.query('COMMIT');
  await c.end();await pool.end();
}
