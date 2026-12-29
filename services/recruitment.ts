import 'server-only';
import {and,asc,desc,eq,gt,gte,ilike,inArray,isNotNull,or,sql} from 'drizzle-orm';
import {db} from '../db/client';
import {auditLogs,companyOwners,partnerCompanies,recruitmentJobs as jobs,userRoles,users} from '../db/schema';
import {AccessError,requireRoles,type Actor} from '../lib/auth/permissions';
import {jobId,jobInput,jobSlug,jobStaff} from '../lib/recruitment/model';
import {companyNotice,ownedCompany,workspaceActor} from './company-workspace';
import {partnerSchemaUnavailable} from './partner-requests';

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const visible=()=>and(eq(jobs.status,'published'),gt(jobs.expiresAt,new Date()),isNotNull(partnerCompanies.publishedAt),eq(users.status,'active'),eq(users.emailVerified,true),eq(companyOwners.userId,jobs.ownerId));
export async function myHiringCompanies(actor:Actor){
 return db.transaction(async tx=>{await workspaceActor(tx,actor);return tx.select({id:partnerCompanies.id,name:partnerCompanies.name,province:partnerCompanies.province,profile:partnerCompanies.profile}).from(companyOwners).innerJoin(partnerCompanies,eq(partnerCompanies.id,companyOwners.companyId)).where(and(eq(companyOwners.userId,actor.id),isNotNull(partnerCompanies.publishedAt))).orderBy(asc(partnerCompanies.name));});
}
async function notifyStaff(tx:Tx,title:string,id:string,body:string){
 const recipients=await tx.selectDistinct({id:users.id}).from(users).innerJoin(userRoles,eq(userRoles.userId,users.id)).where(and(eq(users.status,'active'),inArray(userRoles.role,jobStaff)));
 await companyNotice(tx,recipients.map(row=>row.id),'recruitment.pending',title,body,'/admin/recruitment/'+id);
}
export async function saveJob(actor:Actor,form:FormData){
 const input=jobInput(form),id=jobId(String(form.get('id')??'')),companyId=jobId(String(form.get('companyId')??''));
 const revision=Number(form.get('revision')??0);if(!Number.isSafeInteger(revision)||revision<0)throw new AccessError(400,'Hãy tải lại biểu mẫu.');
 const {deadline,...data}=input,expiresAt=new Date(deadline+'T23:59:59+07:00');
 return db.transaction(async tx=>{
  const company=await ownedCompany(tx,actor,companyId);
  if(!company.publishedAt)throw new AccessError(409,'Hồ sơ doanh nghiệp chưa được công bố.');
  const [prior]=await tx.select().from(jobs).where(eq(jobs.id,id)).for('update');
  if(prior){
   if(prior.ownerId!==actor.id||prior.companyId!==companyId)throw new AccessError(403,'Bạn không được chỉnh sửa tin này.');
   if(prior.revision!==revision)throw new AccessError(409,'Tin đã thay đổi. Hãy tải lại trang trước khi lưu.');
   await tx.update(jobs).set({...data,expiresAt,status:'pending',reason:null,reviewerId:null,reviewedAt:null,updatedAt:new Date(),revision:prior.revision+1}).where(eq(jobs.id,id));
  }else{
   if(revision!==0)throw new AccessError(404,'Không tìm thấy tin tuyển dụng.');
   const recent=await tx.select({id:jobs.id}).from(jobs).where(and(eq(jobs.ownerId,actor.id),gte(jobs.createdAt,new Date(Date.now()-86400000)))).limit(11);
   if(recent.length>=10)throw new AccessError(429,'Bạn đã tạo 10 tin trong ngày. Vui lòng chờ xử lý.');
   await tx.insert(jobs).values({id,companyId,ownerId:actor.id,slug:jobSlug(data.title,id),...data,expiresAt});
  }
  await tx.insert(auditLogs).values({actorId:actor.id,entityType:'recruitment_job',entityId:id,action:prior?'recruitment.updated':'recruitment.created',metadata:{revision:prior?prior.revision+1:1}});
  await notifyStaff(tx,'Có tin tuyển dụng chờ duyệt',id,company.name+' · '+data.title);
  return id;
 });
}
export async function manageJob(actor:Actor,id:string,staff=false){
 jobId(id);return db.transaction(async tx=>{const current=await workspaceActor(tx,actor);if(staff)requireRoles(current,jobStaff);
 const [row]=await tx.select({job:jobs,company:partnerCompanies}).from(jobs).innerJoin(partnerCompanies,eq(jobs.companyId,partnerCompanies.id)).where(eq(jobs.id,id));
 if(!row)throw new AccessError(404,'Không tìm thấy tin.');if(!staff)await ownedCompany(tx,actor,row.job.companyId);
 if(!staff&&row.job.ownerId!==actor.id)throw new AccessError(403,'Bạn không được xem tin này.');return row;});
}
export async function changeJob(actor:Actor,id:string,revision:number,decision:string,reason=''){
 jobId(id);if(!Number.isSafeInteger(revision)||revision<1||!['approve','reject','close'].includes(decision)||reason.length>1500)throw new AccessError(400,'Thao tác chưa hợp lệ.');
 if(decision==='reject'&&reason.trim().length<10)throw new AccessError(400,'Nêu rõ nội dung cần bổ sung (ít nhất 10 ký tự).');
 return db.transaction(async tx=>{
  const current=await workspaceActor(tx,actor);const [row]=await tx.select().from(jobs).where(eq(jobs.id,id)).for('update');
  if(!row)throw new AccessError(404,'Không tìm thấy tin.');
  if(row.revision!==revision)throw new AccessError(409,'Tin đã thay đổi. Hãy tải lại để xem nội dung mới nhất.');
  if(decision==='close'){
   if(row.ownerId===actor.id)await ownedCompany(tx,actor,row.companyId);else requireRoles(current,jobStaff);
   if(row.status==='closed')throw new AccessError(409,'Tin đã dừng tuyển.');
  }else{
   requireRoles(current,jobStaff);if(row.ownerId===actor.id)throw new AccessError(403,'Cần một quản trị viên khác duyệt tin của bạn.');
   if(row.status!=='pending')throw new AccessError(409,'Tin đã được xử lý.');
   if(decision==='approve'){
    if(row.expiresAt<=new Date())throw new AccessError(409,'Tin đã hết hạn. Doanh nghiệp cần gia hạn trước khi duyệt.');
    const [owner]=await tx.select({id:users.id}).from(companyOwners).innerJoin(users,eq(users.id,companyOwners.userId)).innerJoin(partnerCompanies,eq(partnerCompanies.id,companyOwners.companyId)).where(and(eq(companyOwners.companyId,row.companyId),eq(companyOwners.userId,row.ownerId),eq(users.status,'active'),eq(users.emailVerified,true),isNotNull(partnerCompanies.publishedAt)));
    if(!owner)throw new AccessError(409,'Doanh nghiệp hoặc đại diện không còn đủ điều kiện đăng tin.');
   }
  }
  const status=decision==='approve'?'published':decision==='reject'?'rejected':'closed';
  await tx.update(jobs).set({status,reason:reason.trim()||null,revision:row.revision+1,updatedAt:new Date(),...(decision!=='close'?{reviewerId:actor.id,reviewedAt:new Date()}:{}),...(decision==='approve'?{publishedAt:row.publishedAt??new Date()}: {})}).where(eq(jobs.id,id));
  await tx.insert(auditLogs).values({actorId:actor.id,entityType:'recruitment_job',entityId:id,action:'recruitment.'+decision,reason:reason.trim()||null,metadata:{revision:row.revision+1}});
  if(actor.id!==row.ownerId)await companyNotice(tx,[row.ownerId],'recruitment.reviewed',decision==='approve'?'Tin tuyển dụng đã được duyệt':decision==='reject'?'Tin tuyển dụng cần bổ sung':'Tin tuyển dụng đã được dừng',reason.trim()||row.title,'/account/recruitment/'+id);
 });
}
export async function listManagedJobs(actor:Actor,staff=false,page=1,status=''){
 return db.transaction(async tx=>{const current=await workspaceActor(tx,actor);if(staff)requireRoles(current,jobStaff);
 const filter=and(staff?undefined:eq(jobs.ownerId,actor.id),['pending','published','rejected','closed'].includes(status)?eq(jobs.status,status):undefined);
 const [{total}]=await tx.select({total:sql<number>`count(*)::int`}).from(jobs).where(filter);
 const rows=await tx.select({job:jobs,company:partnerCompanies}).from(jobs).innerJoin(partnerCompanies,eq(partnerCompanies.id,jobs.companyId)).where(filter).orderBy(desc(jobs.createdAt),asc(jobs.id)).limit(20).offset((page-1)*20);return {rows,total};});
}
export type JobFilters={q?:string;province?:string;trade?:string;salary?:string;type?:string;sort?:string;page?:string};
export async function listPublicJobs(query:JobFilters={},companyId?:string,limit=12){
 const page=/^[1-9]\d{0,3}$/.test(query.page??'')?Number(query.page):1;
 const q=(query.q??'').trim().slice(0,100).replace(/[\\%_]/g,'\\$&');
 const filter=and(visible(),companyId?eq(jobs.companyId,companyId):undefined,q?or(ilike(jobs.title,'%'+q+'%'),ilike(partnerCompanies.name,'%'+q+'%')):undefined,query.province?eq(jobs.province,query.province):undefined,query.trade?eq(jobs.trade,query.trade):undefined,query.type?eq(jobs.employmentType,query.type):undefined,['10000000','15000000','20000000'].includes(query.salary??'')?gte(jobs.salaryMin,Number(query.salary)):undefined);
 try{
  const [{total}]=await db.select({total:sql<number>`count(*)::int`}).from(jobs).innerJoin(partnerCompanies,eq(jobs.companyId,partnerCompanies.id)).innerJoin(users,eq(users.id,jobs.ownerId)).innerJoin(companyOwners,eq(companyOwners.companyId,jobs.companyId)).where(filter);
  const rows=await db.select({id:jobs.id,slug:jobs.slug,title:jobs.title,province:jobs.province,trade:jobs.trade,salaryMin:jobs.salaryMin,salaryMax:jobs.salaryMax,employmentType:jobs.employmentType,quantity:jobs.quantity,expiresAt:jobs.expiresAt,publishedAt:jobs.publishedAt,companyName:partnerCompanies.name}).from(jobs).innerJoin(partnerCompanies,eq(jobs.companyId,partnerCompanies.id)).innerJoin(users,eq(users.id,jobs.ownerId)).innerJoin(companyOwners,eq(companyOwners.companyId,jobs.companyId)).where(filter).orderBy(query.sort==='salary'?sql`${jobs.salaryMin} DESC NULLS LAST`:query.sort==='deadline'?asc(jobs.expiresAt):desc(jobs.publishedAt),asc(jobs.id)).limit(limit).offset((page-1)*limit);
  return {rows,total,page,unavailable:false};
 }catch(error){if(partnerSchemaUnavailable(error))return {rows:[],total:0,page,unavailable:true};throw error;}
}
export async function reportJob(actor:Actor,id:string,reason:string){
 jobId(id);reason=reason.trim();if(reason.length<10||reason.length>1500)throw new AccessError(400,'Mô tả vấn đề từ 10 đến 1.500 ký tự.');
 return db.transaction(async tx=>{await workspaceActor(tx,actor);
  const [job]=await tx.select().from(jobs).where(and(eq(jobs.id,id),eq(jobs.status,'published'),gt(jobs.expiresAt,new Date())));
  if(!job)throw new AccessError(404,'Tin không còn nhận ứng tuyển.');
  const [prior]=await tx.select({id:auditLogs.id}).from(auditLogs).where(and(eq(auditLogs.actorId,actor.id),eq(auditLogs.entityType,'recruitment_job'),eq(auditLogs.entityId,id),eq(auditLogs.action,'recruitment.reported'))).limit(1);
  if(prior)throw new AccessError(409,'Bạn đã báo cáo tin này. Bộ phận quản trị sẽ kiểm tra.');
  const recent=await tx.select({id:auditLogs.id}).from(auditLogs).where(and(eq(auditLogs.actorId,actor.id),eq(auditLogs.action,'recruitment.reported'),gte(auditLogs.createdAt,new Date(Date.now()-86400000)))).limit(5);
  if(recent.length>=5)throw new AccessError(429,'Bạn đã gửi 5 báo cáo trong ngày. Vui lòng liên hệ hỗ trợ nếu cần xử lý gấp.');
  await tx.insert(auditLogs).values({actorId:actor.id,entityType:'recruitment_job',entityId:id,action:'recruitment.reported',reason});
  await notifyStaff(tx,'Tin tuyển dụng được báo cáo',id,reason);
 });
}
export async function jobReports(actor:Actor,id:string){return db.transaction(async tx=>{requireRoles(await workspaceActor(tx,actor),jobStaff);return tx.select({id:auditLogs.id,reason:auditLogs.reason,createdAt:auditLogs.createdAt}).from(auditLogs).where(and(eq(auditLogs.entityId,jobId(id)),eq(auditLogs.entityType,'recruitment_job'),eq(auditLogs.action,'recruitment.reported'))).orderBy(desc(auditLogs.createdAt)).limit(30);});}
export async function getPublicJob(slug:string){
 if(slug.length>180||!/^[a-z0-9-]+$/.test(slug))return null;
 try{const [row]=await db.select({job:jobs,company:partnerCompanies}).from(jobs).innerJoin(partnerCompanies,eq(partnerCompanies.id,jobs.companyId)).innerJoin(users,eq(users.id,jobs.ownerId)).innerJoin(companyOwners,eq(companyOwners.companyId,jobs.companyId)).where(and(eq(jobs.slug,slug),visible())).limit(1);return row??null;}
 catch(error){if(partnerSchemaUnavailable(error))return null;throw error;}
}
export async function jobSitemap(limit:number){if(limit<=0)return [];try{return await db.select({slug:jobs.slug,updatedAt:jobs.updatedAt}).from(jobs).innerJoin(partnerCompanies,eq(partnerCompanies.id,jobs.companyId)).innerJoin(users,eq(users.id,jobs.ownerId)).innerJoin(companyOwners,eq(companyOwners.companyId,jobs.companyId)).where(visible()).orderBy(asc(jobs.id)).limit(limit);}catch(error){if(partnerSchemaUnavailable(error))return [];throw error;}}
