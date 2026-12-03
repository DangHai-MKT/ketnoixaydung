import type {PublicProgress} from '../lib/projects/progress';
import './project-progress.css';
const date=(value:string)=>new Date(value).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
export default function PublicProjectProgress({progress}:{progress:PublicProgress}){
  return <section className="pd-surface progress-public" aria-labelledby="project-progress-title"><div className="pd-section-head"><h2 id="project-progress-title">Tiến độ dự án</h2><span>{progress.stage||'Chưa xác định'}</span></div>
    <p>Cập nhật gần nhất: <time dateTime={progress.checkedAt}>{date(progress.checkedAt)}</time></p>
    {progress.freshness==='stale'&&<p className="progress-attention">Tiến độ chưa được cập nhật gần đây. Hãy đối chiếu tình hình thực tế trước khi quyết định tham gia.</p>}
    <p className="progress-help">Tiến độ do người đăng cung cấp. Các thay đổi dưới đây đã được duyệt để hiển thị, không phải cam kết về thời gian hoàn thành.</p>
    {progress.items.length>0&&<ol className="progress-timeline">{progress.items.map(item=><li key={item.id}><h3>{item.stage}</h3><time dateTime={item.approvedAt!}>Công bố {date(item.approvedAt!)}</time><p>{item.work}</p>
      {item.nextStep&&<p><strong>Mốc tiếp theo:</strong> {item.nextStep}{item.nextDate?' · Dự kiến '+date(item.nextDate+'T00:00:00+07:00'):''}</p>}
      <div className="progress-photos">{item.photos.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Tiến độ ${item.stage}, ảnh ${i+1}`} loading="lazy" width={240} height={160}/></a>)}</div>
    </li>)}</ol>}
  </section>;
}
