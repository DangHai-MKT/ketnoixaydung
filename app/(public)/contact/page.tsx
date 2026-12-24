import { siteIdentity } from '../../../lib/site/navigation';
import Icon from '../../../components/MarketplaceIcon';
import ContactForm from '../../../components/ContactForm';
import {contactEmail} from '../../../lib/site/contact';
import {breadcrumbJson,publicMetadata,publicOrigin,structuredData} from '../../../lib/site/seo';
import './contact.css';

export const metadata = publicMetadata('/contact','Liên hệ Kết Nối Xây Dựng – Hotline 0973 248 749',
  'Liên hệ Kết Nối Xây Dựng qua hotline 0973 248 749 từ 08:00–21:30, Zalo và fanpage. Hỗ trợ tìm dự án, đăng tin và giao dịch POINT.');
const zalo = 'https://zalo.me/0973248749';
const facebook = 'https://www.facebook.com/profile.php?id=61597618762913';

const topics = [
  {number:'01', icon:'search', group:'Người mua', title:'Tìm và mua thông tin',
    text:'Tìm dự án phù hợp, kiểm tra giá POINT và mở thông tin bạn đã mua.',
    href:'/account/help', action:'Hướng dẫn người mua'},
  {number:'02', icon:'helmet', group:'Nhà cung cấp', title:'Hồ sơ và đăng tin',
    text:'Theo dõi kết quả xác minh, kiểm tra phản hồi kiểm duyệt và quản lý tin dự án.',
    href:'/seller/help', action:'Hướng dẫn nhà cung cấp'},
  {number:'03', icon:'wallet', group:'POINT và giao dịch', title:'Kiểm tra giao dịch',
    text:'Đối chiếu số dư, lịch sử nạp điểm hoặc mở đơn mua để xem cách xử lý phù hợp.',
    href:'/account/wallet', action:'Mở ví và lịch sử POINT'},
];

const questions = [
  {title:'Tôi đã mua dự án nhưng chưa tìm thấy thông tin.', text:'Mở Dự án đã mua và chọn đúng đơn. Chi tiết đơn hiển thị nội dung được cấp quyền theo phiên bản bạn đã mua.', href:'/account/purchases', action:'Mở Dự án đã mua'},
  {title:'Tôi cần kiểm tra tiến độ xác minh nhà cung cấp.', text:'Mở hồ sơ nhà cung cấp để xem trạng thái hiện tại và phản hồi nếu hồ sơ cần bổ sung.', href:'/seller/application', action:'Xem hồ sơ nhà cung cấp'},
  {title:'Tôi cần gửi yêu cầu liên quan đến một đơn mua.', text:'Mở chi tiết đơn mua để xem các lựa chọn xử lý phù hợp với trạng thái giao dịch, chẳng hạn yêu cầu hoàn POINT hoặc mở hồ sơ tranh chấp.', href:'/account/purchases', action:'Tìm đơn mua của tôi'},
];

export default function Page() {
  const breadcrumb=breadcrumbJson([{label:'Trang chủ',path:'/'},{label:'Liên hệ',path:'/contact'}]);
  const origin = publicOrigin();
  const schema = origin ? structuredData({
    '@context':'https://schema.org','@type':'ContactPage',url:origin+'/contact',name:'Liên hệ '+siteIdentity.name,
    mainEntity:{'@type':'Organization','@id':origin+'/#organization',name:siteIdentity.name,url:origin+'/',
      telephone:'+84973248749',email:contactEmail,sameAs:[facebook],contactPoint:[
        {'@type':'ContactPoint',telephone:'+84973248749',email:contactEmail,contactType:'customer support',availableLanguage:'Vietnamese'},
        {'@type':'ContactPoint',url:zalo,contactType:'Zalo',availableLanguage:'Vietnamese'},
      ]},
  }) : null;
  return <main className="contact-page">
    {breadcrumb&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:breadcrumb}}/>}
    {schema&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:schema}}/>}
    <header className="contact-hero">
      <div className="contact-wrap">
        <nav aria-label="Đường dẫn"><ol className="contact-crumbs">
          <li><a href="/">Trang chủ</a></li><li aria-current="page">Liên hệ</li>
        </ol></nav>
        <div className="contact-intro">
          <span className="contact-kicker">{siteIdentity.name}</span>
          <h1>Kết nối với <span>chúng tôi</span></h1>
          <p>Bạn cần tìm dự án, đăng tin hay hỗ trợ giao dịch? Chọn cách liên hệ thuận tiện nhất bên dưới.</p>
          <div className="contact-hours"><Icon name="clock" size={20}/><span>Giờ hỗ trợ hotline <strong>08:00 – 21:30</strong></span></div>
        </div>
      </div>
    </header>

    <div className="contact-wrap contact-main">
      <section className="contact-channels" aria-label="Các kênh liên hệ">
        <article className="contact-channel contact-channel-phone">
          <span className="contact-channel-icon" aria-hidden="true"><svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m6 3 3 4-2 3c2 3 4 5 7 6l3-2 4 3v3c0 1-1 2-2 2C9 21 3 15 2 5c0-1 1-2 2-2Z"/></svg></span>
          <h2>Gọi hotline</h2><a className="contact-phone" href="tel:0973248749">0973 248 749</a>
          <p>Trao đổi trực tiếp trong khung giờ <strong>08:00 – 21:30</strong>.</p>
          <a className="contact-channel-button contact-channel-primary" href="tel:0973248749">Gọi ngay <span aria-hidden="true">↗</span></a>
        </article>
        <article className="contact-channel">
          <span className="contact-channel-icon contact-zalo-word" aria-hidden="true">Zalo</span>
          <h2>Nhắn qua Zalo</h2><p>Gửi nội dung cần hỗ trợ, mã đơn hoặc ảnh minh họa để chúng tôi dễ kiểm tra.</p>
          <a className="contact-channel-button" href={zalo} target="_blank" rel="noopener noreferrer">Mở Zalo <span aria-hidden="true">↗</span></a>
        </article>
        <article className="contact-channel">
          <span className="contact-channel-icon" aria-hidden="true"><Icon name="users" size={28}/></span>
          <h2>Fanpage Facebook</h2><p>Theo dõi thông tin từ Kết Nối Xây Dựng và gửi tin nhắn qua fanpage.</p>
          <a className="contact-channel-button" href={facebook} target="_blank" rel="noopener noreferrer">Đến fanpage <span aria-hidden="true">↗</span></a>
        </article>
        <article className="contact-channel">
          <span className="contact-channel-icon contact-email-icon" aria-hidden="true">@</span>
          <h2>Gửi email</h2><p className="contact-email-address"><a href={'mailto:'+contactEmail}>{contactEmail}</a></p>
          <p>Gửi nội dung chi tiết hoặc tài liệu liên quan qua email.</p>
          <a className="contact-channel-button" href={'mailto:'+contactEmail}>Soạn email <span aria-hidden="true">↗</span></a>
        </article>
      </section>
      <ContactForm/>
      <section id="kenh-ho-tro" aria-labelledby="contact-topics-title">
        <div className="contact-section-head">
          <h2 id="contact-topics-title">Bạn muốn tự tra cứu trước?</h2>
          <p>Các mục cá nhân sẽ yêu cầu đăng nhập để bảo vệ thông tin tài khoản và giao dịch.</p>
        </div>
        <div className="contact-topic-grid">
          {topics.map(topic=><article className="contact-topic" key={topic.number}>
            <div className="contact-topic-top"><span className="contact-icon" aria-hidden="true"><Icon name={topic.icon} size={25}/></span></div>
            <p className="contact-topic-group">{topic.group}</p>
            <h3>{topic.title}</h3><p>{topic.text}</p>
            <a href={topic.href}>{topic.action} <span aria-hidden="true">↗</span></a>
          </article>)}
        </div>
      </section>

      <div className="contact-lower">
        <section aria-labelledby="contact-questions-title">
          <div className="contact-section-head"><h2 id="contact-questions-title">Giải đáp nhanh</h2></div>
          <div className="contact-questions">
            {questions.map(question=><details key={question.title}>
              <summary>{question.title}</summary>
              <div><p>{question.text}</p><a href={question.href}>{question.action} <span aria-hidden="true">→</span></a></div>
            </details>)}
          </div>
          <a className="contact-more" href="/faq">Xem tất cả câu hỏi thường gặp <span aria-hidden="true">→</span></a>
        </section>

        <aside className="contact-checklist" aria-labelledby="contact-checklist-title">
          <span className="contact-icon" aria-hidden="true"><Icon name="file" size={24}/></span>
          <h2 id="contact-checklist-title">Thông tin cần chuẩn bị</h2>
          <ol>
            <li><strong>Mã đơn hoặc tên dự án</strong><span>Lấy từ trang chi tiết để tìm đúng hồ sơ.</span></li>
            <li><strong>Thời điểm và nội dung cần xử lý</strong><span>Ghi lại bước bạn đã thao tác và thông báo lỗi nếu có.</span></li>
            <li><strong>Ảnh minh họa khi cần</strong><span>Che thông tin ngân hàng và dữ liệu cá nhân trước khi chia sẻ.</span></li>
          </ol>
          <p className="contact-privacy"><Icon name="shield" size={18}/> Giữ mật khẩu và mã xác thực cho riêng bạn.</p>
        </aside>
      </div>
    </div>
  </main>;
}
