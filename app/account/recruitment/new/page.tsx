import {randomUUID} from 'node:crypto';
import Link from 'next/link';
import {requirePageActor} from '../../../../lib/auth/server';
import {myHiringCompanies} from '../../../../services/recruitment';
import {myCompanyWorkspace} from '../../../../services/company-workspace';
import {RecruitmentForm} from '../../../../components/RecruitmentForms';
import {HiringPage} from '../../../../components/Recruitment';
import CompanyJourney from '../../../../components/CompanyJourney';
import {privateRobots} from '../../../../lib/site/seo';
export const metadata={title:'Đăng tin tuyển dụng',robots:privateRobots};
export default async function Page({searchParams}:{searchParams:Promise<{company?:string}>}){
 const query=await searchParams;
 const actor=await requirePageActor('/account/recruitment/new');
 const companies=await myHiringCompanies(actor);
 const first=companies.find(company=>company.id===query.company)??companies[0];
 const pending=companies.length?null:(await myCompanyWorkspace(actor)).claims.find(claim=>claim.status==='pending');
 return <HiringPage title="Cần tuyển người? Đăng tin tại đây." intro="Chỉ 3 nhóm thông tin. Có sẵn mẫu để bạn điền nhanh, không cần biết kỹ thuật.">
 <Link className="hiring-back" href="/account/recruitment">← Tin tuyển dụng của tôi</Link>
 {first?<><div className="company-gate-note"><strong>Đăng tuyển cho {first.name}</strong><p>Dùng ngay hồ sơ doanh nghiệp đã xác minh. Không cần đăng ký người bán thông tin dự án.</p><Link href={'/account/companies/'+first.id}>Xem & cập nhật hồ sơ doanh nghiệp →</Link></div><RecruitmentForm id={randomUUID()} companies={companies} initial={{companyId:first.id,quantity:1,employmentType:'FULL_TIME',province:first.province,contactName:actor.displayName,phone:first.profile.phone?.split(';')[0]??'',email:first.profile.email??''}}/></>:<section className="company-next-card"><CompanyJourney step={pending?2:1}/><h2>{pending?'Hồ sơ doanh nghiệp đang chờ xác minh':'Thiết lập doanh nghiệp một lần để đăng tuyển'}</h2><p>{pending?'Bạn đã gửi yêu cầu. Khi được duyệt, mở Doanh nghiệp của tôi và chọn Đăng tin tuyển dụng.':'Bạn cần quyền đại diện để đăng tin cho công ty. Việc xác minh dùng chung cho quản lý hồ sơ và tuyển dụng.'}</p><div className="company-ready-actions"><Link className="hiring-primary" href={pending?'/account/company-claims/'+pending.id:'/account/companies'}>{pending?'Theo dõi kết quả xác minh →':'Bắt đầu thiết lập doanh nghiệp →'}</Link><Link href="/contact">Nhờ sàn hỗ trợ</Link></div></section>}
 </HiringPage>;
}