import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import dotenv from 'dotenv';
import pg from 'pg';
const env=dotenv.parse(readFileSync('.env.local')),url=new URL(env.DATABASE_URL);
assert(['127.0.0.1','localhost'].includes(url.hostname));assert.equal(url.pathname,'/construction_marketplace_migration_test');Object.assign(process.env,env);
await import('../../scripts/register-typescript-runtime.mjs');
const {pool}=await import('../../db/client.ts');
const {createProject}=await import('../../services/project-listings.ts');
const {discoverCompanies,discoverProjects}=await import('../../services/content-discovery.ts');
const c=new pg.Client({connectionString:env.DATABASE_URL,password:env.PGPASSWORD||undefined});await c.connect();
try{
  const seller=randomUUID(),tag=randomUUID().slice(0,8),shown=randomUUID(),hidden=randomUUID(),other=randomUUID();
  await c.query('INSERT INTO users(id,email,display_name,email_verified) VALUES($1,$2,$3,true)',[seller,'qa-discovery-'+tag+'@example.invalid','QA discovery '+tag]);
  await c.query("INSERT INTO user_roles(user_id,role) VALUES($1,'seller') ON CONFLICT DO NOTHING",[seller]);
  await c.query("INSERT INTO seller_profiles(user_id,seller_type,legal_name,verification_status) VALUES($1,'individual','QA discovery','verified')",[seller]);
  for(const [id,province,publicName,publish]of [[shown,'Hà Nội','QA công khai '+tag,true],[hidden,'Hà Nội','PRIVATE_COMPANY_'+tag,false],[other,'Đồng Nai','QA khác địa bàn '+tag,true]])await c.query("INSERT INTO partner_companies(id,identity_key,name,trade,province,source_url,imported_by,published_at) VALUES($1,$2,$3,'PCCC; Thi công nhà xưởng',$4,'https://example.invalid/qa',$5,CASE WHEN $6 THEN now() END)",[id,'qa-discovery-'+id,publicName,province,seller,publish]);
  const suggestions=await discoverCompanies('HN','PCCC');
  assert(suggestions.some(row=>row.title==='QA công khai '+tag));assert(!JSON.stringify(suggestions).includes('PRIVATE_COMPANY'));assert(!suggestions.some(row=>row.title==='QA khác địa bàn '+tag));
  assert.deepEqual(Object.keys(suggestions[0]).sort(),['description','href','label','title']);
  assert(!(await discoverCompanies('HN','PCCC',shown)).some(row=>row.title==='QA công khai '+tag));
  const actor={id:seller,status:'active',roles:['seller'],email:'qa@example.invalid',displayName:'QA'};
  const base={category:'industrial',provinceCode:'HN',projectStage:'Thiết kế',publicSummary:'Dự án giả lập để kiểm tra liên kết nội dung công khai.',pricePoints:'0',privateData:{exactLocation:'PRIVATE_EXACT_LOCATION_'+tag},rightsConfirmed:true,rightsDeclaration:'Dữ liệu kiểm thử được phép dùng.'};
  const published=await createProject(actor,{...base,requestId:randomUUID(),title:'QA cơ hội công khai '+tag});
  await createProject(actor,{...base,requestId:randomUUID(),title:'PRIVATE_DRAFT_'+tag});
  await c.query("UPDATE project_versions SET submission_status='published',approved_at=now() WHERE project_id=$1",[published.id]);
  await c.query("UPDATE projects SET status='published',current_version=1,working_version=NULL,published_at=now() WHERE id=$1",[published.id]);
  const opportunities=await discoverProjects('HN','Nhà xưởng');assert(opportunities.some(row=>row.title==='QA cơ hội công khai '+tag));assert(!JSON.stringify(opportunities).includes('PRIVATE_DRAFT'));assert(!JSON.stringify(opportunities).includes('PRIVATE_EXACT_LOCATION'));
  await c.query("UPDATE users SET status='suspended' WHERE id=$1",[seller]);
  // A new request context would clear React's request cache; the query is not globally cached.
  const {listPublicProjects}=await import('../../services/public-projects.ts');assert(!(await listPublicProjects(new URLSearchParams({q:tag}))).data.some(row=>row.id===published.id));
  console.log('PASS public-only company/project suggestions, same-area and specialty matching, excluded current company, draft/private-data isolation and suspended project exclusion.');
}finally{await c.end();await pool.end();}
