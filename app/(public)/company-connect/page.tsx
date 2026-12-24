import {redirect,notFound} from 'next/navigation';
import {getCurrentActor} from '../../../lib/auth/server';
import {getPublishedCompany} from '../../../services/public-companies';
export const metadata={title:'Kết nối doanh nghiệp',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{company?:string;action?:string}>}){const query=await searchParams;if(!['claim','inquiry'].includes(query.action??''))notFound();const company=await getPublishedCompany(query.company??'');if(!company)notFound();const next=(query.action==='claim'?'/account/company-claims/new':'/account/company-inquiries/new')+'?company='+company.id;const actor=await getCurrentActor();redirect(actor?next:'/login?next='+encodeURIComponent(next));}
