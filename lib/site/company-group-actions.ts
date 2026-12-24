'use server';
import {and,eq,inArray,asc} from 'drizzle-orm';
import {revalidatePath} from 'next/cache';
import {db} from '../../db/client';
import {partnerCompanies,companyProfileUpdates,auditLogs} from '../../db/schema';
import {requirePageActor} from '../auth/server';
import {companyWorkspaceRoles} from './company-workspace';
import {companyGroup} from './company-groups';
import {directorySelection} from './directory-review';
import {workspaceActor} from '../../services/company-workspace';
export async function assignCompanyGroup(_state:{ok:boolean;message:string},form:FormData){
  const actor=await requirePageActor('/admin/partner-directory',companyWorkspaceRoles);const group=companyGroup(form.get('group'));
  if(!group)return {ok:false,message:'Chọn nhóm đối tác trước khi cập nhật.'};
  let ids:string[];try{ids=directorySelection(form.getAll('companyId'));}catch(error){return {ok:false,message:(error as Error).message};}
  try{const count=await db.transaction(async tx=>{
    await workspaceActor(tx,actor,true);
    const rows=await tx.select().from(partnerCompanies).where(inArray(partnerCompanies.id,ids)).orderBy(asc(partnerCompanies.id)).for('update');
    const pending=await tx.select({id:companyProfileUpdates.id}).from(companyProfileUpdates).where(and(inArray(companyProfileUpdates.companyId,ids),eq(companyProfileUpdates.status,'pending'))).limit(1);
    if(pending.length)return -1;
    for(const row of rows){await tx.update(partnerCompanies).set({profile:{...row.profile,partnerType:group}}).where(eq(partnerCompanies.id,row.id));await tx.insert(auditLogs).values({actorId:actor.id,entityType:'partner_company',entityId:row.id,action:'company.group.assigned',reason:'Quản trị phân nhóm đối tác theo hồ sơ doanh nghiệp',metadata:{group,previous:row.profile.partnerType??''}});}
    return rows.length;
  });if(count<0)return {ok:false,message:'Nhóm đã chọn có hồ sơ năng lực đang chờ duyệt. Hãy xử lý bản cập nhật trước hoặc bỏ chọn hồ sơ đó.'};revalidatePath('/find-partners');revalidatePath('/doanh-nghiep','layout');revalidatePath('/doi-tac','layout');revalidatePath('/admin/partner-directory');return {ok:true,message:'Đã phân nhóm '+count+' doanh nghiệp.'};
  }catch{return {ok:false,message:'Chưa cập nhật được nhóm. Vui lòng tải lại danh sách và thử lại.'};}
}
