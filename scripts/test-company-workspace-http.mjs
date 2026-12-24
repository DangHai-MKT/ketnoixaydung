import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import dotenv from 'dotenv';
const config=dotenv.parse(readFileSync(new URL('../.env.test.local',import.meta.url)));
const database=new URL(config.DATABASE_URL);assert.ok(['localhost','127.0.0.1'].includes(database.hostname));assert.equal(database.pathname.slice(1),'construction_marketplace_migration_test');
const fixture=JSON.parse(readFileSync(new URL('../tmp/company-workspace-preview.json',import.meta.url)));
const origin='http://localhost:3103';let count=0;
async function test(name,work){await work();console.log('PASS '+name);count++;}
async function login(person){const response=await fetch(origin+'/api/auth/sign-in/email',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({email:person.email,password:fixture.password})});assert.equal(response.status,200);return response.headers.getSetCookie().map(cookie=>cookie.split(';')[0]).join('; ');}
const owner=await login(fixture.owner),buyer=await login(fixture.buyer);
const route='/api/company-workspace';
async function request(path,body,cookie=buyer,extra={}){return fetch(origin+route+path,{method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json',...extra},body:JSON.stringify(body)});}
await test('Anonymous inquiry access is rejected',async()=>assert.equal((await fetch(origin+route+'/inquiries/'+fixture.inquiryId)).status,401));
await test('Foreign-origin submissions are rejected',async()=>assert.equal((await request('/inquiries/'+fixture.inquiryId+'/messages',{id:randomUUID(),body:'Không được gửi'},owner,{Origin:'https://example.invalid'})).status,403));
await test('Malformed form receives a useful client error',async()=>assert.equal((await request('/companies/'+fixture.companyId+'/profile',null,owner)).status,400));
await test('Oversized JSON body is rejected',async()=>assert.equal((await request('/inquiries/'+fixture.inquiryId+'/messages',{id:randomUUID(),body:'x'.repeat(70000)},owner)).status,413));
const inquiry={id:randomUUID(),title:'Khảo sát phương án xây dựng văn phòng',province:'TP. Hồ Chí Minh',timing:'Trong tháng tới',scope:'Cần tư vấn giải pháp xây dựng và lập kế hoạch khảo sát thực tế công trình.',budget:'',phone:''};
await test('Authenticated customer can send a private inquiry',async()=>{const response=await request('/companies/'+fixture.unclaimedId+'/inquiries',inquiry);assert.equal(response.status,200,await response.text());});
await test('HTTP inquiry retry returns the same command result',async()=>{const response=await request('/companies/'+fixture.unclaimedId+'/inquiries',inquiry);assert.equal(response.status,200);assert.equal((await response.json()).id,inquiry.id);});
await test('Owner receives private inquiry and messages as JSON',async()=>{const response=await fetch(origin+route+'/inquiries/'+fixture.inquiryId,{headers:{Cookie:owner}});assert.equal(response.status,200);assert.ok((await response.json()).messages.length>0);});
const claim={id:randomUUID(),position:'Người phụ trách kinh doanh',phone:'0901234567',evidence:'Hồ sơ minh họa cho giao diện xác minh doanh nghiệp trong môi trường localhost.',assetIds:[]};
await test('Claim submission works through the website API',async()=>{const response=await request('/companies/'+fixture.unclaimedId+'/claim',claim);assert.equal(response.status,200,await response.text());});
await test('Private account page is excluded from indexing',async()=>{const response=await fetch(origin+'/account/companies',{headers:{Cookie:owner}});assert.equal(response.status,200);assert.match(await response.text(),/name="robots" content="noindex, nofollow"/);});
console.log(`${count} HTTP integration checks passed.`);
