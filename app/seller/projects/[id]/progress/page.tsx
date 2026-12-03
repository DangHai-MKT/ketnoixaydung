import {requireVerifiedSeller} from '../../../../../lib/seller/server';
import {uuidInput} from '../../../../../lib/projects/validation';
import {getProgressEditor} from '../../../../../services/project-progress';
import ProjectProgressEditor from '../../../../../components/ProjectProgressEditor';
import {IdentityHeader} from '../../../../../components/PhaseOneUI';
import {AccessError} from '../../../../../lib/auth/permissions';
export default async function Page({params}:{params:Promise<{id:string}>}){
  const {actor}=await requireVerifiedSeller();const id=uuidInput((await params).id);
  try{const data=await getProgressEditor(actor,id);return <main className="identity-page p2-work"><IdentityHeader rootHref="/seller/projects" rootLabel="Dự án của tôi" title="Cập nhật tiến độ" description="Cho khách hàng biết tình hình thực tế của công trình."/><ProjectProgressEditor id={id} data={data}/></main>;}
  catch(error){if(error instanceof AccessError)return <main className="identity-page"><h1>Chưa cập nhật được tiến độ</h1><p>{error.message}</p><a href={`/seller/projects/${id}`}>Về quản lý dự án →</a></main>;throw error;}
}
