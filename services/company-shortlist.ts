import 'server-only';
import {and,eq,inArray,isNotNull,desc,sql} from 'drizzle-orm';
import {db} from '../db/client';
import {companyShortlist,partnerCompanies,companyOwners} from '../db/schema';
import {workspaceActor} from './company-workspace';
import {workspaceId} from '../lib/site/company-workspace';
import {comparisonIds} from '../lib/site/company-groups';
import {AccessError,type Actor} from '../lib/auth/permissions';
export async function savedCompanyIds(actor:Actor){return db.transaction(async tx=>{await workspaceActor(tx,actor);const rows=await tx.select({id:companyShortlist.companyId}).from(companyShortlist).where(eq(companyShortlist.userId,actor.id)).orderBy(desc(companyShortlist.createdAt)).limit(200);return rows.map(row=>row.id);});}
export async function saveCompany(actor:Actor,id:string,save:boolean){workspaceId(id);return db.transaction(async tx=>{
  await workspaceActor(tx,actor);
  if(!save){await tx.delete(companyShortlist).where(and(eq(companyShortlist.userId,actor.id),eq(companyShortlist.companyId,id)));return {id,saved:false};}
  const [company]=await tx.select({id:partnerCompanies.id}).from(partnerCompanies).where(and(eq(partnerCompanies.id,id),isNotNull(partnerCompanies.publishedAt))).for('key share');
  if(!company)throw new AccessError(404,'Doanh nghiệp chưa công khai hoặc không còn hiển thị.');
  const [existing]=await tx.select().from(companyShortlist).where(and(eq(companyShortlist.userId,actor.id),eq(companyShortlist.companyId,id)));
  if(!existing){const [count]=await tx.select({n:sql<number>`count(*)::int`}).from(companyShortlist).where(eq(companyShortlist.userId,actor.id));if(count.n>=200)throw new AccessError(400,'Bạn đã lưu 200 doanh nghiệp. Hãy bỏ bớt hồ sơ không còn cần theo dõi.');await tx.insert(companyShortlist).values({userId:actor.id,companyId:id}).onConflictDoNothing();}
  return {id,saved:true};
});}
export async function listSavedCompanies(actor:Actor,page=1){return db.transaction(async tx=>{
  await workspaceActor(tx,actor);const rows=await tx.select({id:companyShortlist.companyId,company:partnerCompanies}).from(companyShortlist).innerJoin(partnerCompanies,eq(partnerCompanies.id,companyShortlist.companyId)).where(eq(companyShortlist.userId,actor.id)).orderBy(desc(companyShortlist.createdAt),companyShortlist.companyId).limit(25).offset((Math.max(1,Math.min(9999,page))-1)*24);
  return {hasMore:rows.length>24,rows:rows.slice(0,24).map(row=>({id:row.id,company:row.company.publishedAt?row.company:null}))};
});}
export async function compareCompanies(value:unknown){const ids=comparisonIds(value);if(!ids.length)return [];
  const rows=await db.select({company:partnerCompanies,claimed:sql<boolean>`${companyOwners.companyId} IS NOT NULL`}).from(partnerCompanies).leftJoin(companyOwners,eq(companyOwners.companyId,partnerCompanies.id)).where(and(inArray(partnerCompanies.id,ids),isNotNull(partnerCompanies.publishedAt)));
  return ids.flatMap(id=>rows.filter(row=>row.company.id===id));
}
