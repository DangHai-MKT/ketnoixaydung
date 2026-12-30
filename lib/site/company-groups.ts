export const companyGroups=[
  ['contractor','Nhà thầu','industrial','thi công xây dựng;nhà thầu;xây dựng dân dụng;xây dựng công nghiệp'],
  ['crew','Đội thi công','helmet','đội thi công;tổ đội;nhân công;thi công chuyên'],
  ['supplier','Nhà cung cấp','commercial','vật liệu;thiết bị;nhà cung cấp;phân phối;sản xuất'],
  ['consultant','Tư vấn – thiết kế','file','thiết kế;kiến trúc;tư vấn;giám sát'],
  ['investor','Chủ đầu tư – phát triển dự án','commercial','chủ đầu tư;phát triển dự án;phát triển bất động sản'],
  ['manufacturer','Nhà sản xuất','industrial','nhà sản xuất;sản xuất vật liệu;sản xuất thiết bị;nhà máy sản xuất;gia công'],
  ['distributor','Đại lý – nhà phân phối','handshake','nhà phân phối;đại lý;phân phối vật liệu;phân phối thiết bị'],
  ['equipment_rental','Cho thuê máy móc – thiết bị','helmet','cho thuê máy;cho thuê thiết bị;cho thuê giàn giáo;cho thuê cẩu'],
  ['project_manager','Quản lý dự án','file','quản lý dự án;quản lý xây dựng;quản lý thi công'],
  ['inspection','Khảo sát – kiểm định – thí nghiệm','shield','khảo sát địa chất;khảo sát địa hình;kiểm định;thí nghiệm;quan trắc;trắc địa'],
  ['logistics','Vận tải – logistics','infrastructure','vận tải;vận chuyển vật liệu;vận chuyển thiết bị;logistics;siêu trường;siêu trọng'],
  ['maintenance','Vận hành – bảo trì công trình','settings','vận hành công trình;bảo trì;bảo dưỡng;bảo hành;sửa chữa công trình'],
] as const;
export type CompanyGroup=typeof companyGroups[number][0];
export const companyGroupDescriptions:Record<CompanyGroup,string>={
  contractor:'Nhận thi công, xây lắp hoặc tổng thầu công trình.',
  crew:'Tổ đội nhận thi công từng hạng mục hoặc cung cấp nhân công.',
  supplier:'Cung cấp vật liệu, vật tư và thiết bị cho công trình.',
  consultant:'Tư vấn kiến trúc, thiết kế kỹ thuật và giám sát xây dựng.',
  investor:'Đầu tư, phát triển dự án và tìm đơn vị tham gia triển khai.',
  manufacturer:'Trực tiếp sản xuất hoặc gia công vật liệu, cấu kiện và thiết bị.',
  distributor:'Kinh doanh, phân phối sản phẩm của các hãng và nhà sản xuất.',
  equipment_rental:'Cho thuê máy thi công, thiết bị nâng hạ, giàn giáo và dụng cụ.',
  project_manager:'Điều phối tiến độ, chi phí, chất lượng và các bên tham gia dự án.',
  inspection:'Khảo sát địa chất, địa hình; kiểm định và thí nghiệm chất lượng.',
  logistics:'Vận chuyển vật liệu, máy móc, cấu kiện và hàng phục vụ công trình.',
  maintenance:'Vận hành, bảo dưỡng, sửa chữa và duy trì công trình sau bàn giao.',
};
export function companyGroup(value:unknown):CompanyGroup|''{return typeof value==='string'&&companyGroups.some(([key])=>key===value)?value as CompanyGroup:'';}
export function companyGroupLabel(value:unknown){return companyGroups.find(([key])=>key===value)?.[1]??'Chưa phân nhóm';}
export function comparisonIds(value:unknown){if(typeof value!=='string'||value.length>110)return [];const ids=[...new Set(value.toLowerCase().split(','))];return ids.length<=3&&ids.every(id=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))?ids:[];}
