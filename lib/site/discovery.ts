import {companySpecialties} from './company-specialties';
import {provinceOptions,projectProvinceFilterAliases} from '../projects/locations';
import {categoryLabels} from '../projects/workflow';
export type DiscoveryLink={href:string;title:string;description:string;label?:string};
export const foldDiscovery=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').replaceAll('Đ','D').toLowerCase().replace(/\s+/g,' ').trim();
export function discoveryProvince(value:string){const key=foldDiscovery(value);return provinceOptions.find(name=>projectProvinceFilterAliases(name).some(alias=>foldDiscovery(alias)===key))??'';}
export function companyTopicKeys(trade:string){const text=foldDiscovery(trade);return companySpecialties.filter(([, , ,terms])=>terms.split(';').some(term=>text.includes(foldDiscovery(term)))).map(([key])=>key);}
export function companyProjectCategory(trade:string){
  const text=foldDiscovery(trade);
  const matches=[['industrial',/nha xuong|cong nghiep|nha may/],['civil',/dan dung|nha o|nha pho|biet thu|chung cu/],['infrastructure',/ha tang|cau duong|giao thong/],['energy',/nang luong|dien gio|dien mat troi/]].filter(([,pattern])=>(pattern as RegExp).test(text));
  return matches.length===1?String(matches[0][0]):'';
}
export function projectBrowseLink(province='',category=''){
  const query=new URLSearchParams();if(province)query.set('province',province);if(category&&Object.hasOwn(categoryLabels,category))query.set('category',category);
  return '/projects'+(query.size?'?'+query:'');
}
export function companyBrowseLink(province='',specialty=''){
  const query=new URLSearchParams();if(province)query.set('province',province);if(specialty)query.set('specialty',specialty);
  return '/find-partners'+(query.size?'?'+query:'');
}
export function topicLinks(province='',category='',trade=''):DiscoveryLink[]{
  const area=discoveryProvince(province),keys=companyTopicKeys(trade);
  return [
    {href:'/kham-pha',title:'Khám phá dự án và đối tác',description:'Đi theo lĩnh vực, địa bàn và nhu cầu của bạn.',label:'BẮT ĐẦU'},
    {href:projectBrowseLink(area,category),title:category&&categoryLabels[category]?'Dự án '+categoryLabels[category].toLocaleLowerCase('vi')+(area?' tại '+area:''):area?'Dự án tại '+area:'Khám phá các dự án',description:'Xem phần giới thiệu và giai đoạn công khai trước khi lựa chọn.',label:'DỰ ÁN'},
    {href:companyBrowseLink(area,keys[0]??''),title:keys.length?'Đơn vị cùng chuyên môn'+(area?' tại '+area:''):area?'Tìm đối tác tại '+area:'Tìm đối tác xây dựng',description:'Đối chiếu năng lực, dịch vụ và liên hệ doanh nghiệp.',label:'ĐỐI TÁC'},
    {href:'/guides/information-quality',title:'Cách kiểm tra dự án và đối tác',description:'Những thông tin cần đối chiếu trước khi hợp tác.',label:'CẨM NANG'},
  ];
}
export function uniqueDiscoveryLinks(links:DiscoveryLink[],currentPath='',limit=8){const seen=new Set<string>([currentPath]);return links.filter(link=>{if(!link.href.startsWith('/')||link.href.startsWith('//')||/[\\\u0000-\u0020]/.test(link.href)||seen.has(link.href))return false;seen.add(link.href);return true;}).slice(0,limit);}
export function specialtyLinks(province='',trade=''):DiscoveryLink[]{
  const keys=companyTopicKeys(trade),area=discoveryProvince(province);
  return companySpecialties.filter(([key])=>!keys.length||keys.includes(key)).slice(0,8).map(([key,label])=>({href:companyBrowseLink(area,key),title:label+(area?' tại '+area:''),description:'Tìm doanh nghiệp theo chuyên môn',label:'CHUYÊN MÔN'}));
}
