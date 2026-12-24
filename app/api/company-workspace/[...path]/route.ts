import {sellerApi} from '../../../../lib/seller/api';
import {privateJson,readBoundedBody} from '../../../../lib/seller/http';
import {AccessError} from '../../../../lib/auth/permissions';
import {workspaceId} from '../../../../lib/site/company-workspace';
import {claimCompany,reviewCompanyClaim} from '../../../../services/company-workspace';
import {submitCompanyProfile,reviewCompanyProfile,uploadCompanyAsset} from '../../../../services/company-profile';
import {sendCompanyInquiry,getCompanyInquiry,replyCompanyInquiry,closeCompanyInquiry} from '../../../../services/company-inquiries';
import {revalidatePath} from 'next/cache';
export const runtime='nodejs';
export const dynamic='force-dynamic';
type Context={params:Promise<{path:string[]}>};
async function json(request:Request){try{const data=JSON.parse(new TextDecoder().decode(await readBoundedBody(request,64*1024)));if(!data||typeof data!=='object'||Array.isArray(data))throw new AccessError(400,'Biểu mẫu chưa hợp lệ.');return data;}catch(error){if(error instanceof AccessError)throw error;throw new AccessError(400,'Biểu mẫu chưa hợp lệ.');}}
export async function GET(request:Request,context:Context){return sellerApi(request,async actor=>{
  const {path}=await context.params;
  if(path.length===2&&path[0]==='inquiries')return privateJson(await getCompanyInquiry(actor,workspaceId(path[1]),new URL(request.url).searchParams.get('before')??undefined));
  throw new AccessError(404,'Không tìm thấy chức năng.');
});}
export async function POST(request:Request,context:Context){return sellerApi(request,async actor=>{
  const {path}=await context.params;
  if(path.length!==3)throw new AccessError(404,'Không tìm thấy chức năng.');
  const [group,rawId,action]=path,id=workspaceId(rawId);
  let result:unknown;
  if(group==='companies'&&action==='assets'){
    const bytes=await readBoundedBody(request,5*1024*1024+65536);
    const form=await new Request(request.url,{method:'POST',headers:{'content-type':request.headers.get('content-type')??''},body:bytes as BodyInit}).formData();
    const file=form.get('file');
    if(!(file instanceof File))throw new AccessError(400,'Chọn tệp trước khi tải lên.');
    result=await uploadCompanyAsset(actor,id,String(form.get('purpose')),file);
  }else{
    const body=await json(request);
    if(group==='companies'&&action==='claim')result=await claimCompany(actor,id,body);
    else if(group==='companies'&&action==='profile')result=await submitCompanyProfile(actor,id,body.id,body.version,body.data);
    else if(group==='companies'&&action==='inquiries')result=await sendCompanyInquiry(actor,id,body);
    else if(group==='claims'&&action==='review')result=await reviewCompanyClaim(actor,id,body);
    else if(group==='profiles'&&action==='review')result=await reviewCompanyProfile(actor,id,body);
    else if(group==='inquiries'&&action==='messages')result=await replyCompanyInquiry(actor,id,body);
    else if(group==='inquiries'&&action==='close')result=await closeCompanyInquiry(actor,id);
    else throw new AccessError(404,'Không tìm thấy chức năng.');
  }
  revalidatePath('/account/companies','layout');revalidatePath('/admin/company-workspace');revalidatePath('/doanh-nghiep','layout');revalidatePath('/find-partners');
  return privateJson(result);
});}
