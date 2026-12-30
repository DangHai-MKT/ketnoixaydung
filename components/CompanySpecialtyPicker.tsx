'use client';
import {companySpecialties,type CompanySpecialty} from '../lib/site/company-specialties';
import Icon from './MarketplaceIcon';
export default function CompanySpecialtyPicker({value,onChange}:{value:CompanySpecialty[];onChange:(next:CompanySpecialty[])=>void}){
 return <fieldset className="company-service-picker" id="company-profile-services"><legend>Doanh nghiệp bạn làm được những việc gì?</legend>
  <p>Chọn tất cả chuyên môn phù hợp. Khách hàng sẽ tìm thấy bạn theo những công việc này.</p>
  <div className="company-service-options">{companySpecialties.map(([key,label,icon])=><label key={key} className={value.includes(key)?'is-selected':''}>
   <input type="checkbox" checked={value.includes(key)} onChange={event=>onChange(event.target.checked?[...value,key]:value.filter(item=>item!==key))}/>
   <Icon name={icon} size={21}/><span>{label}</span>
  </label>)}</div><small role="status">{value.length?`Đã chọn ${value.length} chuyên môn. Có thể thay đổi trước khi gửi duyệt.`:'Có thể chọn nhiều mục; nếu chưa rõ, bạn có thể bổ sung sau.'}</small>
 </fieldset>;
}
