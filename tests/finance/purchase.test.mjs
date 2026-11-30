import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const url=source=>'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64');
const permissions=url(await readFile(new URL('../../lib/auth/permissions.ts',import.meta.url),'utf8'));
// Resolve the project's validator dependencies without loading a server or DB.
const workflow=url((await readFile(new URL('../../lib/seller/workflow.ts',import.meta.url),'utf8')).replace('../auth/permissions',permissions));
const validation=url((await readFile(new URL('../../lib/seller/validation.ts',import.meta.url),'utf8')).replace('../auth/permissions',permissions).replace('./workflow',workflow));
const {purchaseInput,purchasePolicy,purchaseHistoryQuery}=await import(url((await readFile(new URL('../../lib/finance/purchase.ts',import.meta.url),'utf8')).replace('../auth/permissions',permissions).replace('../seller/validation',validation)));
test('Purchase API accepts only an immutable version and bounded stable key; identity and amount injection fail',()=>{
 const valid={projectVersionId:'12345678-1234-1234-1234-123456789012',idempotencyKey:'stable-key'};
 assert.deepEqual(purchaseInput(valid),valid);
 for(const input of [null,[],{...valid,idempotencyKey:' '},{...valid,idempotencyKey:'x'.repeat(151)},{...valid,projectVersionId:'invalid'},...['buyerId','sellerId','price','pricePoints','balance','role'].map(key=>({...valid,[key]:'injected'}))])assert.throws(()=>purchaseInput(input));
});
test('Purchase history rejects duplicate filters, foreign owner selectors and invalid pages',()=>{
 for(const q of ['buyerId=other','page=0','page=10001','page=1&page=2','q=a&q=b'])assert.throws(()=>purchaseHistoryQuery(new URLSearchParams(q)));
 assert.deepEqual(purchaseHistoryQuery(new URLSearchParams('page=2&q=nh%C3%A0')),{page:2,q:'nhà'});
});
test('Purchase settings reject overlaps, missing policies and out-of-bounds fee/hold changes',()=>{
 const settings=[{key:'platform_fee',version:1,value:{feeBps:1000}},{key:'seller_hold_period',version:1,value:{days:7}}];
 assert.equal(purchasePolicy(settings).feeBps,1000);assert.equal(purchasePolicy(settings).holdDays,7);
 for(const input of [[],settings.slice(0,1),[...settings,settings[0]],[{...settings[0],value:{feeBps:10001}},settings[1]],[settings[0],{...settings[1],value:{days:366}}]])assert.throws(()=>purchasePolicy(input));
 assert.equal(purchasePolicy([{...settings[0],value:{feeBps:0}},{...settings[1],value:{days:0}}]).feeBps,0);
 assert.equal(purchasePolicy([{...settings[0],value:{feeBps:1250}},{...settings[1],value:{days:14}}]).holdDays,14);
 const price=1001n,fee=price*BigInt(purchasePolicy(settings).feeBps)/10000n;
 assert.equal(fee,100n);assert.equal(price-fee,901n);
});
