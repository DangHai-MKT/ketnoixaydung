import Icon from './MarketplaceIcon';
import {preload} from 'react-dom';
import {categoryLabels} from '../lib/projects/workflow';
import {provinceOptions} from '../lib/projects/locations';
const desktop='/images/marketplace/home-hero-960.webp 960w, /images/marketplace/home-hero-1600.webp 1600w, /images/marketplace/home-hero-2172.webp 2172w';
const mobile='/images/marketplace/home-hero-mobile-480.webp 480w, /images/marketplace/home-hero-mobile-768.webp 768w';
const keywords=['Khu công nghiệp','Nhà xưởng','Hạ tầng giao thông','Khu đô thị','Năng lượng','Bệnh viện','Trường học'];
// Keep this above database-dependent content so the banner can stream immediately.
export default function MarketplaceHero(){
  preload('/images/marketplace/home-hero-mobile-768.webp',{as:'image',imageSrcSet:mobile,imageSizes:'100vw',media:'(max-width: 700px)',fetchPriority:'high'});
  preload('/images/marketplace/home-hero-1600.webp',{as:'image',imageSrcSet:desktop,imageSizes:'100vw',media:'(min-width: 701px)',fetchPriority:'high'});
  return <>
    <section className="mk-hero"><picture className="mk-hero-image" aria-hidden="true"><source media="(max-width: 700px)" srcSet={mobile} sizes="100vw"/>
      <img src="/images/marketplace/home-hero-1600.webp" srcSet={desktop} sizes="100vw" width={2172} height={724} alt="" loading="eager" fetchPriority="high" decoding="async"/>
    </picture><div className="mk-hero-shade"/><div className="mk-hero-content">
      <h1>Kết nối dự án xây dựng<br/><em>Tạo giá trị cho tương lai</em></h1>
      <p className="mk-hero-subtitle">Nền tảng giao dịch thông tin dự án xây dựng Việt Nam</p>
      <div className="mk-trust">{['Nhanh chóng','Minh bạch','An toàn','Hiệu quả'].map(item=><span key={item}><b>✓</b>{item}</span>)}</div>
      <form action="/projects" method="get" className="mk-search"><label className="mk-search-keyword"><Icon name="search" size={20}/><input name="q" aria-label="Từ khóa tìm dự án" placeholder="Tìm kiếm dự án, khu vực, loại công trình..." maxLength={100}/></label><label><Icon name="pin" size={19}/><select name="province" aria-label="Khu vực"><option value="">Toàn quốc</option>{provinceOptions.map(name=><option key={name}>{name}</option>)}</select></label><label><Icon name="file" size={18}/><select name="category" aria-label="Danh mục"><option value="">Tất cả danh mục</option>{Object.entries(categoryLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><button>Tìm kiếm</button></form>
      <div className="mk-keywords"><span>Từ khóa phổ biến:</span>{keywords.map(keyword=><a key={keyword} href={`/projects?q=${encodeURIComponent(keyword)}`}>{keyword}</a>)}</div>
    </div></section>
  </>;
}
