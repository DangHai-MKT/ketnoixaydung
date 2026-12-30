// Only synthetic fixtures in the named local test database; no migrations or external calls.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {register} from 'node:module';
import dotenv from 'dotenv';
const env=dotenv.parse(readFileSync(new URL('../.env.test.local',import.meta.url)));
const url=new URL(env.DATABASE_URL);
assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.equal(decodeURIComponent(url.pathname.slice(1)),'construction_marketplace_migration_test');
assert.ok([...url.searchParams.keys()].every(key=>key==='sslmode'));
Object.assign(process.env,env,{CONSTRUCTION_AUTH_TEST:'1',NOTIFICATION_EMAIL_ENABLED:'0'});
const loader=`import {readFile,stat} from 'node:fs/promises';import ts from ${JSON.stringify(import.meta.resolve('typescript'))};export async function resolve(s,c,next){if(s==='server-only')return {url:'data:text/javascript,export {};',shortCircuit:true};if(s.startsWith('.')&&c.parentURL?.endsWith('.ts')){const u=new URL(s,c.parentURL);for(const suffix of ['.ts','/index.ts'])try{const x=new URL(u.href+suffix);if((await stat(x)).isFile())return {url:x.href,shortCircuit:true};}catch{}}return next(s,c);}export async function load(u,c,next){if(u.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+await readFile(new URL(u),'utf8')+';'};if(u.endsWith('.ts'))return {format:'module',shortCircuit:true,source:ts.transpileModule(await readFile(new URL(u),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText};return next(u,c);}`;
register('data:text/javascript,'+encodeURIComponent(loader),import.meta.url);
const {pool}=await import('../db/client.ts');
const {listCompanyDirectory}=await import('../services/company-directory.ts');
const workspace=await import('../services/company-workspace.ts');
const profiles=await import('../services/company-profile.ts');
const stamp=randomUUID(),companyIds=[];let count=0;
async function check(name,work){await work();count++;console.log('PASS '+name);}
async function person(role){const id=randomUUID(),email=`services-${id}@example.invalid`;await pool.query("INSERT INTO users(id,email,display_name,email_verified) VALUES($1,$2,'Doanh nghiệp chuyên môn minh họa',true)",[id,email]);if(role!=='buyer')await pool.query('INSERT INTO user_roles(user_id,role) VALUES($1,$2)',[id,role]);return {id,email,displayName:'Synthetic services',roles:role==='buyer'?['buyer']:['buyer',role],status:'active'};}
try{
 assert.equal((await pool.query('SELECT current_database() name')).rows[0].name,'construction_marketplace_migration_test');
 const owner=await person('buyer'),admin=await person('super_admin');
 async function company(label,profile,published=true,trade='Thi công xây dựng'){
  const id=randomUUID();companyIds.push(id);
  await pool.query('INSERT INTO partner_companies(id,identity_key,name,public_slug,trade,province,source_url,imported_by,published_at,profile) VALUES($1::uuid,$1::text,$2,$3,$4,$5,$6,$7,$8,$9)',[id,stamp+' '+label,'services-demo-'+id,trade,'Hà Nội','https://example.invalid/services',admin.id,published?new Date():null,JSON.stringify(profile)]);return id;
 }
 const declared=await company('Declared',{specialties:'["piling","foundation"]',partnerType:'contractor',work:'Thiết kế được ghi trong nguồn cũ'});
 const legacy=await company('Legacy',{},true,'Nhà thép tiền chế – kết cấu thép');
 const equipment=await company('Equipment',{specialties:'["equipment"]',partnerType:'supplier'});
 await company('Hidden',{specialties:'["piling"]'},false);
 const find=async specialty=>(await listCompanyDirectory({q:stamp,specialty})).data.map(row=>row.id);
 await check('Multiple explicit services are searchable and unpublished companies stay private',async()=>{assert.deepEqual(await find('piling'),[declared]);assert.deepEqual(await find('foundation'),[declared]);assert.deepEqual(await find('equipment'),[equipment]);});
 await check('Legacy imported company text remains searchable without rewriting it',async()=>assert.deepEqual(await find('steel'),[legacy]));
 await check('Explicit services override legacy text inference',async()=>assert.deepEqual(await find('design'),[]));
 const claimId=randomUUID();await workspace.claimCompany(owner,declared,{id:claimId,position:'Đại diện',phone:'0901234567',evidence:'Hồ sơ minh họa trên cơ sở dữ liệu thử nghiệm để kiểm tra luồng chuyên môn.',assetIds:[]});await workspace.reviewCompanyClaim(admin,claimId,{decision:'approve',reason:'Synthetic verification for isolated services test.'});
 const editor=await profiles.companyEditor(owner,declared),updateId=randomUUID();
 const next={...editor.data,specialties:['civil','renovation'],work:'Thi công nhà phố và sửa chữa nhà.'};
 await check('An unrelated account cannot edit service selections',async()=>assert.rejects(()=>profiles.companyEditor(admin,declared),error=>error.status===403));
 await profiles.submitCompanyProfile(owner,declared,updateId,editor.version,next);
 await check('Pending service changes do not affect published search',async()=>{assert.deepEqual(await find('piling'),[declared]);assert.deepEqual(await find('civil'),[]);});
 await profiles.reviewCompanyProfile(admin,updateId,{decision:'approve',reason:'Synthetic service review for isolated test.'});
 await check('Approval publishes multiple services and reloading the editor preserves them',async()=>{assert.deepEqual(await find('civil'),[declared]);assert.deepEqual(await find('renovation'),[declared]);assert.deepEqual(await find('piling'),[]);assert.deepEqual(new Set((await profiles.companyEditor(owner,declared)).data.specialties),new Set(['civil','renovation']));});
 await check('Company hub shows only owned profiles and the latest update for each company',async()=>{
  const hub=await workspace.myCompanyWorkspace(owner);assert.equal(hub.companies.length,1);assert.equal(hub.companies[0].id,declared);assert.equal(hub.companies[0].province,'Hà Nội');assert.equal(hub.updates.length,1);assert.equal(hub.updates[0].status,'approved');
  const current=await profiles.companyEditor(owner,declared),pendingId=randomUUID();
  await profiles.submitCompanyProfile(owner,declared,pendingId,current.version,{...current.data,experience:'Synthetic pending update for hub status verification.'});
  const pendingHub=await workspace.myCompanyWorkspace(owner);assert.equal(pendingHub.updates.length,1);assert.equal(pendingHub.updates[0].id,pendingId);assert.equal(pendingHub.updates[0].status,'pending');assert.equal(pendingHub.companies[0].profile.experience??'','');
  assert.equal((await workspace.myCompanyWorkspace(admin)).companies.length,0);
 });
 if(process.argv.includes('--preview')){
  const {hashPassword}=await import('better-auth/crypto');
  await pool.query('INSERT INTO account(id,account_id,provider_id,user_id,password) VALUES($1,$2::text,$3,$2::uuid,$4)',[randomUUID(),owner.id,'credential',await hashPassword('LocalServicesDemo!2026')]);
  writeFileSync(new URL('../tmp/company-services-preview.json',import.meta.url),JSON.stringify({email:owner.email,companyId:declared},null,2));
  console.log('Preview owner: '+owner.email+'; company: '+declared);
 }
 console.log(`${count} company service integration groups passed; synthetic fixtures remain only in the local test database.`);
}finally{await pool.end();}
