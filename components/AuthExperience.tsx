import { siteIdentity } from '../lib/site/navigation';
import '../app/auth-experience.css';
import SiteBrandMark from './SiteBrandMark';
import type {ReactNode} from 'react';
import Icon from './MarketplaceIcon';

type Variant='login'|'register'|'recovery'|'verify';
const stories={
  login:{eyebrow:'CHÀO MỪNG BẠN TRỞ LẠI',title:'Cơ hội mới.',accent:'Kết nối tiếp nối.',description:'Tiếp tục tìm dự án, kết nối đối tác, quản lý doanh nghiệp và khám phá cơ hội việc làm.'},
  register:{eyebrow:'CÙNG XÂY DỰNG CƠ HỘI',title:'Một tài khoản.',accent:'Nhiều kết nối giá trị.',description:'Kết nối với cộng đồng xây dựng. Tìm dự án, giới thiệu doanh nghiệp, tuyển người và mở rộng cơ hội hợp tác.'},
  recovery:{eyebrow:'ĐỒNG HÀNH CÙNG BẠN',title:'Lấy lại truy cập.',accent:'Tiếp tục hành trình.',description:'Khôi phục tài khoản qua email đã đăng ký để trở lại với những cơ hội đang chờ bạn.'},
  verify:{eyebrow:'HOÀN THIỆN DANH TÍNH',title:'Kết nối tin cậy.',accent:'Bắt đầu từ bạn.',description:'Xác minh email để hoàn thiện thông tin tài khoản và sử dụng các chức năng cần xác thực.'},
};
export default function AuthExperience({variant,title,description,children}:{variant:Variant;title:string;description:string;children:ReactNode}){
  const story=stories[variant];
  return <main className={`auth-experience auth-experience-${variant}`}><div className="auth-experience-grid"><aside className="auth-story"><div className="auth-story-top"><SiteBrandMark /><span>{siteIdentity.name}<small>{siteIdentity.tagline}</small></span></div><div className="auth-story-copy"><span className="auth-story-eyebrow">{story.eyebrow}</span><h2>{story.title}<em>{story.accent}</em></h2><p>{story.description}</p><ul><li><Icon name="file" size={20}/><span>Khám phá dự án và cơ hội hợp tác</span></li><li><Icon name="commercial" size={20}/><span>Giới thiệu và quản lý hồ sơ doanh nghiệp</span></li><li><Icon name="users" size={20}/><span>Kết nối đối tác, tuyển dụng và tìm việc</span></li></ul></div><a className="auth-story-link" href="/kham-pha">Khám phá dự án & đối tác <span aria-hidden="true">↗</span></a></aside><section className="auth-experience-panel"><a className="auth-back-link" href="/">← Về trang chủ</a><header className="auth-experience-heading"><span className="auth-form-symbol"><Icon name={variant==='login'?'users':variant==='register'?'commercial':'shield'} size={25}/></span><h1>{title}</h1><p>{description}</p></header>{children}{variant==='recovery'&&<a className="auth-return-login" href="/login">← Quay lại đăng nhập</a>}<div className="auth-experience-footnote"><Icon name="shield" size={15}/><span>Giữ riêng mật khẩu và thông tin xác minh của bạn.</span></div></section></div></main>;
}
