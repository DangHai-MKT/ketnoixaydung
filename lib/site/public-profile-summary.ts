import {companySummary} from './company-display';
import {maskPublicContact} from '../projects/privacy';
import {provinceLabel} from '../projects/locations';
import {categoryLabels} from '../projects/workflow';
import type {PublicProject} from '../projects/contracts';

const clean=(value:string|undefined,max=200)=>companySummary((value??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim(),max);
export function companyProfileSummary(company:{name:string;trade:string;province:string;market?:string}) {
  const specialties=company.trade.split(';').map(s=>clean(s,90)).filter(Boolean).slice(0,3);
  return [clean(company.name,180)+(company.province?' tại '+clean(company.province,80):'')+'.',
    specialties.length?'Lĩnh vực hoạt động: '+specialties.join('; ')+'.':'',
    company.market?'Khu vực nhận việc: '+clean(company.market,160)+'.':'',
  ].filter(Boolean).join(' ');
}
// Receive only the public contract; never derive snippets from protected project data.
export function projectProfileSummary(project:PublicProject) {
  const location=[project.districtName,project.provinceCode?provinceLabel(project.provinceCode):''].filter(Boolean).join(', ');
  return maskPublicContact([clean(project.title,200)+'.',
    location?'Khu vực công khai: '+clean(location,150)+'.':'',
    'Lĩnh vực: '+(categoryLabels[project.category]??project.category)+'.',
    project.projectStage?'Giai đoạn: '+clean(project.projectStage,80)+'.':'',
  ].filter(Boolean).join(' '));
}
