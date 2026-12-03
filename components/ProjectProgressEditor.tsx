'use client';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {progressStages} from '../lib/projects/progress';
import type {getProgressEditor} from '../services/project-progress';
import './project-progress.css';
type Data=Awaited<ReturnType<typeof getProgressEditor>>;
const date=(s:string)=>new Date(s).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
export default function ProjectProgressEditor({id,data}:{id:string;data:Data}){
  const router=useRouter(),dialog=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [requestId,setRequestId]=useState('');
  useEffect(()=>{setRequestId(crypto.randomUUID());},[]);
  async function send(confirm:boolean,form?:HTMLFormElement){
    if(busy)return;setBusy(true);setError('');setMessage('');
    try{
      const input:Record<string,unknown>={requestId,versionId:data.versionId,basedOnId:data.basedOnId,confirm};
      let body:BodyInit,headers:Record<string,string>={};
      if(confirm){body=JSON.stringify(input);headers={'Content-Type':'application/json'};}
      else{
        const source=new FormData(form!);for(const key of ['stage','work','nextStep','nextDate'])input[key]=String(source.get(key)??'');
        const upload=new FormData();upload.set('data',JSON.stringify(input));
        for(const photo of source.getAll('photos'))if(photo instanceof File&&photo.size)upload.append('photos',photo);
        if(source.get('photoRights'))upload.set('photoRights','1');body=upload;
      }
      const result=await fetch(`/api/seller/projects/${id}/progress`,{method:'POST',headers,body});const json=await result.json();
      if(!result.ok)throw Error(json.error??'Không lưu được cập nhật.');
      dialog.current?.close();setMessage(confirm?'Đã xác nhận tiến độ vẫn như cũ.':'Đã gửi tiến độ. Nội dung hiện tại tiếp tục hiển thị trong khi chờ admin duyệt.');
      setRequestId(crypto.randomUUID());router.refresh();
    }catch(e){setError(e instanceof Error?e.message:'Không gửi được thông tin.');}finally{setBusy(false);}
  }
  return <div className="progress-workspace">
    <section className="progress-hero"><span className="progress-eyebrow">TIẾN ĐỘ THỰC TẾ</span><h2>{data.title}</h2>
      <div className="progress-current"><strong>{data.stage||'Chưa xác định giai đoạn'}</strong><span>Cập nhật gần nhất · {date(data.checkedAt)}</span></div>
      {data.freshness!=='current'&&<p className="progress-attention">{data.freshness==='stale'?'Tiến độ đã lâu chưa được xác nhận. Khách đang thấy nhãn cần cập nhật.':'Đã đến lúc xác nhận lại tiến độ cho khách hàng.'}</p>}
      {data.work&&<p>{data.work}</p>}
      {data.nextStep&&<p><strong>Mốc tiếp theo:</strong> {data.nextStep}{data.nextDate?' · '+date(data.nextDate+'T00:00:00+07:00'):''}</p>}
      <div className="progress-actions"><button className="button market-primary" disabled={busy||Boolean(data.pending)} onClick={()=>{setError('');dialog.current?.showModal();}}>＋ Cập nhật tiến độ</button>
        <button className="button button-secondary" disabled={busy||Boolean(data.pending)||!data.stage} onClick={()=>send(true)}>✓ Vẫn ở giai đoạn này</button></div>
      <p className="progress-help">Xác nhận giữ nguyên được ghi nhận ngay. Nội dung hoặc ảnh mới cần admin duyệt trước khi khách nhìn thấy.</p>
      {data.pending&&<p className="progress-attention">Có cập nhật đang chờ duyệt. Bạn có thể theo dõi bên dưới.</p>}
    </section>
    {message&&<p className="progress-success" role="status">{message}</p>}{error&&!dialog.current?.open&&<p role="alert" className="progress-error">{error}</p>}
    <section className="progress-history"><h2>Lịch sử cập nhật</h2>{!data.history.length&&<p>Chưa có cập nhật tiến độ riêng. Giai đoạn hiện tại lấy từ phiên bản tin đã duyệt.</p>}
      <ol>{data.history.map(item=><li key={item.id}><span className={'progress-tag progress-tag-'+item.status}>{item.status==='pending'?'Chờ duyệt':item.status==='approved'?'Đã duyệt':'Cần bổ sung'}</span>
        <h3>{item.stage}</h3><time dateTime={item.submittedAt}>{date(item.submittedAt)}</time><p>{item.work}</p>
        {item.nextStep&&<p>Mốc tiếp theo: {item.nextStep}{item.nextDate?' · '+date(item.nextDate+'T00:00:00+07:00'):''}</p>}
        {item.reason&&<p className="progress-attention">Phản hồi: {item.reason}</p>}
        <div className="progress-photos">{item.photos.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Ảnh tiến độ ${item.stage} ${i+1}`} loading="lazy" width={240} height={160}/></a>)}</div>
      </li>)}</ol>
    </section>
    <dialog ref={dialog} className="progress-dialog" aria-labelledby="progress-dialog-title" onCancel={e=>{if(busy)e.preventDefault();}}>
      <form onSubmit={event=>{event.preventDefault();void send(false,event.currentTarget);}}>
        <div className="progress-dialog-heading"><div><span className="progress-eyebrow">CHIA SẺ TÌNH HÌNH MỚI</span><h2 id="progress-dialog-title">Cập nhật tiến độ</h2></div><button type="button" aria-label="Đóng cập nhật tiến độ" disabled={busy} onClick={()=>dialog.current?.close()}>✕</button></div>
        <p>Chỉ cần cho biết công trình đang ở đâu trong quá trình thực hiện.</p>
        <label>Giai đoạn hiện tại *<select name="stage" defaultValue={progressStages.includes(data.stage as typeof progressStages[number])?data.stage:''} required><option value="">Chọn giai đoạn</option>{progressStages.map(stage=><option key={stage}>{stage}</option>)}</select></label>
        <label>Công việc đang thực hiện *<textarea name="work" rows={3} required maxLength={1200} placeholder="Ví dụ: Đang thi công phần móng, dự kiến xong trong tháng này." defaultValue={data.work}/></label>
        <div className="progress-form-grid"><label>Mốc tiếp theo<input name="nextStep" maxLength={240} placeholder="Ví dụ: Thi công kết cấu" defaultValue={data.nextStep}/></label><label>Ngày dự kiến<input name="nextDate" type="date" defaultValue={data.nextDate}/></label></div>
        <label>Ảnh tiến độ (không bắt buộc)<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple/></label><small>Tối đa 3 ảnh JPG, PNG, WebP. Mỗi ảnh tối đa 5 MB, tổng tối đa 10 MB.</small>
        <label className="progress-checkbox"><input type="checkbox" name="photoRights"/>Nếu thêm ảnh, tôi có quyền chia sẻ ảnh công khai và đã kiểm tra không có tài liệu hoặc liên hệ riêng tư trong ảnh.</label>
        <p className="progress-help">Không ghi số điện thoại hoặc email ở nội dung công khai. Thông tin này không thay đổi tài liệu và quyền xem của người đã mua.</p>
        {error&&<p className="progress-error" role="alert">{error}</p>}
        <div className="progress-actions"><button className="button market-primary" disabled={busy||!requestId}>{busy?'Đang gửi…':'Gửi admin duyệt'}</button><button type="button" className="button button-secondary" disabled={busy} onClick={()=>dialog.current?.close()}>Để sau</button></div>
      </form>
    </dialog>
  </div>;
}
