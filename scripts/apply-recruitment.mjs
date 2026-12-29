import {readFile} from 'node:fs/promises';
import pg from 'pg';
export async function applyRecruitment(client,expectedDatabase='ketnoixaydungvn_db'){
 await client.query('BEGIN');
 try{
  await client.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='120s'; SET LOCAL search_path=public,pg_catalog");
  if((await client.query('SELECT current_database() name')).rows[0].name!==expectedDatabase)throw Error('WRONG_DATABASE');
  await client.query('SELECT pg_advisory_xact_lock(671280428)');
  const ready=(await client.query("SELECT to_regclass('public.recruitment_jobs_company_idx') IS NOT NULL ready")).rows[0].ready;
  if(!ready)await client.query(await readFile(new URL('../db/migrations/0026_recruitment.sql',import.meta.url),'utf8'));
  const tradesReady=(await client.query("SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.recruitment_jobs'::regclass AND conname='recruitment_jobs_trade_check' AND pg_get_constraintdef(oid) LIKE '%factory_management%') ready")).rows[0].ready;
  if(!tradesReady)await client.query(await readFile(new URL('../db/migrations/0027_factory_job_trades.sql',import.meta.url),'utf8'));
  const officeReady=(await client.query("SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.recruitment_jobs'::regclass AND conname='recruitment_jobs_trade_check' AND pg_get_constraintdef(oid) LIKE '%office_admin%') ready")).rows[0].ready;
  if(!officeReady)await client.query(await readFile(new URL('../db/migrations/0028_office_job_trades.sql',import.meta.url),'utf8'));
  await client.query('COMMIT');return ready&&tradesReady&&officeReady?'ALREADY_APPLIED':'APPLIED';
 }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
}
export async function runRecruitmentMigration(){
 if(!process.env.DATABASE_URL)throw Error('RECRUITMENT_DATABASE_REQUIRED');
 for(let attempt=0;attempt<3;attempt++){
  const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:8000});
  try{await client.connect();console.info('[recruitment-0026] '+await applyRecruitment(client));return;}
  catch(error){if(attempt===2||error.message==='WRONG_DATABASE')throw Error('RECRUITMENT_SETUP_FAILED');await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));}
  finally{await client.end().catch(()=>{});}
 }
}
