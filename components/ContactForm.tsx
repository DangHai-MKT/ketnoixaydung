'use client';

import {useRef,useState} from 'react';
import {contactEmail,contactTopics} from '../lib/site/contact';

export default function ContactForm() {
  const [pending,setPending] = useState(false);
  const [error,setError] = useState('');
  const [sent,setSent] = useState(false);
  const busy = useRef(false);
  const command = useRef({content:'',requestId:''});

  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const content = Object.fromEntries(['name','email','phone','topic','message','website'].map(key=>[key,String(data.get(key)??'')]));
    const serialized = JSON.stringify(content);
    if (command.current.content !== serialized) command.current = {content:serialized,requestId:crypto.randomUUID()};
    busy.current = true;
    setPending(true);setError('');setSent(false);
    try {
      const response = await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...content,requestId:command.current.requestId}),signal:AbortSignal.timeout(25000)});
      const body = await response.json().catch(()=>null);
      if (!response.ok || body?.ok !== true) throw new Error(body?.error || 'Chưa gửi được yêu cầu. Vui lòng thử lại.');
      form.reset();setSent(true);command.current={content:'',requestId:''};
    } catch (cause) {
      setError(cause instanceof Error && cause.name !== 'TimeoutError' ? cause.message : 'Kết nối bị gián đoạn. Hãy thử lại hoặc liên hệ qua email, Zalo.');
    } finally { busy.current=false;setPending(false); }
  }

  return <section className="contact-form-panel" aria-labelledby="contact-form-title">
    <div className="contact-form-intro"><h2 id="contact-form-title">Gửi lời nhắn cho chúng tôi</h2>
      <p>Để lại nội dung và email của bạn để đội ngũ hỗ trợ phản hồi.</p>
      <p>Bạn cũng có thể gửi trực tiếp đến <a href={'mailto:'+contactEmail}>{contactEmail}</a>.</p>
    </div>
    <form className="contact-form" onSubmit={submit}>
      <fieldset disabled={pending}><div className="contact-form-grid">
        <label>Họ tên <span>(bắt buộc)</span><input name="name" autoComplete="name" required minLength={2} maxLength={100} placeholder="Nhập họ tên của bạn"/></label>
        <label>Email <span>(bắt buộc)</span><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="Email nhận phản hồi"/></label>
        <label>Số điện thoại <span>(không bắt buộc)</span><input name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="Số điện thoại liên hệ"/></label>
        <label>Bạn cần hỗ trợ về<select name="topic" defaultValue="projects">{Object.entries(contactTopics).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      </div>
      <label>Nội dung <span>(bắt buộc)</span><textarea name="message" required minLength={10} maxLength={3000} rows={5} placeholder="Mô tả điều bạn cần hỗ trợ. Có thể kèm mã đơn hoặc tên dự án…"/></label>
      <div className="contact-form-trap" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" maxLength={200}/></label></div>
      <p className="contact-form-note">Thông tin bạn gửi được dùng để tiếp nhận và phản hồi yêu cầu. Vui lòng giữ riêng mật khẩu và mã OTP.</p>
      <button className="contact-channel-button contact-channel-primary" type="submit">{pending?'Đang gửi…':'Gửi yêu cầu hỗ trợ'}<span aria-hidden="true">→</span></button>
      </fieldset>
      {error&&<p className="contact-form-error" role="alert">{error}</p>}
      {sent&&<p className="contact-form-success" role="status">Đã gửi lời nhắn. Chúng tôi sẽ phản hồi qua thông tin liên hệ bạn cung cấp.</p>}
    </form>
  </section>;
}
