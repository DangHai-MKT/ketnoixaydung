// Uses synthetic users/orders only in the existing local test DB. Never changes settings.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import dotenv from 'dotenv';
const config=dotenv.parse(readFileSync(new URL('../.env.test.local',import.meta.url)));
const url=new URL(config.DATABASE_URL);
assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.equal(decodeURIComponent(url.pathname.slice(1)),'construction_marketplace_migration_test');
assert.ok([...url.searchParams.keys()].every(key=>key==='sslmode'));
Object.assign(process.env,config,{CONSTRUCTION_AUTH_TEST:'1',NOTIFICATION_EMAIL_ENABLED:'0'});
await import('./register-typescript-runtime.mjs');
const {pool}=await import('../db/client.ts');
const {getTopupConfiguration,createTopup,confirmTopup}=await import('../services/payments.ts');
const fetchBefore=globalThis.fetch;
globalThis.fetch=async()=>{throw Error('External calls forbidden in trial top-up test');};
const buyerId=randomUUID(),financeId=randomUUID(),stamp=randomUUID();
const actor=(id,roles)=>({id,roles,status:'active',displayName:'Synthetic trial top-up',email:`trial-${id}@example.invalid`});
let checks=0;
async function check(name,work){await work();checks++;console.log('PASS '+name);}
const settingsHash=async()=>(await pool.query("SELECT md5(string_agg(row_to_json(s)::text,'' ORDER BY setting_key,version)) hash FROM system_settings s")).rows[0].hash;
let before;
try{
 assert.equal((await pool.query('SELECT current_database() name')).rows[0].name,'construction_marketplace_migration_test');
 before=await settingsHash();
 for(const id of [buyerId,financeId])await pool.query("INSERT INTO users(id,email,display_name,email_verified) VALUES ($1,$2,'Synthetic trial top-up',true)",[id,`trial-${id}@example.invalid`]);
 await pool.query("INSERT INTO user_roles(user_id,role) VALUES ($1,'finance_operator')",[financeId]);
 const buyer=actor(buyerId,['buyer']),finance=actor(financeId,['buyer','finance_operator']);
 let settings,order;
 await check('Existing stored policy provides the 10,000 VND minimum without rewriting settings',async()=>{
  settings=await getTopupConfiguration(buyer);assert.equal(settings.rate.points,'1000');assert.equal(settings.policy.minVnd,'10000');assert.equal(await settingsHash(),before);
 });
 await check('Creating a 10,000 VND order snapshots 100 POINT and does not credit a wallet',async()=>{
  order=await createTopup(buyer,{amountVnd:'10000',idempotencyKey:stamp,expectedRateVersion:settings.rate.version});
  const row=(await pool.query('SELECT amount_vnd,points_to_credit,status FROM payment_orders WHERE id=$1',[order.id])).rows[0];
  assert.equal(row.amount_vnd,'10000');assert.equal(row.points_to_credit,'100');assert.equal(row.status,'pending');
  assert.equal((await pool.query("SELECT count(*)::int n FROM ledger_transactions WHERE idempotency_key=$1",['topup:'+order.id])).rows[0].n,0);
  const snapshot=(await pool.query("SELECT payload FROM payment_events WHERE payment_order_id=$1 AND event_type='order.created'",[order.id])).rows[0].payload;
  assert.equal(snapshot.policy.minVnd,'10000');
 });
 await check('Low amounts, unauthorized confirmations and mismatched receipts remain rejected',async()=>{
  await assert.rejects(()=>createTopup(buyer,{amountVnd:'9900',idempotencyKey:randomUUID()}),error=>error.status===400);
  await assert.rejects(()=>confirmTopup(buyer,order.id,{}),error=>error.status===403);
 });
 await check('Confirming and replaying one synthetic receipt credits exactly 100 POINT once',async()=>{
  const receipt={amountVnd:'10000',bankReference:'QA-TRIAL-'+stamp,receivedAt:new Date().toISOString(),bankAccountLast4:settings.bank.accountNumber.slice(-4),reason:'Synthetic test receipt; no real bank transfer.',verifiedReceipt:true};
  await assert.rejects(()=>confirmTopup(finance,order.id,{...receipt,amountVnd:'100000'}),error=>error.status===409);
  await confirmTopup(finance,order.id,receipt);await confirmTopup(finance,order.id,receipt);
  const entries=(await pool.query("SELECT e.amount,w.user_id FROM ledger_entries e JOIN wallets w ON w.id=e.wallet_id JOIN ledger_transactions l ON l.id=e.transaction_id WHERE l.idempotency_key=$1 AND l.status='posted'",['topup:'+order.id])).rows;
  assert.equal(entries.length,2);assert.equal(entries.reduce((sum,row)=>sum+BigInt(row.amount),0n),0n);
  assert.equal(entries.filter(row=>row.user_id===buyerId).reduce((sum,row)=>sum+BigInt(row.amount),0n),100n);
  assert.equal((await createTopup(buyer,{amountVnd:'10000',idempotencyKey:stamp})).id,order.id);
 });
 await check('All existing system settings stay untouched',async()=>assert.equal(await settingsHash(),before));
 console.log(`${checks} trial top-up integration groups passed; synthetic financial fixtures retained only in local test DB.`);
}finally{
 globalThis.fetch=fetchBefore;
 await pool.end();
}
