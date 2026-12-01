import {readFile} from 'node:fs/promises';
import pg from 'pg';
export async function applySellerApprovalEmail(client,expectedDatabase='ketnoixaydungvn_db') {
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='120s'; SET LOCAL search_path=public,pg_catalog");
    const {rows:[target]}=await client.query('SELECT current_database() AS name');
    if(target.name!==expectedDatabase)throw Error('WRONG_DATABASE');
    await client.query('SELECT pg_advisory_xact_lock(671280420)');
    const {rows:[state]}=await client.query(`SELECT to_regclass('public.notification_email_deliveries') IS NOT NULL AND to_regclass('public.notification_email_preferences') IS NOT NULL AS ready`);
    if(!state.ready)await client.query(await readFile(new URL('../db/migrations/0020_seller_approval_email.sql',import.meta.url),'utf8'));
    await client.query('COMMIT');return state.ready?'ALREADY_APPLIED':'APPLIED';
  }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
}
export async function runSellerApprovalEmailMigration() {
  if(!process.env.DATABASE_URL)throw Error('SELLER_APPROVAL_EMAIL_DATABASE_REQUIRED');
  for(let attempt=0;attempt<3;attempt++) {
    const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:8000});
    try {await client.connect();console.info('[seller-approval-email-0020] '+await applySellerApprovalEmail(client));return;}
    catch(error){
      const code=error?.message==='WRONG_DATABASE'?'WRONG_DATABASE':/^[A-Z0-9_]+$/.test(error?.code??'')?error.code:'UNKNOWN';
      if(attempt===2||code==='WRONG_DATABASE'){console.error('[seller-approval-email-0020] FAILED '+code);throw Error('SELLER_APPROVAL_EMAIL_SETUP_FAILED');}
      console.info('[seller-approval-email-0020] RETRY '+code);await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
    }finally{await client.end().catch(()=>{});}
  }
}
