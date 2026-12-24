import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import dotenv from 'dotenv';
const config=dotenv.parse(readFileSync(new URL('../.env.test.local',import.meta.url))),url=new URL(config.DATABASE_URL);assert.ok(['localhost','127.0.0.1'].includes(url.hostname));assert.equal(url.pathname.slice(1),'construction_marketplace_migration_test');
const fixture=JSON.parse(readFileSync(new URL('../tmp/company-discovery-preview.json',import.meta.url))),origin='http://localhost:3103';let count=0;
async function test(name,work){await work();count++;console.log('PASS '+name);}
const login=await fetch(origin+'/api/auth/sign-in/email',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({email:fixture.buyer.email,password:fixture.password})});assert.equal(login.status,200);const cookie=login.headers.getSetCookie().map(row=>row.split(';')[0]).join('; ');
async function save(id,saved,extra={}){return fetch(origin+'/api/company-shortlist',{method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json',...extra},body:JSON.stringify({id,saved})});}
await test('Anonymous shortlist is protected',async()=>assert.equal((await fetch(origin+'/api/company-shortlist')).status,401));
await test('Cross-origin save is refused',async()=>assert.equal((await save(fixture.companies[1],true,{Origin:'https://example.invalid'})).status,403));
await test('Invalid company ID is rejected',async()=>assert.equal((await save('invalid',true)).status,400));
await test('Saving a public company succeeds over HTTP',async()=>assert.equal((await save(fixture.companies[1],true)).status,200));
await test('Saved list API returns personal records',async()=>{const response=await fetch(origin+'/api/company-shortlist',{headers:{Cookie:cookie}});assert.equal(response.status,200);assert.ok((await response.json()).ids.includes(fixture.companies[1]));});
await test('Saved page renders and prevents indexing',async()=>{const response=await fetch(origin+'/account/companies/saved',{headers:{Cookie:cookie}});assert.equal(response.status,200);const html=await response.text();assert.match(html,/name="robots" content="noindex, nofollow"/);assert.ok(html.includes(fixture.prefix));});
await test('Compare page renders only public companies and is not indexed',async()=>{const response=await fetch(origin+'/find-partners/compare?ids='+[fixture.companies[0],fixture.companies[3]].join(','));assert.equal(response.status,200);const html=await response.text();assert.match(html,/name="robots" content="noindex, nofollow"/);assert.ok(html.includes(fixture.prefix+' 1'));assert.ok(!html.includes(fixture.prefix+' 4'));});
await test('Group filter is carried through search API',async()=>{const response=await fetch(origin+'/api/partner-companies?'+new URLSearchParams({q:fixture.prefix,group:'supplier'}));assert.equal(response.status,200);const data=await response.json();assert.equal(data.pagination.total,1);assert.equal(data.data[0].id,fixture.companies[1]);});
await test('Local specialist page renders useful topic content',async()=>{const response=await fetch(origin+'/doi-tac/pccc/cao-bang');assert.equal(response.status,200);const html=await response.text();assert.match(html,/<h1[^>]*>Đơn vị PCCC tại Cao Bằng<\/h1>/);assert.ok(html.includes('kiểm tra vận hành'));assert.ok(html.includes(fixture.prefix));});
await test('Unknown specialist and province URLs return 404',async()=>{for(const path of ['/doi-tac/not-a-topic/cao-bang','/doi-tac/pccc/not-a-province'])assert.equal((await fetch(origin+path)).status,404);});
await test('Removing a company succeeds over HTTP',async()=>{assert.equal((await save(fixture.companies[1],false)).status,200);const response=await fetch(origin+'/api/company-shortlist',{headers:{Cookie:cookie}});assert.ok(!(await response.json()).ids.includes(fixture.companies[1]));});
console.log(`${count} discovery HTTP checks passed.`);
