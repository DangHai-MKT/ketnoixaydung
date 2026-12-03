import {ownerProjectApi,privateJson,readJson,readBoundedBody} from '../../../../../../lib/projects/http';
import {uuidInput} from '../../../../../../lib/projects/validation';
import {AccessError} from '../../../../../../lib/auth/permissions';
import {getProgressEditor,submitProgress} from '../../../../../../services/project-progress';
export const runtime='nodejs';
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,context:Context){return ownerProjectApi(request,async actor=>privateJson(await getProgressEditor(actor,uuidInput((await context.params).id))));}
export async function POST(request:Request,context:Context){return ownerProjectApi(request,async actor=>{
  const id=uuidInput((await context.params).id);
  if(!request.headers.get('content-type')?.startsWith('multipart/form-data;'))return privateJson(await submitProgress(actor,id,await readJson(request)));
  // Check ownership before accepting a large upload.
  await getProgressEditor(actor,id);
  const bytes=await readBoundedBody(request,10*1024*1024+65536);
  let form:FormData;try{form=await new Request('http://localhost/upload',{method:'POST',headers:{'content-type':request.headers.get('content-type')!},body:bytes as BodyInit}).formData();}catch{throw new AccessError(400,'Biểu mẫu ảnh chưa hợp lệ.');}
  if([...form.keys()].some(k=>!['data','photos','photoRights'].includes(k))||form.getAll('data').length!==1||form.getAll('photoRights').length>1)throw new AccessError(400,'Biểu mẫu có trường thừa hoặc bị trùng.');
  const photos=form.getAll('photos');if(photos.some(f=>!(f instanceof File)))throw new AccessError(400,'Ảnh chưa hợp lệ.');
  if(photos.length&&form.get('photoRights')!=='1')throw new AccessError(400,'Xác nhận quyền sử dụng và công khai ảnh.');
  let value:unknown;try{value=JSON.parse(String(form.get('data')));}catch{throw new AccessError(400,'Thông tin tiến độ chưa hợp lệ.');}
  return privateJson(await submitProgress(actor,id,value,photos as File[]),201);
});}
