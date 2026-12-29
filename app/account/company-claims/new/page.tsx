import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {requirePageActor} from '../../../../lib/auth/server';
import {AccessError} from '../../../../lib/auth/permissions';
import {companyClaimEntry} from '../../../../services/company-workspace';
import {CompanyClaimForm} from '../../../../components/CompanyWorkspaceForms';
import {WorkspacePage,workspaceMetadata} from '../../../../components/CompanyWorkspace';
import CompanyJourney from '../../../../components/CompanyJourney';
import {companyPath} from '../../../../lib/site/company-display';
export const metadata=workspaceMetadata;
export default async function Page({searchParams}:{searchParams:Promise<{company?:string}>}){
 const {company:id}=await searchParams;
 const path='/account/company-claims/new'+(typeof id==='string'?'?company='+encodeURIComponent(id):'');
 const actor=await requirePageActor(path);
 if(typeof id!=='string')return <WorkspacePage eyebrow="DOANH NGHIỆP CỦA TÔI" title="Chọn doanh nghiệp bạn muốn quản lý" intro="Tìm hồ sơ công ty trong danh bạ rồi gửi thông tin đại diện."><section className="company-next-card"><h2>Bắt đầu từ hồ sơ doanh nghiệp</h2><p>Bạn không cần đăng ký tài khoản khác. Tìm đúng tên công ty và chọn “Đây là doanh nghiệp của tôi”.</p><Link className="cw-primary" href="/find-partners?claim=1">Tìm doanh nghiệp của tôi →</Link></section></WorkspacePage>;
 const entry=await companyClaimEntry(actor,id).catch(error=>{if(error instanceof AccessError&&[400,404].includes(error.status))notFound();throw error;});
 if(entry.ownedByMe)redirect('/account/companies/'+id);
 if(entry.claim?.status==='pending')redirect('/account/company-claims/'+entry.claim.id);
 return <WorkspacePage eyebrow="NHẬN QUẢN LÝ DOANH NGHIỆP" title="Xác nhận bạn đại diện công ty" intro={entry.company.name}>
 <CompanyJourney step={1}/>
 {entry.claimedByOther?<section className="company-next-card"><h2>Doanh nghiệp đã có người quản lý</h2><p>Nếu bạn cần bổ sung đại diện hoặc quyền quản lý, hãy liên hệ sàn để đối chiếu.</p><Link className="cw-primary" href="/contact">Liên hệ hỗ trợ →</Link></section>:<section className="cw-card"><h2>Chỉ cần gửi thông tin đại diện một lần</h2><p>Sàn sẽ kiểm tra và thông báo kết quả trong tài khoản. Khi được duyệt, bạn có thể cập nhật hồ sơ công ty và đăng tuyển.</p>{entry.claim?.reason&&<div className="company-gate-note"><strong>Nội dung cần bổ sung</strong><p>{entry.claim.reason}</p></div>}<CompanyClaimForm companyId={id} initial={entry.claim?{position:entry.claim.position,phone:entry.claim.phone,evidence:entry.claim.evidence}:undefined}/></section>}
 <div className="cw-actions"><Link href={companyPath(id,entry.company.publicSlug)}>← Xem lại hồ sơ công ty</Link><Link href="/account/companies">Theo dõi doanh nghiệp của tôi</Link></div>
 </WorkspacePage>;
}
