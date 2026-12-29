import Link from 'next/link';
import {requirePageActor} from '../lib/auth/server';
import {myCompanyWorkspace} from '../services/company-workspace';
import {listCompanyInquiries} from '../services/company-inquiries';
import {WorkspacePage,InquiryList} from './CompanyWorkspace';
import CompanyJourney,{CompanyReadyActions} from './CompanyJourney';
import {companyPath} from '../lib/site/company-display';
export default async function CompanyWorkspaceOverview(){
 const actor=await requirePageActor('/account/companies');
 const [workspace,inquiries]=await Promise.all([myCompanyWorkspace(actor),listCompanyInquiries(actor)]);
 const pending=workspace.claims.filter(claim=>claim.status==='pending');
 return <WorkspacePage eyebrow="KHÔNG GIAN DOANH NGHIỆP" title="Doanh nghiệp của tôi" intro="Nhận quyền quản lý, hoàn thiện hồ sơ và tuyển người tại một nơi." backHref={null}>
 {!workspace.companies.length&&!pending.length&&<section className="company-next-card"><h2>Bạn muốn quản lý công ty nào?</h2><p>Tìm đúng hồ sơ công ty, gửi thông tin đại diện rồi chờ xác minh. Khi được duyệt, bạn cập nhật hồ sơ và đăng tuyển ngay tại đây.</p><CompanyJourney step={1}/><div className="company-ready-actions"><Link className="cw-primary" href="/find-partners?claim=1">Tìm doanh nghiệp của tôi →</Link><Link href="/contact">Chưa thấy công ty? Nhờ sàn hỗ trợ</Link></div></section>}
 {pending.length>0&&<section className="company-next-card"><span className="company-next-status is-waiting">{pending.length} hồ sơ đang chờ xác minh</span><h2>Yêu cầu đã được gửi, bạn không cần đăng ký lại</h2><p>Mở yêu cầu để xem trạng thái. Thông báo kết quả sẽ đưa bạn tới bước tiếp theo.</p>{pending.map(claim=><div key={claim.id} className="cw-status-row"><strong>{claim.name}</strong><Link className="cw-primary" href={'/account/company-claims/'+claim.id}>Theo dõi kết quả xác minh →</Link></div>)}</section>}
 {workspace.companies.length>0&&<section className="cw-card"><h2>Doanh nghiệp bạn đang quản lý</h2><p>Chọn công việc cần làm, không cần tìm lại hồ sơ ngoài danh bạ.</p>{workspace.companies.map(company=><article className="company-next-card" key={company.id}><span className="company-next-status">Đã xác minh đại diện</span><h2>{company.name}</h2><CompanyReadyActions id={company.id} publicHref={companyPath(company.id,company.publicSlug)}/></article>)}</section>}
 {workspace.claims.some(claim=>claim.status!=='pending')&&<section className="cw-card"><h2>Kết quả xác minh & yêu cầu cần bổ sung</h2><div className="company-claim-list">{workspace.claims.filter(claim=>claim.status!=='pending').map(claim=><article className="cw-status-row" key={claim.id}><strong>{claim.name}</strong><span>{claim.status==='approved'?'Đã có kết quả cấp quyền':'Cần bổ sung thông tin'}</span>{claim.reason&&<p>{claim.reason}</p>}<Link className="cw-secondary" href={'/account/company-claims/'+claim.id}>{claim.status==='approved'?'Xem kết quả & tiếp tục →':'Xem phản hồi & bổ sung →'}</Link></article>)}</div></section>}
 <div className="company-task-links"><Link href="/account/companies/saved">Doanh nghiệp đã lưu</Link><Link href="/account/recruitment">Tin tuyển dụng của tôi</Link><Link href="/find-partners?claim=1">Nhận thêm hồ sơ doanh nghiệp</Link></div>
 <section className="cw-card" id="nhu-cau"><h2>Trao đổi nhu cầu hợp tác</h2><p>Các công việc bạn đã gửi và lời mời hợp tác gửi đến doanh nghiệp của bạn.</p><InquiryList rows={inquiries}/></section>
 </WorkspacePage>;
}
