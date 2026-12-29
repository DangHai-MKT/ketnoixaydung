import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requirePageActor} from '../../../../lib/auth/server';
import {AccessError} from '../../../../lib/auth/permissions';
import {myCompanyClaim} from '../../../../services/company-workspace';
import CompanyJourney,{CompanyReadyActions} from '../../../../components/CompanyJourney';
import ClaimStatusRefresh from '../../../../components/ClaimStatusRefresh';
import {WorkspacePage,workspaceMetadata} from '../../../../components/CompanyWorkspace';
import {companyPath} from '../../../../lib/site/company-display';
export const metadata=workspaceMetadata;
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{submitted?:string}>}){
 const {id}=await params;const query=await searchParams;const actor=await requirePageActor('/account/company-claims/'+id);
 const {claim,company,canManage}=await myCompanyClaim(actor,id).catch(error=>{if(error instanceof AccessError&&[400,404].includes(error.status))notFound();throw error;});
 const pending=claim.status==='pending';
 return <WorkspacePage eyebrow="DOANH NGHIỆP CỦA TÔI" title={canManage?'Bạn đã có quyền quản lý doanh nghiệp':pending?'Đã nhận hồ sơ của bạn':'Bổ sung thông tin xác minh'} intro={company.name}>
 <CompanyJourney step={canManage?3:pending?2:1}/>
 {query.submitted==='1'&&pending&&<div className="company-status-success" role="status">Đã gửi yêu cầu thành công. Bạn không cần gửi lại hoặc tạo tài khoản khác.</div>}
 <section className="company-next-card"><span className={'company-next-status'+(pending?' is-waiting':'')}>{canManage?'Đã xác minh đại diện':pending?'Đang chờ sàn kiểm tra':'Cần xem lại thông tin'}</span><h2>{canManage?'Tiếp tục ngay tại trang quản lý công ty':pending?'Bước tiếp theo: chờ kết quả xác minh':'Cập nhật theo phản hồi của sàn'}</h2>
 {canManage?<><p>Hồ sơ đã được cấp quyền. Bạn có thể bổ sung năng lực, hình ảnh, công trình tiêu biểu và đăng tin tuyển dụng.</p><CompanyReadyActions id={company.id} publicHref={companyPath(company.id,company.publicSlug)}/></>:pending?<><p>Sàn đang đối chiếu thông tin bạn đã gửi. Khi có kết quả, thông báo sẽ dẫn bạn đến đúng trang để tiếp tục.</p><div className="company-ready-actions"><ClaimStatusRefresh/><Link href="/account/notifications">Xem thông báo của tôi</Link></div></>:<><p>{claim.reason??'Quyền quản lý chưa được cấp. Vui lòng kiểm tra thông tin và gửi lại yêu cầu hoặc liên hệ hỗ trợ.'}</p><div className="company-ready-actions"><Link className="cw-primary" href={'/account/company-claims/new?company='+company.id}>Bổ sung thông tin & gửi lại →</Link><Link className="cw-secondary" href="/contact">Nhờ sàn hỗ trợ</Link></div></>}
 </section><div className="cw-actions"><Link href="/account/companies">← Doanh nghiệp của tôi</Link><Link href={companyPath(company.id,company.publicSlug)}>Xem hồ sơ công khai ↗</Link></div>
 </WorkspacePage>;
}
