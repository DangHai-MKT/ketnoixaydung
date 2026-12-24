import {projectPath,isPublicSlug} from '../../../../lib/site/public-paths';
import {notFound} from 'next/navigation';
import {cache} from 'react';
import {breadcrumbJson} from '../../../../lib/site/seo';
import {getPublicProjectBySlug,listPublicProjects} from '../../../../services/public-projects';
import PublicProjectDetail from '../../../../components/PublicProjectDetail';
import ProjectCard from '../../../../components/ProjectCard';
import PurchasePanel from '../../../../components/PurchasePanel';
import {projectSeo} from '../../../../lib/site/detail-seo';
import DiscoveryLinks from '../../../../components/DiscoveryLinks';
import {topicLinks} from '../../../../lib/site/discovery';
import {provinceLabel} from '../../../../lib/projects/locations';
import {discoverCompanies} from '../../../../services/content-discovery';
import {listPublicProjectCompanies} from '../../../../services/project-companies';
import {participantRoles} from '../../../../lib/projects/participants';
export const dynamic='force-dynamic';
const getProject = cache(async (id: string) => {
  if(!isPublicSlug(id))return null;
  const project = await getPublicProjectBySlug(id);
  return project;
});

export async function generateMetadata({params}: {params: Promise<{slug: string}>}) {
  const project = await getProject((await params).slug);
  if(!project)notFound();
  return projectSeo(project).metadata;
}
export default async function ProjectPage({params}:{params:Promise<{slug:string}>}){
 const project=await getProject((await params).slug);
 if(!project)notFound();
 const id=project.id;
 const seo=projectSeo(project);
 const json=breadcrumbJson([{label:'Trang chủ',path:'/'},{label:'Dự án',path:'/projects'},{label:project.title,path:projectPath(project)}]);
 const province=project.provinceCode?provinceLabel(project.provinceCode):'';
 const [suggestedCompanies,relatedResult,participants]=await Promise.all([
   discoverCompanies(province,'nhà thầu xây dựng; thiết kế; '+project.publicData.constructionType),
   listPublicProjects(new URLSearchParams({category:project.category,pageSize:'5'})),
   listPublicProjectCompanies(id),
 ]);
 const related=relatedResult.data.filter(row=>row.id!==id).slice(0,4);
 return <main className="p2-market p2-public-detail">{seo.json&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:seo.json}}/>}{json&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:json}}/>}<nav className="p2-breadcrumb" aria-label="Đường dẫn"><a href="/">Trang chủ</a><span>/</span><a href="/projects">Dự án</a><span aria-current="page">/ Thông tin công khai</span></nav><PublicProjectDetail project={project} purchasePanel={<PurchasePanel project={project}/>}/>{related.length>0&&<section className="p2-related"><div className="p2-result-heading"><h2>Dự án cùng lĩnh vực</h2><a href={`/projects?category=${encodeURIComponent(project.category)}`}>Xem tất cả →</a></div><div className="p2-card-grid">{related.map(row=><ProjectCard key={row.id} project={row}/>)}</div></section>}
   {participants.length>0&&<section className="partner-card company-profile-section company-project-links"><h2>Các đơn vị tham gia dự án</h2><p>Thông tin do người đăng khai báo, được công bố cùng phiên bản đã duyệt.</p><ul>{participants.map(company=><li key={company.id+'-'+company.role}><div><span className="company-access-badge">{participantRoles[company.role as keyof typeof participantRoles]??'Đơn vị tham gia'}</span><h3><a href={company.href}>{company.name}</a></h3></div><a className="button button-secondary" href={company.href}>Xem doanh nghiệp →</a></li>)}</ul></section>}
   <DiscoveryLinks title={province?'Doanh nghiệp để tham khảo tại '+province:'Doanh nghiệp để tham khảo'} intro="Gợi ý từ chuyên môn và địa bàn công khai. Đây không phải danh sách doanh nghiệp tham gia dự án này." links={suggestedCompanies}/>
   <DiscoveryLinks links={topicLinks(province,project.category)} compact/>
 </main>;
}
