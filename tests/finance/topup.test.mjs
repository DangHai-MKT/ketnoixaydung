import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const url=source=>'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64');
const permissions=url(await readFile(new URL('../../lib/auth/permissions.ts',import.meta.url),'utf8'));
const money=url((await readFile(new URL('../../lib/finance/money.ts',import.meta.url),'utf8')).replace('../auth/permissions',permissions));
const {approvedTopupPolicy,approvedTopupRate,previousTopupPolicy,legacyTopupPolicy,topupCreationPolicy,topupPoints}=await import(money);
const {topupInput,confirmationInput,bankInstructions,bankConfigurationInput,paymentQuery}=await import(url((await readFile(new URL('../../lib/finance/topup.ts',import.meta.url),'utf8')).replace('../auth/permissions',permissions).replace('./money',money)));
test('Top-up conversion is exact, bounded and cannot silently change the approved ratio or policy',()=>{
 const previousRate={amountVnd:100000,points:100};
 assert.equal(topupPoints('100000',approvedTopupRate,approvedTopupPolicy).points,'1000');
 assert.equal(topupPoints('100100',approvedTopupRate,approvedTopupPolicy).points,'1001');
 assert.equal(topupPoints('10000000',approvedTopupRate,approvedTopupPolicy).points,'100000');
 assert.equal(topupPoints('100000',previousRate,legacyTopupPolicy).points,'100');
 assert.equal(topupPoints('101000',previousRate,legacyTopupPolicy).points,'101');
 assert.equal(topupPoints('10000000',previousRate,legacyTopupPolicy).points,'10000');
 assert.throws(()=>topupPoints('100100',previousRate,legacyTopupPolicy));
 for(const amount of ['0','9900','100001','10000100','1e6','100000.1','9007199254740993'])assert.throws(()=>topupPoints(amount,approvedTopupRate,approvedTopupPolicy));
 assert.throws(()=>topupPoints('100000',{amountVnd:100000,points:2000},approvedTopupPolicy));
 assert.throws(()=>topupPoints('100000',previousRate,approvedTopupPolicy));
 assert.throws(()=>topupPoints('100000',approvedTopupRate,legacyTopupPolicy));
 assert.throws(()=>topupPoints('100000',approvedTopupRate,{...approvedTopupPolicy,expiresHours:1}));
 assert.equal(topupPoints('100000',{amountVnd:200000,points:2000},approvedTopupPolicy).points,'1000');
});
test('Order and evidence inputs reject identity, amount, state, point and permission injection',()=>{
 const order={amountVnd:'100000',idempotencyKey:'stable-topup'};
 assert.deepEqual(topupInput(order),{...order,expectedRateVersion:undefined});
 assert.equal(topupInput({...order,expectedRateVersion:2}).expectedRateVersion,2);
 assert.throws(()=>topupInput({...order,expectedRateVersion:'2'}));
 for(const key of ['userId','points','status','rateVersion','verified'])assert.throws(()=>topupInput({...order,[key]:'injected'}));
 for(const value of [null,[],{...order,amountVnd:100000},{...order,idempotencyKey:' '},{...order,idempotencyKey:'bad\nkey'}])assert.throws(()=>topupInput(value));
 const evidence={amountVnd:'100000',bankReference:'qa-test',receivedAt:'2026-11-01T12:00:00+07:00',bankAccountLast4:'OUNT',reason:'Synthetic verified evidence',verifiedReceipt:true};
 assert.equal(confirmationInput(evidence).bankReference,'QA-TEST');assert.equal(confirmationInput(evidence).receivedAt,'2026-11-01T05:00:00.000Z');
 for(const bad of [{verifiedReceipt:false},{receivedAt:'2026-02-30T12:00:00Z'},{receivedAt:'2026-11-01T12:00:00'},{bankReference:'bad<script>'},{points:'9999'}])assert.throws(()=>confirmationInput({...evidence,...bad}));
});
test('Unverified bank instructions and simulation outside an explicitly isolated test context fail closed',()=>{
 const bank={enabled:true,verified:true,bankName:'MÔ PHỎNG KIỂM THỬ',accountName:'KHÔNG CHUYỂN TIỀN',accountNumber:'TEST-ONLY-NOT-A-BANK-ACCOUNT',testOnly:true};
 assert.throws(()=>bankInstructions(bank));assert.equal(bankInstructions(bank,true).testOnly,true);assert.throws(()=>bankInstructions({...bank,verified:false},true));
 assert.throws(()=>bankConfigurationInput({...bank,reason:'Configuration test reason'}));
 assert.equal(bankConfigurationInput({enabled:false,verified:false,reason:'Temporarily disable topups'}).bank.enabled,false);
});
test('Payment filters reject cross-user selectors and preserve Vietnam date boundaries',()=>{
 for(const q of ['userId=other','page=0','page=1&page=2','status=completed','start=2026-02-30','q=a&q=b','start=2026-11-02&end=2026-11-01'])assert.throws(()=>paymentQuery(new URLSearchParams(q)));
 const q=paymentQuery(new URLSearchParams('start=2026-11-01&end=2026-11-01&status=expired'));assert.equal(q.from.toISOString(),'2026-10-31T17:00:00.000Z');assert.equal(q.until.toISOString(),'2026-11-01T17:00:00.000Z');
});


test('Trial top-up issues exactly 100 POINT for 10,000 VND without changing historical snapshots',()=>{
 assert.equal(topupPoints('10000',approvedTopupRate,approvedTopupPolicy).points,'100');
 assert.equal(topupPoints('10100',approvedTopupRate,approvedTopupPolicy).points,'101');
 assert.equal(topupPoints('99900',approvedTopupRate,approvedTopupPolicy).points,'999');
 for(const amount of ['9999','9900','10001','10000001'])assert.throws(()=>topupPoints(amount,approvedTopupRate,approvedTopupPolicy));
 assert.equal(topupCreationPolicy(approvedTopupRate,{...previousTopupPolicy,version:7}),approvedTopupPolicy);
 assert.equal(topupPoints('100000',approvedTopupRate,{...previousTopupPolicy,version:7}).points,'1000');
 assert.throws(()=>topupPoints('10000',approvedTopupRate,previousTopupPolicy));
 for(const patch of [{minVnd:'1'},{maxVnd:'999999999'},{stepVnd:'1'},{ledgerModel:'unapproved'},{expiresHours:1}])assert.throws(()=>topupCreationPolicy(approvedTopupRate,{...previousTopupPolicy,...patch}));
 assert.equal(topupCreationPolicy({amountVnd:100000,points:100},legacyTopupPolicy),legacyTopupPolicy);
});
