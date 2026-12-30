import 'server-only';
import {and,asc,desc,eq,inArray,isNotNull,sql,gte} from 'drizzle-orm';
import {db} from '../db/client';
import {auditLogs,companyAssets,companyClaims,companyOwners,companyProfileUpdates,companyInquiries,notifications,partnerCompanies,users,userRoles} from '../db/schema';
import {AccessError,requireActive,requireRoles,isRole,type Actor} from '../lib/auth/permissions';
import {claimInput,companyWorkspaceRoles,reviewInput,workspaceId} from '../lib/site/company-workspace';
import type {SellerTx} from './seller-context';

export async function workspaceActor(tx:SellerTx,actor:Actor,staff=false) {
  // Serialize commands from one actor while allowing notification FK checks from the other party.
  // FOR UPDATE would deadlock when both parties reply and notify each other concurrently.
  const [user]=await tx.select().from(users).where(eq(users.id,actor.id)).for('no key update');
  const grants=await tx.select({role:userRoles.role}).from(userRoles).where(eq(userRoles.userId,actor.id));
  const current=requireActive(user?{id:user.id,email:user.email,displayName:user.displayName,status:user.status,roles:grants.map(row=>row.role).filter(isRole)}:null);
  if(staff) {requireRoles(current,companyWorkspaceRoles);return current;}
  if(!user?.emailVerified)throw new AccessError(403,'Vui lòng xác minh email trước khi quản lý doanh nghiệp hoặc gửi nhu cầu.');
  return current;
}
export async function lockWorkspaceCompany(tx:SellerTx,id:string) {
  const [company]=await tx.select().from(partnerCompanies).where(eq(partnerCompanies.id,workspaceId(id))).for('update');
  if(!company)throw new AccessError(404,'Không tìm thấy doanh nghiệp.');
  return company;
}
export async function ownedCompany(tx:SellerTx,actor:Actor,id:string) {
  await workspaceActor(tx,actor);
  const company=await lockWorkspaceCompany(tx,id);
  const [owner]=await tx.select().from(companyOwners).where(and(eq(companyOwners.companyId,id),eq(companyOwners.userId,actor.id)));
  if(!owner)throw new AccessError(403,'Bạn chưa được cấp quyền quản lý doanh nghiệp này.');
  return company;
}
export async function staffRecipients(tx:SellerTx) {
  const result=await tx.execute<{id:string}>(sql`SELECT DISTINCT u.id FROM users u JOIN user_roles r ON r.user_id=u.id WHERE u.status='active' AND r.role IN ('support_operator','super_admin')`);
  return result.rows;
}
export async function companyNotice(tx:SellerTx,ids:string[],type:string,title:string,body:string,href:string) {
  const recipients=[...new Set(ids)];
  if(recipients.length)await tx.insert(notifications).values(recipients.map(userId=>({userId,type,title,body,data:{href}})));
}
export async function claimCompany(actor:Actor,id:string,value:unknown) {
  const input=claimInput(value);
  return db.transaction(async tx=>{
    await workspaceActor(tx,actor);
    const company=await lockWorkspaceCompany(tx,id);
    if(!company.publishedAt)throw new AccessError(404,'Doanh nghiệp chưa được công bố.');
    const [owner]=await tx.select().from(companyOwners).where(eq(companyOwners.companyId,id));
    if(owner)throw new AccessError(409,owner.userId===actor.id?'Bạn đã quản lý doanh nghiệp này.':'Doanh nghiệp đã có đại diện quản lý. Vui lòng liên hệ sàn nếu cần đối chiếu lại.');
    const [prior]=await tx.select().from(companyClaims).where(eq(companyClaims.id,input.id));
    if(prior) {
      if(prior.userId!==actor.id||prior.companyId!==id||prior.position!==input.position||prior.phone!==input.phone||prior.evidence!==input.evidence||JSON.stringify(prior.assetIds)!==JSON.stringify(input.assetIds))throw new AccessError(409,'Mã yêu cầu đã được sử dụng. Hãy tải lại trang.');
      return {id:prior.id};
    }
    const [pending]=await tx.select().from(companyClaims).where(and(eq(companyClaims.companyId,id),eq(companyClaims.userId,actor.id),eq(companyClaims.status,'pending')));
    if(pending)throw new AccessError(409,'Bạn đã gửi yêu cầu cho doanh nghiệp này. Hãy theo dõi tại Doanh nghiệp của tôi.');
    const recent=await tx.select({id:companyClaims.id}).from(companyClaims).where(and(eq(companyClaims.userId,actor.id),gte(companyClaims.createdAt,new Date(Date.now()-86400000))));
    if(recent.length>=5)throw new AccessError(429,'Bạn đã gửi 5 yêu cầu trong ngày. Vui lòng chờ sàn xử lý.');
    if(input.assetIds.length) {
      const files=await tx.select().from(companyAssets).where(and(inArray(companyAssets.id,input.assetIds),eq(companyAssets.userId,actor.id),eq(companyAssets.companyId,id),eq(companyAssets.purpose,'claim')));
      if(files.length!==input.assetIds.length)throw new AccessError(400,'Tài liệu xác minh không thuộc yêu cầu của bạn.');
    }
    await tx.insert(companyClaims).values({...input,companyId:id,userId:actor.id});
    const staff=await staffRecipients(tx);
    await companyNotice(tx,staff.map(row=>row.id),'company.claim.requested','Có doanh nghiệp chờ xác minh đại diện',company.name,'/admin/company-workspace?tab=claims');
    return {id:input.id};
  });
}
export async function companyClaimEntry(actor:Actor,id:string){
 return db.transaction(async tx=>{
  await workspaceActor(tx,actor);
  const [company]=await tx.select().from(partnerCompanies).where(eq(partnerCompanies.id,workspaceId(id)));
  if(!company||!company.publishedAt)throw new AccessError(404,'Không tìm thấy doanh nghiệp được công bố.');
  const [owner]=await tx.select({userId:companyOwners.userId}).from(companyOwners).where(eq(companyOwners.companyId,id));
  const [claim]=await tx.select().from(companyClaims).where(and(eq(companyClaims.companyId,id),eq(companyClaims.userId,actor.id))).orderBy(desc(companyClaims.createdAt),desc(companyClaims.id)).limit(1);
  return {company,ownedByMe:owner?.userId===actor.id,claimedByOther:Boolean(owner&&owner.userId!==actor.id),claim:claim??null};
 });
}
export async function myCompanyClaim(actor:Actor,id:string){
 return db.transaction(async tx=>{
  await workspaceActor(tx,actor);
  const [row]=await tx.select({claim:companyClaims,company:partnerCompanies}).from(companyClaims).innerJoin(partnerCompanies,eq(partnerCompanies.id,companyClaims.companyId)).where(and(eq(companyClaims.id,workspaceId(id)),eq(companyClaims.userId,actor.id))).limit(1);
  if(!row)throw new AccessError(404,'Không tìm thấy yêu cầu xác minh của bạn.');
  const [owner]=await tx.select({userId:companyOwners.userId}).from(companyOwners).where(eq(companyOwners.companyId,row.company.id));
  return {...row,canManage:owner?.userId===actor.id};
 });
}
export async function reviewCompanyClaim(actor:Actor,id:string,value:unknown) {
  const input=reviewInput(value);
  return db.transaction(async tx=>{
    await workspaceActor(tx,actor,true);
    const [claim]=await tx.select().from(companyClaims).where(eq(companyClaims.id,workspaceId(id)));
    if(!claim)throw new AccessError(404,'Không tìm thấy yêu cầu.');
    if(claim.userId===actor.id)throw new AccessError(403,'Cần một quản trị viên khác xét duyệt hồ sơ của bạn.');
    const company=await lockWorkspaceCompany(tx,claim.companyId);
    const [locked]=await tx.select().from(companyClaims).where(eq(companyClaims.id,id)).for('update');
    if(locked.status!=='pending') {
      if(locked.reviewerId===actor.id&&locked.status===(input.decision==='approve'?'approved':'rejected')&&locked.reason===input.reason)return {ok:true};
      throw new AccessError(409,'Yêu cầu đã được xử lý. Hãy tải lại trang.');
    }
    const [applicant]=await tx.select().from(users).where(eq(users.id,claim.userId));
    if(input.decision==='approve'&&(applicant?.status!=='active'||!applicant.emailVerified))throw new AccessError(409,'Người yêu cầu chưa đủ điều kiện truy cập.');
    if(input.decision==='approve') {
      const [existing]=await tx.select().from(companyOwners).where(eq(companyOwners.companyId,claim.companyId));
      if(existing)throw new AccessError(409,'Doanh nghiệp đã có đại diện.');
      await tx.insert(companyOwners).values({companyId:claim.companyId,userId:claim.userId,claimId:id,grantedBy:actor.id});
      const others=await tx.update(companyClaims).set({status:'rejected',reason:'Doanh nghiệp đã được xác minh và cấp quyền cho đại diện khác.',reviewerId:actor.id,reviewedAt:new Date()})
        .where(and(eq(companyClaims.companyId,claim.companyId),eq(companyClaims.status,'pending'),sql`${companyClaims.id}<>${id}::uuid`)).returning({userId:companyClaims.userId});
      await companyNotice(tx,others.map(row=>row.userId),'company.claim.reviewed','Yêu cầu nhận hồ sơ đã có kết quả','Mở Doanh nghiệp của tôi để xem phản hồi.','/account/companies');
      const waiting=await tx.select({id:companyInquiries.id}).from(companyInquiries).where(and(eq(companyInquiries.companyId,claim.companyId),sql`${companyInquiries.closedAt} IS NULL`)).orderBy(desc(companyInquiries.createdAt)).limit(1);
      if(waiting.length)await companyNotice(tx,[claim.userId],'company.inquiry.received','Doanh nghiệp có nhu cầu đang chờ',company.name,'/account/companies/'+claim.companyId);
    }
    await tx.update(companyClaims).set({status:input.decision==='approve'?'approved':'rejected',reason:input.reason,reviewerId:actor.id,reviewedAt:new Date()}).where(eq(companyClaims.id,id));
    await tx.insert(auditLogs).values({actorId:actor.id,entityType:'partner_company',entityId:claim.companyId,action:'company.claim.'+input.decision,reason:input.reason,metadata:{claimId:id,userId:claim.userId}});
    await companyNotice(tx,[claim.userId],'company.claim.reviewed',input.decision==='approve'?'Bạn đã được quản lý hồ sơ doanh nghiệp':'Yêu cầu nhận hồ sơ cần đối chiếu lại',company.name,input.decision==='approve'?'/account/companies/'+claim.companyId:'/account/company-claims/'+claim.id);
    return {ok:true};
  });
}
export async function myCompanyWorkspace(actor:Actor) {
  return db.transaction(async tx=>{
    await workspaceActor(tx,actor);
    const companies=await tx.select({id:partnerCompanies.id,name:partnerCompanies.name,publicSlug:partnerCompanies.publicSlug,publishedAt:partnerCompanies.publishedAt,
      province:partnerCompanies.province,trade:partnerCompanies.trade,profile:partnerCompanies.profile})
      .from(companyOwners).innerJoin(partnerCompanies,eq(partnerCompanies.id,companyOwners.companyId)).where(eq(companyOwners.userId,actor.id)).orderBy(asc(partnerCompanies.name));
    const claims=await tx.select({id:companyClaims.id,companyId:companyClaims.companyId,name:partnerCompanies.name,status:companyClaims.status,reason:companyClaims.reason,createdAt:companyClaims.createdAt})
      .from(companyClaims).innerJoin(partnerCompanies,eq(partnerCompanies.id,companyClaims.companyId)).where(eq(companyClaims.userId,actor.id)).orderBy(desc(companyClaims.createdAt)).limit(30);
    const updates=companies.length?await tx.selectDistinctOn([companyProfileUpdates.companyId],{
      id:companyProfileUpdates.id,companyId:companyProfileUpdates.companyId,status:companyProfileUpdates.status,
      reason:companyProfileUpdates.reason,createdAt:companyProfileUpdates.createdAt,
    }).from(companyProfileUpdates).where(inArray(companyProfileUpdates.companyId,companies.map(company=>company.id)))
      .orderBy(asc(companyProfileUpdates.companyId),desc(companyProfileUpdates.createdAt),desc(companyProfileUpdates.id)):[];
    return {companies,claims,updates};
  });
}
export async function listCompanyReviewQueue(actor:Actor,page=1) {
  return db.transaction(async tx=>{
    await workspaceActor(tx,actor,true);
    const offset=(Math.max(1,Math.min(9999,page))-1)*20;
    const claims=await tx.select({claim:companyClaims,company:partnerCompanies,applicant:{name:users.displayName,email:users.email}}).from(companyClaims)
      .innerJoin(partnerCompanies,eq(partnerCompanies.id,companyClaims.companyId)).innerJoin(users,eq(users.id,companyClaims.userId))
      .where(eq(companyClaims.status,'pending')).orderBy(asc(companyClaims.createdAt),asc(companyClaims.id)).limit(21).offset(offset);
    const profiles=await tx.select({update:companyProfileUpdates,company:partnerCompanies}).from(companyProfileUpdates).innerJoin(partnerCompanies,eq(partnerCompanies.id,companyProfileUpdates.companyId))
      .where(eq(companyProfileUpdates.status,'pending')).orderBy(asc(companyProfileUpdates.createdAt),asc(companyProfileUpdates.id)).limit(21).offset(offset);
    const inquiries=await tx.select({id:companyInquiries.id,title:companyInquiries.title,name:partnerCompanies.name,createdAt:companyInquiries.createdAt}).from(companyInquiries)
      .innerJoin(partnerCompanies,eq(partnerCompanies.id,companyInquiries.companyId)).leftJoin(companyOwners,eq(companyOwners.companyId,companyInquiries.companyId))
      .where(and(sql`${companyOwners.companyId} IS NULL`,sql`${companyInquiries.closedAt} IS NULL`)).orderBy(desc(companyInquiries.createdAt)).limit(21).offset(offset);
    return {claims,profiles,inquiries};
  });
}
