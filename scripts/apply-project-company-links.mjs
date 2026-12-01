import {readFile} from 'node:fs/promises';
import pg from 'pg';
export async function applyProjectCompanyLinks(client,expectedDatabase='ketnoixaydungvn_db') {
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='120s'; SET LOCAL search_path=public,pg_catalog");
    const {rows:[target]}=await client.query('SELECT current_database() AS name');
    if(target.name!==expectedDatabase)throw Error('WRONG_DATABASE');
    await client.query('SELECT pg_advisory_xact_lock(671280422)');
    const {rows:[state]}=await client.query(`SELECT to_regclass('public.project_private_data_company_links_idx') IS NOT NULL AS ready`);
    if(!state.ready)await client.query(await readFile(new URL('../db/migrations/0022_project_company_links.sql',import.meta.url),'utf8'));
    await client.query('COMMIT');return state.ready?'ALREADY_APPLIED':'APPLIED';
  }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
}
export async function runProjectCompanyLinksMigration() {
  if(!process.env.DATABASE_URL)throw Error('PROJECT_COMPANY_LINKS_DATABASE_REQUIRED');
  for(let attempt=0;attempt<3;attempt++) {
    const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:8000});
    try {await client.connect();console.info('[project-company-links-0022] '+await applyProjectCompanyLinks(client));return;}
    catch(error){
      const code=error?.message==='WRONG_DATABASE'?'WRONG_DATABASE':/^[A-Z0-9_]+$/.test(error?.code??'')?error.code:'UNKNOWN';
      if(attempt===2||code==='WRONG_DATABASE'){console.error('[project-company-links-0022] FAILED '+code);throw Error('PROJECT_COMPANY_LINKS_SETUP_FAILED');}
      console.info('[project-company-links-0022] RETRY '+code);await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
    }finally{await client.end().catch(()=>{});}
  }
}
