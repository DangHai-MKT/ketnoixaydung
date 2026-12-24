import {companyPath} from '../lib/site/company-display';
import Icon from './MarketplaceIcon';
import { participantRoles, participantStatuses, type ProjectParticipant } from '../lib/projects/participants';
import ProjectContactActions from './ProjectContactActions';

export default function ProjectParticipantCards({ participants, showContactActions = false }: {
  participants: ProjectParticipant[]; showContactActions?: boolean;
}) {
  if (!participants.length) return null;
  return <section className="project-participants pp-view" data-nosnippet>
    <h3>Các đơn vị tham gia dự án</h3><p className="pp-hint">Vai trò và hạng mục do người đăng khai báo. Hồ sơ trong danh bạ giúp bạn tìm hiểu thêm về doanh nghiệp.</p>
    <div className="project-participant-grid">
      {participants.map((row, index) => <article className="project-participant-card" key={index}>
        <header><span>{participantRoles[row.role]}</span><h4>{row.name}</h4><small className="pp-declaration">Do người đăng khai báo · Chưa xác minh sự tham gia</small></header>
        {row.publicListing&&<p className="pp-hint">Tên và vai trò được công khai khi dự án được duyệt, có liên kết với danh bạ doanh nghiệp.</p>}
        <dl>
          {row.scope && <div><dt>Hạng mục</dt><dd>{row.scope}</dd></div>}
          {row.stage && <div><dt>Giai đoạn</dt><dd>{row.stage}</dd></div>}
          <div><dt>Tình trạng theo nguồn</dt><dd>{participantStatuses[row.status]}</dd></div>
          {row.source && <div><dt>Nguồn đối chiếu</dt><dd>{row.source}</dd></div>}
          {row.checkedOn && <div><dt>Ngày đối chiếu</dt><dd><time dateTime={row.checkedOn}>{row.checkedOn.split('-').reverse().join('/')}</time></dd></div>}
          {row.contact && <div><dt>Người liên hệ</dt><dd>{row.contact}</dd></div>}
          {row.address && <div><dt>Địa chỉ đơn vị</dt><dd>{row.address}</dd></div>}
          {row.phone && <div><dt>Điện thoại liên hệ</dt><dd>{row.phone}</dd></div>}
          {row.email && <div><dt>Email liên hệ</dt><dd>{row.email}</dd></div>}
        </dl>
        {row.companyId&&<a className="pp-company-link" href={companyPath(row.companyId)}><Icon name="industrial" size={18}/><span>Xem hồ sơ doanh nghiệp</span><span aria-hidden="true">→</span></a>}
        {showContactActions && <ProjectContactActions phone={row.phone} email={row.email} />}
      </article>)}
    </div>
  </section>;
}
