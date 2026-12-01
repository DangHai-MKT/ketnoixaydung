import {readFile} from 'node:fs/promises';
import pg from 'pg';
export async function applyVerifiedMemberAdminEmail(client,expectedDatabase='ketnoixaydungvn_db') {
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='120s'; SET LOCAL search_path=public,pg_catalog");
    const {rows:[target]}=await client.query('SELECT current_database() AS name');
    if(target.name!==expectedDatabase)throw Error('WRONG_DATABASE');
    await client.query('SELECT pg_advisory_xact_lock(671280421)');
    const {rows:[state]}=await client.query(`SELECT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.users'::regclass AND tgname='notify_admins_verified_member' AND tgenabled<>'D') AS ready`);
    if(!state.ready)await client.query(await readFile(new URL('../db/migrations/0021_verified_member_admin_email.sql',import.meta.url),'utf8'));
    await client.query('COMMIT');return state.ready?'ALREADY_APPLIED':'APPLIED';
  }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
}
export async function runVerifiedMemberAdminEmailMigration() {
  if(!process.env.DATABASE_URL)throw Error('VERIFIED_MEMBER_ADMIN_EMAIL_DATABASE_REQUIRED');
  for(let attempt=0;attempt<3;attempt++) {
    const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:8000});
    try {await client.connect();console.info('[verified-member-admin-email-0021] '+await applyVerifiedMemberAdminEmail(client));return;}
    catch(error){
      const code=error?.message==='WRONG_DATABASE'?'WRONG_DATABASE':/^[A-Z0-9_]+$/.test(error?.code??'')?error.code:'UNKNOWN';
      if(attempt===2||code==='WRONG_DATABASE'){console.error('[verified-member-admin-email-0021] FAILED '+code);throw Error('VERIFIED_MEMBER_ADMIN_EMAIL_SETUP_FAILED');}
      console.info('[verified-member-admin-email-0021] RETRY '+code);await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
    }finally{await client.end().catch(()=>{});}
  }
}
