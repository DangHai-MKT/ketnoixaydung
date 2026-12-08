import Link from 'next/link';
import {topicLinks,uniqueDiscoveryLinks,type DiscoveryLink} from '../lib/site/discovery';
import './discovery-links.css';
export default function DiscoveryLinks({title='Bạn muốn tìm hiểu tiếp?',intro='Chọn nội dung phù hợp với công việc bạn đang cần.',links=topicLinks(),currentPath='',compact=false}:{title?:string;intro?:string;links?:DiscoveryLink[];currentPath?:string;compact?:boolean}){
  const items=uniqueDiscoveryLinks(links,currentPath);
  if(!items.length)return null;
  return <section className={'discovery-section'+(compact?' discovery-compact':'')} aria-label={title}>
    <header><span className="discovery-kicker">KHÁM PHÁ TIẾP</span><h2>{title}</h2><p>{intro}</p></header>
    <ul className="discovery-grid">{items.map(link=><li key={link.href}><Link href={link.href} prefetch={false}>
      {link.label&&<small>{link.label}</small>}<h3>{link.title}</h3>{!compact&&<p>{link.description}</p>}<span className="discovery-arrow" aria-hidden="true">↗</span>
    </Link></li>)}</ul>
  </section>;
}
