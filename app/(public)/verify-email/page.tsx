import AuthExperience from '../../../components/AuthExperience';
import { getCurrentActor, hasVerifiedAccountAccess } from '../../../lib/auth/server';
import { emailConfigured } from '../../../lib/auth/email';
import EmailVerificationForm from '../../../components/EmailVerificationForm';
import {safeReturnTo,registrationVerificationPath,isCompanyClaimDestination,requiresVerifiedBusinessEmail} from '../../../lib/auth/validation';
import CompanyJourney from '../../../components/CompanyJourney';
import ClaimStatusRefresh from '../../../components/ClaimStatusRefresh';

export const dynamic = 'force-dynamic';

export default async function VerifyEmail({searchParams}:{searchParams:Promise<{seller?:string;next?:string}>}) {
  const query=await searchParams;
  const seller = query.seller === '1';
  const next=safeReturnTo(query.next,'/account');
  const destination=/^\/verify-email(?:[/?#]|$)/.test(next)?'/account':next;
  const callbackURL = registrationVerificationPath(seller?'seller':'buyer',destination);
  const actor = await getCurrentActor();

  return <AuthExperience variant="verify" title="Xác minh email" description="Hoàn thiện bước xác minh email cho tài khoản của bạn.">
    {isCompanyClaimDestination(destination)&&<><CompanyJourney step={0}/><div className="company-gate-note"><strong>Bạn đang nhận quản lý hồ sơ doanh nghiệp</strong><p>Xác minh email một lần, sau đó tiếp tục ngay với doanh nghiệp bạn đã chọn.</p></div></>}
    {actor?.status !== 'active' ? <p>Hãy <a href={'/login?next='+encodeURIComponent(callbackURL)}>đăng nhập</a> để kiểm tra trạng thái xác minh.</p>
      : (actor.emailVerified||!requiresVerifiedBusinessEmail(destination)&&await hasVerifiedAccountAccess(actor)) ? <p role="status">{actor.emailVerified ? 'Email của bạn đã được xác minh.' : 'Quản trị viên đã xác thực quyền hoạt động của tài khoản.'} {seller
        ? <a href="/become-seller">Hoàn thiện hồ sơ nhà cung cấp</a>
        : <a className="button button-primary" href={destination}>{isCompanyClaimDestination(destination)?'Tiếp tục nhận hồ sơ doanh nghiệp':destination==='/account'?'Vào tài khoản':'Tiếp tục'}</a>}</p>
      : await emailConfigured() ? <>
        <p>Kiểm tra hộp thư đến và thư rác. Xác minh email để sử dụng tài khoản và tiếp tục công việc bạn đã chọn.</p>
        <EmailVerificationForm email={actor.email} callbackURL={callbackURL}/>
        <div className="cw-actions"><ClaimStatusRefresh label="Tôi đã xác minh email – tiếp tục"/></div><p className="company-journey-help">Đã bấm xác minh ở tab khác? Trang này sẽ cập nhật kết quả để bạn tiếp tục.</p>
      </> : <p>Dịch vụ email hiện chưa sẵn sàng. Vui lòng thử lại sau hoặc <a href="/contact">liên hệ hỗ trợ</a>.</p>}
  </AuthExperience>;
}
