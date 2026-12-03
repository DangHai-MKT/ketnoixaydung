export const stageOptions=[
  'Chuẩn bị đầu tư','Thiết kế','Thiết kế cơ sở','Thiết kế kỹ thuật','Thiết kế bản vẽ thi công',
  'Chuẩn bị đấu thầu','Đang mời thầu','Lựa chọn nhà thầu','Chuẩn bị thi công','Chuẩn bị khởi công','Đang thi công',
  'Tạm dừng','Khởi động lại','Hoàn thiện','Nghiệm thu','Đã hoàn thành','Đã hủy',
];
export { provinceOptions } from './locations';
export const constructionOptions:Record<string,string[]>={industrial:['Nhà xưởng','Khu công nghiệp','Kho bãi / logistics','Nhà máy'],civil:['Nhà ở','Chung cư','Khu đô thị','Nhà ở xã hội'],infrastructure:['Đường giao thông','Cầu','Cấp thoát nước','Hạ tầng khu công nghiệp'],energy:['Điện mặt trời','Điện gió','Trạm biến áp','Hệ thống điện'],commercial:['Văn phòng','Trung tâm thương mại','Khách sạn','Khu dịch vụ'],agriculture:['Nhà kính','Trang trại','Kho nông sản','Nhà máy chế biến nông sản'],healthcare:['Bệnh viện','Phòng khám','Trung tâm y tế'],education:['Trường học','Trung tâm đào tạo','Ký túc xá'],other:['Công trình tổng hợp','Công trình khác']};
export const areaOptions=[{label:'Dưới 1.000 m²',min:'',max:'1000'},{label:'1.000–5.000 m²',min:'1000',max:'5000'},{label:'5.000–20.000 m²',min:'5000',max:'20000'},{label:'20.000–100.000 m²',min:'20000',max:'100000'},{label:'Trên 100.000 m²',min:'100000',max:''}];
export const rightsOptions=['Tôi là chủ sở hữu/đại diện được ủy quyền và được phép cung cấp thông tin này.','Tôi đã được chủ sở hữu cho phép chia sẻ thông tin và tài liệu trên nền tảng.','Tôi có quyền sử dụng và chia sẻ các nguồn thông tin, tài liệu được khai báo.'];
export const suggestedProjectPrice='100';
export const quickPrices=['0',suggestedProjectPrice,'250','500','1000'];
export function quickProjectTemplate(category:string){const type=constructionOptions[category]?.[0]||constructionOptions.other[0];return {category,constructionType:type,title:'Dự án '+type.toLowerCase(),technicalSummary:''};}
export function fillEmptyProjectFields<T extends Record<string,string>>(current:T,template:Partial<T>):T{const next={...current};for(const [key,value]of Object.entries(template))if(typeof value==='string'&&!current[key]?.trim())next[key as keyof T]=value as T[keyof T];return next;}
export function templateIssues(values:unknown[]){return values.some(v=>typeof v==='string'&&/\[Cần bổ sung:/i.test(v))?['Hoàn thiện các mục “Cần bổ sung” trong mẫu trước khi gửi duyệt.']:[];}
