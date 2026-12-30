type Claim={companyId:string;status:string;createdAt:Date|string};
export function latestCompanyClaims<T extends Claim>(claims:T[]){
 const seen=new Set<string>();
 return [...claims].sort((a,b)=>new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime()).filter(claim=>{
  if(seen.has(claim.companyId))return false;seen.add(claim.companyId);return true;
 });
}
export function companyProfileTasks(profile:Partial<Record<string,string>>){
 const hasList=(value:string|undefined)=>{try{const rows=JSON.parse(value??'[]');return Array.isArray(rows)&&rows.length>0;}catch{return false;}};
 return [
  ...(![profile.phone,profile.hotline,profile.email].some(value=>value?.trim())?[{label:'Thêm thông tin liên hệ',anchor:'company-profile-contact',icon:'users'}]:[]),
  ...(!hasList(profile.specialties)?[{label:'Chọn chuyên môn / dịch vụ',anchor:'company-profile-services',icon:'helmet'}]:[]),
  ...(!profile.experience?.trim()?[{label:'Giới thiệu năng lực',anchor:'company-profile-description',icon:'file'}]:[]),
  ...(!hasList(profile.workspaceMedia)?[{label:'Thêm ảnh hoặc hồ sơ năng lực',anchor:'company-profile-media',icon:'industrial'}]:[]),
 ];
}
