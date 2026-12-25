import Link from 'next/link';
import {publicMetadata,breadcrumbJson} from '../../../lib/site/seo';
import {categoryLabels} from '../../../lib/projects/workflow';
import {getPublicMarketplaceSummary} from '../../../services/public-projects';
import {discoverCompanies,discoverProjects,companyDiscoveryAreas} from '../../../services/content-discovery';
import {discoveryProvince,projectBrowseLink,companyBrowseLink,specialtyLinks,topicLinks} from '../../../lib/site/discovery';
import DiscoveryLinks from '../../../components/DiscoveryLinks';
import CompanyTopicLinks from '../../../components/CompanyTopicLinks';
export const dynamic='force-dynamic';
export const metadata=publicMetadata('/kham-pha','Khám phá dự án và đối tác xây dựng','Tìm thông tin dự án, doanh nghiệp xây dựng và hướng dẫn hợp tác theo lĩnh vực, chuyên môn và địa bàn thực tế.');
export default async function Page(){
  const [summary,companies,projects,companyAreas]=await Promise.all([getPublicMarketplaceSummary(),discoverCompanies(),discoverProjects(),companyDiscoveryAreas()]);
  const projectAreas=new Set(Object.keys(summary.provinces).map(discoveryProvince).filter(Boolean));
  const partnerAreas=new Set(companyAreas.map(row=>discoveryProvince(row.province)).filter(Boolean));
  const areas=[...new Set([...projectAreas,...partnerAreas])].slice(0,12);
  const crumb=breadcrumbJson([{label:'Trang chủ',path:'/'},{label:'Khám phá',path:'/kham-pha'}]);
  return <main className="discovery-hub">{crumb&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:crumb}}/>}
    <nav className="partner-breadcrumb" aria-label="Đường dẫn"><Link href="/">Trang chủ</Link><span>/</span><span aria-current="page">Khám phá</span></nav>
    <header className="discovery-hub-hero"><span className="discovery-kicker">DỰ ÁN · DOANH NGHIỆP · KINH NGHIỆM</span><h1>Từ cơ hội dự án đến đối tác phù hợp</h1><p>Bắt đầu từ công việc bạn cần làm. Khám phá dự án, đối chiếu năng lực doanh nghiệp và tìm hiểu trước khi liên hệ.</p><div className="discovery-chips"><Link href="/projects">Tìm dự án →</Link><Link href="/find-partners">Tìm đối tác →</Link><Link href="/guides/information-quality">Cách kiểm tra thông tin →</Link></div></header>
    <DiscoveryLinks title="Chọn lĩnh vực dự án" intro="Đi đến các tin công khai trong lĩnh vực bạn quan tâm." links={Object.keys(summary.categories).filter(key=>categoryLabels[key]).map(key=>({href:projectBrowseLink('',key),title:'Dự án '+categoryLabels[key].toLocaleLowerCase('vi'),description:'Khám phá thông tin dự án theo lĩnh vực',label:'LĨNH VỰC'}))} compact/>
    <DiscoveryLinks title="Bạn đang cần đơn vị nào?" intro="Tìm doanh nghiệp theo chuyên môn để xem hồ sơ và liên hệ." links={specialtyLinks()} compact/>
    {areas.length>0&&<section className="discovery-section" id="theo-khu-vuc"><header><span className="discovery-kicker">ĐỊA BÀN</span><h2>Tìm cơ hội gần khu vực của bạn</h2><p>Chọn địa phương để xem dự án và doanh nghiệp đang được công bố.</p></header><div className="discovery-chips">{areas.map(area=><span key={area}>{projectAreas.has(area)&&<Link href={projectBrowseLink(area)}>Dự án tại {area}</Link>}{partnerAreas.has(area)&&<Link href={companyBrowseLink(area)}>Đối tác tại {area}</Link>}</span>)}</div></section>}
    <DiscoveryLinks title="Dự án để bạn khám phá" intro="Mở từng tin để xem giai đoạn, giới thiệu và phạm vi thông tin." links={projects}/>
    <DiscoveryLinks title="Doanh nghiệp để bạn tìm hiểu" intro="Đối chiếu chuyên môn và năng lực trước khi quyết định hợp tác." links={companies}/>
    <CompanyTopicLinks/>
    <DiscoveryLinks title="Tiếp tục hành trình của bạn" links={topicLinks()} currentPath="/kham-pha" compact/>
  </main>;
}
