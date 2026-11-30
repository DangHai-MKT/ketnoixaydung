import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import dotenv from 'dotenv';
import pg from 'pg';
import {applyFreeProjects} from '../../scripts/apply-free-projects.mjs';
const env=dotenv.parse(readFileSync('.env.local'));const url=new URL(env.DATABASE_URL);
assert(['localhost','127.0.0.1'].includes(url.hostname));assert.equal(url.pathname,'/construction_marketplace_migration_test');
Object.assign(process.env,env);
await import('../../scripts/register-typescript-runtime.mjs');
const {purchaseProject}=await import('../../services/purchase.ts');
const {pool}=await import('../../db/client.ts');
const client=new pg.Client({connectionString:env.DATABASE_URL,password:env.PGPASSWORD||undefined});
await client.connect();
try {
  await assert.rejects(applyFreeProjects(client,'wrong_database'),/WRONG_DATABASE/);
  console.log('Migration:',await applyFreeProjects(client,'construction_marketplace_migration_test'));
  assert.equal(await applyFreeProjects(client,'construction_marketplace_migration_test'),'ALREADY_APPLIED');
  const token=randomUUID(),buyer=randomUUID(),seller=randomUUID(),project=randomUUID(),version=randomUUID();
  await client.query('BEGIN');
  await client.query("INSERT INTO users(id,email,display_name,email_verified) VALUES ($1,$3,'QA Free buyer',true),($2,$4,'QA Free seller',true)",[buyer,seller,'qa-free-buyer-'+token+'@example.invalid','qa-free-seller-'+token+'@example.invalid']);
  await client.query("INSERT INTO user_roles(user_id,role) VALUES ($1,'buyer'),($2,'seller') ON CONFLICT DO NOTHING",[buyer,seller]);
  await client.query("INSERT INTO seller_profiles(user_id,seller_type,legal_name,verification_status) VALUES ($1,'individual','QA Free projects','verified')",[seller]);
  await client.query("INSERT INTO projects(id,seller_id,slug,title,category,public_summary,price_points,status,current_version) VALUES ($1,$2,$3,'QA Dự án miễn phí','industrial','Dữ liệu kiểm thử',0,'draft',1)",[project,seller,'qa-free-'+token]);
  await client.query("INSERT INTO project_versions(id,project_id,version_no,title,category,public_summary,price_points,submission_status,approved_at,submitted_by) VALUES ($1,$2,1,'QA Dự án miễn phí','industrial','Dữ liệu kiểm thử',0,'published',now(),$3)",[version,project,seller]);
  await client.query("INSERT INTO project_private_data(project_version_id,private_data,data_rights_confirmed_at) VALUES ($1,'{\"contactPerson\":\"QA free private\"}',now())",[version]);
  await client.query("UPDATE projects SET status='published' WHERE id=$1",[project]);await client.query('COMMIT');
  const key=randomUUID();const [a,b]=await Promise.all([purchaseProject({buyerId:buyer,projectVersionId:version,idempotencyKey:key}),purchaseProject({buyerId:buyer,projectVersionId:version,idempotencyKey:key})]);
  assert.equal(a.purchaseId,b.purchaseId);assert.equal(a.pricePoints,0n);assert.equal(a.feePoints,0n);assert.equal(a.sellerPoints,0n);
  const again=await purchaseProject({buyerId:buyer,projectVersionId:version,idempotencyKey:randomUUID()});assert.equal(again.purchaseId,a.purchaseId);
  const {rows:[proof]}=await client.query("SELECT (SELECT count(*)::int FROM purchase_orders WHERE buyer_id=$1) orders,(SELECT count(*)::int FROM wallets WHERE user_id IN ($1,$2)) wallets,(SELECT count(*)::int FROM ledger_transactions WHERE reference_type='purchase_order' AND reference_id=$3) ledgers,(SELECT count(*)::int FROM seller_earnings WHERE purchase_id=$3) earnings",[buyer,seller,a.purchaseId]);
  assert.deepEqual(proof,{orders:1,wallets:0,ledgers:0,earnings:0});
  await assert.rejects(purchaseProject({buyerId:seller,projectVersionId:version,idempotencyKey:randomUUID()}),/chính mình/);
  await client.query("UPDATE projects SET status='paused' WHERE id=$1",[project]);
  // Existing claim is stable even after the seller stops publishing.
  assert.equal((await purchaseProject({buyerId:buyer,projectVersionId:version,idempotencyKey:key})).purchaseId,a.purchaseId);
  console.log('PASS free claim: zero-wallet buyer, concurrent retry, new key retry, no ledger/earning/fee, self-claim blocked, retained snapshot.');
}finally {await client.query('ROLLBACK').catch(()=>{});await client.end();await pool.end();}
