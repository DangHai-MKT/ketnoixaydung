import {readFile} from 'node:fs/promises';
import pg from 'pg';
export async function applyCompanyDiscovery(client,expectedDatabase='ketnoixaydungvn_db'){
  await client.query('BEGIN');
  try{
    await client.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='120s'; SET LOCAL search_path=public,pg_catalog");
    const {rows:[target]}=await client.query('SELECT current_database() AS name');
    if(target.name!==expectedDatabase)throw Error('WRONG_DATABASE');
    await client.query('SELECT pg_advisory_xact_lock(671280427)');
    const {rows:[state]}=await client.query("SELECT to_regclass('public.company_shortlist') IS NOT NULL AND to_regclass('public.company_shortlist_recent_idx') IS NOT NULL AS ready");
    if(!state.ready)await client.query(await readFile(new URL('../db/migrations/0025_company_discovery.sql',import.meta.url),'utf8'));
    await client.query('COMMIT');return state.ready?'ALREADY_APPLIED':'APPLIED';
  }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
}
export async function runCompanyDiscoveryMigration(){
  if(!process.env.DATABASE_URL)throw Error('COMPANY_DISCOVERY_DATABASE_REQUIRED');
  for(let attempt=0;attempt<3;attempt++){
    const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:8000});
    try{await client.connect();console.info('[company-discovery-0025] '+await applyCompanyDiscovery(client));return;}
    catch(error){if(attempt===2||error.message==='WRONG_DATABASE')throw Error('COMPANY_DISCOVERY_SETUP_FAILED');await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));}
    finally{await client.end().catch(()=>{});}
  }
}
