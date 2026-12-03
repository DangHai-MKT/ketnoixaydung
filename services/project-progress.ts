import 'server-only';
import {createHash} from 'node:crypto';
import {and,asc,desc,eq,getTableColumns,inArray,lte,ne,sql} from 'drizzle-orm';
import {db} from '../db/client';
import {projectProgress as progress,projects,projectVersions,projectPrivateData,notifications,users,userRoles,auditLogs,sellerProfiles} from '../db/schema';
import {AccessError,requireActive,requireRoles,type Actor} from '../lib/auth/permissions';
import {projectReviewerRoles} from '../lib/projects/workflow';
import {progressInput,progressFreshness,milestoneDue,terminalStages,type ProgressItem,type ProgressPhoto,type PublicProgress} from '../lib/projects/progress';
import {maskPublicContact,projectPrivacyIssues} from '../lib/projects/privacy';
import {normalizeProjectFile,storeProjectFile,verifiedProjectFile,readProjectThumbnail} from '../lib/projects/storage';
import {lockProject} from './project-context';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Row=typeof progress.$inferSelect;
function publicItem(row:Row):ProgressItem {
  return {id:row.id,stage:maskPublicContact(row.stage),work:maskPublicContact(row.work),nextStep:maskPublicContact(row.nextStep),nextDate:row.nextDate,
    submittedAt:row.submittedAt.toISOString(),approvedAt:row.approvedAt?.toISOString()??null,status:row.status,
    photos:row.photos.map((_,i)=>`/api/projects/${row.projectId}/progress-images/${row.id}?image=${i}`)};
}
async function state(tx:Pick<typeof db,'select'>,projectId:string,versionId:string,baseline:Date,stage:string|null) {
  const [latest]=await tx.select().from(progress).where(and(eq(progress.projectId,projectId),eq(progress.versionId,versionId),eq(progress.status,'approved'))).orderBy(desc(progress.approvedAt),desc(progress.id)).limit(1);
  const [confirmation]=await tx.select().from(progress).where(and(eq(progress.projectId,projectId),eq(progress.versionId,versionId),eq(progress.status,'confirmed'),latest?eq(progress.basedOnId,latest.id):sql`${progress.basedOnId} IS NULL`)).orderBy(desc(progress.approvedAt)).limit(1);
  const checkedAt=new Date(Math.max(baseline.getTime(),latest?.approvedAt?.getTime()??0,confirmation?.approvedAt?.getTime()??0));
  const actualStage=latest?.stage??stage??'';
  return {latest:latest??null,checkedAt,stage:actualStage,freshness:progressFreshness(checkedAt,actualStage)};
}
async function lockedState(tx:Tx,actor:Actor,id:string,reviewer=false) {
  const {project}=await lockProject(tx,actor,id,reviewer);
  if(project.status!=='published'||!project.currentVersion)throw new AccessError(409,'Chỉ cập nhật tiến độ của dự án đang công bố.');
  const [version]=await tx.select().from(projectVersions).where(and(eq(projectVersions.projectId,id),eq(projectVersions.versionNo,project.currentVersion)));
  if(!version?.approvedAt)throw new AccessError(409,'Dự án chưa có phiên bản được duyệt.');
  return {project,version,...await state(tx,id,version.id,version.approvedAt,version.projectStage)};
}
export async function getProgressEditor(actor:Actor,id:string) {
  return db.transaction(async tx=>{
    const current=await lockedState(tx,actor,id);
    const rows=await tx.select().from(progress).where(and(eq(progress.projectId,id),ne(progress.status,'confirmed'))).orderBy(desc(progress.submittedAt),desc(progress.id)).limit(40);
    return {title:current.version.title,versionId:current.version.id,basedOnId:current.latest?.id??null,stage:current.stage,
      checkedAt:current.checkedAt.toISOString(),freshness:current.freshness,work:current.latest?.work??'',nextStep:current.latest?.nextStep??'',nextDate:current.latest?.nextDate??'',
      pending:rows.find(r=>r.status==='pending')?.id??null,
      history:rows.filter(r=>r.status!=='confirmed').map(r=>({...publicItem(r),reason:r.reason}))};
  });
}
export async function submitProgress(actor:Actor,id:string,value:unknown,files:File[]=[]) {
  const input=progressInput(value);
  if(files.length>3||files.some(f=>f.size>5*1024*1024)||files.reduce((sum,f)=>sum+f.size,0)>10*1024*1024)throw new AccessError(413,'Tối đa 3 ảnh, mỗi ảnh 5 MB và tổng cộng 10 MB.');
  if(input.confirm&&files.length)throw new AccessError(400,'Xác nhận nhanh không được thêm ảnh.');
  await db.transaction(async tx=>{await lockedState(tx,actor,id);});
  const normalized:Buffer[]=[];
  for(const file of files){if(!/\.(jpe?g|png|webp)$/i.test(file.name))throw new AccessError(415,'Chỉ nhận ảnh JPG, PNG hoặc WebP.');const image=await normalizeProjectFile(file);if(image.mimeType!=='image/png')throw new AccessError(415,'Tệp phải là ảnh.');normalized.push(image.bytes);}
  const hash=createHash('sha256').update(JSON.stringify({...input,images:normalized.map(bytes=>createHash('sha256').update(bytes).digest('hex'))})).digest('hex');
  return db.transaction(async tx=>{
    const current=await lockedState(tx,actor,id);
    const [prior]=await tx.select().from(progress).where(eq(progress.id,input.requestId));
    if(prior){if(prior.sellerId!==actor.id||prior.projectId!==id||prior.commandHash!==hash)throw new AccessError(409,'Mã yêu cầu đã dùng cho nội dung khác.');return {id:prior.id,status:prior.status};}
    if(input.versionId!==current.version.id||input.basedOnId!==(current.latest?.id??null))throw new AccessError(409,'Tiến độ hoặc phiên bản đã thay đổi. Hãy tải lại trang.');
    const [pending]=await tx.select({id:progress.id}).from(progress).where(and(eq(progress.projectId,id),eq(progress.status,'pending')));
    if(pending)throw new AccessError(409,'Đã có một cập nhật chờ duyệt. Hãy chờ kết quả trước khi gửi tiếp.');
    const [protectedRow]=await tx.select().from(projectPrivateData).where(eq(projectPrivateData.projectVersionId,input.versionId));
    if(projectPrivacyIssues({title:'',publicSummary:input.work+'\n'+input.nextStep,publicData:{}},protectedRow?.privateData??{}).length)throw new AccessError(400,'Nội dung tiến độ chứa thông tin liên hệ hoặc dữ liệu đang được bảo vệ.');
    if(input.confirm&&!current.stage)throw new AccessError(400,'Hãy chọn giai đoạn và gửi cập nhật đầu tiên.');
    const [recent]=await tx.select({total:sql<number>`count(*)::int`}).from(progress).where(and(eq(progress.projectId,id),sql`${progress.submittedAt}>now()-interval '24 hours'`));
    if(recent.total>=10)throw new AccessError(409,'Dự án đã có nhiều cập nhật trong ngày. Vui lòng thử lại sau.');
    const [{bytes,count}]=await tx.select({bytes:sql<string>`coalesce(sum((photo->>'size')::bigint),0)::text`,count:sql<number>`count(photo)::int`}).from(progress).crossJoin(sql`LATERAL jsonb_array_elements(${progress.photos}) AS photo`).where(eq(progress.projectId,id));
    if(Number(count)+normalized.length>60||BigInt(bytes)+BigInt(normalized.reduce((s,b)=>s+b.length,0))>100n*1024n*1024n)throw new AccessError(413,'Dự án đã đạt hạn mức ảnh tiến độ. Bạn vẫn có thể gửi cập nhật bằng chữ.');
    const photos:ProgressPhoto[]=[];
    for(const bytes of normalized)photos.push({storageKey:await storeProjectFile(bytes,'image/png'),size:String(bytes.length),checksum:createHash('sha256').update(bytes).digest('hex')});
    const now=new Date(),status=input.confirm?'confirmed':'pending';
    await tx.insert(progress).values({id:input.requestId,projectId:id,versionId:input.versionId,basedOnId:input.basedOnId,sellerId:actor.id,
      stage:input.confirm?current.stage:input.stage,work:input.work,nextStep:input.nextStep,nextDate:input.nextDate,status,photos,
      commandHash:hash,approvedAt:input.confirm?now:null});
    await tx.insert(auditLogs).values({actorId:actor.id,entityType:'project',entityId:id,action:input.confirm?'project.progress.confirmed':'project.progress.submitted',metadata:{progressId:input.requestId,versionId:input.versionId}});
    if(!input.confirm){
      const staff=await tx.selectDistinct({id:users.id}).from(users).innerJoin(userRoles,eq(users.id,userRoles.userId)).where(and(eq(users.status,'active'),inArray(userRoles.role,projectReviewerRoles),ne(users.id,actor.id)));
      if(staff.length)await tx.insert(notifications).values(staff.map(({id:userId})=>({userId,type:'project.progress.pending',title:'Tiến độ dự án cần duyệt',body:current.version.title,data:{href:'/admin/project-progress',projectId:id,progressId:input.requestId}})));
    }
    return {id:input.requestId,status};
  });
}
export async function listProgressReviews(actor:Actor,page=1) {
  requireActive(actor);requireRoles(actor,projectReviewerRoles);
  if(!Number.isInteger(page)||page<1||page>10000)throw new AccessError(400,'Trang chưa hợp lệ.');
  const rows=await db.select({item:progress,title:projectVersions.title,originalStage:projectVersions.projectStage,versionNo:projectVersions.versionNo,liveVersion:projects.currentVersion,liveStatus:projects.status})
    .from(progress).innerJoin(projectVersions,eq(projectVersions.id,progress.versionId)).innerJoin(projects,eq(projects.id,progress.projectId))
    .where(eq(progress.status,'pending')).orderBy(asc(progress.submittedAt),asc(progress.id)).limit(21).offset((page-1)*20);
  const items=[];
  for(const row of rows.slice(0,20)){
    const [before]=row.item.basedOnId?await db.select().from(progress).where(eq(progress.id,row.item.basedOnId)):[];
    items.push({id:row.item.id,projectId:row.item.projectId,title:row.title,versionNo:row.versionNo,stale:row.liveVersion!==row.versionNo||row.liveStatus!=='published',
      before:{stage:before?.stage??row.originalStage??'',work:before?.work??'',nextStep:before?.nextStep??'',nextDate:before?.nextDate??''},after:publicItem(row.item)});
  }
  return {items,hasNext:rows.length>20};
}
export async function reviewProgress(actor:Actor,updateId:string,value:unknown) {
  const body=value as {action?:unknown;reason?:unknown};
  if(!body||!['approve','reject'].includes(String(body.action))||typeof body.reason!=='string'||body.reason.length>1000||(body.action==='reject'&&!body.reason.trim()))throw new AccessError(400,'Chọn kết quả và ghi lý do nếu cần bổ sung.');
  const reason=body.reason.trim();
  return db.transaction(async tx=>{
    const [candidate]=await tx.select().from(progress).where(eq(progress.id,updateId));
    if(!candidate)throw new AccessError(404,'Không tìm thấy cập nhật.');
    // Rejection is allowed even after a full content revision replaces this base.
    const {project}=await lockProject(tx,actor,candidate.projectId,true,body.action==='approve');
    const [row]=await tx.select().from(progress).where(eq(progress.id,updateId)).for('update');
    const target=body.action==='approve'?'approved':'rejected';
    if(row.status===target&&row.reviewedBy===actor.id)return {status:target};
    if(row.status!=='pending')throw new AccessError(409,'Cập nhật đã được xử lý.');
    const [version]=await tx.select().from(projectVersions).where(eq(projectVersions.id,row.versionId));
    const current=await state(tx,project.id,version.id,version.approvedAt!,version.projectStage);
    if(target==='approved'&&(project.status!=='published'||project.currentVersion!==version.versionNo||row.basedOnId!==(current.latest?.id??null)))throw new AccessError(409,'Phiên bản hoặc tiến độ gốc đã thay đổi. Hãy yêu cầu người bán cập nhật lại.');
    if(target==='approved'){
      const [protectedRow]=await tx.select().from(projectPrivateData).where(eq(projectPrivateData.projectVersionId,row.versionId));
      if(projectPrivacyIssues({title:'',publicSummary:row.work+'\n'+row.nextStep,publicData:{}},protectedRow?.privateData??{}).length)throw new AccessError(400,'Tiến độ có dữ liệu bảo vệ. Hãy yêu cầu người bán chỉnh sửa.');
    }
    for(const photo of row.photos)if(target==='approved')await verifiedProjectFile({storageKey:photo.storageKey,sizeBytes:BigInt(photo.size),checksumSha256:photo.checksum,mimeType:'image/png',accessLevel:'public_preview'});
    await tx.update(progress).set({status:target,reviewedBy:actor.id,reason,approvedAt:target==='approved'?new Date():null}).where(eq(progress.id,updateId));
    await tx.insert(auditLogs).values({actorId:actor.id,entityType:'project',entityId:project.id,action:'project.progress.'+target,metadata:{progressId:updateId,versionId:row.versionId}});
    if(target==='approved')await tx.insert(notifications).values({userId:project.sellerId,type:'project.progress.approved',title:'Tiến độ dự án đã được duyệt',body:version.title,data:{href:`/seller/projects/${project.id}`,progressId:updateId}});
    return {status:target};
  });
}
export async function attachPublicProgress<T extends {id:string;versionId:string;projectStage:string|null;publishedAt:Date|string|null}>(rows:T[],includeHistory=true):Promise<(T&{progress:PublicProgress})[]> {
  if(!rows.length)return [];
  const ranked=db.select({...getTableColumns(progress),position:sql<number>`row_number() over (partition by ${progress.projectId} order by ${progress.approvedAt} desc,${progress.id} desc)`.as('position')})
    .from(progress).where(and(inArray(progress.projectId,rows.map(r=>r.id)),eq(progress.status,'approved'))).as('ranked_progress');
  const entries=(await db.select().from(ranked).where(lte(ranked.position,includeHistory?30:1))).sort((a,b)=>b.approvedAt!.getTime()-a.approvedAt!.getTime()||b.id.localeCompare(a.id));
  const confirmations=await db.selectDistinctOn([progress.versionId],{versionId:progress.versionId,basedOnId:progress.basedOnId,at:progress.approvedAt})
    .from(progress).where(and(inArray(progress.versionId,rows.map(r=>r.versionId)),eq(progress.status,'confirmed'))).orderBy(asc(progress.versionId),desc(progress.approvedAt));
  const versions=await db.select({id:projectVersions.id,at:projectVersions.approvedAt}).from(projectVersions).where(inArray(projectVersions.id,rows.map(r=>r.versionId)));
  return rows.map(row=>{
    const history=entries.filter(item=>item.projectId===row.id&&item.status==='approved');
    const latest=history.find(item=>item.versionId===row.versionId);
    const confirmation=confirmations.find(item=>item.versionId===row.versionId&&item.basedOnId===(latest?.id??null));
    const baseline=versions.find(v=>v.id===row.versionId)?.at??new Date(row.publishedAt??0);
    const checkedAt=new Date(Math.max(baseline.getTime(),latest?.approvedAt?.getTime()??0,confirmation?.at?.getTime()??0));
    const stage=latest?.stage??row.projectStage??'';
    return {...row,projectStage:stage,progress:{stage,checkedAt:checkedAt.toISOString(),freshness:progressFreshness(checkedAt,stage),items:includeHistory?history.slice(0,30).map(publicItem):[]}};
  });
}
export async function progressImage(actor:Actor|null,projectId:string,updateId:string,index:number) {
  if(!Number.isInteger(index)||index<0||index>2)throw new AccessError(404,'Không tìm thấy ảnh.');
  const [row]=await db.select().from(progress).where(and(eq(progress.id,updateId),eq(progress.projectId,projectId)));
  if(!row?.photos[index])throw new AccessError(404,'Không tìm thấy ảnh.');
  const {getPublicProject}=await import('./public-projects');
  const listing=row.status==='approved'?await getPublicProject(projectId):null;
  const isPublic=Boolean(listing?.progress?.items.some(item=>item.id===updateId));
  if(!isPublic){
    requireActive(actor);
    if(actor!.id===row.sellerId){requireRoles(actor,['seller']);const [seller]=await db.select().from(sellerProfiles).where(eq(sellerProfiles.userId,actor!.id));if(seller?.verificationStatus!=='verified')throw new AccessError(403,'Hồ sơ chưa được xác minh.');}
    else {requireRoles(actor,projectReviewerRoles);if(actor!.id===row.sellerId)throw new AccessError(403,'Không được tự duyệt.');}
  }
  const photo=row.photos[index];
  const bytes=await readProjectThumbnail({storageKey:photo.storageKey,sizeBytes:BigInt(photo.size),checksumSha256:photo.checksum,mimeType:'image/png',accessLevel:'public_preview'},960);
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
}

export async function processProgressReminders(cursor:string|null=null) {
  const candidates=await db.select({id:projects.id,sellerId:projects.sellerId}).from(projects).innerJoin(users,eq(users.id,projects.sellerId)).innerJoin(sellerProfiles,eq(sellerProfiles.userId,projects.sellerId))
    .where(and(eq(projects.status,'published'),eq(users.status,'active'),eq(sellerProfiles.verificationStatus,'verified'),cursor?sql`${projects.id}>${cursor}::uuid`:undefined,
      sql`EXISTS(SELECT 1 FROM user_roles ur WHERE ur.user_id=${projects.sellerId} AND ur.role='seller')`)).orderBy(asc(projects.id)).limit(100);
  let sent=0;
  for(const candidate of candidates)await db.transaction(async tx=>{
    // Match the owner-before-project lock order used by seller/reviewer commands.
    const [sellerUser]=await tx.select({status:users.status}).from(users).where(eq(users.id,candidate.sellerId)).for('update');
    if(sellerUser?.status!=='active')return;
    const [profile]=await tx.select({status:sellerProfiles.verificationStatus}).from(sellerProfiles).where(eq(sellerProfiles.userId,candidate.sellerId)).for('update');
    const [role]=await tx.select({id:userRoles.userId}).from(userRoles).where(and(eq(userRoles.userId,candidate.sellerId),eq(userRoles.role,'seller')));
    if(profile?.status!=='verified'||!role)return;
    const [project]=await tx.select().from(projects).where(eq(projects.id,candidate.id)).for('update');
    if(project.status!=='published')return;
    const [version]=await tx.select().from(projectVersions).where(and(eq(projectVersions.projectId,project.id),eq(projectVersions.versionNo,project.currentVersion!)));
    if(!version?.approvedAt)return;
    const current=await state(tx,project.id,version.id,version.approvedAt,version.projectStage);
    if(terminalStages.has(current.stage))return;
    const [pending]=await tx.select({id:progress.id}).from(progress).where(and(eq(progress.projectId,project.id),eq(progress.status,'pending')));
    if(pending)return;
    const now=new Date(),age=Math.floor((now.getTime()-current.checkedAt.getTime())/86400000);
    const due=milestoneDue(current.latest?.nextDate||String(version.publicData.expectedStart??''));
    const kind=due&&due.getTime()<=now.getTime()&&due.getTime()>current.checkedAt.getTime()?'milestone':age>=30?'age-'+Math.floor(age/30):null;
    if(!kind)return;
    const key=[project.id,version.id,current.checkedAt.toISOString(),kind].join(':');
    const {projectProgressReminders}=await import('../db/schema');
    const claimed=await tx.insert(projectProgressReminders).values({key}).onConflictDoNothing().returning({key:projectProgressReminders.key});
    if(!claimed.length)return;
    await tx.insert(notifications).values({userId:project.sellerId,type:'project.progress.reminder',title:kind==='milestone'?'Đã đến mốc cập nhật dự án':'Hãy xác nhận lại tiến độ dự án',
      body:version.title+' · Chọn “Vẫn ở giai đoạn này” hoặc gửi tiến độ mới để khách hàng biết tình hình thực tế.',data:{href:`/seller/projects/${project.id}/progress`,projectId:project.id}});
    sent++;
  });
  return {sent,cursor:candidates.length===100?candidates.at(-1)!.id:null};
}
