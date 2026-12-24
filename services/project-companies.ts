import 'server-only';
import {createHash,randomUUID} from 'node:crypto';
import {and,asc,desc,eq,inArray,isNotNull,or,sql} from 'drizzle-orm';
import {db} from '../db/client';
import {partnerCompanies as companies,projectPrivateData,projects,projectVersions,purchaseOrders,users,userRoles,sellerProfiles} from '../db/schema';
import {AccessError,type Actor} from '../lib/auth/permissions';
import {readProjectParticipants,type ProjectParticipant} from '../lib/projects/participants';
import {projectReviewerRoles} from '../lib/projects/workflow';
import type {CompanyChoice} from '../lib/projects/company-choice';
import {purchasedProjectPath} from '../lib/projects/purchased-path';
import type {SellerTx} from './seller-context';
import {provinceOptions} from '../lib/projects/locations';
import {companyPublicPath,projectPath} from '../lib/site/public-paths';
import {publishedConditions} from './public-projects';

function companyNameKey(name:string) {
  return name.normalize('NFC').toLocaleLowerCase('vi-VN').trim().replace(/\s+/g,' ');
}

// Called only while saving an editable draft. Publication happens with moderation.
export async function linkManualParticipantCompanies(tx:SellerTx,rows:ProjectParticipant[],actorId:string) {
  const manual = rows.filter(row => row.publicListing && !row.companyId);
  const identities = manual.map(row => {
    if (!provinceOptions.includes(row.companyProvince ?? '')) {
      throw new AccessError(400,'Chọn tỉnh/thành của doanh nghiệp mới để thêm vào danh bạ.');
    }
    return 'project-company:' + createHash('sha256').update(companyNameKey(row.name)+'|'+row.companyProvince).digest('hex');
  });
  for (const key of [...new Set(identities)].sort()) {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`);
  }
  const linked:ProjectParticipant[] = [];
  for (const row of rows) {
    if (!row.publicListing || row.companyId) { linked.push(row); continue; }
    const identityKey = 'project-company:' + createHash('sha256').update(companyNameKey(row.name)+'|'+row.companyProvince).digest('hex');
    const matches = await tx.select({id:companies.id,name:companies.name}).from(companies).where(and(
      eq(companies.province,row.companyProvince!),
      sql`regexp_replace(lower(normalize(btrim(${companies.name}),NFC)),${'\\s+'},' ','g') = ${companyNameKey(row.name)}`,
      or(isNotNull(companies.publishedAt),eq(companies.identityKey,identityKey)),
    )).limit(2);
    if (matches.length > 1) throw new AccessError(409,'Có nhiều hồ sơ cùng tên. Hãy chọn đúng doanh nghiệp từ danh bạ.');
    if (matches.length) { linked.push({...row,companyId:matches[0].id,name:matches[0].name}); continue; }
    const id = randomUUID();
    const slug = row.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,130) || 'doanh-nghiep';
    await tx.insert(companies).values({id,identityKey,name:row.name,province:row.companyProvince!,
      trade:'Đơn vị tham gia dự án xây dựng',publicSlug:slug+'-'+id,
      sourceUrl:'https://ketnoixaydung.vn',importedBy:actorId,
      profile:{projectAwaitingApproval:'1'},
    });
    linked.push({...row,companyId:id});
  }
  return linked;
}

export async function publishParticipantCompanies(tx:SellerTx,versionId:string) {
  const [data] = await tx.select({value:projectPrivateData.privateData}).from(projectPrivateData)
    .where(eq(projectPrivateData.projectVersionId,versionId));
  const ids = readProjectParticipants(data?.value.participants).filter(row=>row.publicListing && row.companyId).map(row=>row.companyId!);
  if (!ids.length) return;
  await tx.update(companies).set({publishedAt:new Date(),profile:sql`${companies.profile} - 'projectAwaitingApproval'`})
    .where(and(inArray(companies.id,ids),sql`${companies.identityKey} LIKE 'project-company:%'`,
      sql`${companies.profile}->>'projectAwaitingApproval' = '1'`));
}

export async function listPublicProjectCompanies(projectId:string) {
  return db.selectDistinct({id:companies.id,name:companies.name,publicSlug:companies.publicSlug,
    role:sql<string>`participant.value->>'role'`}).from(projects)
    .innerJoin(projectVersions,eq(projectVersions.projectId,projects.id))
    .innerJoin(users,eq(users.id,projects.sellerId))
    .innerJoin(sellerProfiles,eq(sellerProfiles.userId,projects.sellerId))
    .innerJoin(projectPrivateData,eq(projectPrivateData.projectVersionId,projectVersions.id))
    .innerJoin(sql`jsonb_array_elements(CASE WHEN jsonb_typeof(${projectPrivateData.privateData}->'participants')='array' THEN ${projectPrivateData.privateData}->'participants' ELSE '[]'::jsonb END) AS participant(value)`,sql`true`)
    .innerJoin(companies,sql`${companies.id}::text = participant.value->>'companyId'`)
    .where(and(publishedConditions(),eq(projectVersions.submissionStatus,'published'),eq(projects.id,projectId),isNotNull(companies.publishedAt),sql`participant.value->'publicListing' = 'true'::jsonb`))
    .orderBy(asc(companies.name),asc(companies.id)).limit(8)
    .then(rows=>rows.map(row=>({...row,href:companyPublicPath(row.id,row.publicSlug)})));
}

export async function listPublicCompanyProjects(companyId:string) {
  return db.selectDistinct({id:projects.id,publicSlug:projects.publicSlug,title:projectVersions.title,
    role:sql<string>`participant.value->>'role'`,publishedAt:projects.publishedAt}).from(projects)
    .innerJoin(projectVersions,eq(projectVersions.projectId,projects.id))
    .innerJoin(users,eq(users.id,projects.sellerId))
    .innerJoin(sellerProfiles,eq(sellerProfiles.userId,projects.sellerId))
    .innerJoin(projectPrivateData,eq(projectPrivateData.projectVersionId,projectVersions.id))
    .innerJoin(sql`jsonb_array_elements(CASE WHEN jsonb_typeof(${projectPrivateData.privateData}->'participants')='array' THEN ${projectPrivateData.privateData}->'participants' ELSE '[]'::jsonb END) AS participant(value)`,sql`true`)
    .innerJoin(companies,sql`${companies.id}::text = participant.value->>'companyId'`)
    .where(and(publishedConditions(),eq(projectVersions.submissionStatus,'published'),eq(companies.id,companyId),isNotNull(companies.publishedAt),sql`participant.value->'publicListing' = 'true'::jsonb`))
    .orderBy(desc(projects.publishedAt),asc(projects.id)).limit(24)
    .then(rows=>rows.map(row=>({...row,href:projectPath(row)})));
}

export async function searchProjectCompanies(keyword:string):Promise<CompanyChoice[]> {
  const q=keyword.trim();
  if(q.length<2||q.length>100)throw new AccessError(400,'Nhập từ 2 đến 100 ký tự để tìm doanh nghiệp.');
  const terms=q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').split(/\s+/).slice(0,8).map(word=>'%'+word.replace(/[\\%_]/g,'\\$&')+'%');
  return db.select({id:companies.id,name:companies.name,province:companies.province,trade:sql<string>`left(${companies.trade},240)`,taxCode:companies.taxCode}).from(companies)
    .where(and(isNotNull(companies.publishedAt),...terms.map(pattern=>sql`regexp_replace(lower(translate(normalize(concat_ws(' ',${companies.name},${companies.taxCode},${companies.province}),NFD),'đĐ','dD')),${'[\u0300-\u036f]'},'','g') ILIKE ${pattern}`)))
    .orderBy(asc(companies.name),asc(companies.id)).limit(10);
}

export async function validateParticipantCompanies(tx:SellerTx,rows:ProjectParticipant[],prior:ProjectParticipant[]=[]) {
  const ids=[...new Set(rows.flatMap(row=>row.companyId?[row.companyId]:[]))];
  if(!ids.length)return rows;
  const published=await tx.select({id:companies.id,name:companies.name}).from(companies).where(and(inArray(companies.id,ids),isNotNull(companies.publishedAt))).for('share');
  const retained=new Set(prior.flatMap(row=>row.companyId?[row.companyId]:[]));
  return rows.map(row=>{
    if(!row.companyId)return row;
    const company=published.find(item=>item.id===row.companyId);
    if(!company&&!retained.has(row.companyId))throw new AccessError(409,'Một doanh nghiệp đã tạm ẩn hoặc không còn trong danh bạ. Chọn đơn vị khác hoặc chuyển sang nhập tay.');
    return {...row,name:company?.name??prior.find(item=>item.companyId===row.companyId)!.name};
  });
}

// A company profile must never disclose paid project relationships to an unrelated visitor.
export async function listAccessibleCompanyProjects(actor:Actor|null,companyId:string) {
  if(!actor||actor.status!=='active')return [];
  return db.transaction(async tx=>{
    const [current]=await tx.select({status:users.status}).from(users).where(eq(users.id,actor.id));
    if(current?.status!=='active')return [];
    const grants=await tx.select({role:userRoles.role}).from(userRoles).where(eq(userRoles.userId,actor.id));
    const roles=grants.map(row=>row.role),reviewer=projectReviewerRoles.some(role=>roles.includes(role));
    const buyer=roles.includes('buyer'),seller=roles.includes('seller');
    if(!buyer&&!seller&&!reviewer)return [];
    const receipt=and(eq(purchaseOrders.buyerId,actor.id),eq(purchaseOrders.status,'completed'),eq(purchaseOrders.projectVersionId,projectVersions.id),eq(purchaseOrders.projectId,projects.id));
    const currentPublished=and(eq(projects.status,'published'),eq(projectVersions.submissionStatus,'published'),isNotNull(projectVersions.approvedAt),eq(projectVersions.versionNo,projects.currentVersion));
    const allowed=or(buyer?isNotNull(purchaseOrders.id):undefined,reviewer?currentPublished:undefined,seller?and(eq(projects.sellerId,actor.id),currentPublished):undefined);
    const rows=await tx.select({id:projects.id,sellerId:projects.sellerId,title:projectVersions.title,versionId:projectVersions.id,versionNo:projectVersions.versionNo,purchaseId:purchaseOrders.id,data:projectPrivateData.privateData})
      .from(projectPrivateData).innerJoin(projectVersions,eq(projectVersions.id,projectPrivateData.projectVersionId)).innerJoin(projects,eq(projects.id,projectVersions.projectId))
      .leftJoin(purchaseOrders,receipt)
      .where(and(allowed,sql`(${projectPrivateData.privateData}->'participants') @> ${JSON.stringify([{companyId}])}::jsonb`))
      .orderBy(desc(projectVersions.approvedAt),desc(projects.id)).limit(8);
    return rows.map(row=>({id:row.id,versionNo:row.versionNo,title:row.title,
      href:buyer&&row.purchaseId?purchasedProjectPath(row.id,row.purchaseId):seller&&row.sellerId===actor.id?'/seller/projects/'+row.id+'?version='+row.versionId:'/admin/projects/'+row.id+'?version='+row.versionId,
      participants:readProjectParticipants(row.data.participants).filter(item=>item.companyId===companyId).map(item=>({role:item.role,scope:item.scope}))}));
  },{isolationLevel:'repeatable read',accessMode:'read only'});
}
