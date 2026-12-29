import {randomUUID} from 'node:crypto';
import Link from 'next/link';
import {requirePageActor} from '../../../../lib/auth/server';
import {myHiringCompanies} from '../../../../services/recruitment';
import {RecruitmentForm} from '../../../../components/RecruitmentForms';
import {HiringPage,HiringEmpty} from '../../../../components/Recruitment';
import {privateRobots} from '../../../../lib/site/seo';
export const metadata={title:'Đăng tin tuyển dụng',robots:privateRobots};
export default async function Page(){const actor=await requirePageActor('/account/recruitment/new');const companies=await myHiringCompanies(actor);const first=companies[0];return <HiringPage title="Cần tuyển người? Đăng tin tại đây." intro="Chỉ 3 nhóm thông tin. Có sẵn mẫu để bạn điền nhanh, không cần biết kỹ thuật."><Link className="hiring-back" href="/account/recruitment">← Tin tuyển dụng của tôi</Link>{companies.length?<RecruitmentForm id={randomUUID()} companies={companies} initial={{quantity:1,employmentType:'FULL_TIME',province:first.province,contactName:actor.displayName,phone:first.profile.phone?.split(';')[0]??'',email:first.profile.email??''}}/>:<HiringEmpty title="Xác minh doanh nghiệp trước khi đăng tuyển"><p>Bạn cần quyền đại diện doanh nghiệp để đăng tin. Tìm hồ sơ công ty trong danh bạ, chọn “Đây là doanh nghiệp của tôi” và gửi yêu cầu xác minh.</p><div className="hiring-actions" style={{justifyContent:'center'}}><Link href="/find-partners" className="hiring-primary">Tìm hồ sơ doanh nghiệp</Link><Link href="/account/companies" className="hiring-secondary">Theo dõi yêu cầu xác minh</Link></div><p>Chưa có công ty trong danh bạ? <Link href="/contact">Liên hệ sàn để bổ sung hồ sơ.</Link></p></HiringEmpty>}</HiringPage>;}
