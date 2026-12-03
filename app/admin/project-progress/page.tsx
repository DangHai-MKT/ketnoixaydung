import {requirePageActor} from '../../../lib/auth/server';
import {projectReviewerRoles} from '../../../lib/projects/workflow';
import {listProgressReviews} from '../../../services/project-progress';
import {IdentityHeader} from '../../../components/PhaseOneUI';
import ProjectProgressReview from '../../../components/ProjectProgressReview';
export default async function Page({searchParams}:{searchParams:Promise<{page?:string}>}){
  const actor=await requirePageActor('/admin/project-progress',projectReviewerRoles),query=await searchParams;
  const page=/^[1-9]\d{0,3}$/.test(query.page??'1')?Number(query.page??'1'):1;
  const result=await listProgressReviews(actor,page);
  return <main className="identity-page p2-work"><IdentityHeader rootHref="/admin/projects" rootLabel="Kiểm duyệt dự án" title="Duyệt cập nhật tiến độ" description="So sánh phần thay đổi. Nội dung đã duyệt tiếp tục hiển thị trong khi chờ xử lý."/>
    {!result.items.length&&<section className="progress-review"><h2>Không có cập nhật chờ duyệt</h2><p>Các đề xuất tiến độ mới sẽ xuất hiện tại đây.</p></section>}
    {result.items.map(item=><ProjectProgressReview key={item.id} item={item}/>)}
    <nav className="progress-actions" aria-label="Phân trang cập nhật tiến độ">{page>1&&<a href={'?page='+(page-1)}>← Trang trước</a>}{result.hasNext&&<a href={'?page='+(page+1)}>Trang tiếp →</a>}</nav>
  </main>;
}
