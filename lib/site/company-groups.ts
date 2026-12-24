export const companyGroups=[
  ['contractor','Nhà thầu','industrial','thi công xây dựng;nhà thầu;xây dựng dân dụng;xây dựng công nghiệp'],
  ['crew','Đội thi công','helmet','đội thi công;tổ đội;nhân công;thi công chuyên'],
  ['supplier','Nhà cung cấp','commercial','vật liệu;thiết bị;nhà cung cấp;phân phối;sản xuất'],
  ['consultant','Tư vấn – thiết kế','file','thiết kế;kiến trúc;tư vấn;giám sát'],
] as const;
export type CompanyGroup=typeof companyGroups[number][0];
export function companyGroup(value:unknown):CompanyGroup|''{return typeof value==='string'&&companyGroups.some(([key])=>key===value)?value as CompanyGroup:'';}
export function companyGroupLabel(value:unknown){return companyGroups.find(([key])=>key===value)?.[1]??'Chưa phân nhóm';}
export function comparisonIds(value:unknown){if(typeof value!=='string'||value.length>110)return [];const ids=[...new Set(value.toLowerCase().split(','))];return ids.length<=3&&ids.every(id=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))?ids:[];}
