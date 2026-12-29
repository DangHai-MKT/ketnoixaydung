import type {MetadataRoute} from 'next';
import {editorialPages} from '../lib/site/editorial';
import {publicOrigin} from '../lib/site/seo';
import {listProjectSitemapEntries} from '../services/public-projects';
import {cmsEnabled,listCmsSitemapEntries} from '../services/cms';
import {cmsPublicPath} from '../lib/cms/content';
import {listCompanySitemapEntries} from '../services/public-companies';
import {projectPath} from '../lib/site/public-paths';
import {companyPath} from '../lib/site/company-display';
import {companyTopicCatalog} from '../services/company-topics';
import {jobSitemap} from '../services/recruitment';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = publicOrigin();
  if (!origin) return [];
  const paths = ['/', '/projects', '/find-partners', '/tuyen-dung', '/kham-pha', ...Object.keys(editorialPages)];
  if (cmsEnabled()) paths.push('/news');
  const topics=await companyTopicCatalog();
  if(topics.length)paths.push('/doi-tac',...topics.map(row=>row.href));
  const content = await listCmsSitemapEntries(50000 - paths.length);
  const projects = await listProjectSitemapEntries(50000 - paths.length - content.length);
  const companies = await listCompanySitemapEntries(50000-paths.length-content.length-projects.length);
  const jobs=await jobSitemap(50000-paths.length-content.length-projects.length-companies.length);
  return [
    ...paths.map(path => ({url: origin + path})),
    ...content.map(row=>({url:origin+cmsPublicPath(row.kind,row.slug),lastModified:row.publishedAt})),
    ...projects.map(project => ({
      url: origin + projectPath(project),
      lastModified: project.approvedAt ?? undefined,
    })),
    ...companies.map(company=>({url:origin+companyPath(company.id,company.publicSlug),lastModified:company.publishedAt??undefined})),
    ...jobs.map(job=>({url:origin+'/tuyen-dung/'+job.slug,lastModified:job.updatedAt})),
  ];
}
