import {companySpecialtyLabels} from '../../../../lib/site/company-specialties';
import {getCurrentActor} from '../../../../lib/auth/server';
import {listAccessibleCompanyProjects,listPublicCompanyProjects} from '../../../../services/project-companies';
import {participantRoles} from '../../../../lib/projects/participants';
import Link from 'next/link';
import {companySeo} from '../../../../lib/site/detail-seo';
import {notFound} from 'next/navigation';
import {getPublishedCompanyBySlug} from '../../../../services/public-companies';
import {companyPath,companySummary,companyResultsPath} from '../../../../lib/site/company-display';
import {breadcrumbJson} from '../../../../lib/site/seo';
import Icon from '../../../../components/MarketplaceIcon';
import {companyPhones} from '../../../../lib/site/company-phones';
import {companyProfileSummary} from '../../../../lib/site/public-profile-summary';
import DiscoveryLinks from '../../../../components/DiscoveryLinks';
import {topicLinks,specialtyLinks} from '../../../../lib/site/discovery';
import {discoverCompanies,discoverProjects} from '../../../../services/content-discovery';
import {publicCompanyExtras} from '../../../../services/company-profile';
import {CompanyDetailTools} from '../../../../components/CompanySelection';
import {companyGroupLabel} from '../../../../lib/site/company-groups';
import CompanyTopicLinks from '../../../../components/CompanyTopicLinks';
import {listPublicJobs} from '../../../../services/recruitment';
import {JobCard} from '../../../../components/Recruitment';

export const dynamic='force-dynamic';
type Props={params:Promise<{slug:string}>;searchParams:Promise<{q?:string;province?:string;ward?:string;page?:string;sort?:string;size?:string;specialty?:string;minYear?:string;maxYear?:string}>};
export async function generateMetadata({params}:Props) {
  const {slug}=await params;
  const company=await getPublishedCompanyBySlug(slug);
  if(!company)notFound();
  return companySeo({id:company.id,publicSlug:company.publicSlug,name:company.name,trade:company.trade,province:company.province,year:company.profile.year,market:company.profile.market,publishedAt:company.publishedAt}).metadata;
}

export default async function Page({params,searchParams}:Props) {
  const [{slug},query]=await Promise.all([params,searchParams]);
  const company=await getPublishedCompanyBySlug(slug);
  if(!company)notFound();
  const {id,name,trade,province,profile,website,publicSlug}=company;
  const path=companyPath(id,publicSlug);
  const workspace=await publicCompanyExtras(id);
  const seo=companySeo({id,publicSlug,name,trade,province,year:profile.year,market:profile.market,publishedAt:company.publishedAt});
  const [related,opportunities,accessibleProjects,participatedProjects]=await Promise.all([
    discoverCompanies(province,trade,id),discoverProjects(province,trade),getCurrentActor().then(actor=>listAccessibleCompanyProjects(actor,id)),
    listPublicCompanyProjects(id),
  ]);
  const hasContact=[profile.contactPerson,profile.address,profile.phone,profile.hotline,profile.email,profile.zalo,website].some(Boolean);
  const services=(profile.work??'').split(/;|\n/).map(t=>t.trim().replace(/^[✓✔]\s*/, '')).filter(Boolean);
  const topics=specialtyLinks(province,trade);
  const onward=topicLinks(province,'',trade).filter(link=>!topics.some(topic=>topic.href===link.href));
  const back=companyResultsPath(query);
  const breadcrumb=breadcrumbJson([{label:'Trang chủ',path:'/'},{label:'Tìm đối tác',path:'/find-partners'},{label:name,path}]);
  return <main className="partner-page company-profile-page">
    {seo.json&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:seo.json}}/>}
    {breadcrumb&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:breadcrumb}}/>}
    <nav className="partner-breadcrumb" aria-label="Đường dẫn"><Link href="/">Trang chủ</Link><span>/</span>
      <Link href={back}>Tìm đối tác</Link><span>/</span><span aria-current="page">Hồ sơ doanh nghiệp</span></nav>
    <Link className="company-back" href={back}>← Quay lại danh sách</Link>
    <header className="company-profile-header">
      <div className="company-profile-heading"><span className="company-profile-avatar" aria-hidden="true"><Icon name="industrial" size={40}/></span>
        <div><p className="company-profile-eyebrow">HỒ SƠ DOANH NGHIỆP · {province}</p><h1>{name}</h1>
          <p className="company-profile-prose">{companyProfileSummary({name,trade,province,market:profile.market})}</p></div></div>
      {workspace.claimed&&<p className="cw-verified">✓ Đã xác minh đại diện quản lý hồ sơ</p>}
      <div className="company-profile-highlights">
        <span><strong>Địa bàn</strong>{province}</span>
        {profile.partnerType&&<span><strong>Nhóm đối tác</strong>{companyGroupLabel(profile.partnerType)}</span>}
        {profile.year&&<span><strong>Thành lập</strong>{profile.year}</span>}
        {profile.employees&&<span><strong>Quy mô nhân sự</strong>{profile.employees}</span>}
        {company.publishedAt&&<span><strong>Công bố hồ sơ</strong><time dateTime={company.publishedAt.toISOString()}>{company.publishedAt.toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</time></span>}
      </div>
    </header>
    <div className="company-profile-layout"><div className="company-profile-content">
      <section className="partner-card company-profile-section"><p className="company-section-number">01 · CHUYÊN MÔN</p><h2>Lĩnh vực hoạt động</h2>
        <div className="company-profile-specialties">{[...new Set([...companySpecialtyLabels(profile.specialties),...trade.split(';').map(t=>t.trim()).filter(Boolean)])].map((t,i)=><span key={i}>{t}</span>)}</div>
        {profile.market&&<div className="company-profile-market"><strong>Khu vực nhận việc</strong><p>{profile.market}</p></div>}
        <p className="company-profile-prose">Hồ sơ trong danh bạ là thông tin tham khảo, chưa thay thế việc xác minh năng lực và chứng chỉ của doanh nghiệp. Ngày công bố không phải ngày xác minh. <Link href="/guides/information-quality">Hướng dẫn kiểm tra đối tác →</Link></p>
      </section>
      {services.length>0&&<section className="partner-card company-profile-section"><p className="company-section-number">02 · DỊCH VỤ</p>
        <h2>Hạng mục &amp; loại công trình</h2><ul className="company-services">{services.slice(0,10).map((t,i)=><li key={i}>{t}</li>)}</ul>
        {services.length>10&&<details className="company-more-services"><summary>Xem thêm {services.length-10} hạng mục</summary>
          <ul className="company-services">{services.slice(10).map((t,i)=><li key={i}>{t}</li>)}</ul></details>}
      </section>}
      {profile.experience&&<section className="partner-card company-profile-section"><p className="company-section-number">03 · NĂNG LỰC</p>
        <h2>Giới thiệu &amp; kinh nghiệm</h2><p className="company-profile-prose">{profile.experience}</p></section>}
      {workspace.portfolio.length>0&&<section className="partner-card company-profile-section"><h2>Công trình tiêu biểu do doanh nghiệp giới thiệu</h2><div className="cw-gallery">{workspace.portfolio.map((item,index)=><article key={index}>{item.imageId&&<img src={'/api/company-assets/'+item.imageId} alt={item.name} width={480} height={320} loading="lazy"/>}<h3>{item.name}</h3><small>{item.role}{item.year?' · '+item.year:''}</small>{item.description&&<p>{item.description}</p>}</article>)}</div></section>}
      {workspace.assets.length>0&&<section className="partner-card company-profile-section"><h2>Hình ảnh &amp; hồ sơ năng lực</h2><div className="cw-gallery">{workspace.assets.map(asset=><a key={asset.id} href={'/api/company-assets/'+asset.id} target="_blank" rel="noreferrer">{asset.mimeType==='image/png'?<img src={'/api/company-assets/'+asset.id} alt={asset.name} width={480} height={320} loading="lazy"/>:<span className="cw-secondary">Tải hồ sơ PDF ↓</span>}<p>{asset.name}</p></a>)}</div></section>}
    </div><aside className="company-profile-sidebar" aria-label="Kết nối doanh nghiệp">
      <section className="partner-card company-contact-panel" data-nosnippet><div className="company-contact-icon" aria-hidden="true"><Icon name="users" size={26}/></div>
        <h2>Liên hệ nhà cung cấp</h2>
        <CompanyDetailTools id={id}/>
        <div className="cw-public-actions"><Link className="cw-primary" href={'/company-connect?action=inquiry&company='+id}>Gửi nhu cầu hợp tác →</Link><small>Miễn phí · Theo dõi phản hồi trong tài khoản</small>{!workspace.claimed&&<Link className="cw-secondary" href={'/company-connect?action=claim&company='+id}>Đây là doanh nghiệp của tôi</Link>}</div>
        {hasContact ? <><p className="company-access-badge">Thông tin liên hệ miễn phí</p>
          <dl className="company-contact-facts">{[['Người phụ trách',profile.contactPerson],['Địa chỉ',profile.address],['Điện thoại',profile.phone],['Hotline',profile.hotline],['Email',profile.email]].map(([label,value])=>value&&<div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <div className="company-contact-buttons">
            {companyPhones(profile.phone).map(phone=><a key={phone} className="button button-primary" href={'tel:'+phone.replace(/[^+0-9]/g,'')}>Gọi {phone}</a>)}
            {companyPhones(profile.hotline).map(phone=><a key={phone} className="button button-secondary" href={'tel:'+phone.replace(/[^+0-9]/g,'')}>Hotline {phone}</a>)}
            {profile.zalo?.split(';').map(s=>s.trim()).filter(Boolean).map((link,i)=><a className="button button-secondary" key={link} href={link} target="_blank" rel="noreferrer">Nhắn Zalo{profile.zalo!.includes(';')?' '+(i+1):''}</a>)}
            {profile.email&&<a className="button button-secondary" href={'mailto:'+encodeURIComponent(profile.email)}>Gửi email</a>}
            {website&&<a className="button button-secondary" href={website} target="_blank" rel="noreferrer">Website doanh nghiệp ↗</a>}
          </div>
        </> : <p>Hồ sơ đang bổ sung thông tin liên hệ. Bạn có thể nhờ sàn giới thiệu đơn vị phù hợp.</p>}
      </section>
      <section className="company-profile-help"><h2>Cần thêm lựa chọn?</h2><p>Gửi công việc và địa bàn bạn đang cần để được hỗ trợ tìm đối tác.</p>
        <Link href={'/find-partners?'+new URLSearchParams({province,request:'1'})+'#dang-nhu-cau'}>Nhờ sàn giới thiệu →</Link></section>
    </aside></div>
    <section className="partner-card company-profile-section company-project-links"><h2>Các dự án đã tham gia</h2><p>Do người đăng dự án khai báo và cho phép công khai sau khi được duyệt.</p>
      {participatedProjects.length>0?<ul>{participatedProjects.map(project=><li key={project.id+'-'+project.role}><div><span className="company-access-badge">{participantRoles[project.role as keyof typeof participantRoles]??'Đơn vị tham gia'}</span><h3><Link href={project.href}>{project.title}</Link></h3></div><Link className="button button-secondary" href={project.href}>Xem dự án →</Link></li>)}</ul>:<p className="company-project-empty">Chưa có dự án được công bố liên kết với doanh nghiệp này.</p>}
    </section>
    {accessibleProjects.length>0&&<section className="partner-card company-profile-section company-project-links" data-nosnippet>
      <p className="company-section-number">DỰ ÁN LIÊN QUAN</p><h2>Các dự án bạn được quyền xem</h2><p>Chỉ hiển thị dự án thuộc quyền truy cập của bạn. Sự tham gia của doanh nghiệp do người đăng khai báo.</p>
      <ul>{accessibleProjects.map(project=><li key={project.id+'-'+project.versionNo}><div><span className="company-access-badge">Phiên bản {project.versionNo} · Do người đăng khai báo</span><h3><Link href={project.href}>{project.title}</Link></h3><p>{project.participants.map(item=>participantRoles[item.role]+(item.scope?' · '+item.scope:'')).join('; ')}</p></div><Link className="button button-secondary" href={project.href}>Xem dự án →</Link></li>)}</ul>
    </section>}
    <CompanyRecruitment id={company.id} name={company.name}/>
    <CompanyTopicLinks province={province} limit={4}/>
    <DiscoveryLinks title="Tham khảo thêm doanh nghiệp" intro="Đối chiếu chuyên môn và địa bàn trong các hồ sơ công khai trước khi liên hệ." links={related} currentPath={path}/>
    <DiscoveryLinks title="Khám phá cơ hội dự án" intro="Các tin công khai được gợi ý theo địa bàn và lĩnh vực. Đây không phải danh sách công trình do doanh nghiệp này thực hiện." links={opportunities}/>
    <DiscoveryLinks title="Tìm theo chuyên môn" intro="Tiếp tục tìm đơn vị phù hợp với từng hạng mục công việc." links={topics} compact/>
    <DiscoveryLinks links={onward} compact/>
  </main>;
}

async function CompanyRecruitment({id,name}:{id:string;name:string}){
  const jobs=await listPublicJobs({},id,4);
  if(!jobs.rows.length)return null;
  return <section className="hiring hiring-section-link" aria-labelledby="company-recruitment"><div className="hiring-result-head"><div><h2 id="company-recruitment">Đang tuyển dụng</h2><p>Công việc đang nhận ứng tuyển tại {name}</p></div><Link href="/tuyen-dung">Tìm thêm việc làm →</Link></div><div className="hiring-grid">{jobs.rows.map(job=><JobCard key={job.id} job={job}/>)}</div></section>;
}
