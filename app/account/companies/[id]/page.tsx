import Link from 'next/link';
import {requirePageActor} from '../../../../lib/auth/server';
import {companyEditor} from '../../../../services/company-profile';
import {companyPath} from '../../../../lib/site/company-display';
import {CompanyProfileEditor} from '../../../../components/CompanyWorkspaceForms';
import {WorkspacePage,workspaceMetadata} from '../../../../components/CompanyWorkspace';
import {profileInput} from '../../../../lib/site/company-workspace';
import CompanyHiringLink from '../../../../components/CompanyHiringLink';
export const metadata=workspaceMetadata;
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;const actor=await requirePageActor('/account/companies/'+id);const row=await companyEditor(actor,id);return <WorkspacePage eyebrow="HỒ SƠ NĂNG LỰC" title={row.company.name} intro="Thông tin rõ ràng, ảnh thực tế và kinh nghiệm giúp khách hàng lựa chọn bạn."><div className="company-status-success"><strong>Bạn đang quản lý doanh nghiệp này.</strong> Cập nhật hồ sơ bên dưới hoặc đăng tuyển ngay.</div><div className="cw-actions"><CompanyHiringLink companyId={id}/><Link className="cw-secondary" href={companyPath(id,row.company.publicSlug)}>Xem hồ sơ công khai ↗</Link></div>{row.latest&&<div className="cw-note" id="company-update-status"><strong>{row.latest.status==='pending'?'Bản cập nhật đang chờ kiểm tra':row.latest.status==='approved'?'Bản cập nhật gần nhất đã được duyệt':'Bản cập nhật cần bổ sung'}</strong>{row.latest.reason&&<p>{row.latest.reason}</p>}</div>}<section className="cw-card"><p>Tên pháp lý và mã số thuế được giữ theo hồ sơ đã xác minh. Nếu cần sửa, vui lòng <Link href="/contact">liên hệ hỗ trợ</Link>.</p><CompanyProfileEditor companyId={id} version={row.version} initial={row.latest&&row.latest.status!=='approved'?profileInput(row.latest.data):row.data} assets={row.assets} pending={row.latest?.status==='pending'}/></section></WorkspacePage>;}
