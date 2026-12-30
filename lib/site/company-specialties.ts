export const companySpecialties=[
  ['construction','Thi công xây dựng tổng hợp','helmet','thi công;nhà thầu xây dựng'],
  ['civil','Xây dựng dân dụng','civil','xây dựng dân dụng;xây nhà;nhà phố;biệt thự;chung cư'],
  ['renovation','Sửa chữa – cải tạo – bảo trì','settings','sửa chữa;cải tạo;bảo trì;bảo dưỡng'],
  ['roads','Cầu đường – hạ tầng giao thông','infrastructure','cầu đường;giao thông;đường bộ;cầu cống;san lấp'],
  ['piling','Thi công cọc','helmet','đóng cọc;ép cọc;khoan cọc;cọc khoan nhồi;thi công cọc'],
  ['foundation','Nền móng – tầng hầm','industrial','nền móng;xử lý nền;tầng hầm;tường vây;móng cọc'],
  ['equipment','Máy móc – thiết bị xây dựng','settings','máy xây dựng;máy công trình;thiết bị xây dựng;cho thuê máy;cho thuê thiết bị'],
  ['design','Tư vấn – thiết kế','file','thiết kế;kiến trúc;tư vấn thiết kế'],
  ['supervision','Tư vấn & giám sát','shield','giám sát;tư vấn xây dựng'],
  ['mep','Cơ điện','energy','cơ điện'],
  ['fire','PCCC','shield','PCCC;phòng cháy'],
  ['steel','Nhà thép tiền chế – kết cấu thép','industrial','kết cấu thép;nhà thép;thép tiền chế'],
  ['interior','Nội thất','civil','nội thất'],
  ['materials','Vật liệu','commercial','vật liệu'],
  ['industrial','Xây dựng công nghiệp – nhà xưởng','industrial','nhà xưởng;xây dựng công nghiệp;nhà máy'],
  ['waterproofing','Chống thấm – xử lý công trình','shield','chống thấm;xử lý nứt;gia cố công trình'],
  ['landscape','Cảnh quan – sân vườn','agriculture','cảnh quan;sân vườn;cây xanh'],
] as const;
export type CompanySpecialty=typeof companySpecialties[number][0];
export function companySpecialty(value:unknown):CompanySpecialty|'' {
  return typeof value==='string'&&companySpecialties.some(([key])=>key===value)?value as CompanySpecialty:'';
}
export function companySpecialtyInput(value:unknown):CompanySpecialty[] {
  if(value===undefined)return [];
  if(!Array.isArray(value)||value.length>companySpecialties.length||value.some(key=>!companySpecialty(key))||new Set(value).size!==value.length)throw Error('Chọn chuyên môn trong danh sách, mỗi chuyên môn một lần.');
  return companySpecialties.filter(([key])=>value.includes(key)).map(([key])=>key);
}
export function readCompanySpecialties(value:unknown):CompanySpecialty[] {
  try{return companySpecialtyInput(typeof value==='string'?JSON.parse(value):value);}catch{return [];}
}
export function companySpecialtyLabels(value:unknown):string[] {
  return readCompanySpecialties(value).map(key=>companySpecialties.find(([id])=>id===key)![1]);
}
export const quickCompanySpecialties=['civil','industrial','renovation','steel','piling','foundation'] as const;
