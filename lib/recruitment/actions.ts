'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {requirePageActor} from '../auth/server';
import {AccessError} from '../auth/permissions';
import {saveJob,changeJob,reportJob} from '../../services/recruitment';
import {jobStaff} from './model';
export async function reportJobAction(id:string,_state:{error:string;sent:boolean},form:FormData){
 const actor=await requirePageActor('/tuyen-dung');
 try{await reportJob(actor,id,String(form.get('reason')??''));return {error:'',sent:true};}catch(error){if(error instanceof AccessError)return {error:error.message,sent:false};console.error('[recruitment] Report failed');return {error:'Chưa gửi được báo cáo. Vui lòng thử lại.',sent:false};}
}
export async function saveJobAction(_state:string,form:FormData){
 const actor=await requirePageActor('/account/recruitment');let id:string;
 try{id=await saveJob(actor,form);}catch(error){if(error instanceof AccessError)return error.message;console.error('[recruitment] Save failed');return 'Chưa gửi được tin. Vui lòng thử lại.';}
 revalidatePath('/tuyen-dung','layout');revalidatePath('/account/recruitment');redirect('/account/recruitment/'+id+'?saved=1');
}
export async function changeJobAction(id:string,revision:number,staff:boolean,_state:string,form:FormData){
 const path=(staff?'/admin':'/account')+'/recruitment/'+id;const actor=await requirePageActor(path,staff?jobStaff:undefined);
 try{await changeJob(actor,id,revision,String(form.get('decision')??''),String(form.get('reason')??''));}catch(error){if(error instanceof AccessError)return error.message;console.error('[recruitment] Review failed');return 'Chưa lưu được. Vui lòng thử lại.';}
 revalidatePath('/tuyen-dung','layout');revalidatePath('/account/recruitment');revalidatePath('/admin/recruitment');redirect(path+'?done=1');
}
