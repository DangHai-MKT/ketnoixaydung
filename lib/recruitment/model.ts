import {AccessError} from '../auth/permissions';
import {provinceOptions} from '../projects/locations';

export const factoryJobTrades = {factory_worker:'Công nhân sản xuất tại nhà máy',machine_operator:'Vận hành máy & dây chuyền',mechanical:'Cơ khí, hàn & gia công kết cấu',factory_engineer:'Kỹ thuật sản xuất & công nghệ',maintenance:'Bảo trì máy & điện công nghiệp',quality:'Kiểm tra chất lượng (QA/QC, KCS)',warehouse:'Kho, vật tư & vận chuyển',factory_management:'Quản lý nhà máy & tổ trưởng sản xuất'} as const;
export const officeJobTrades = {sales:'Kinh doanh & phát triển khách hàng',marketing:'Marketing, truyền thông & nội dung',accounting:'Kế toán & tài chính',human_resources:'Nhân sự & tuyển dụng',office_admin:'Hành chính & văn phòng',procurement:'Thu mua & cung ứng',legal:'Pháp chế & hợp đồng',it:'Công nghệ thông tin'} as const;
const constructionJobTrades={engineer:'Kỹ sư xây dựng',supervisor:'Giám sát công trình',manager:'Chỉ huy trưởng',design:'Thiết kế & dự toán',mep:'Cơ điện công trình',worker:'Thợ xây dựng',labor:'Lao động phổ thông'} as const;
export const jobTrades = {...constructionJobTrades,...factoryJobTrades,...officeJobTrades,other:'Vị trí khác'} as const;
export const jobTradeGroups=[{label:'Công trình & kỹ thuật',trades:constructionJobTrades},{label:'Nhà máy & xưởng sản xuất',trades:factoryJobTrades},{label:'Kinh doanh & văn phòng',trades:officeJobTrades},{label:'Công việc khác',trades:{other:'Vị trí khác'}}] as const;
export const jobTypes = {FULL_TIME:'Toàn thời gian',PART_TIME:'Bán thời gian',CONTRACTOR:'Theo công trình',INTERN:'Thực tập'} as const;
export const jobStaff = ['content_moderator','super_admin'] as const;
export const jobStates = {pending:'Chờ duyệt',published:'Đang tuyển',rejected:'Cần bổ sung',closed:'Đã dừng tuyển'} as const;
export type JobInput = {title:string;trade:keyof typeof jobTrades;province:string;address:string;quantity:number;employmentType:keyof typeof jobTypes;salaryMin:number|null;salaryMax:number|null;description:string;requirements:string;benefits:string;contactName:string;phone:string;email:string;zalo:string;deadline:string};
export function jobId(value:string){if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value))throw new AccessError(400,'Mã tin chưa hợp lệ.');return value.toLowerCase();}
export function jobInput(form:FormData,now=new Date()):JobInput {
 const text=(key:string,max:number,min=0)=>{const raw=form.get(key);const v=typeof raw==='string'?raw.trim():'';if(v.length<min||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))throw new AccessError(400,'Vui lòng điền đủ thông tin và kiểm tra độ dài các mục.');return v;};
 const title=text('title',140,5),trade=text('trade',30),province=text('province',100),employmentType=text('employmentType',20);
 if(!Object.hasOwn(jobTrades,trade)||!Object.hasOwn(jobTypes,employmentType)||!provinceOptions.includes(province))throw new AccessError(400,'Chọn nghề, tỉnh/thành và hình thức làm việc trong danh sách.');
 const qty=text('quantity',4),quantity=Number(qty);if(!/^\d+$/.test(qty)||quantity<1||quantity>1000)throw new AccessError(400,'Số lượng cần tuyển từ 1 đến 1.000 người.');
 const money=(key:string)=>{const v=text(key,12);if(!v)return null;if(!/^\d+$/.test(v)||Number(v)<1||Number(v)>1000000000)throw new AccessError(400,'Lương tháng phải là số đồng hợp lệ; để trống nếu thỏa thuận.');return Number(v);};
 const salaryMin=money('salaryMin'),salaryMax=money('salaryMax');if((salaryMin===null)!==(salaryMax===null)||salaryMin!==null&&salaryMax!==null&&salaryMax<salaryMin)throw new AccessError(400,'Nhập cả lương thấp nhất và cao nhất, hoặc để trống cả hai để thỏa thuận.');
 const deadline=text('deadline',10,10);const end=new Date(deadline+'T23:59:59+07:00');if(!/^\d{4}-\d{2}-\d{2}$/.test(deadline)||!Number.isFinite(end.getTime())||new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(end)!==deadline||end<=now||end.getTime()>now.getTime()+180*86400000)throw new AccessError(400,'Chọn hạn ứng tuyển trong vòng 180 ngày tới.');
 const phone=text('phone',40,8),email=text('email',180),zalo=text('zalo',180);
 if(!/^\+?[\d ()\-.]{8,40}$/.test(phone)||phone.replace(/\D/g,'').length<9)throw new AccessError(400,'Kiểm tra số điện thoại liên hệ.');
 if(email&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))throw new AccessError(400,'Email nhận hồ sơ chưa hợp lệ.');
 if(zalo&&!/^https:\/\/zalo\.me\/[\w-]+\/?$/.test(zalo))throw new AccessError(400,'Liên kết Zalo có dạng https://zalo.me/…');
 return {title,trade:trade as JobInput['trade'],province,address:text('address',350,5),quantity,employmentType:employmentType as JobInput['employmentType'],salaryMin,salaryMax,description:text('description',6000,30),requirements:text('requirements',4000,10),benefits:text('benefits',4000,10),contactName:text('contactName',120,2),phone,email,zalo,deadline};
}
export function jobSlug(title:string,id:string){return title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,120).replace(/-$/,'')+'-'+id;}
export const jobPath=(slug:string)=>'/tuyen-dung/'+slug;
export function salaryLabel(min:number|null,max:number|null){return min&&max?`${new Intl.NumberFormat('vi-VN').format(min)} – ${new Intl.NumberFormat('vi-VN').format(max)} đ/tháng`:'Lương thỏa thuận';}
export function jobOpen(row:{status:string;expiresAt:Date},now=new Date()){return row.status==='published'&&row.expiresAt>now;}
export const jobDate=(value:Date)=>new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'medium'}).format(value);
