import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {mkdir,writeFile} from 'node:fs/promises';
const policy={minVnd:'100000',maxVnd:'10000000',stepVnd:'100',expiresHours:24,ledgerModel:'point_issuance_v1'};
// The bank marker is explicitly non-routable, never an invented real bank account.
const bank={enabled:true,verified:true,testOnly:true,bankName:'MÔ PHỎNG KIỂM THỬ — KHÔNG CHUYỂN TIỀN',accountName:'KIỂM THỬ A — KHÔNG NHẬN TIỀN',accountNumber:'TEST-ONLY-NOT-A-BANK-ACCOUNT'};
export async function runTopupIntegration({pool,register,anonymous,status,check,password,seedUi=false}){
 const existing=(await pool.query("SELECT value FROM system_settings WHERE setting_key='manual_bank_transfer' AND effective_from<=now() AND (effective_to IS NULL OR effective_to>now())")).rows;
 assert.ok(existing.every(r=>r.value.enabled!==true||r.value.testOnly===true),'Refusing to replace verified real bank configuration during tests.');
 const buyer=await register('p3-buyer'),other=await register('p3-other'),admin=await register('p3-admin'),finance=await register('p3-finance'),moderator=await register('p3-moderator');
 await pool.query("INSERT INTO user_roles(user_id,role) VALUES ($1,'super_admin'),($2,'finance_operator'),($3,'content_moderator')",[admin.id,finance.id,moderator.id]);
 const root='/api/account/wallet/top-ups',adminRoot='/api/admin/payments',configPath=adminRoot+'/configuration',post=value=>({method:'POST',body:JSON.stringify(value)});
 const disable=()=>status(admin.request,configPath,200,post({enabled:false,verified:false,reason:'Test-controlled closure; no real bank data supplied.'}));
 await disable();
 async function seed(label='A'){
  const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(72301942)');
   const now=new Date();await c.query("UPDATE system_settings SET effective_to=$1 WHERE setting_key IN ('manual_bank_transfer','manual_topup_policy') AND (effective_to IS NULL OR effective_to>$1)",[now]);
   for(const [key,value]of [['manual_bank_transfer',{...bank,accountName:'KIỂM THỬ '+label+' — KHÔNG NHẬN TIỀN'}],['manual_topup_policy',policy]]){
    const version=(await c.query('SELECT COALESCE(max(version),0)+1 n FROM system_settings WHERE setting_key=$1',[key])).rows[0].n;
    await c.query('INSERT INTO system_settings(setting_key,version,value,effective_from,created_by,change_reason) VALUES ($1,$2,$3,$4,$5,\'Isolated non-routable P3 test fixture\')',[key,version,value,now,admin.id]);
   }await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 const create=async(user=buyer,amount='100000',key=randomUUID())=>(await(await status(user.request,root,200,post({amountVnd:amount,idempotencyKey:key}))).json());
 const order=async(id,user=buyer)=>(await(await status(user.request,root+'/'+id,200)).json());
 const balance=async(user=buyer)=>BigInt((await(await status(user.request,'/api/account/wallet',200)).json()).available);
 const evidence=async(id,user=buyer,ref='QA-'+randomUUID())=>{const o=await order(id,user);return {amountVnd:o.amountVnd,bankReference:ref,receivedAt:new Date().toISOString(),bankAccountLast4:o.bank.accountNumber.slice(-4),reason:'Synthetic isolated receipt attestation; no real money.',verifiedReceipt:true};};
 const confirm=(id,input,actor=finance,expected=200)=>status(actor.request,adminRoot+'/'+id+'/confirm',expected,post(input));
 async function blockedBy(c){for(let i=0;i<100;i++){if((await pool.query('SELECT count(*)::int n FROM pg_stat_activity WHERE $1=ANY(pg_blocking_pids(pid))',[c.processID])).rows[0].n)return;await delay(25);}assert.fail('Expected observable row-lock wait');}
 let first,firstEvidence;
 await check('Top-up stays closed without verified bank configuration; only super admin may configure',async()=>{
  await status(anonymous,root,401);await status(anonymous,root,401,post({amountVnd:'100000',idempotencyKey:randomUUID()}));
  for(const who of [buyer,finance,moderator]){await status(who.request,configPath,403);await status(who.request,configPath,403,post({enabled:false,verified:false,reason:'Unauthorized configuration attempt'}));}
  await status(buyer.request,root,503,post({amountVnd:'100000',idempotencyKey:randomUUID()}));assert.equal((await pool.query('SELECT count(*)::int n FROM payment_orders WHERE user_id=$1',[buyer.id])).rows[0].n,0);
  const html=await(await status(buyer.request,'/account/wallet/top-up',200)).text();assert.ok(html.includes('Nạp điểm chưa được mở'));
  await status(admin.request,configPath,400,post({...bank,reason:'Reject test-mode injection through public config endpoint'}));
 });
 await seed();
 await check('Order creation is authorized, bounded, idempotent and never credits a pending balance',async()=>{
  for(const field of ['userId','points','status','rateVersion'])await status(buyer.request,root,400,post({amountVnd:'100000',idempotencyKey:randomUUID(),[field]:'injected'}));
  for(const amount of ['0','9900','100001','10000100','1e6'])await status(buyer.request,root,400,post({amountVnd:amount,idempotencyKey:randomUUID()}));
  await status(buyer.request,root,403,{...post({amountVnd:'100000',idempotencyKey:randomUUID()}),headers:{origin:'https://foreign.invalid'}});
  const key=randomUUID(),results=await Promise.all([create(buyer,'100000',key),create(buyer,'100000',key)]);first=results[0].id;assert.equal(results[1].id,first);assert.equal(results.filter(r=>!r.reused).length,1);
  await status(buyer.request,root,409,post({amountVnd:'200000',idempotencyKey:key}));
  assert.equal(await balance(),0n);assert.equal((await pool.query('SELECT count(*)::int n FROM wallets WHERE user_id=$1',[buyer.id])).rows[0].n,0);
  const o=await order(first);assert.equal(o.points,'1000');assert.equal(o.expiresAt?Date.parse(o.expiresAt)-Date.parse(o.createdAt):0,86400000);assert.equal(o.testEnvironment,true);assert.equal(o.bank.testOnly,true);
  assert.equal((await pool.query("SELECT count(*)::int n FROM payment_events WHERE payment_order_id=$1 AND event_type='order.created'",[first])).rows[0].n,1);
  await status(other.request,root+'/'+first,404);await status(buyer.request,adminRoot+'/'+first,403);await status(moderator.request,adminRoot,403);
  await status(buyer.request,root+'?userId='+other.id,400);assert.equal((await(await status(other.request,root,200)).json()).total,0);
 });
 await check('Financial confirmation rejects wrong roles, self-review, bad evidence, amount, recipient and receipt time',async()=>{
  firstEvidence=await evidence(first);
  await status(anonymous,adminRoot+'/'+first+'/confirm',401,post(firstEvidence));for(const who of [buyer,moderator])await confirm(first,firstEvidence,who,403);
  await status(finance.request,adminRoot+'/'+first+'/confirm',403,{...post(firstEvidence),headers:{origin:'https://foreign.invalid'}});
  for(const extra of [{verifiedReceipt:false},{points:'9999'},{receivedAt:'2026-02-30T12:00:00Z'}])await confirm(first,{...firstEvidence,...extra},finance,400);
  for(const extra of [{amountVnd:'100100'},{bankAccountLast4:'FAIL'},{receivedAt:'2000-01-01T00:00:00Z'},{receivedAt:'2099-01-01T00:00:00Z'}])await confirm(first,{...firstEvidence,...extra},finance,409);
  const own=await create(admin);await confirm(own.id,await evidence(own.id,admin),admin,403);
  assert.equal(await balance(),0n);
 });
 await check('Concurrent confirmations credit once with balanced POINT issuance and immutable manual evidence',async()=>{
  const results=await Promise.all([confirm(first,firstEvidence,admin),confirm(first,firstEvidence,finance)]),values=await Promise.all(results.map(r=>r.json()));assert.equal(values.filter(v=>!v.reused).length,1);assert.equal(await balance(),1000n);
  await confirm(first,firstEvidence);await confirm(first,{...firstEvidence,bankReference:'QA-OTHER-'+randomUUID()},finance,409);
  const o=await order(first);assert.equal(o.status,'paid');assert.equal(o.paidAt,firstEvidence.receivedAt);assert.equal(o.evidence,undefined);
  const event=(await pool.query("SELECT * FROM payment_events WHERE payment_order_id=$1 AND event_type='manual.confirmed'",[first])).rows;assert.equal(event.length,1);assert.equal(event[0].signature_valid,false);assert.equal(event[0].processing_status,'processed');
  const ledger=(await pool.query("SELECT id FROM ledger_transactions WHERE idempotency_key=$1 AND status='posted'",['topup:'+first])).rows;assert.equal(ledger.length,1);
  const entries=(await pool.query('SELECT w.unit,w.bucket,w.is_system,e.amount FROM ledger_entries e JOIN wallets w ON w.id=e.wallet_id WHERE e.transaction_id=$1 ORDER BY e.amount',[ledger[0].id])).rows;
  assert.equal(entries.length,2);assert.deepEqual(entries.map(e=>e.unit),['POINT','POINT']);assert.equal(entries.reduce((s,e)=>s+BigInt(e.amount),0n),0n);assert.equal(entries[0].bucket,'issuance');assert.equal(entries[0].is_system,true);
  assert.equal((await pool.query("SELECT count(*)::int n FROM audit_logs WHERE action='topup.confirmed' AND entity_id=$1",[first])).rows[0].n,1);
  assert.equal((await pool.query("SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND type='topup.confirmed'",[buyer.id])).rows[0].n,1);
  const notices=(await pool.query("SELECT user_id, data->>'href' AS href FROM notifications WHERE data->>'orderId'=$1 AND user_id=ANY($2::uuid[])",[first,[buyer.id,admin.id,finance.id,moderator.id,other.id]])).rows;
  assert.equal(notices.length,3);
  assert.deepEqual(new Map(notices.map(n=>[n.user_id,n.href])),new Map([
    [buyer.id,'/account/wallet'],[admin.id,adminRoot+'/'+first],[finance.id,adminRoot+'/'+first],
  ]));
  const paidPage=await(await status(buyer.request,'/account/wallet/top-ups/'+first,200)).text();
  assert.ok(paidPage.includes('Xem tổng điểm'));
  assert.match(paidPage,/<dialog[^>]*>/);
  assert.ok(paidPage.includes('Chúc mừng, bạn đã nạp điểm thành công!'));
  assert.equal((await(await status(finance.request,adminRoot+'/'+first,200)).json()).evidence.payload.bankReference,firstEvidence.bankReference.toUpperCase());
 });
 await check('A bank transaction reference cannot credit two orders even with different admins concurrently',async()=>{
  const a=await create(),b=await create(other),reference='QA-SHARED-'+randomUUID(),ea=await evidence(a.id,buyer,reference),eb=await evidence(b.id,other,reference),before=(await balance())+(await balance(other));
  const results=await Promise.all([finance.request(adminRoot+'/'+a.id+'/confirm',post(ea)),admin.request(adminRoot+'/'+b.id+'/confirm',post(eb))]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal((await balance())+(await balance(other)),before+1000n);
  assert.equal((await pool.query('SELECT count(*)::int n FROM payment_orders WHERE provider=$1 AND provider_reference=$2',['manual_bank_transfer',reference.toUpperCase()])).rows[0].n,1);
 });
 await check('Pending orders retain rate, points and bank snapshot after configuration changes',async()=>{
  const old=await create(buyer,'100100'),before=await order(old.id);await seed('B');const fresh=await create(buyer,'100100'),after=await order(fresh.id),oldAgain=await order(old.id);
  assert.equal(oldAgain.bank.accountName,before.bank.accountName);assert.notEqual(after.bank.version,before.bank.version);assert.notEqual(after.bank.accountName,before.bank.accountName);assert.equal(oldAgain.points,'1001');assert.equal(oldAgain.exchangeRateVersion,before.exchangeRateVersion);
  const originalAmount=await balance();await confirm(old.id,await evidence(old.id));assert.equal(await balance(),originalAmount+1001n);
 });
 await check('Expired and failed orders, missing snapshots and tampered amounts cannot be credited',async()=>{
  const before=await balance();
  for(const state of ['expired','failed']){const o=await create();const e=await evidence(o.id);await pool.query('UPDATE payment_orders SET status=$1 WHERE id=$2',[state,o.id]);await confirm(o.id,e,finance,409);}
  const expired=await create(),end=new Date(Date.now()-3600000),start=new Date(end.getTime()-86400000);await pool.query('UPDATE payment_orders SET created_at=$1,expires_at=$2 WHERE id=$3',[start,end,expired.id]);await pool.query("UPDATE payment_events SET payload=jsonb_set(payload,'{expiresAt}',to_jsonb($1::text)) WHERE payment_order_id=$2 AND event_type='order.created'",[end.toISOString(),expired.id]);
  const expiredView=await order(expired.id);assert.equal(expiredView.overdue,true);await confirm(expired.id,{...firstEvidence,receivedAt:new Date(start.getTime()+3600000).toISOString(),bankReference:'QA-LATE-'+randomUUID()},finance,409);
  const corrupt=await create(),e=await evidence(corrupt.id);await pool.query('UPDATE payment_orders SET points_to_credit=points_to_credit+1 WHERE id=$1',[corrupt.id]);await confirm(corrupt.id,e,finance,409);assert.equal((await order(corrupt.id)).needsReview,true);await pool.query('UPDATE payment_orders SET points_to_credit=points_to_credit-1 WHERE id=$1',[corrupt.id]);
  const legacy=(await pool.query("INSERT INTO payment_orders(user_id,provider,amount_vnd,points_to_credit,exchange_rate_version,expires_at) VALUES ($1,'manual_bank_transfer',100000,1000,1,now()+interval '1 day') RETURNING id",[buyer.id])).rows[0].id;await confirm(legacy,{...firstEvidence,bankReference:'QA-MISSING-'+randomUUID()},finance,409);
  assert.equal(await balance(),before);
 });
 await check('Late posting failures roll back points, order state, evidence, audit and notification; retry is safe',async()=>{
  const o=await create(),e=await evidence(o.id),before=await balance(),c=await pool.connect();await c.query('BEGIN');await c.query('LOCK TABLE notifications IN SHARE MODE');try{await confirm(o.id,e,finance,503);}finally{await c.query('ROLLBACK');c.release();}
  assert.equal(await balance(),before);assert.equal((await order(o.id)).status,'pending');
  assert.equal((await pool.query('SELECT count(*)::int n FROM ledger_transactions WHERE idempotency_key=$1',['topup:'+o.id])).rows[0].n,0);
  assert.equal((await pool.query("SELECT count(*)::int n FROM payment_events WHERE payment_order_id=$1 AND event_type='manual.confirmed'",[o.id])).rows[0].n,0);
  assert.equal((await pool.query("SELECT count(*)::int n FROM audit_logs WHERE entity_id=$1 AND action='topup.confirmed'",[o.id])).rows[0].n,0);
  await confirm(o.id,e);assert.equal(await balance(),before+1000n);
 });
 await check('Creation rollback does not strand an order or snapshot under a retried idempotency key',async()=>{
  const key=randomUUID(),c=await pool.connect();await c.query('BEGIN');await c.query('LOCK TABLE audit_logs IN SHARE MODE');try{await status(buyer.request,root,503,post({amountVnd:'100000',idempotencyKey:key}));}finally{await c.query('ROLLBACK');c.release();}
  assert.equal((await pool.query('SELECT count(*)::int n FROM payment_orders WHERE user_id=$1 AND client_idempotency_key=$2',[buyer.id,key])).rows[0].n,0);assert.equal((await create(buyer,'100000',key)).reused,false);
 });
 await check('Account suspension and permission revocation are rechecked under the same user locks as confirmation',async()=>{
  const o=await create(),e=await evidence(o.id),before=await balance(),c=await pool.connect();await c.query('BEGIN');await c.query("UPDATE users SET status='suspended' WHERE id=$1",[buyer.id]);const pending=finance.request(adminRoot+'/'+o.id+'/confirm',post(e));
  try{await blockedBy(c);await c.query('COMMIT');assert.equal((await pending).status,409);}finally{await c.query('ROLLBACK');await pool.query("UPDATE users SET status='active' WHERE id=$1",[buyer.id]);c.release();}
  const d=await pool.connect();await d.query('BEGIN');await d.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[finance.id]);await d.query("DELETE FROM user_roles WHERE user_id=$1 AND role='finance_operator'",[finance.id]);const denied=finance.request(adminRoot+'/'+o.id+'/confirm',post(e));
  try{await blockedBy(d);await d.query('COMMIT');assert.equal((await denied).status,403);}finally{await d.query('ROLLBACK');await pool.query("INSERT INTO user_roles(user_id,role) VALUES ($1,'finance_operator') ON CONFLICT DO NOTHING",[finance.id]);d.release();}
  assert.equal(await balance(),before);await pool.query("UPDATE users SET status='suspended' WHERE id=$1",[finance.id]);await confirm(o.id,e,finance,403);await pool.query("UPDATE users SET status='active' WHERE id=$1",[finance.id]);
 });
 await check('Payment history filters, user ownership and responsive page routes reflect real records',async()=>{
  const list=await(await status(buyer.request,root+'?q='+first,200)).json();assert.equal(list.total,1);assert.equal(list.rows[0].id,first);assert.equal((await(await status(buyer.request,root+'?q=%25',200)).json()).total,0);
  for(const query of ['page=0','page=1&page=2','status=completed','start=2026-02-30'])await status(buyer.request,root+'?'+query,400);
  for(const path of ['/account/wallet/top-up','/account/wallet/top-ups','/account/wallet/top-ups/'+first]){const html=await(await status(buyer.request,path,200)).text();assert.ok(html.includes('kiểm thử')||html.includes('Kiểm thử'));}
  await status(finance.request,'/admin/payments',200);await status(finance.request,'/admin/payments/'+first,200);await status(admin.request,'/admin/settings',200);
  const ledger=(await pool.query("SELECT id FROM ledger_transactions WHERE reference_type='payment_order' AND reference_id IN (SELECT id FROM payment_orders WHERE user_id=ANY($1::uuid[])) AND status='posted'",[[buyer.id,other.id,admin.id]])).rows;for(const l of ledger)assert.equal((await pool.query('SELECT sum(amount)::text total FROM ledger_entries WHERE transaction_id=$1',[l.id])).rows[0].total,'0');
 });
 await check('QR download enforces ownership and refuses simulated recipients; new transfer references are short and unique',async()=>{
  const pending=await create(),otherOrder=await create(),a=await order(pending.id),b=await order(otherOrder.id);assert.match(a.reference,/^CM[A-Z0-9]{22}$/);assert.notEqual(a.reference,b.reference);
  const path=root+'/'+pending.id+'/qr';await status(anonymous,path,401);await status(other.request,path,404);await status(buyer.request,path,409);
  await status(buyer.request,root+'/'+first+'/qr',409);
  const event=(await pool.query("SELECT payload FROM payment_events WHERE payment_order_id=$1 AND event_type='transfer.reference'",[pending.id])).rows;assert.equal(event.length,1);assert.equal(event[0].payload.reference,a.reference);
  const search=await(await status(buyer.request,root+'?q='+a.reference,200)).json();assert.ok(search.rows.some(r=>r.id===pending.id));
 });
 await check('A 10,000 VND trial top-up uses the new minimum with existing settings and credits only 100 POINT once',async()=>{
  const before=await balance(),key=randomUUID(),trial=await create(buyer,'10000',key);
  const pending=await order(trial.id);assert.equal(pending.amountVnd,'10000');assert.equal(pending.points,'100');assert.equal(await balance(),before);
  const snapshot=(await pool.query("SELECT payload FROM payment_events WHERE payment_order_id=$1 AND event_type='order.created'",[trial.id])).rows[0].payload;
  assert.equal(snapshot.policy.minVnd,'10000');
  const receipt=await evidence(trial.id);await confirm(trial.id,receipt);await confirm(trial.id,receipt);
  assert.equal(await balance(),before+100n);assert.equal((await create(buyer,'10000',key)).id,trial.id);
  assert.equal((await pool.query("SELECT count(*)::int n FROM ledger_transactions WHERE idempotency_key=$1 AND status='posted'",['topup:'+trial.id])).rows[0].n,1);
 });
 if(seedUi){const pending=await create();await mkdir('tmp/topup-ui',{recursive:true});await writeFile('tmp/topup-ui/session.json',JSON.stringify({buyer:{email:buyer.email,password},finance:{email:finance.email,password},admin:{email:admin.email,password},pendingId:pending.id,paidId:first},null,2));console.log('Non-routable synthetic UI fixtures retained locally; no real bank information or credentials printed.');}
 else await disable();
}
