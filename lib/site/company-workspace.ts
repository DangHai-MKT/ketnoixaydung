import {companySpecialtyInput,readCompanySpecialties,type CompanySpecialty} from './company-specialties';
import {companyProvinceOptions} from './company-locations';
import {AccessError} from '../auth/permissions';
import {provinceOptions} from '../projects/locations';
import {companyGroup} from './company-groups';

export const companyWorkspaceRoles = ['support_operator','super_admin'] as const;
export type PortfolioItem = {name:string;role:string;year:string;description:string;imageId:string};
export type CompanyProfileData = {
  trade:string;province:string;website:string;address:string;phone:string;hotline:string;email:string;zalo:string;
  year:string;employees:string;market:string;work:string;experience:string;partnerType:string;specialties:CompanySpecialty[];assetIds:string[];portfolio:PortfolioItem[];
};
export const companyProfileLabels = {
  trade:'Giới thiệu chuyên môn',province:'Tỉnh/thành',website:'Website',address:'Địa chỉ',phone:'Điện thoại',
  hotline:'Hotline',email:'Email',zalo:'Liên kết Zalo',year:'Năm thành lập',employees:'Số lượng nhân viên',
  market:'Khu vực nhận việc',work:'Dịch vụ khác / mô tả thêm',experience:'Giới thiệu và kinh nghiệm',
  partnerType:'Nhóm đối tác chính',
} as const;

function object(value:unknown,keys:string[]) {
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!keys.includes(key))) {
    throw new AccessError(400,'Biểu mẫu chứa thông tin không hợp lệ.');
  }
  return value as Record<string,unknown>;
}
function text(body:Record<string,unknown>,key:string,max:number,min=0) {
  const value=body[key]??'';
  if(typeof value!=='string'||value.length>max||value.trim().length<min||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new AccessError(400,'Kiểm tra lại nội dung và độ dài của biểu mẫu.');
  }
  return value.trim();
}
export function workspaceId(value:unknown) {
  if(typeof value!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value))throw new AccessError(400,'Mã hồ sơ không hợp lệ.');
  return value.toLowerCase();
}
function ids(value:unknown,max=12) {
  if(!Array.isArray(value)||value.length>max)throw new AccessError(400,'Danh sách tệp vượt giới hạn.');
  const result=value.map(workspaceId);
  if(new Set(result).size!==result.length)throw new AccessError(400,'Danh sách tệp bị trùng.');
  return result;
}
function phone(value:string,required=false) {
  if((required&&!value)||value&&value.split(';').some(item=>!/^\+?[0-9 ()\-.]{8,40}$/.test(item.trim())))throw new AccessError(400,'Kiểm tra lại số điện thoại.');
  return value;
}
function website(value:string) {
  if(!value)return '';
  try {
    const url=new URL(value);
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error();
    return url.href;
  } catch {throw new AccessError(400,'Nhập website bắt đầu bằng https:// hoặc http://.');}
}
export function claimInput(value:unknown) {
  const body=object(value,['id','position','phone','evidence','assetIds']);
  return {id:workspaceId(body.id),position:text(body,'position',120,2),phone:phone(text(body,'phone',40),true),
    evidence:text(body,'evidence',2000,30),assetIds:ids(body.assetIds??[],3)};
}
export function profileInput(value:unknown):CompanyProfileData {
  const body=object(value,[...Object.keys(companyProfileLabels),'assetIds','portfolio','specialties']);
  const profile=Object.fromEntries(Object.keys(companyProfileLabels).map(key=>[key,text(body,key,['work','experience'].includes(key)?3000:key==='address'?500:300)])) as Record<keyof typeof companyProfileLabels,string>;
  if(profile.trade.length<3||!companyProvinceOptions.includes(profile.province))throw new AccessError(400,'Bổ sung chuyên môn và tỉnh/thành của doanh nghiệp.');
  if(profile.partnerType&&!companyGroup(profile.partnerType))throw new AccessError(400,'Chọn nhóm đối tác trong danh sách.');
  phone(profile.phone);phone(profile.hotline);
  if(profile.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email))throw new AccessError(400,'Email doanh nghiệp chưa hợp lệ.');
  if(profile.year&&!/^(19\d{2}|20\d{2}|2100)$/.test(profile.year))throw new AccessError(400,'Năm thành lập chưa hợp lệ.');
  profile.website=website(profile.website);
  if(profile.zalo&&profile.zalo.split(';').some(link=>!/^https:\/\/zalo\.me\/[a-zA-Z0-9_-]+\/?$/.test(link.trim())))throw new AccessError(400,'Nhập liên kết Zalo dạng https://zalo.me/…; phân tách nhiều liên kết bằng dấu chấm phẩy.');
  let specialties:CompanySpecialty[];try{specialties=companySpecialtyInput(body.specialties);}catch(error){throw new AccessError(400,(error as Error).message);}
  const assetIds=ids(body.assetIds??[]);
  if(!Array.isArray(body.portfolio)||body.portfolio.length>8)throw new AccessError(400,'Tối đa 8 công trình tiêu biểu.');
  const portfolio=body.portfolio.map(item=>{
    const row=object(item,['name','role','year','description','imageId']);
    const year=text(row,'year',4);
    if(year&&!/^(19\d{2}|20\d{2}|2100)$/.test(year))throw new AccessError(400,'Năm công trình chưa hợp lệ.');
    const imageId=row.imageId?workspaceId(row.imageId):'';
    if(imageId&&!assetIds.includes(imageId))throw new AccessError(400,'Ảnh công trình không thuộc danh sách tệp.');
    return {name:text(row,'name',180,3),role:text(row,'role',120,2),year,description:text(row,'description',800),imageId};
  });
  return {...profile,specialties,assetIds,portfolio};
}
export function inquiryInput(value:unknown) {
  const body=object(value,['id','title','province','timing','budget','phone','scope']);
  const province=text(body,'province',100,2);
  if(!provinceOptions.includes(province))throw new AccessError(400,'Chọn tỉnh/thành của công việc.');
  return {id:workspaceId(body.id),title:text(body,'title',180,5),province,timing:text(body,'timing',160,2),
    budget:text(body,'budget',160),phone:phone(text(body,'phone',40)),scope:text(body,'scope',3000,20)};
}
export function reviewInput(value:unknown) {
  const body=object(value,['decision','reason']);
  if(!['approve','reject'].includes(String(body.decision)))throw new AccessError(400,'Chọn duyệt hoặc yêu cầu bổ sung.');
  return {decision:body.decision as 'approve'|'reject',reason:text(body,'reason',2000,10)};
}
export function messageInput(value:unknown) {
  const body=object(value,['id','body']);
  return {id:workspaceId(body.id),body:text(body,'body',3000,1)};
}
export function profileFromCompany(company:{trade:string;province:string;website:string|null;profile:Partial<Record<string,string>>}):CompanyProfileData {
  const profile=company.profile;
  let assetIds:string[]=[],portfolio:PortfolioItem[]=[];
  try {assetIds=ids(JSON.parse(profile.workspaceMedia??'[]'));}catch{}
  try {const data=JSON.parse(profile.workspacePortfolio??'[]');if(Array.isArray(data)&&data.length<=8)portfolio=data.filter(item=>item&&typeof item==='object'&&['name','role','year','description','imageId'].every(key=>typeof item[key]==='string')&&(!item.imageId||assetIds.includes(item.imageId)));}catch{}
  return {trade:company.trade,province:company.province,website:company.website??'',
    ...Object.fromEntries(Object.keys(companyProfileLabels).filter(key=>!['trade','province','website'].includes(key)).map(key=>[key,profile[key]??''])),
    specialties:readCompanySpecialties(profile.specialties),assetIds,portfolio} as CompanyProfileData;
}
