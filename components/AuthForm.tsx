'use client';
import { useState } from 'react';
import ConfirmActionDialog from './ConfirmActionDialog';
import { useSearchParams } from 'next/navigation';
import { authClient } from '../lib/auth/client';
import CompanyJourney from './CompanyJourney';
import { safeReturnTo, validateCredentials, initialRegistrationIntent, registrationDestination, registrationVerificationPath, isCompanyClaimDestination, type RegistrationIntent } from '../lib/auth/validation';

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const params = useSearchParams();
  const registering = mode === 'register';
  const next = safeReturnTo(params.get('next'), '/workspace');
  const [intent, setIntent] = useState<RegistrationIntent>(() => initialRegistrationIntent(params.get('next')));
  const destination = registering ? registrationDestination(intent, next) : next;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifyPrompt, setVerifyPrompt] = useState(false);
  const verificationPage = registrationVerificationPath(intent,next);
  const claimingCompany = isCompanyClaimDestination(next);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email') ?? '').trim().toLowerCase();
    const password = String(data.get('password') ?? '');
    const name = registering ? String(data.get('name') ?? '').trim() : undefined;
    const validation = validateCredentials(email, password, name);
    if (validation) { setError(validation); return; }
    if (registering && password !== data.get('confirmPassword')) { setError('Mật khẩu xác nhận chưa khớp.'); return; }
    setPending(true); setError('');
    try {
      const result = registering ? await authClient.signUp.email({ email, password, name: name!, callbackURL: verificationPage }) : await authClient.signIn.email({ email, password });
      if (result.error) {
        setError(result.error.status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.' : registering ? 'Không thể đăng ký. Vui lòng kiểm tra thông tin hoặc đăng nhập nếu đã có tài khoản.' : 'Không thể đăng nhập. Vui lòng kiểm tra thông tin và trạng thái tài khoản.');
        setPending(false); return;
      }
      if (registering) { setVerifyPrompt(true); return; }
      window.location.assign(destination);
    } catch { setError('Không thể kết nối. Vui lòng thử lại.'); setPending(false); }
  }
  return <><form className="auth-form" onSubmit={submit} aria-busy={pending}>{!registering && params.get('changed') === '1' && <p role="status" className="identity-success">Mật khẩu đã cập nhật. Vui lòng đăng nhập lại.</p>}{claimingCompany&&registering&&<CompanyJourney step={0}/>} {!registering&&claimingCompany&&<div className="company-gate-note"><strong>Đăng nhập để nhận quản lý doanh nghiệp</strong><p>Sau khi đăng nhập, bạn sẽ trở lại đúng hồ sơ đã chọn. Chưa có tài khoản? Chọn “Đăng ký” bên dưới.</p></div>}<fieldset disabled={pending}>
    {registering && <>{!claimingCompany&&<fieldset className="registration-intent" aria-describedby="registration-next"><legend>Bạn muốn sử dụng tài khoản để làm gì?</legend><div className="registration-options"><label className={intent==='buyer'?'registration-option is-selected':'registration-option'}><input type="radio" name="registrationIntent" value="buyer" checked={intent==='buyer'} onChange={()=>setIntent('buyer')}/><span><strong>Tham gia kết nối</strong><small>Dự án, đối tác, doanh nghiệp & việc làm</small></span></label><label className={intent==='seller'?'registration-option is-selected':'registration-option'}><input type="radio" name="registrationIntent" value="seller" checked={intent==='seller'} onChange={()=>setIntent('seller')}/><span><strong>Cung cấp tin dự án</strong><small>Đăng nguồn tin dự án để chia sẻ hoặc bán</small></span></label></div></fieldset>}<div className="registration-next" id="registration-next" role="status"><strong>{intent==='seller'?'Bước 1/2 · Tạo tài khoản':claimingCompany?'Tiếp tục nhận hồ sơ doanh nghiệp':'Một tài khoản cho nhiều nhu cầu'}</strong><p>{intent==='seller'?'Tiếp theo: hoàn thiện hồ sơ nhà cung cấp. Bạn chỉ cần tạo tài khoản một lần; quyền đăng tin được mở sau khi hồ sơ được duyệt.':claimingCompany?'Tạo tài khoản, xác minh email rồi gửi yêu cầu quản lý doanh nghiệp. Khi đại diện được duyệt, bạn có thể quản lý hồ sơ và đăng tuyển.':'Tìm dự án, kết nối đối tác, tìm việc hoặc gửi yêu cầu quản lý doanh nghiệp. Bạn có thể đăng ký cung cấp tin dự án sau này.'}</p></div></>}
    {registering && <label htmlFor="auth-name">Tên hiển thị<input id="auth-name" name="name" autoComplete="name" maxLength={200} required /></label>}
    <label htmlFor="auth-email">Email<input id="auth-email" name="email" type="email" autoComplete="email" maxLength={320} required /></label>
    <label htmlFor="auth-password">Mật khẩu<input id="auth-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} minLength={8} maxLength={128} required aria-describedby="password-help" /></label><small id="password-help">Từ 8 đến 128 ký tự.</small>
    {registering && <label htmlFor="auth-confirm">Nhập lại mật khẩu<input id="auth-confirm" name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={128} required /></label>}
    <div className="auth-password-actions"><button type="button" className="identity-text-button" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}</button>{!registering && <a className="identity-forgot" href="/forgot-password">Quên mật khẩu?</a>}</div>{error && <p className="auth-error" role="alert">{error}</p>}<button className="button button-primary" type="submit">{pending ? 'Đang xử lý…' : registering ? intent==='seller'?'Tạo tài khoản và tiếp tục →':'Tạo tài khoản' : 'Đăng nhập'}</button></fieldset>
    <p>{registering ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}<a href={`/${registering ? 'login' : 'register'}?next=${encodeURIComponent(destination)}`}>{registering ? 'Đăng nhập' : 'Đăng ký'}</a></p></form>
    <ConfirmActionDialog open={verifyPrompt} pending={false} title="Kiểm tra email để xác minh tài khoản"
      confirmLabel="Đến trang xác minh" onConfirm={()=>window.location.assign(verificationPage)} onClose={()=>window.location.assign(verificationPage)}>
      <p>Mở hộp thư hoặc thư rác và bấm liên kết xác minh. Nếu chưa thấy email, bạn có thể yêu cầu gửi lại ở trang xác minh.</p>
      {intent==='seller' && <p>Sau khi xác minh email, hãy hoàn thiện hồ sơ nhà cung cấp và gửi duyệt để được đăng thông tin dự án.</p>}{intent!=='seller'&&claimingCompany&&<p>Sau khi xác minh email, chọn tiếp tục để gửi yêu cầu nhận quản lý hồ sơ doanh nghiệp.</p>}
    </ConfirmActionDialog></>;
}


