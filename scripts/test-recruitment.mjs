// Creates only isolated local fixtures. Never connects to the deployed database.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomUUID,randomBytes} from 'node:crypto';
import dotenv from 'dotenv';
import pg from 'pg';
import {applyRecruitment} from './apply-recruitment.mjs';
const config=dotenv.parse(readFileSync('.env.test.local'));
const url=new URL(config.DATABASE_URL),database='construction_marketplace_migration_test';assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));assert.equal(decodeURIComponent(url.pathname.slice(1)),database);Object.assign(process.env,config);
await import('./register-typescript-runtime.mjs');
const connection=new pg.Client({connectionString:config.DATABASE_URL,password:config.PGPASSWORD||undefined});await connection.connect();
const ids=[],companies=[],jobIds=[],keep=process.argv.includes('--preview');let application,count=0;
const check=async(name,fn)=>{await fn();count++;console.log('PASS '+name);};const denied=(fn,status)=>assert.rejects(fn,e=>e.status===status);
try{
 await check('Migration refuses wrong target',()=>assert.rejects(()=>applyRecruitment(connection,'wrong_database'),/WRONG_DATABASE/));
 await applyRecruitment(connection,database);await check('Migration is repeatable',async()=>assert.equal(await applyRecruitment(connection,database),'ALREADY_APPLIED'));
 application=await import('../db/client.ts');const api=await import('../services/recruitment.ts');
 async function user(name,role='buyer',verified=true){const id=randomUUID();ids.push(id);const email=`job-${id}@example.invalid`;await connection.query('INSERT INTO users(id,email,display_name,email_verified) VALUES($1,$2,$3,$4)',[id,email,name,verified]);if(role!=='buyer')await connection.query('INSERT INTO user_roles(user_id,role) VALUES($1,$2)',[id,role]);return {id,email,displayName:name,status:'active',roles:role==='buyer'?['buyer']:['buyer',role]};}
 const owner=await user('Doanh nghiệp minh họa'),other=await user('Ứng viên minh họa'),admin=await user('Quản trị minh họa','super_admin'),unverified=await user('Chưa xác minh','buyer',false);
 const companyId=randomUUID();companies.push(companyId);await connection.query("INSERT INTO partner_companies(id,identity_key,name,trade,province,source_url,profile,imported_by,published_at,public_slug) VALUES($1,$2,'Công ty xây dựng minh họa – dữ liệu kiểm thử','Xây dựng','TP. Hồ Chí Minh','https://example.invalid','{}',$3,now(),$4)",[companyId,'job-fixture-'+companyId,admin.id,'cong-ty-minh-hoa-'+companyId]);
 const claim=randomUUID();await connection.query("INSERT INTO company_claims(id,company_id,user_id,position,phone,evidence,status,reviewer_id,reviewed_at) VALUES($1,$2,$3,'Giám đốc','0909123456','Hồ sơ thử nghiệm cục bộ đã xác minh','approved',$4,now())",[claim,companyId,owner.id,admin.id]);await connection.query('INSERT INTO company_owners(company_id,user_id,claim_id,granted_by) VALUES($1,$2,$3,$4)',[companyId,owner.id,claim,admin.id]);
 const id=randomUUID();jobIds.push(id);const deadline=new Date(Date.now()+20*86400000).toISOString().slice(0,10);
 function form(revision=0,change={}){return new Map(Object.entries({id,revision:String(revision),companyId,title:'Kỹ sư giám sát công trình – minh họa',trade:'engineer',province:'TP. Hồ Chí Minh',address:'Công trình minh họa, phường Bình Thạnh',quantity:'2',employmentType:'FULL_TIME',salaryMin:'15000000',salaryMax:'22000000',deadline,description:'Giám sát thi công, kiểm tra chất lượng và phối hợp với các đội tại công trường. Đây là tin minh họa cục bộ.',requirements:'Có kinh nghiệm đọc bản vẽ và làm việc tại công trường.',benefits:'Lương theo năng lực. Trao đổi rõ điều kiện làm việc và hỗ trợ.',contactName:'Nguyễn Minh',phone:'0909123456',email:'jobs@example.invalid',zalo:'https://zalo.me/0909123456',...change}));}
 await check('Only verified owners may post',async()=>{await denied(()=>api.saveJob(other,form()),403);await denied(()=>api.saveJob(unverified,form()),403);});
 await api.saveJob(owner,form());let row=await api.manageJob(owner,id);const slug=row.job.slug;
 await check('Pending jobs hidden from public and sitemap',async()=>{assert.equal(await api.getPublicJob(slug),null);assert.ok(!(await api.jobSitemap(1000)).some(j=>j.slug===slug));});
 await check('Admin receives pending notification',async()=>assert.equal((await connection.query("SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND type='recruitment.pending' AND data->>'href'=$2",[admin.id,'/admin/recruitment/'+id])).rows[0].n,1));
 await check('Other account cannot read private job or approve',async()=>{await denied(()=>api.manageJob(other,id),403);await denied(()=>api.changeJob(other,id,1,'approve'),403);});
 await check('Owner cannot self-approve despite a forged role',()=>denied(()=>api.changeJob({...owner,roles:['super_admin']},id,1,'approve'),403));
 await api.changeJob(admin,id,1,'approve');
 await check('Approved jobs appear with filters and sitemap',async()=>{assert.ok(await api.getPublicJob(slug));const result=await api.listPublicJobs({q:'Kỹ sư',province:'TP. Hồ Chí Minh',trade:'engineer',salary:'15000000'});assert.ok(result.rows.some(r=>r.id===id));assert.ok((await api.jobSitemap(1000)).some(j=>j.slug===slug));});
 await check('Wrong salary or province does not match',async()=>{assert.ok(!(await api.listPublicJobs({salary:'20000000'})).rows.some(r=>r.id===id));assert.ok(!(await api.listPublicJobs({province:'Hà Nội'})).rows.some(r=>r.id===id));});
 await check('Review notifies employer',async()=>assert.equal((await connection.query("SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND type='recruitment.reviewed'",[owner.id])).rows[0].n,1));
 await api.reportJob(other,id,'Tin cần kiểm tra thông tin địa điểm tuyển dụng.');await check('Reports notify moderators and prevent duplicates',async()=>{assert.equal((await api.jobReports(admin,id)).length,1);await denied(()=>api.reportJob(other,id,'Báo cáo lặp lại cùng một tin tuyển dụng.'),409);});
 await check('Stale employer edit is rejected',()=>denied(()=>api.saveJob(owner,form(1)),409));
 await api.saveJob(owner,form(2,{title:'Kỹ sư giám sát công trình – cập nhật'}));
 await check('Editing hides public version until reviewed',async()=>{assert.equal(await api.getPublicJob(slug),null);await denied(()=>api.changeJob(admin,id,2,'approve'),409);});
 await api.changeJob(admin,id,3,'reject','Bổ sung chi tiết về địa điểm và chế độ làm việc.');await check('Rejected job remains private',async()=>assert.equal(await api.getPublicJob(slug),null));
 await api.saveJob(owner,form(4));await api.changeJob(admin,id,5,'approve');
 await connection.query("UPDATE recruitment_jobs SET expires_at=now()-interval '1 second' WHERE id=$1",[id]);await check('Expired jobs disappear immediately',async()=>{assert.equal(await api.getPublicJob(slug),null);assert.ok(!(await api.jobSitemap(1000)).some(j=>j.slug===slug));});
 await api.saveJob(owner,form(6));await api.changeJob(admin,id,7,'approve');await api.changeJob(owner,id,8,'close');await check('Filled job stops applications',async()=>assert.equal(await api.getPublicJob(slug),null));
 await api.saveJob(owner,form(9));await api.changeJob(admin,id,10,'approve');await connection.query("UPDATE users SET status='suspended' WHERE id=$1",[owner.id]);await check('Suspended company owner loses posting and public visibility',async()=>{assert.equal(await api.getPublicJob(slug),null);await denied(()=>api.saveJob(owner,form(11)),403);});await connection.query("UPDATE users SET status='active' WHERE id=$1",[owner.id]);
 if(keep){const {hashPassword}=await import('better-auth/crypto');const password=randomBytes(18).toString('base64url');for(const person of [owner,admin])await connection.query("INSERT INTO account(id,account_id,provider_id,user_id,password) VALUES($1,$2::text,'credential',$2::uuid,$3)",[randomUUID(),person.id,await hashPassword(password)]);mkdirSync('tmp/recruitment',{recursive:true});writeFileSync('tmp/recruitment/preview.json',JSON.stringify({owner,admin,password,companyId,id,slug,ids,companies},null,2));}
 const {factoryJobTrades}=await import('../lib/recruitment/model.ts');
 await check('Every factory occupation can be saved, approved and filtered in PostgreSQL',async()=>{
  for(const trade of Object.keys(factoryJobTrades)){
   const factoryId=randomUUID();jobIds.push(factoryId);
   await api.saveJob(owner,form(0,{id:factoryId,trade,title:factoryJobTrades[trade]}));
   await api.changeJob(admin,factoryId,1,'approve');
   const row=await api.manageJob(owner,factoryId);
   assert.equal((await api.getPublicJob(row.job.slug)).job.trade,trade);
   assert.ok((await api.listPublicJobs({trade},companyId)).rows.some(j=>j.id===factoryId));
  }
 });
 const {officeJobTrades}=await import('../lib/recruitment/model.ts');
 await check('Office occupations can update existing jobs, pass review and appear in search',async()=>{
  for(const [index,trade] of Object.keys(officeJobTrades).entries()){
   const officeId=jobIds[index+1];
   await api.saveJob(owner,form(2,{id:officeId,trade,title:officeJobTrades[trade]}));
   await api.changeJob(admin,officeId,3,'approve');
   const row=await api.manageJob(owner,officeId);
   assert.equal((await api.getPublicJob(row.job.slug)).job.trade,trade);
   assert.ok((await api.listPublicJobs({trade},companyId)).rows.some(j=>j.id===officeId));
  }
 });
 console.log(`${count} recruitment integration checks passed.`);
}finally{
 if(!keep&&ids.length){await connection.query("DELETE FROM notifications WHERE user_id=ANY($1::uuid[]) OR (type LIKE 'recruitment.%' AND data->>'href'=ANY($2::text[]))",[ids,jobIds.flatMap(id=>['/admin/recruitment/'+id,'/account/recruitment/'+id])]);await connection.query('DELETE FROM audit_logs WHERE actor_id=ANY($1::uuid[])',[ids]);await connection.query('DELETE FROM recruitment_jobs WHERE id=ANY($1::uuid[])',[jobIds]);await connection.query('DELETE FROM company_owners WHERE company_id=ANY($1::uuid[])',[companies]);await connection.query('DELETE FROM company_claims WHERE company_id=ANY($1::uuid[])',[companies]);await connection.query('DELETE FROM partner_companies WHERE id=ANY($1::uuid[])',[companies]);await connection.query('DELETE FROM user_roles WHERE user_id=ANY($1::uuid[])',[ids]);await connection.query('DELETE FROM users WHERE id=ANY($1::uuid[])',[ids]);}
 await connection.end();if(application)await application.closeDatabase();
}
