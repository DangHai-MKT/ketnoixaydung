'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import type {listProgressReviews} from '../services/project-progress';
import './project-progress.css';
type Item=Awaited<ReturnType<typeof listProgressReviews>>['items'][number];
export default function ProjectProgressReview({item}:{item:Item}){
  const router=useRouter();const [busy,setBusy]=useState(false),[reason,setReason]=useState(''),[error,setError]=useState('');
  async function decide(action:string){if(busy)return;setBusy(true);setError('');try{
    const response=await fetch(`/api/admin/project-progress/${item.id}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,reason})});const json=await response.json();if(!response.ok)throw Error(json.error??'Không xử lý được.');router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Không xử lý được.');}finally{setBusy(false);}}
  return <article className="progress-review"><header><span className="progress-eyebrow">CẬP NHẬT TIẾN ĐỘ · PHIÊN BẢN {item.versionNo}</span><h2>{item.title}</h2><a href={`/admin/projects/${item.projectId}`}>Xem hồ sơ gốc →</a></header>
    {item.stale&&<p className="progress-attention">Phiên bản gốc không còn được công bố. Hãy yêu cầu người bán gửi cập nhật dựa trên phiên bản mới.</p>}
    <div className="progress-comparison">{[['Đang hiển thị',item.before],['Người bán đề xuất',item.after]].map(([label,raw])=>{const data=raw as Item['before'];return <section key={String(label)}><h3>{String(label)}</h3><dl>{[['Giai đoạn',data.stage],['Công việc',data.work],['Mốc tiếp theo',data.nextStep],['Ngày dự kiến',data.nextDate]].map(([title,value])=><div key={title}><dt>{title}</dt><dd>{value||'Chưa có'}</dd></div>)}</dl></section>;})}</div>
    <div className="progress-photos">{item.after.photos.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Ảnh tiến độ người bán đề xuất ${i+1}`} loading="lazy" width={240} height={160}/></a>)}</div>
    <label>Phản hồi cho người bán<textarea value={reason} onChange={e=>setReason(e.target.value)} maxLength={1000} rows={2} placeholder="Bắt buộc khi yêu cầu bổ sung"/></label>
    {error&&<p className="progress-error" role="alert">{error}</p>}
    <div className="progress-actions"><button className="button market-primary" disabled={busy||item.stale} onClick={()=>decide('approve')}>Duyệt cập nhật</button><button className="button button-secondary" disabled={busy} onClick={()=>decide('reject')}>Yêu cầu bổ sung</button></div>
  </article>;
}
