import { siteIdentity } from '../site/navigation';
const sellerEvents=['seller.review.approve','seller.review.reject','seller.review.request_changes'] as const;
const projectEvents=['project.review.approve'] as const;
export {sellerEvents,projectEvents};
export type EmailGroup='seller'|'project';

export function notificationEmailTemplate(type:string,origin:string,href?:string|null,data:Record<string,unknown>={}) {
  if(type==='user.registration.verified') {
    const name=typeof data.memberName==='string'?data.memberName.slice(0,200):'Thành viên mới';
    const email=typeof data.memberEmail==='string'?data.memberEmail.slice(0,320):'';
    const id=typeof data.memberId==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.memberId)?data.memberId:'';
    const url=origin+'/login?next='+encodeURIComponent(id?'/admin/users/'+id:'/admin/users');
    const date=typeof data.verifiedAt==='string'?new Date(data.verifiedAt):null;
    const time=date&&Number.isFinite(date.getTime())?date.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' (giờ Việt Nam)':'Vừa xác minh';
    const escape=(value:string)=>value.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
    return {subject:siteIdentity.name+' · Thành viên mới đã xác minh email',
      text:'Có thành viên đã hoàn tất xác minh email.\n\nHọ tên: '+name+'\nEmail: '+email+'\nThời điểm xác minh: '+time+'\n\nMở quản lý người dùng: '+url+'\n\nXác minh email không đồng nghĩa hồ sơ người bán đã được phê duyệt.',
      html:'<!doctype html><html lang="vi"><body style="margin:0;background:#f2f6fc;font-family:Arial,Helvetica,sans-serif;color:#153457"><div style="max-width:560px;margin:32px auto;padding:32px;background:#fff;border-radius:16px;border-top:5px solid #1763dc"><p style="color:#1763dc;font-weight:bold">KẾT NỐI XÂY DỰNG</p><h1 style="font-size:26px;line-height:1.4">Thành viên mới đã xác minh email</h1><p style="line-height:1.7"><strong>Họ tên:</strong> '+escape(name)+'<br><strong>Email:</strong> '+escape(email)+'<br><strong>Thời điểm xác minh:</strong> '+escape(time)+'</p><p style="margin:28px 0"><a href="'+url+'" style="display:inline-block;padding:14px 22px;background:#1763dc;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold">Xem thành viên trong quản trị</a></p><p style="font-size:13px;color:#536b84;line-height:1.6">Xác minh email không đồng nghĩa hồ sơ người bán đã được phê duyệt.</p></div></body></html>'};
  }
  if(type==='seller.approval.confirmed') {
    const url=origin+'/login?next=%2Fseller';
    return {subject:siteIdentity.name+' · Hồ sơ người bán đã được duyệt',
      text:'Chúc mừng! Hồ sơ đăng ký người bán của bạn đã được phê duyệt trên '+siteIdentity.name+'.\n\nBạn có thể truy cập tài khoản người bán để đăng thông tin dự án, quản lý tin đăng và trao đổi với khách hàng.\n\nTruy cập tài khoản người bán: '+url+'\n\nNếu đã đăng nhập, bạn sẽ được chuyển đến khu vực người bán.',
      html:'<!doctype html><html lang="vi"><body style="margin:0;background:#f2f6fc;font-family:Arial,Helvetica,sans-serif;color:#153457"><div style="max-width:560px;margin:32px auto;padding:32px;background:#fff;border-radius:16px;border-top:5px solid #1763dc"><p style="color:#1763dc;font-weight:bold">KẾT NỐI XÂY DỰNG</p><h1 style="font-size:26px;line-height:1.4">Hồ sơ người bán đã được duyệt</h1><p style="line-height:1.7">Chúc mừng! Bạn đã được phê duyệt trở thành người bán trên Kết Nối Xây Dựng.</p><p style="line-height:1.7">Truy cập tài khoản để đăng thông tin dự án, quản lý tin đăng và trao đổi với khách hàng.</p><p style="margin:28px 0"><a href="'+url+'" style="display:inline-block;padding:14px 22px;background:#1763dc;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold">Truy cập tài khoản người bán</a></p><p style="font-size:13px;color:#536b84;line-height:1.6">Đăng nhập bằng tài khoản bạn đã dùng để đăng ký hồ sơ. Đây là email thông báo kết quả xét duyệt.</p></div></body></html>'};
  }
  if(type==='project.watch.published')return {subject:`${siteIdentity.name} · Có dự án mới trong lĩnh vực theo dõi`,
    text:'Một dự án mới đã được công bố trong lĩnh vực bạn theo dõi.\n\n'+origin+
      (href&&/^\/projects\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(href)?href:'/account/notifications')+
      '\n\nBạn có thể tắt email tại Theo dõi dự án.'};
  const groups: Record<EmailGroup,{events:readonly string[];label:string;path:string}>={
    seller:{events:sellerEvents,label:'hồ sơ nhà cung cấp',path:'/seller/application'},
    project:{events:projectEvents,label:'tin dự án',path:'/seller/projects'},
  };
  for(const {events,label,path} of Object.values(groups)) {
    if(!events.includes(type)) continue;
    const subject=`${siteIdentity.name} · Cập nhật ${label}`;
    const text='Kết quả xử lý '+label+' đã có trong tài khoản của bạn. Đăng nhập để xem chi tiết.\n\n'+origin+path+
      '\n\nBạn có thể thay đổi tùy chọn email trong Trung tâm thông báo.';
    return {subject,text};
  }
  return null;
}

export type EmailPayload={from:string;to:string[];subject:string;text:string;html?:string;reply_to?:string};
export type DeliveryResult={status:'accepted';providerId:string}|{status:'retry'|'failed';reason:string};

export async function sendResendNotification(apiKey:string,payload:EmailPayload,key:string,transport=fetch):Promise<DeliveryResult> {
  try {
    const response=await transport('https://api.resend.com/emails',{
      method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json','Idempotency-Key':key},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(10000),
    });
    if(response.ok) {
      const result=await response.json().catch(()=>null);
      if(typeof result?.id==='string'&&/^[a-z0-9_-]{1,100}$/i.test(result.id))return {status:'accepted',providerId:result.id};
      return {status:'retry',reason:'invalid_response'};
    }
    if(response.status===409) {
      const result=await response.json().catch(()=>null);
      if(result?.name==='concurrent_idempotent_requests')return {status:'retry',reason:'concurrent_request'};
    }
    return response.status===429||response.status>=500?{status:'retry',reason:'provider_temporary'}:{status:'failed',reason:'provider_rejected'};
  } catch {return {status:'retry',reason:'transport_unavailable'};}
}
