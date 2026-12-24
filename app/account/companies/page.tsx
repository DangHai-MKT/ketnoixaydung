import Link from 'next/link';
import {requirePageActor} from '../../../lib/auth/server';
import {myCompanyWorkspace} from '../../../services/company-workspace';
import {listCompanyInquiries} from '../../../services/company-inquiries';
import {WorkspacePage,InquiryList,workspaceMetadata} from '../../../components/CompanyWorkspace';
export const metadata=workspaceMetadata;
export default async function Page(){const actor=await requirePageActor('/account/companies');const [workspace,inquiries]=await Promise.all([myCompanyWorkspace(actor),listCompanyInquiries(actor)]);return <WorkspacePage eyebrow="KẾT NỐI CƠ HỘI HỢP TÁC" title="Doanh nghiệp & nhu cầu" intro="Quản lý hồ sơ công ty và trao đổi công việc với đối tác tại một nơi.">
  <div className="cw-steps"><span><b>01</b> Nhận quản lý doanh nghiệp</span><span><b>02</b> Bổ sung hồ sơ năng lực</span><span><b>03</b> Kết nối khách hàng</span></div>
  <section className="cw-card"><div className="cw-section-head"><div><h2>Doanh nghiệp của tôi</h2><p>Chỉ bạn và đại diện được xác minh mới có thể quản lý hồ sơ.</p></div><Link className="cw-secondary" href="/find-partners">Tìm doanh nghiệp của tôi</Link></div>{workspace.companies.length?<div className="cw-list">{workspace.companies.map(company=><Link key={company.id} className="cw-list-row" href={'/account/companies/'+company.id}><span><small>ĐẠI DIỆN ĐÃ XÁC MINH</small><strong>{company.name}</strong><span>Cập nhật năng lực · Hình ảnh · Công trình tiêu biểu</span></span><b>→</b></Link>)}</div>:<p className="cw-note">Bạn chưa quản lý doanh nghiệp nào. Mở hồ sơ công ty trong Tìm đối tác và chọn “Đây là doanh nghiệp của tôi”.</p>}
  {workspace.claims.length>0&&<details className="cw-history" open={!workspace.companies.length}><summary>Yêu cầu xác minh của tôi ({workspace.claims.length})</summary>{workspace.claims.map(row=><div className="cw-status-row" key={row.id}><strong>{row.name}</strong><span>{row.status==='pending'?'Đang chờ xác minh':row.status==='approved'?'Đã cấp quyền quản lý':'Cần bổ sung / chưa được duyệt'}</span>{row.reason&&<p>{row.reason}</p>}</div>)}</details>}</section>
  <section className="cw-card"><h2>Trao đổi nhu cầu</h2><p>Nhu cầu của bạn và lời mời khách hàng gửi đến doanh nghiệp. Hiển thị 100 nhu cầu gần nhất.</p><InquiryList rows={inquiries}/></section>
</WorkspacePage>;}
