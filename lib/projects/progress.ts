import {AccessError} from '../auth/permissions';
import {maskPublicContact} from './privacy';
export const progressStages=['Chuẩn bị đầu tư','Thiết kế cơ sở','Thiết kế','Lựa chọn nhà thầu','Chuẩn bị khởi công','Đang thi công','Hoàn thiện','Đã hoàn thành','Tạm dừng','Khởi động lại','Đã hủy'] as const;
export const terminalStages=new Set(['Đã hoàn thành','Hoàn thành','Đã hủy','Đã huỷ','Hủy bỏ']);
export type ProgressPhoto={storageKey:string;size:string;checksum:string};
export type ProgressItem={id:string;stage:string;work:string;nextStep:string;nextDate:string;submittedAt:string;approvedAt:string|null;photos:string[];status:string;reason?:string};
export type PublicProgress={stage:string;checkedAt:string;freshness:'current'|'remind'|'stale';items:ProgressItem[]};
export function progressInput(value:unknown) {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new AccessError(400,'Thông tin tiến độ chưa hợp lệ.');
  const body=value as Record<string,unknown>;
  if(Object.keys(body).some(key=>!['requestId','versionId','basedOnId','stage','work','nextStep','nextDate','confirm'].includes(key)))throw new AccessError(400,'Biểu mẫu có trường không được phép.');
  function field(key:string,max:number){const val=body[key]??'';if(typeof val!=='string'||val.length>max||/[<>\u0000-\u0008]/.test(val))throw new AccessError(400,'Thông tin '+key+' chưa hợp lệ.');return val.trim();}
  const requestId=field('requestId',36),versionId=field('versionId',36),basedOnId=field('basedOnId',36)||null;
  for(const id of [requestId,versionId,...(basedOnId?[basedOnId]:[])])if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw new AccessError(400,'Mã phiên bản đã thay đổi. Hãy tải lại trang.');
  if(body.confirm!==undefined&&typeof body.confirm!=='boolean')throw new AccessError(400,'Lựa chọn xác nhận chưa hợp lệ.');
  const confirm=body.confirm===true,stage=field('stage',80),work=field('work',1200),nextStep=field('nextStep',240),nextDate=field('nextDate',10);
  if(confirm&&(stage||work||nextStep||nextDate))throw new AccessError(400,'Xác nhận nhanh không được thay đổi nội dung.');
  if(!confirm&&(!progressStages.includes(stage as typeof progressStages[number])||!work))throw new AccessError(400,'Chọn giai đoạn và mô tả công việc đang thực hiện.');
  if(nextDate&&(!/^20\d{2}-\d{2}-\d{2}$/.test(nextDate)||!Number.isFinite(new Date(nextDate+'T00:00:00Z').getTime())||new Date(nextDate+'T00:00:00Z').toISOString().slice(0,10)!==nextDate))throw new AccessError(400,'Ngày dự kiến chưa hợp lệ.');
  if(nextDate&&!nextStep)throw new AccessError(400,'Nhập mốc tiếp theo trước khi chọn ngày dự kiến.');
  // Progress is public content; block contact details rather than silently publish them.
  for(const text of [work,nextStep])if(maskPublicContact(text)!==text)throw new AccessError(400,'Không đưa số điện thoại, email hoặc liên hệ riêng vào tiến độ công khai.');
  return {requestId,versionId,basedOnId,confirm,stage,work,nextStep,nextDate};
}
export function progressFreshness(checkedAt:Date|string,stage:string,now=new Date()):PublicProgress['freshness'] {
  if(terminalStages.has(stage))return 'current';
  const days=(now.getTime()-new Date(checkedAt).getTime())/86400000;
  return days>=60?'stale':days>=30?'remind':'current';
}
// Dates without a day are due at the end of the specified month/year in Vietnam.
export function milestoneDue(value:string):Date|null {
  value=value.trim();
  const local=value.match(/^(?:(\d{1,2})\/)?(\d{1,2})\/(20\d{2})$/);
  if(local)value=local[3]+'-'+local[2].padStart(2,'0')+(local[1]?'-'+local[1].padStart(2,'0'):'');
  if(!/^20\d{2}(?:-(?:0[1-9]|1[0-2]))?(?:-\d{2})?$/.test(value))return null;
  const [year,month,day]=value.split('-').map(Number);
  if(day){const d=new Date(`${value}T23:59:59+07:00`);return Number.isFinite(d.getTime())&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value?d:null;}
  const last=new Date(Date.UTC(year,month||12,0)).getUTCDate();
  return new Date(`${year}-${String(month||12).padStart(2,'0')}-${last}T23:59:59+07:00`);
}
