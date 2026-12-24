// Integration fixtures are restricted to the existing isolated local database.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {register} from 'node:module';
import dotenv from 'dotenv';
import pg from 'pg';
import {applyCompanyWorkspace} from './apply-company-workspace.mjs';
const config=dotenv.parse(readFileSync(new URL('../.env.test.local',import.meta.url)));
const url=new URL(config.DATABASE_URL),database='construction_marketplace_migration_test';
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));assert.equal(url.pathname.slice(1),database);
Object.assign(process.env,config,{PROJECT_STORAGE_DRIVER:'local',PROJECT_PRIVATE_STORAGE_DIR:new URL('../tmp/company-test-files',import.meta.url).pathname.replace(/^\/(\w:)/,'$1')});
const loader=`import {readFile,stat} from 'node:fs/promises';import ts from ${JSON.stringify(import.meta.resolve('typescript'))};export async function resolve(s,c,next){if(s==='server-only')return {url:'data:text/javascript,export {};',shortCircuit:true};if(s.startsWith('.')&&c.parentURL?.endsWith('.ts')){const u=new URL(s,c.parentURL);for(const suffix of ['.ts','/index.ts'])try{const x=new URL(u.href+suffix);if((await stat(x)).isFile())return {url:x.href,shortCircuit:true};}catch{}}return next(s,c);}export async function load(u,c,next){if(u.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+await readFile(new URL(u),'utf8')+';'};if(u.endsWith('.ts'))return {format:'module',shortCircuit:true,source:ts.transpileModule(await readFile(new URL(u),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText};return next(u,c);}`;
register('data:text/javascript,'+encodeURIComponent(loader),import.meta.url);
const connection=new pg.Client({connectionString:config.DATABASE_URL});await connection.connect();
let application;
const userIds=[],companyIds=[];let count=0;
async function test(name,work){await work();console.log('PASS '+name);count++;}
async function deny(work,status){await assert.rejects(work,error=>error.status===status);}
const keep=process.argv.includes('--preview');
try{
  await test('Migration refuses unexpected database',()=>assert.rejects(()=>applyCompanyWorkspace(connection,'incorrect_database'),/WRONG_DATABASE/));
  await applyCompanyWorkspace(connection,database);
  await test('Migration is repeatable',async()=>assert.equal(await applyCompanyWorkspace(connection,database),'ALREADY_APPLIED'));
  application=await import('../db/client.ts');
  const workspace=await import('../services/company-workspace.ts'),profiles=await import('../services/company-profile.ts'),inquiries=await import('../services/company-inquiries.ts');
  const {profileFromCompany}=await import('../lib/site/company-workspace.ts');
  async function actor(name,role='buyer',verified=true){const id=randomUUID();userIds.push(id);const email='cw-'+name+'-'+id.slice(0,8)+'@example.invalid';await connection.query('INSERT INTO users(id,email,display_name,email_verified) VALUES($1,$2,$3,$4)',[id,email,'Demo '+name,verified]);if(role!=='buyer')await connection.query('INSERT INTO user_roles(user_id,role) VALUES($1,$2)',[id,role]);return {id,email,displayName:'Demo '+name,status:'active',roles:role==='buyer'?['buyer']:['buyer',role]};}
  const owner=await actor('doanh-nghiep'),admin=await actor('quan-tri','super_admin'),buyer=await actor('khach-hang'),stranger=await actor('nguoi-khac'),unverified=await actor('chua-xac-minh','buyer',false);
  async function company(name){const id=randomUUID();companyIds.push(id);await connection.query('INSERT INTO partner_companies(id,identity_key,name,public_slug,trade,province,source_url,imported_by,published_at,profile) VALUES($1,$2,$3,$4,$5,$6,$7,$8,now(),$9)',[id,id,name,'demo-cong-ty-'+id,'Xây dựng nhà xưởng','TP. Hồ Chí Minh','https://example.invalid/company',admin.id,JSON.stringify({experience:'Doanh nghiệp minh họa trong môi trường kiểm thử.'})]);return id;}
  const companyId=await company('Công ty Xây dựng An Phát · Hồ sơ minh họa'),unclaimedId=await company('Công ty chưa có đại diện · Minh họa');
  const claim={id:randomUUID(),position:'Giám đốc',phone:'0901234567',evidence:'Tôi là đại diện công ty. Đề nghị liên hệ đối chiếu giấy phép và email doanh nghiệp.',assetIds:[]};
  await test('Unverified member cannot claim company',()=>deny(()=>workspace.claimCompany(unverified,companyId,{...claim,id:randomUUID()}),403));
  await workspace.claimCompany(owner,companyId,claim);
  await test('Claim retry creates one request',async()=>{await workspace.claimCompany(owner,companyId,claim);assert.equal((await connection.query('SELECT count(*)::int AS n FROM company_claims WHERE company_id=$1',[companyId])).rows[0].n,1);});
  await test('Applicant cannot review own claim',()=>deny(()=>workspace.reviewCompanyClaim({...owner,roles:['super_admin']},claim.id,{decision:'approve',reason:'Đã kiểm tra giấy phép và quyền đại diện.'}),403));
  await workspace.reviewCompanyClaim(admin,claim.id,{decision:'approve',reason:'Đã kiểm tra giấy phép và quyền đại diện.'});
  await test('Approved ownership does not grant seller role',async()=>{assert.equal((await workspace.myCompanyWorkspace(owner)).companies.length,1);assert.equal((await connection.query("SELECT count(*)::int AS n FROM user_roles WHERE user_id=$1 AND role='seller'",[owner.id])).rows[0].n,0);});
  await test('Stranger cannot edit company',()=>deny(()=>profiles.companyEditor(stranger,companyId),403));
  const {default:sharp}=await import('sharp');const png=await sharp({create:{width:320,height:180,channels:3,background:'#1a5686'}}).png().toBuffer();
  const asset=await profiles.uploadCompanyAsset(owner,companyId,'profile',new File([png],'nha-xuong-minh-hoa.png',{type:'image/png'}));
  await test('Unpublished media is private',()=>deny(()=>profiles.readCompanyAsset(null,asset.id),404));
  const proof=await profiles.uploadCompanyAsset(buyer,unclaimedId,'claim',new File([png],'giay-to-rieng.png',{type:'image/png'}));
  const editor=await profiles.companyEditor(owner,companyId);const next={...editor.data,experience:'Thi công nhà xưởng, kết cấu thép và hoàn thiện công trình. Nội dung minh họa.',assetIds:[asset.id],portfolio:[{name:'Nhà xưởng An Phát · Minh họa',role:'Nhà thầu chính',year:'2026',description:'Hình ảnh và công trình chỉ phục vụ kiểm thử giao diện.',imageId:asset.id}]};
  const updateId=randomUUID();await profiles.submitCompanyProfile(owner,companyId,updateId,editor.version,next);
  await test('Pending changes preserve public profile',async()=>assert.notEqual((await profiles.companyEditor(owner,companyId)).company.profile.experience,next.experience));
  await test('Profile retry is idempotent',()=>profiles.submitCompanyProfile(owner,companyId,updateId,editor.version,next));
  await profiles.reviewCompanyProfile(admin,updateId,{decision:'approve',reason:'Đã kiểm tra nội dung và tài liệu hồ sơ năng lực.'});
  await test('Only approved media becomes public',async()=>{assert.equal((await profiles.readCompanyAsset(null,asset.id)).bytes.length>0,true);await deny(()=>profiles.readCompanyAsset(null,proof.id),404);});
  await test('Proof cannot be published as capability media',async()=>{const current=await profiles.companyEditor(owner,companyId);await deny(()=>profiles.submitCompanyProfile(owner,companyId,randomUUID(),current.version,{...next,assetIds:[proof.id],portfolio:[]}),400);});
  const inquiry={id:randomUUID(),title:'Cần nhà thầu thi công nhà xưởng',province:'TP. Hồ Chí Minh',timing:'Khởi công tháng tới',budget:'Trao đổi theo phạm vi',phone:'0909876543',scope:'Cần tư vấn phương án thi công nhà xưởng diện tích 2.000 m² và dự toán sơ bộ.'};
  await inquiries.sendCompanyInquiry(buyer,companyId,inquiry);
  await test('Inquiry retry creates one record',async()=>{await inquiries.sendCompanyInquiry(buyer,companyId,inquiry);assert.equal((await inquiries.listCompanyInquiries(buyer)).length,1);});
  await test('Unrelated account cannot read inquiry',()=>deny(()=>inquiries.getCompanyInquiry(stranger,inquiry.id),404));
  const message={id:randomUUID(),body:'Cảm ơn anh/chị. Công ty có thể khảo sát và gửi phương án sơ bộ.'};await inquiries.replyCompanyInquiry(owner,inquiry.id,message);await inquiries.replyCompanyInquiry(owner,inquiry.id,message);
  await test('Message retries do not duplicate',async()=>assert.equal((await inquiries.getCompanyInquiry(buyer,inquiry.id)).messages.length,1));
  await test('Both parties can reply concurrently without deadlock',async()=>{await Promise.all([inquiries.replyCompanyInquiry(owner,inquiry.id,{id:randomUUID(),body:'Công ty đề xuất khảo sát vào tuần sau.'}),inquiries.replyCompanyInquiry(buyer,inquiry.id,{id:randomUUID(),body:'Vui lòng gửi phương án khảo sát giúp tôi.'})]);assert.equal((await inquiries.getCompanyInquiry(buyer,inquiry.id)).messages.length,3);});
  await test('Suspended owner loses access immediately',async()=>{await connection.query("UPDATE users SET status='suspended' WHERE id=$1",[owner.id]);await deny(()=>inquiries.getCompanyInquiry(owner,inquiry.id),403);await connection.query("UPDATE users SET status='active' WHERE id=$1",[owner.id]);});
  const orphan={...inquiry,id:randomUUID()};await inquiries.sendCompanyInquiry(buyer,unclaimedId,orphan);
  await test('Support can handle unclaimed company inquiry',async()=>assert.equal((await inquiries.getCompanyInquiry(admin,orphan.id)).inquiry.id,orphan.id));
  await inquiries.closeCompanyInquiry(buyer,orphan.id);
  await test('Closed conversation rejects new messages',()=>deny(()=>inquiries.replyCompanyInquiry(admin,orphan.id,{id:randomUUID(),body:'Không gửi được'}),409));
  const stale=await profiles.companyEditor(owner,companyId),staleId=randomUUID();await profiles.submitCompanyProfile(owner,companyId,staleId,stale.version,{...next,market:'Miền Nam'});await connection.query("UPDATE partner_companies SET profile=profile||'{\"address\":\"Địa chỉ mới do quản trị cập nhật\"}'::jsonb WHERE id=$1",[companyId]);
  await test('Concurrent admin changes prevent stale approval',()=>deny(()=>profiles.reviewCompanyProfile(admin,staleId,{decision:'approve',reason:'Đã kiểm tra bản cập nhật doanh nghiệp.'}),409));
  await profiles.reviewCompanyProfile(admin,staleId,{decision:'reject',reason:'Hồ sơ vừa thay đổi. Đề nghị cập nhật thông tin mới.'});
  if(keep){const {hashPassword}=await import('better-auth/crypto');const password='LocalCompanyDemo!2026';for(const person of [owner,admin,buyer])await connection.query('INSERT INTO account(id,account_id,provider_id,user_id,password) VALUES($1,$2,$3,$4,$5)',[randomUUID(),person.id,'credential',person.id,await hashPassword(password)]);writeFileSync(new URL('../tmp/company-workspace-preview.json',import.meta.url),JSON.stringify({owner,admin,buyer,password,companyId,unclaimedId,inquiryId:inquiry.id,userIds,companyIds},null,2));console.log('Local preview fixtures saved.');}
  console.log(`${count} company workspace integration checks passed.`);
}finally{
  if(!keep&&userIds.length){await connection.query('DELETE FROM notifications WHERE user_id=ANY($1::uuid[])',[userIds]);await connection.query('DELETE FROM audit_logs WHERE actor_id=ANY($1::uuid[])',[userIds]);await connection.query('DELETE FROM company_inquiry_messages WHERE user_id=ANY($1::uuid[])',[userIds]);await connection.query('DELETE FROM company_inquiries WHERE company_id=ANY($1::uuid[])',[companyIds]);await connection.query('DELETE FROM company_owners WHERE company_id=ANY($1::uuid[])',[companyIds]);await connection.query('DELETE FROM company_profile_updates WHERE company_id=ANY($1::uuid[])',[companyIds]);await connection.query('DELETE FROM company_claims WHERE company_id=ANY($1::uuid[])',[companyIds]);await connection.query('DELETE FROM company_assets WHERE company_id=ANY($1::uuid[])',[companyIds]);await connection.query('DELETE FROM partner_companies WHERE id=ANY($1::uuid[])',[companyIds]);await connection.query('DELETE FROM user_roles WHERE user_id=ANY($1::uuid[])',[userIds]);await connection.query('DELETE FROM users WHERE id=ANY($1::uuid[])',[userIds]);}
  await connection.end();if(application)await application.closeDatabase();
}
