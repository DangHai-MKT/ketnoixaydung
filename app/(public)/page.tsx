import { siteIdentity } from '../../lib/site/navigation';
import MarketplaceHome from "../../components/MarketplaceHome";
import {homeStructuredData,publicMetadata} from '../../lib/site/seo';
export const metadata = publicMetadata('/', siteIdentity.name, 'Kết nối dự án, tìm nhà thầu và đối tác xây dựng tại Việt Nam. Khám phá thông tin dự án và hồ sơ doanh nghiệp phù hợp với nhu cầu của bạn.');
export const dynamic = "force-dynamic";
export default function HomePage() {
 const json = homeStructuredData();
 return <>{json && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:json}}/>}<MarketplaceHome /></>;
}
