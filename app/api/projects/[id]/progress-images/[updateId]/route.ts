import {getCurrentActor} from '../../../../../../lib/auth/server';
import {uuidInput} from '../../../../../../lib/projects/validation';
import {AccessError} from '../../../../../../lib/auth/permissions';
import {progressImage} from '../../../../../../services/project-progress';
export async function GET(request:Request,context:{params:Promise<{id:string;updateId:string}>}){
  try{const {id,updateId}=await context.params;const image=new URL(request.url).searchParams.get('image')??'0';if(!/^[0-2]$/.test(image))throw new AccessError(404,'Không tìm thấy ảnh.');return await progressImage(await getCurrentActor(),uuidInput(id),uuidInput(updateId),Number(image));}
  catch(error){return Response.json({error:error instanceof AccessError?error.message:'Không tải được ảnh.'},{status:error instanceof AccessError?error.status:503,headers:{'Cache-Control':'no-store'}});}
}
