import {notFound} from 'next/navigation';
import {requirePageActor} from '../../../../lib/auth/server';
import {getPublishedCompany} from '../../../../services/public-companies';
import {CompanyClaimForm} from '../../../../components/CompanyWorkspaceForms';
import {WorkspacePage,workspaceMetadata} from '../../../../components/CompanyWorkspace';
export const metadata=workspaceMetadata;
export default async function Page({searchParams}:{searchParams:Promise<{company?:string}>}){await requirePageActor('/account/company-claims/new');const {company:id}=await searchParams;const company=await getPublishedCompany(id??'');if(!company)notFound();return <WorkspacePage eyebrow="XÁC MINH ĐẠI DIỆN" title="Đây là doanh nghiệp của tôi" intro={company.name}><div className="cw-steps"><span><b>1</b> Gửi thông tin đại diện</span><span><b>2</b> Sàn đối chiếu xác minh</span><span><b>3</b> Nhận quyền quản lý</span></div><section className="cw-card"><h2>Giúp chúng tôi xác nhận bạn</h2><p>Điền thông tin ngắn gọn. Sàn sẽ thông báo kết quả trong tài khoản.</p><CompanyClaimForm companyId={company.id}/></section></WorkspacePage>;}
