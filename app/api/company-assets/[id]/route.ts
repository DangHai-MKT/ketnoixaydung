import {getCurrentActor,accessErrorResponse} from '../../../../lib/auth/server';
import {readCompanyAsset} from '../../../../services/company-profile';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const {id}=await params;
    const {file,bytes}=await readCompanyAsset(await getCurrentActor(request.headers),id);
    return new Response(new Uint8Array(bytes),{headers:{'Content-Type':file.mimeType,'Content-Disposition':`${file.mimeType==='image/png'?'inline':'attachment'}; filename="company-document.${file.mimeType==='image/png'?'png':'pdf'}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }catch(error){return accessErrorResponse(error);}
}
