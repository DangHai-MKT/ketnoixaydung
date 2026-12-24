'use client';
import {createContext,useContext,useEffect,useState,useRef,type ReactNode} from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {comparisonIds} from '../lib/site/company-groups';
const key='knxd:company-comparison:v1';
type Selection={saved:Set<string>;comparison:string[];loading:boolean;busy:string;save:(id:string)=>Promise<void>;compare:(id:string)=>void};
const Context=createContext<Selection|null>(null);
export function CompanySelectionProvider({children,showTray=true,initialComparison}:{children:ReactNode;showTray?:boolean;initialComparison?:string[]}){
  const [saved,setSaved]=useState<Set<string>>(new Set()),[comparison,setComparison]=useState<string[]>(initialComparison??[]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(''),[message,setMessage]=useState(''),[login,setLogin]=useState(false);const locked=useRef(false);
  const router=useRouter(),pathname=usePathname();
  useEffect(()=>{let live=true;try{if(initialComparison){const ids=comparisonIds(initialComparison.join(','));setComparison(ids);sessionStorage.setItem(key,ids.join(','));}else setComparison(comparisonIds(sessionStorage.getItem(key)));}catch{}
    const controller=new AbortController();fetch('/api/company-shortlist',{signal:controller.signal,cache:'no-store'}).then(async response=>{if(response.ok){const data=await response.json();if(live&&Array.isArray(data.ids))setSaved(new Set(data.ids));}}).catch(()=>{}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;controller.abort();};
  },[]);
  async function save(id:string){if(locked.current)return;locked.current=true;setBusy(id);setMessage('');setLogin(false);try{
    const response=await fetch('/api/company-shortlist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,saved:!saved.has(id)})});
    const data=await response.json();if(!response.ok){if(response.status===401)setLogin(true);throw new Error(response.status===401?'Đăng nhập để giữ danh sách doanh nghiệp trên tài khoản.':data.error??'Chưa lưu được. Vui lòng thử lại.');}
    setSaved(previous=>{const next=new Set(previous);if(data.saved)next.add(id);else next.delete(id);return next;});setMessage(data.saved?'Đã lưu doanh nghiệp. Bạn có thể xem lại trong “Doanh nghiệp đã lưu”.':'Đã bỏ lưu doanh nghiệp.');if(pathname==='/account/companies/saved')router.refresh();
  }catch(error){setMessage((error as Error).message);}finally{locked.current=false;setBusy('');}}
  function compare(id:string){setMessage('');setComparison(previous=>{if(!previous.includes(id)&&previous.length>=3){setMessage('Bạn có thể so sánh tối đa 3 doanh nghiệp. Bỏ chọn một hồ sơ để thêm đơn vị khác.');return previous;}const next=previous.includes(id)?previous.filter(value=>value!==id):[...previous,id];try{sessionStorage.setItem(key,next.join(','));}catch{}return next;});}
  return <Context.Provider value={{saved,comparison,loading,busy,save,compare}}><div className={showTray&&comparison.length?'partner-selection-space':''}>{children}</div>{message&&<div className="partner-selection-message" role="status">{message}{login&&<Link href={'/login?next='+encodeURIComponent('/account/companies/saved')}>Đăng nhập →</Link>}<button type="button" onClick={()=>setMessage('')} aria-label="Đóng thông báo">×</button></div>}{showTray&&comparison.length>0&&<aside className="partner-compare-tray" aria-label="Doanh nghiệp đang so sánh"><div><strong>{comparison.length}/3 doanh nghiệp đã chọn</strong><small>Đối chiếu năng lực trước khi liên hệ</small></div><Link href={'/find-partners/compare?ids='+comparison.join(',')} className="cw-primary">So sánh{comparison.length<2?' · Chọn thêm 1':''} →</Link><button className="cw-quiet" type="button" onClick={()=>{setComparison([]);try{sessionStorage.removeItem(key);}catch{}}}>Bỏ chọn</button></aside>}</Context.Provider>;
}
export function CompanySelectionActions({id}:{id:string}){const context=useContext(Context);if(!context)return null;return <div className="partner-company-tools"><button type="button" aria-pressed={context.saved.has(id)} disabled={context.loading||Boolean(context.busy)} onClick={()=>void context.save(id)}>{context.busy===id?'Đang lưu…':context.saved.has(id)?'♥ Đã lưu':'♡ Lưu doanh nghiệp'}</button><button type="button" aria-pressed={context.comparison.includes(id)} onClick={()=>context.compare(id)}>{context.comparison.includes(id)?'✓ Đang chọn so sánh':'+ So sánh'}</button></div>;}
export function CompanyDetailTools({id}:{id:string}){return <CompanySelectionProvider><CompanySelectionActions id={id}/><Link className="partner-saved-link" href="/account/companies/saved">Xem doanh nghiệp đã lưu →</Link></CompanySelectionProvider>;}
