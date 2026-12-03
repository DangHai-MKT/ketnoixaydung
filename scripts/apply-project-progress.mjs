import {readFile} from 'node:fs/promises';
import pg from 'pg';
export async function applyProjectProgress(client,expectedDatabase='ketnoixaydungvn_db'){
  await client.query('BEGIN');
  try{
    await client.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='120s'; SET LOCAL search_path=public,pg_catalog");
    const {rows:[target]}=await client.query('SELECT current_database() AS name');
    if(target.name!==expectedDatabase)throw Error('WRONG_DATABASE');
    await client.query('SELECT pg_advisory_xact_lock(671280423)');
    const {rows:[state]}=await client.query("SELECT to_regclass('public.project_progress') IS NOT NULL AND to_regclass('public.project_progress_reminders') IS NOT NULL AND to_regclass('public.project_progress_confirmation_idx') IS NOT NULL AS ready");
    if(!state.ready)await client.query(await readFile(new URL('../db/migrations/0023_project_progress.sql',import.meta.url),'utf8'));
    await client.query('COMMIT');return state.ready?'ALREADY_APPLIED':'APPLIED';
  }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
}
export async function runProjectProgressMigration(){
  if(!process.env.DATABASE_URL)throw Error('PROJECT_PROGRESS_DATABASE_REQUIRED');
  for(let attempt=0;attempt<3;attempt++){
    const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:8000});
    try{await client.connect();console.info('[project-progress-0023] '+await applyProjectProgress(client));return;}
    catch(error){if(attempt===2||error.message==='WRONG_DATABASE'){console.error('[project-progress-0023] SETUP_FAILED');throw Error('PROJECT_PROGRESS_SETUP_FAILED');}await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));}
    finally{await client.end().catch(()=>{});}
  }
}
