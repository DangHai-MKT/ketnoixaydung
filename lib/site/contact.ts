import {AccessError} from '../auth/permissions';

export const contactEmail = 'info@ketnoixaydung.vn';
export const contactTopics = {
  projects:'Tìm và mua thông tin dự án',
  seller:'Đăng tin và hồ sơ người bán',
  payment:'POINT và giao dịch',
  partnership:'Hợp tác với sàn',
  other:'Nội dung khác',
} as const;

export function contactInput(value:unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AccessError(400,'Thông tin liên hệ chưa hợp lệ.');
  }
  const body = value as Record<string,unknown>;
  const allowed = ['name','email','phone','topic','message','requestId','website'];
  if (Object.keys(body).some(key=>!allowed.includes(key))) throw new AccessError(400,'Thông tin liên hệ có trường không hợp lệ.');
  function field(key:string,max:number) {
    const text = body[key] ?? '';
    if (typeof text !== 'string' || text.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) {
      throw new AccessError(400,'Nội dung liên hệ vượt giới hạn hoặc chưa hợp lệ.');
    }
    return text.trim();
  }
  const name = field('name',100),email = field('email',254),phone = field('phone',40);
  const topic = field('topic',40),message = field('message',3000),requestId = field('requestId',36);
  const website = field('website',200);
  if (name.length < 2 || /[\r\n]/.test(name)) throw new AccessError(400,'Nhập họ tên từ 2 đến 100 ký tự.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AccessError(400,'Nhập địa chỉ email hợp lệ để nhận phản hồi.');
  if (phone && !/^\+?[0-9 ()-]{8,40}$/.test(phone)) throw new AccessError(400,'Số điện thoại chưa hợp lệ.');
  if (!Object.hasOwn(contactTopics,topic)) throw new AccessError(400,'Chọn nội dung cần hỗ trợ.');
  if (message.length < 10) throw new AccessError(400,'Nhập nội dung cần hỗ trợ từ 10 đến 3.000 ký tự.');
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestId)) throw new AccessError(400,'Mã yêu cầu chưa hợp lệ. Hãy tải lại trang.');
  return {name,email,phone,topic:topic as keyof typeof contactTopics,message,requestId:requestId.toLowerCase(),website};
}
