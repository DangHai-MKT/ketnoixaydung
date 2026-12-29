import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requirePageActor} from '../../../../lib/auth/server';
import {getPublishedCompany} from '../../../../services/public-companies';
import {publicCompanyExtras} from '../../../../services/company-profile';
import {CompanyInquiryForm} from '../../../../components/CompanyWorkspaceForms';
import {WorkspacePage,workspaceMetadata} from '../../../../components/CompanyWorkspace';
export const metadata=workspaceMetadata;
export default async function Page({searchParams}:{searchParams:Promise<{company?:string}>}){const {company:id}=await searchParams;await requirePageActor('/account/company-inquiries/new'+(typeof id==='string'?'?company='+encodeURIComponent(id):''));if(typeof id!=='string')return <WorkspacePage eyebrow="GỬI NHU CẦU HỢP TÁC" title="Chọn doanh nghiệp bạn muốn liên hệ" intro="Tìm đơn vị phù hợp rồi chọn Gửi nhu cầu hợp tác trong hồ sơ công ty."><section className="company-next-card"><p>Nhu cầu và phản hồi được theo dõi trong Doanh nghiệp của tôi.</p><Link className="cw-primary" href="/find-partners">Tìm doanh nghiệp để gửi nhu cầu →</Link></section></WorkspacePage>;const company=await getPublishedCompany(id);if(!company)notFound();const extra=await publicCompanyExtras(company.id);return <WorkspacePage eyebrow="KẾT NỐI TRỰC TIẾP · MIỄN PHÍ" title="Gửi nhu cầu hợp tác" intro={company.name}><section className="cw-card"><h2>Nói ngắn gọn việc bạn cần</h2><p>Thông tin chỉ được chia sẻ với bạn, đại diện doanh nghiệp và bộ phận hỗ trợ.</p><CompanyInquiryForm companyId={company.id} claimed={extra.claimed}/></section></WorkspacePage>;}
