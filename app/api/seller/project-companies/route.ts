import {ownerProjectApi,privateJson} from '../../../../lib/projects/http';
import {searchProjectCompanies} from '../../../../services/project-companies';
import {AccessError} from '../../../../lib/auth/permissions';
export const dynamic='force-dynamic';
export async function GET(request:Request){return ownerProjectApi(request,async()=>{
  const params=new URL(request.url).searchParams;
  if([...params.keys()].some(key=>key!=='q')||params.getAll('q').length!==1)throw new AccessError(400,'Từ khóa tìm doanh nghiệp không hợp lệ.');
  return privateJson({data:await searchProjectCompanies(params.get('q')??'')});
});}
