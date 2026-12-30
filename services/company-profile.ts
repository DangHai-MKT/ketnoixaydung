import 'server-only';
import {createHash,randomUUID} from 'node:crypto';
import {and,eq,inArray,desc,sql} from 'drizzle-orm';
import {db} from '../db/client';
import {companyAssets,companyOwners,companyProfileUpdates,partnerCompanies,auditLogs,users} from '../db/schema';
import {AccessError,type Actor} from '../lib/auth/permissions';
import {profileInput,profileFromCompany,reviewInput,workspaceId} from '../lib/site/company-workspace';
import {companyEditVersion} from '../lib/site/company-edit';
import {enrichCompanyAddress} from '../lib/site/company-address';
import {normalizeProjectFile,storeProjectFile,verifiedProjectFile,uploadLimits} from '../lib/projects/storage';
import {workspaceActor,ownedCompany,lockWorkspaceCompany,companyNotice,staffRecipients} from './company-workspace';

export async function uploadCompanyAsset(actor:Actor,id:string,purpose:string,file:File) {
  if(!['claim','profile'].includes(purpose)||!file||file.size>uploadLimits().maxBytes||! /\.(png|jpe?g|webp|pdf)$/i.test(file.name))throw new AccessError(400,'Chọn ảnh hoặc PDF, tối đa 5 MB.');
  const check=async(tx:Parameters<Parameters<typeof db.transaction>[0]>[0])=>{
    await workspaceActor(tx,actor);
    const company=purpose==='profile'?await ownedCompany(tx,actor,id):await lockWorkspaceCompany(tx,id);
    if(purpose==='claim'){
      const [owner]=await tx.select().from(companyOwners).where(eq(companyOwners.companyId,id));
      if(owner||!company.publishedAt)throw new AccessError(409,'Doanh nghiệp chưa nhận yêu cầu xác minh mới.');
    }
    const [budget]=await tx.select({count:sql<number>`count(*)::int`,bytes:sql<string>`coalesce(sum(${companyAssets.sizeBytes}),0)::text`}).from(companyAssets).where(eq(companyAssets.userId,actor.id));
    if(budget.count>=30||BigInt(budget.bytes)+BigInt(file.size)>BigInt(50*1024*1024))throw new AccessError(400,'Kho tệp đã đầy. Liên hệ hỗ trợ để sắp xếp lại hồ sơ.');
  };
  await db.transaction(check);
  const {bytes,mimeType}=await normalizeProjectFile(file);
  if(!['image/png','application/pdf'].includes(mimeType))throw new AccessError(400,'Chỉ nhận ảnh và PDF.');
  return db.transaction(async tx=>{
    await check(tx);
    const storageKey=await storeProjectFile(bytes,mimeType);
    const [asset]=await tx.insert(companyAssets).values({id:randomUUID(),companyId:id,userId:actor.id,purpose,name:file.name.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,180),storageKey,mimeType,sizeBytes:BigInt(bytes.length),checksumSha256:createHash('sha256').update(bytes).digest('hex')}).returning({id:companyAssets.id,name:companyAssets.name,mimeType:companyAssets.mimeType});
    return asset;
  });
}
export async function companyEditor(actor:Actor,id:string) {
  return db.transaction(async tx=>{
    const company=await ownedCompany(tx,actor,id);
    const assets=await tx.select({id:companyAssets.id,name:companyAssets.name,mimeType:companyAssets.mimeType}).from(companyAssets).where(and(eq(companyAssets.companyId,id),eq(companyAssets.purpose,'profile'))).orderBy(desc(companyAssets.createdAt));
    const [latest]=await tx.select().from(companyProfileUpdates).where(eq(companyProfileUpdates.companyId,id)).orderBy(desc(companyProfileUpdates.createdAt)).limit(1);
    return {company,version:companyEditVersion(company),data:profileFromCompany(company),assets,latest};
  });
}
export async function submitCompanyProfile(actor:Actor,id:string,requestId:string,baseVersion:string,value:unknown) {
  const data=profileInput(value);workspaceId(requestId);
  return db.transaction(async tx=>{
    const company=await ownedCompany(tx,actor,id);
    const [prior]=await tx.select().from(companyProfileUpdates).where(eq(companyProfileUpdates.id,requestId));
    if(prior){if(prior.userId===actor.id&&prior.companyId===id&&JSON.stringify(profileInput(prior.data))===JSON.stringify(data))return {id:prior.id};throw new AccessError(409,'Mã yêu cầu đã được sử dụng.');}
    if(baseVersion!==companyEditVersion(company))throw new AccessError(409,'Hồ sơ vừa thay đổi. Tải lại trang trước khi gửi.');
    const [pending]=await tx.select().from(companyProfileUpdates).where(and(eq(companyProfileUpdates.companyId,id),eq(companyProfileUpdates.status,'pending')));
    if(pending)throw new AccessError(409,'Hồ sơ đang chờ duyệt. Bạn sẽ nhận thông báo khi có kết quả.');
    if(data.assetIds.length){
      const assets=await tx.select().from(companyAssets).where(and(eq(companyAssets.companyId,id),eq(companyAssets.purpose,'profile'),inArray(companyAssets.id,data.assetIds)));
      if(assets.length!==data.assetIds.length||data.portfolio.some(item=>item.imageId&&!assets.some(a=>a.id===item.imageId&&a.mimeType==='image/png')))throw new AccessError(400,'Ảnh hoặc tài liệu không thuộc hồ sơ doanh nghiệp.');
    }
    await tx.insert(companyProfileUpdates).values({id:requestId,companyId:id,userId:actor.id,baseVersion,data});
    await companyNotice(tx,(await staffRecipients(tx)).map(r=>r.id),'company.profile.requested','Hồ sơ năng lực cần duyệt',company.name,'/admin/company-workspace');
    return {id:requestId};
  });
}
export async function reviewCompanyProfile(actor:Actor,id:string,value:unknown) {
  const input=reviewInput(value);
  return db.transaction(async tx=>{
    await workspaceActor(tx,actor,true);
    const [initial]=await tx.select().from(companyProfileUpdates).where(eq(companyProfileUpdates.id,workspaceId(id)));
    if(!initial)throw new AccessError(404,'Không tìm thấy bản cập nhật.');
    if(initial.userId===actor.id)throw new AccessError(403,'Nhờ một quản trị viên khác duyệt hồ sơ của bạn.');
    const company=await lockWorkspaceCompany(tx,initial.companyId);
    const [update]=await tx.select().from(companyProfileUpdates).where(eq(companyProfileUpdates.id,id)).for('update');
    if(update.status!=='pending')throw new AccessError(409,'Hồ sơ đã được xử lý.');
    if(input.decision==='approve'){
      const [owner]=await tx.select({id:companyOwners.companyId}).from(companyOwners).innerJoin(users,eq(users.id,companyOwners.userId)).where(and(eq(companyOwners.companyId,company.id),eq(companyOwners.userId,update.userId),eq(users.status,'active'),eq(users.emailVerified,true)));
      if(!owner||companyEditVersion(company)!==update.baseVersion)throw new AccessError(409,'Hồ sơ hoặc đại diện đã thay đổi. Hãy yêu cầu gửi lại bản cập nhật.');
      const data=profileInput(update.data);
      const {trade,province,website,assetIds,portfolio,specialties,...fields}=data;
      if(assetIds.length){
        const assets=await tx.select().from(companyAssets).where(and(eq(companyAssets.companyId,company.id),eq(companyAssets.purpose,'profile'),inArray(companyAssets.id,assetIds)));
        if(assets.length!==assetIds.length)throw new AccessError(409,'Tài liệu không còn đầy đủ.');
        for(const file of assets)await verifiedProjectFile({...file,accessLevel:'moderator_only'});
      }
      const profile={...company.profile,...fields,specialties:JSON.stringify(specialties),workspaceMedia:JSON.stringify(assetIds),workspacePortfolio:JSON.stringify(portfolio)};
      const addressChanged=fields.address!==company.profile.address||province!==company.province;
      const next=addressChanged?enrichCompanyAddress({province,profile:{...profile,ward:''}}).profile:profile;
      await tx.update(partnerCompanies).set({trade,province,website:website||null,profile:next}).where(eq(partnerCompanies.id,company.id));
    }
    await tx.update(companyProfileUpdates).set({status:input.decision==='approve'?'approved':'rejected',reason:input.reason,reviewerId:actor.id,reviewedAt:new Date()}).where(eq(companyProfileUpdates.id,id));
    await tx.insert(auditLogs).values({actorId:actor.id,entityType:'partner_company',entityId:company.id,action:'company.profile.'+input.decision,reason:input.reason,metadata:{updateId:id}});
    await companyNotice(tx,[update.userId],'company.profile.reviewed',input.decision==='approve'?'Hồ sơ năng lực đã được duyệt':'Hồ sơ năng lực cần bổ sung',input.reason,'/account/companies/'+company.id);
    return {ok:true};
  });
}
export async function publicCompanyExtras(id:string) {
  const [owner]=await db.select({id:companyOwners.companyId}).from(companyOwners).where(eq(companyOwners.companyId,id));
  const [company]=await db.select().from(partnerCompanies).where(eq(partnerCompanies.id,id));
  const profile=company?profileFromCompany(company):null;
  const assets=profile?.assetIds.length?await db.select({id:companyAssets.id,name:companyAssets.name,mimeType:companyAssets.mimeType}).from(companyAssets).where(and(eq(companyAssets.companyId,id),eq(companyAssets.purpose,'profile'),inArray(companyAssets.id,profile.assetIds))):[];
  return {claimed:Boolean(owner),assets,portfolio:profile?.portfolio??[]};
}
export async function readCompanyAsset(actor:Actor|null,id:string) {
  const file=await db.transaction(async tx=>{
    const [asset]=await tx.select().from(companyAssets).where(eq(companyAssets.id,workspaceId(id)));
    if(!asset)throw new AccessError(404,'Không tìm thấy tệp.');
    const [company]=await tx.select().from(partnerCompanies).where(eq(partnerCompanies.id,asset.companyId));
    if(company?.publishedAt&&asset.purpose==='profile'&&profileFromCompany(company).assetIds.includes(id))return asset;
    if(!actor)throw new AccessError(404,'Không tìm thấy tệp.');
    const current=await workspaceActor(tx,actor,actor.roles.some(r=>r==='support_operator'||r==='super_admin'));
    if(asset.userId!==current.id&&!current.roles.some(r=>r==='support_operator'||r==='super_admin'))throw new AccessError(404,'Không tìm thấy tệp.');
    return asset;
  });
  return {file,bytes:await verifiedProjectFile({...file,accessLevel:'moderator_only'})};
}
