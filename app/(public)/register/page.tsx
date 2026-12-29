import { siteIdentity } from '../../../lib/site/navigation';
import { Suspense } from 'react';
import AuthExperience from '../../../components/AuthExperience';
import AuthForm from '../../../components/AuthForm';
export const metadata = { title: `Đăng ký | ${siteIdentity.name}` };
export default function RegisterPage() {
  return <AuthExperience variant="register" title="Tạo tài khoản" description="Một tài khoản để tìm dự án, kết nối đối tác, quản lý doanh nghiệp và tuyển dụng."><Suspense fallback={<p role="status">Đang chuẩn bị biểu mẫu…</p>}><AuthForm mode="register" /></Suspense></AuthExperience>;
}
