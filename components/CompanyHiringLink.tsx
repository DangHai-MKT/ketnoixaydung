import Link from 'next/link';
export default function CompanyHiringLink({companyId}:{companyId?:string}){return <Link className="cw-secondary" href={companyId?'/account/recruitment/new?company='+companyId:'/account/recruitment'}>{companyId?'Đăng tuyển cho doanh nghiệp này →':'Quản lý tuyển dụng →'}</Link>;}
