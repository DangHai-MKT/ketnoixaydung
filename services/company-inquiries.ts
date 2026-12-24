import 'server-only';
import {and,eq,desc,asc,sql,gte} from 'drizzle-orm';
import {db} from '../db/client';
import {companyInquiries,companyInquiryMessages,companyOwners,partnerCompanies,users} from '../db/schema';
import {AccessError,type Actor} from '../lib/auth/permissions';
import {inquiryInput,messageInput,workspaceId} from '../lib/site/company-workspace';
import {workspaceActor,lockWorkspaceCompany,companyNotice,staffRecipients} from './company-workspace';
import type {SellerTx} from './seller-context';

async function access(tx:SellerTx,actor:Actor,id:string) {
  const current=await workspaceActor(tx,actor,actor.roles.some(r=>r==='support_operator'||r==='super_admin'));
  const [row]=await tx.select({inquiry:companyInquiries,company:partnerCompanies,ownerId:companyOwners.userId,sender:users.displayName}).from(companyInquiries)
    .innerJoin(partnerCompanies,eq(partnerCompanies.id,companyInquiries.companyId)).innerJoin(users,eq(users.id,companyInquiries.userId))
    .leftJoin(companyOwners,eq(companyOwners.companyId,companyInquiries.companyId)).where(eq(companyInquiries.id,workspaceId(id)));
  if(!row||row.inquiry.userId!==actor.id&&row.ownerId!==actor.id&&!current.roles.some(r=>r==='support_operator'||r==='super_admin'))throw new AccessError(404,'Không tìm thấy nhu cầu.');
  return row;
}
export async function sendCompanyInquiry(actor:Actor,companyId:string,value:unknown) {
  const input=inquiryInput(value);
  return db.transaction(async tx=>{
    await workspaceActor(tx,actor);
    const company=await lockWorkspaceCompany(tx,companyId);
    if(!company.publishedAt)throw new AccessError(404,'Doanh nghiệp chưa công khai.');
    const [owner]=await tx.select().from(companyOwners).where(eq(companyOwners.companyId,companyId));
    if(owner?.userId===actor.id)throw new AccessError(400,'Bạn đang quản lý doanh nghiệp này.');
    const [prior]=await tx.select().from(companyInquiries).where(eq(companyInquiries.id,input.id));
    if(prior){if(prior.userId===actor.id&&prior.companyId===companyId&&Object.entries(input).every(([key,value])=>prior[key as keyof typeof prior]===value))return {id:prior.id};throw new AccessError(409,'Mã nhu cầu đã được sử dụng.');}
    const recent=await tx.select({id:companyInquiries.id}).from(companyInquiries).where(and(eq(companyInquiries.userId,actor.id),gte(companyInquiries.createdAt,new Date(Date.now()-3600000)))).limit(5);
    if(recent.length>=5)throw new AccessError(429,'Bạn đã gửi 5 nhu cầu trong giờ qua. Vui lòng chờ trước khi gửi tiếp.');
    await tx.insert(companyInquiries).values({...input,companyId,userId:actor.id});
    await companyNotice(tx,owner?[owner.userId]:(await staffRecipients(tx)).map(r=>r.id),'company.inquiry.created','Có khách hàng gửi nhu cầu',input.title,(owner?'/account':'/admin')+'/company-inquiries/'+input.id);
    return {id:input.id};
  });
}
export async function listCompanyInquiries(actor:Actor) {
  return db.transaction(async tx=>{
    await workspaceActor(tx,actor);
    return tx.select({id:companyInquiries.id,title:companyInquiries.title,name:partnerCompanies.name,closedAt:companyInquiries.closedAt,createdAt:companyInquiries.createdAt,sent:sql<boolean>`${companyInquiries.userId}=${actor.id}`}).from(companyInquiries)
      .innerJoin(partnerCompanies,eq(partnerCompanies.id,companyInquiries.companyId)).leftJoin(companyOwners,eq(companyOwners.companyId,companyInquiries.companyId))
      .where(sql`${companyInquiries.userId}=${actor.id} OR ${companyOwners.userId}=${actor.id}`).orderBy(desc(companyInquiries.createdAt)).limit(100);
  });
}
export async function getCompanyInquiry(actor:Actor,id:string,before?:string) {
  return db.transaction(async tx=>{
    const row=await access(tx,actor,id);
    let cursor;
    if(before){const [message]=await tx.select().from(companyInquiryMessages).where(and(eq(companyInquiryMessages.id,workspaceId(before)),eq(companyInquiryMessages.inquiryId,id)));if(!message)throw new AccessError(400,'Mốc tin nhắn chưa hợp lệ.');cursor=message;}
    const messages=await tx.select({id:companyInquiryMessages.id,body:companyInquiryMessages.body,userId:companyInquiryMessages.userId,name:users.displayName,createdAt:companyInquiryMessages.createdAt}).from(companyInquiryMessages)
      .innerJoin(users,eq(users.id,companyInquiryMessages.userId)).where(and(eq(companyInquiryMessages.inquiryId,id),cursor?sql`(${companyInquiryMessages.createdAt},${companyInquiryMessages.id})<(${cursor.createdAt},${cursor.id})`:undefined))
      .orderBy(desc(companyInquiryMessages.createdAt),desc(companyInquiryMessages.id)).limit(51);
    return {...row,messages:messages.slice(0,50).reverse(),hasMore:messages.length>50};
  });
}
export async function replyCompanyInquiry(actor:Actor,id:string,value:unknown) {
  const input=messageInput(value);
  return db.transaction(async tx=>{
    const row=await access(tx,actor,id);
    const [locked]=await tx.select().from(companyInquiries).where(eq(companyInquiries.id,id)).for('update');
    const [prior]=await tx.select().from(companyInquiryMessages).where(eq(companyInquiryMessages.id,input.id));
    if(prior){if(prior.inquiryId===id&&prior.userId===actor.id&&prior.body===input.body)return {ok:true};throw new AccessError(409,'Tin nhắn đã được sử dụng.');}
    if(locked.closedAt)throw new AccessError(409,'Cuộc trao đổi đã kết thúc.');
    const [recent]=await tx.select({count:sql<number>`count(*)::int`}).from(companyInquiryMessages).where(and(eq(companyInquiryMessages.userId,actor.id),gte(companyInquiryMessages.createdAt,new Date(Date.now()-60000))));
    if(recent.count>=10)throw new AccessError(429,'Bạn gửi quá nhanh. Vui lòng chờ một phút.');
    await tx.insert(companyInquiryMessages).values({...input,inquiryId:id,userId:actor.id});
    const recipients=actor.id===row.inquiry.userId?(row.ownerId?[row.ownerId]:(await staffRecipients(tx)).map(r=>r.id)):[row.inquiry.userId];
    await companyNotice(tx,recipients.filter(id=>id!==actor.id),'company.inquiry.reply','Nhu cầu có phản hồi mới',row.inquiry.title,(actor.id===row.inquiry.userId&&!row.ownerId?'/admin':'/account')+'/company-inquiries/'+id);
    return {ok:true};
  });
}
export async function closeCompanyInquiry(actor:Actor,id:string) {
  return db.transaction(async tx=>{
    const row=await access(tx,actor,id);
    await tx.update(companyInquiries).set({closedAt:new Date()}).where(and(eq(companyInquiries.id,id),sql`${companyInquiries.closedAt} IS NULL`));
    await companyNotice(tx,[row.inquiry.userId,row.ownerId].filter((value):value is string=>Boolean(value)&&value!==actor.id),'company.inquiry.closed','Nhu cầu đã kết thúc',row.inquiry.title,'/account/company-inquiries/'+id);
    return {ok:true};
  });
}
