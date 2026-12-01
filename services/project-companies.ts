import 'server-only';
import {and,asc,desc,eq,inArray,isNotNull,or,sql} from 'drizzle-orm';
import {db} from '../db/client';
import {partnerCompanies as companies,projectPrivateData,projects,projectVersions,purchaseOrders,users,userRoles} from '../db/schema';
import {AccessError,type Actor} from '../lib/auth/permissions';
import {readProjectParticipants,type ProjectParticipant} from '../lib/projects/participants';
import {projectReviewerRoles} from '../lib/projects/workflow';
import type {CompanyChoice} from '../lib/projects/company-choice';
import {purchasedProjectPath} from '../lib/projects/purchased-path';
import type {SellerTx} from './seller-context';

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
