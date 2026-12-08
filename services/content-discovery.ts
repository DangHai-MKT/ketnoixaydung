import 'server-only';
import {cache} from 'react';
import {and,desc,eq,ilike,isNotNull,ne,or,sql} from 'drizzle-orm';
import {db} from '../db/client';
import {partnerCompanies} from '../db/schema';
import {companySpecialties} from '../lib/site/company-specialties';
import {companyTopicKeys,discoveryProvince,companyProjectCategory,type DiscoveryLink} from '../lib/site/discovery';
import {companyPath,companySummary} from '../lib/site/company-display';
import {projectPath} from '../lib/site/public-paths';
import {projectProvinceFilterAliases} from '../lib/projects/locations';
import {listPublicProjects} from './public-projects';
import {partnerSchemaUnavailable} from './partner-requests';

// Recommendations depend only on public topics/locations, never private participant IDs.
export const discoverCompanies=cache(async(province='',trade='',excludeId='')=>{
  const keys=companyTopicKeys(trade),terms=companySpecialties.filter(([key])=>keys.includes(key)).flatMap(([, , ,terms])=>terms.split(';'));
  const area=discoveryProvince(province);
  const rows=await db.select({id:partnerCompanies.id,publicSlug:partnerCompanies.publicSlug,name:partnerCompanies.name,trade:partnerCompanies.trade,province:partnerCompanies.province})
    .from(partnerCompanies).where(and(isNotNull(partnerCompanies.publishedAt),excludeId?ne(partnerCompanies.id,excludeId):undefined,
      area?or(...projectProvinceFilterAliases(area).map(alias=>eq(partnerCompanies.province,alias))):undefined,
      terms.length?or(...terms.map(term=>ilike(partnerCompanies.trade,'%'+term+'%'))):undefined))
    .orderBy(desc(partnerCompanies.publishedAt),partnerCompanies.id).limit(4).catch(error=>{if(partnerSchemaUnavailable(error))return [];throw error;});
  return rows.map(row=>({href:companyPath(row.id,row.publicSlug),title:row.name,description:companySummary(row.trade,140),label:row.province||'DOANH NGHIỆP'}));
});
export const discoverProjects=cache(async(province='',trade='')=>{
  const query=new URLSearchParams({pageSize:'4'}),area=discoveryProvince(province),category=companyProjectCategory(trade);
  if(area)query.set('province',area);if(category)query.set('category',category);
  const result=await listPublicProjects(query);
  return result.data.map(row=>({href:projectPath(row),title:row.title,description:companySummary(row.publicSummary,140)||'Xem thông tin và tiến độ công khai.',label:row.projectStage||'DỰ ÁN CÔNG KHAI'} satisfies DiscoveryLink));
});
export async function companyDiscoveryAreas(){
  return db.select({province:partnerCompanies.province}).from(partnerCompanies).where(isNotNull(partnerCompanies.publishedAt)).groupBy(partnerCompanies.province)
    .orderBy(sql`count(*) DESC`,partnerCompanies.province).limit(12).catch(error=>{if(partnerSchemaUnavailable(error))return [];throw error;});
}
