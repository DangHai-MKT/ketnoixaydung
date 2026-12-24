import 'server-only';
import {cache} from 'react';
import {sql} from 'drizzle-orm';
import {db} from '../db/client';
import {partnerTopics,partnerTopicMinimum,partnerTopicPath} from '../lib/site/company-topics';
import {provinceOptions} from '../lib/projects/locations';
import {partnerSchemaUnavailable} from './partner-requests';
export const companyTopicCatalog=cache(async()=>{
  const topics=partnerTopics.map(item=>({key:item.key,terms:item.terms}));
  const result=await db.execute<{key:string;province:string;total:number;updatedAt:string}>(sql`
    SELECT topic.key,c.province,count(*)::int AS total,max(c.published_at) AS "updatedAt"
    FROM partner_companies c CROSS JOIN jsonb_to_recordset(${JSON.stringify(topics)}::jsonb) AS topic(key text,terms jsonb)
    WHERE c.published_at IS NOT NULL AND EXISTS(SELECT 1 FROM jsonb_array_elements_text(topic.terms) AS term(value) WHERE concat_ws(' ',c.trade,c.profile->>'work') ILIKE '%'||term.value||'%')
    GROUP BY topic.key,c.province HAVING count(*)>=${partnerTopicMinimum}
    ORDER BY count(*) DESC,c.province,topic.key`).catch(error=>{if(partnerSchemaUnavailable(error))return {rows:[]};throw error;});
  return result.rows.flatMap(row=>{const topic=partnerTopics.find(item=>item.key===row.key);return topic&&provinceOptions.includes(row.province)?[{...row,topic,href:partnerTopicPath(topic.slug,row.province)}]:[];});
});
