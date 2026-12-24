'use client';
import {useEffect,useId,useState} from 'react';
import {maxProjectParticipants,participantLimits,participantRoles,type ProjectParticipant} from '../lib/projects/participants';
import type {CompanyChoice} from '../lib/projects/company-choice';
import {companyPath,companySummary} from '../lib/site/company-display';
import Icon from './MarketplaceIcon';
import {provinceOptions} from '../lib/projects/locations';
const blank:ProjectParticipant={name:'',role:'main_contractor',scope:'',stage:'',status:'unverified',source:'',checkedOn:'',contact:'',publicListing:true};
const contacts=[['address','Địa chỉ đơn vị','text'],['contact','Người liên hệ','text'],['phone','Điện thoại liên hệ','tel'],['email','Email liên hệ','email']] as const;
export default function ProjectParticipantEditor({rows,onChange}:{rows:ProjectParticipant[];onChange:(rows:ProjectParticipant[])=>void}) {
  const [query,setQuery]=useState(''),[results,setResults]=useState<CompanyChoice[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const searchId=useId(),full=rows.length>=maxProjectParticipants;
  useEffect(()=>{
    const term=query.trim(),controller=new AbortController();
    setResults([]);setError('');setBusy(term.length>=2);
    if(term.length<2)return()=>controller.abort();
    const timer=setTimeout(async()=>{try{
      const response=await fetch('/api/seller/project-companies?'+new URLSearchParams({q:term}),{signal:controller.signal,cache:'no-store'});
      const body=await response.json();if(!response.ok)throw Error(body.error||'Chưa tìm được doanh nghiệp. Bạn vẫn có thể nhập tay.');
      if(!controller.signal.aborted)setResults(body.data);
    }catch(cause){if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'Không thể tìm lúc này. Bạn có thể nhập tay.');}
    finally{if(!controller.signal.aborted)setBusy(false);}},350);
    return()=>{clearTimeout(timer);controller.abort();};
  },[query]);
  function update<K extends keyof ProjectParticipant>(index:number,key:K,value:ProjectParticipant[K]){onChange(rows.map((row,i)=>i===index?{...row,[key]:value}:row));}
  function select(company:CompanyChoice){if(full)return;onChange([...rows,{...blank,name:company.name,companyId:company.id}]);setQuery('');}
  return <section className="project-participants pp-editor" aria-labelledby={searchId+'-title'}>
    <div className="pp-heading"><span className="pp-heading-icon" aria-hidden="true"><Icon name="industrial" size={24}/></span><div><h3 id={searchId+'-title'}>Các đơn vị tham gia</h3><p>Tìm doanh nghiệp có sẵn, chọn vai trò và ghi hạng mục phụ trách.</p></div><span className="pp-count" role="status" aria-live="polite">{rows.length}/{maxProjectParticipants} đơn vị</span></div>
    <div className="pp-search-box"><label htmlFor={searchId}>Tìm trong danh bạ doanh nghiệp</label>
      <div className="pp-search-input"><Icon name="search" size={20}/><input id={searchId} type="search" value={query} disabled={full} maxLength={100} placeholder="Tên công ty, mã số thuế hoặc tỉnh/thành…" aria-describedby={searchId+'-hint'} onChange={e=>setQuery(e.target.value)}/></div>
      <p className="pp-hint" id={searchId+'-hint'}>Chỉ tìm doanh nghiệp đang công khai. Chưa có trong danh bạ? Bạn có thể nhập tay.</p>
      <div role="status" aria-live="polite">{busy&&<p className="pp-search-status">Đang tìm doanh nghiệp…</p>}{error&&<p className="auth-error">{error}</p>}
        {!busy&&!error&&query.trim().length>=2&&!results.length&&<p className="pp-search-status">Chưa tìm thấy. Thử tên ngắn hơn hoặc chọn “Nhập đơn vị mới” bên dưới.</p>}</div>
      {results.length>0&&<ul className="pp-search-results" aria-label="Doanh nghiệp tìm được">{results.map(company=>{const added=rows.some(row=>row.companyId===company.id);return <li key={company.id}><div><strong>{company.name}</strong><span>{company.province}{company.taxCode?' · MST '+company.taxCode:''}</span><small>{companySummary(company.trade,100)}</small></div><button type="button" className="button button-secondary" disabled={full||added} onClick={()=>select(company)}>{added?'Đã thêm':'Chọn đơn vị'}</button></li>;})}</ul>}
      <button type="button" className="pp-manual-button" disabled={full} onClick={()=>{onChange([...rows,{...blank}]);setQuery('');}}>＋ Nhập đơn vị mới</button>
    </div>
    {full&&<p className="p2-note">Đã đủ {maxProjectParticipants} đơn vị. Gỡ một đơn vị nếu muốn thay thế.</p>}
    {!rows.length&&<div className="pp-empty"><Icon name="users" size={28}/><p>Thêm nhà thầu, đơn vị thiết kế hoặc nhà cung cấp mà bạn biết đang tham gia dự án.</p></div>}
    {rows.map((row,index)=><fieldset key={index} className="project-participant-card pp-edit-card"><legend>Đơn vị {index+1}</legend>
      <div className="pp-card-toolbar"><span className={'pp-origin '+(row.companyId?'pp-origin-directory':'')}>{row.companyId?'Đã chọn từ danh bạ':'Đơn vị nhập tay'}</span><button type="button" className="pp-remove" aria-label={'Gỡ đơn vị '+(row.name||index+1)} onClick={()=>onChange(rows.filter((_,i)=>i!==index))}>Gỡ đơn vị</button></div>
      <div className="project-form-grid"><label>Tên đơn vị<input required value={row.name} readOnly={Boolean(row.companyId)} maxLength={participantLimits.name} onChange={e=>update(index,'name',e.target.value)}/></label>
        <label>Vai trò trong dự án<select value={row.role} onChange={e=>update(index,'role',e.target.value as ProjectParticipant['role'])}>{Object.entries(participantRoles).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div>
      <label>Hạng mục phụ trách <span className="pp-optional">(không bắt buộc)</span><input value={row.scope} maxLength={participantLimits.scope} placeholder="Ví dụ: Móng cọc, cơ điện, hoàn thiện…" onChange={e=>update(index,'scope',e.target.value)}/></label>
      <label className="pp-public-choice"><input type="checkbox" checked={row.publicListing===true} onChange={e=>update(index,'publicListing',e.target.checked)}/><span>Công khai tên và vai trò tham gia sau khi admin duyệt<small>Dự án và hồ sơ doanh nghiệp sẽ có liên kết qua lại trong mục “Các dự án đã tham gia”.</small></span></label>
      {!row.companyId&&row.publicListing&&<label>Tỉnh/thành của doanh nghiệp<select required value={row.companyProvince??''} onChange={e=>update(index,'companyProvince',e.target.value)}><option value="">Chọn nơi doanh nghiệp đặt trụ sở</option>{provinceOptions.map(province=><option key={province}>{province}</option>)}</select><small>Hệ thống thêm hồ sơ doanh nghiệp khi duyệt dự án. Bạn có thể bổ sung hồ sơ trong danh bạ sau.</small></label>}
      {row.companyId&&<div className="pp-linked-actions"><a href={companyPath(row.companyId)} target="_blank" rel="noreferrer">Xem hồ sơ doanh nghiệp ↗</a><button type="button" onClick={()=>onChange(rows.map((item,i)=>{if(i!==index)return item;const {companyId,...manual}=item;return manual;}))}>Chuyển sang nhập tay</button></div>}
      <details className="pp-contact-extra" open={contacts.some(([key])=>Boolean(row[key]))||undefined}><summary>Thêm đầu mối liên hệ riêng cho dự án</summary><p className="pp-hint">Không bắt buộc. Chỉ nhập thông tin công việc bạn được phép chia sẻ.</p><div className="project-form-grid">{contacts.map(([key,label,type])=><label key={key}>{label}<input type={type} value={row[key]??''} maxLength={participantLimits[key]} onChange={e=>update(index,key,e.target.value)}/></label>)}</div></details>
      <p className="pp-declaration">Do người đăng khai báo · Việc chọn từ danh bạ chưa xác nhận doanh nghiệp tham gia dự án.</p>
    </fieldset>)}
    <p className="pp-private-note"><Icon name="shield" size={17}/> Đầu mối liên hệ, hạng mục và nguồn đối chiếu nằm trong phần được cấp quyền. Tên và vai trò chỉ công khai khi bạn chọn và admin duyệt.</p>
  </section>;
}
