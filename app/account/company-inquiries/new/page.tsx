import {notFound} from 'next/navigation';
import {requirePageActor} from '../../../../lib/auth/server';
import {getPublishedCompany} from '../../../../services/public-companies';
import {publicCompanyExtras} from '../../../../services/company-profile';
import {CompanyInquiryForm} from '../../../../components/CompanyWorkspaceForms';
import {WorkspacePage,workspaceMetadata} from '../../../../components/CompanyWorkspace';
export const metadata=workspaceMetadata;
export default async function Page({searchParams}:{searchParams:Promise<{company?:string}>}){await requirePageActor('/account/company-inquiries/new');const {company:id}=await searchParams;const company=await getPublishedCompany(id??'');if(!company)notFound();const extra=await publicCompanyExtras(company.id);return <WorkspacePage eyebrow="KẾT NỐI TRỰC TIẾP · MIỄN PHÍ" title="Gửi nhu cầu hợp tác" intro={company.name}><section className="cw-card"><h2>Nói ngắn gọn việc bạn cần</h2><p>Thông tin chỉ được chia sẻ với bạn, đại diện doanh nghiệp và bộ phận hỗ trợ.</p><CompanyInquiryForm companyId={company.id} claimed={extra.claimed}/></section></WorkspacePage>;}
