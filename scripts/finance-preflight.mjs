// Read-only audit of the approved isolated DB. Never imports the application's
// DB client (which may load a main DATABASE_URL), applies SQL, or repairs records.
import { readFileSync, writeFileSync } from 'node:fs';
import dotenv from 'dotenv';
import pg from 'pg';
import { isolatedFinancialDatabase as expected, assertIsolatedFinancialTarget, financialFingerprint as digest, candidateTriggerFunctions } from './finance-preflight-policy.mjs';

const candidates = {};
for (const name of ['0002_ledger_concurrency_hardening.sql', '0003_ledger_reversal_transactions.sql']) {
  const source = readFileSync(new URL(`../db/migrations/${name}`, import.meta.url), 'utf8');
  const functions = candidateTriggerFunctions(source);
  if (Object.keys(functions).length !== (name.startsWith('0002') ? 2 : 3)) throw new Error('Candidate SQL shape changed; review the auditor before running.');
  candidates[name] = { sha256: digest(source), functions };
}
const config = dotenv.parse(readFileSync(new URL('../.env.test.local', import.meta.url)));
assertIsolatedFinancialTarget(config.DATABASE_URL);
const pool = new pg.Pool({ connectionString: config.DATABASE_URL, password: config.PGPASSWORD || undefined, max: 1, connectionTimeoutMillis: 5000 });
let connection;
try {
  connection = await pool.connect();
  if ((await connection.query('SELECT current_database() AS name')).rows[0].name !== expected) throw new Error('Database identity mismatch.');
  await connection.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await connection.query("SET LOCAL statement_timeout = '15s'");
  const readOnly = (await connection.query('SHOW transaction_read_only')).rows[0].transaction_read_only;
  if (readOnly !== 'on') throw new Error('Read-only transaction required.');
  const functions = (await connection.query("SELECT proname,prosrc FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND proname IN ('guard_ledger_entry_mutation','guard_ledger_transaction_mutation','assert_ledger_transaction_balanced') AND pronargs=0")).rows.map(row => ({
    name: row.proname, sha256: digest(row.prosrc), matches: Object.entries(candidates).filter(([, candidate]) => candidate.functions[row.proname] === digest(row.prosrc)).map(([name]) => name),
  }));
  const triggers = (await connection.query("SELECT c.relname AS table_name,t.tgname AS name,t.tgenabled AS enabled,t.tgdeferrable AS deferrable,t.tginitdeferred AS initially_deferred,pg_get_triggerdef(t.oid) AS definition FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('ledger_transactions','ledger_entries') AND NOT t.tgisinternal ORDER BY 1,2")).rows;
  const columns = (await connection.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND ((table_name='ledger_transactions' AND column_name IN ('reversal_of_transaction_id','reversal_reason')) OR (table_name='ledger_entries' AND column_name='reversal_of_entry_id')) ORDER BY 1,2")).rows;
  const constraints = (await connection.query("SELECT c.conname AS name,c.convalidated AS validated FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='public' AND c.conname IN ('ledger_transactions_reversal_of_fkey','ledger_transactions_reversal_fields_check','ledger_entries_reversal_of_entry_fkey') ORDER BY 1")).rows;
  const indexes = (await connection.query("SELECT indexname AS name,indexdef AS definition FROM pg_indexes WHERE schemaname='public' AND indexname IN ('ledger_transactions_one_active_reversal_per_original_uidx','ledger_entries_one_reversal_per_original_entry_uidx') ORDER BY 1")).rows;
  const counts = {};
  const queries = {
    postedTransactions: "SELECT count(*)::text n FROM ledger_transactions WHERE status='posted'",
    imbalancedPostedUnitGroups: "SELECT count(*)::text n FROM (SELECT le.transaction_id,w.unit FROM ledger_entries le JOIN wallets w ON w.id=le.wallet_id JOIN ledger_transactions lt ON lt.id=le.transaction_id WHERE lt.status='posted' GROUP BY le.transaction_id,w.unit HAVING sum(le.amount)<>0) x",
    postedWithFewerThanTwoEntries: "SELECT count(*)::text n FROM (SELECT lt.id FROM ledger_transactions lt LEFT JOIN ledger_entries le ON le.transaction_id=lt.id WHERE lt.status='posted' GROUP BY lt.id HAVING count(le.id)<2) x",
    negativeUserAvailableWallets: "SELECT count(*)::text n FROM (SELECT w.id FROM wallets w LEFT JOIN ledger_entries le ON le.wallet_id=w.id LEFT JOIN ledger_transactions lt ON lt.id=le.transaction_id WHERE NOT w.is_system AND w.bucket='available' GROUP BY w.id HAVING COALESCE(sum(le.amount) FILTER(WHERE lt.status='posted'),0)<0) x",
    legacyReversedTransactions: "SELECT count(*)::text n FROM ledger_transactions WHERE status='reversed'",
    existingReversalTypeTransactions: "SELECT count(*)::text n FROM ledger_transactions WHERE transaction_type='reversal'",
    nonNegatablePostedEntries: "SELECT count(*)::text n FROM ledger_entries le JOIN ledger_transactions lt ON lt.id=le.transaction_id WHERE lt.status='posted' AND le.amount='-9223372036854775808'::bigint",
    completedPurchasesWithoutOnePostedLedger: "SELECT count(*)::text n FROM purchase_orders p WHERE p.price_points>0 AND p.status='completed' AND (SELECT count(*) FROM ledger_transactions lt WHERE lt.reference_type='purchase_order' AND lt.reference_id=p.id AND lt.transaction_type='project_purchase' AND lt.status='posted')<>1",
    completedPurchasesWithoutOneEarning: "SELECT count(*)::text n FROM purchase_orders p WHERE p.price_points>0 AND p.status='completed' AND (SELECT count(*) FROM seller_earnings e WHERE e.purchase_id=p.id AND e.seller_id=p.seller_id AND e.gross_points=p.price_points AND e.fee_points=p.fee_points AND e.net_points=p.seller_points)<>1",
    paidOrdersWithoutOnePostedLedger: "SELECT count(*)::text n FROM payment_orders p WHERE p.status='paid' AND (SELECT count(*) FROM ledger_transactions lt WHERE lt.reference_type='payment_order' AND lt.reference_id=p.id AND lt.status='posted')<>1",
    activeSettingOverlaps: "SELECT count(*)::text n FROM (SELECT setting_key FROM system_settings WHERE setting_key IN ('topup_rate','platform_fee','seller_hold_period','manual_topup_policy','manual_bank_transfer') AND effective_from<=now() AND (effective_to IS NULL OR effective_to>now()) GROUP BY setting_key HAVING count(*)>1) x",
  };
  for (const [name, query] of Object.entries(queries)) counts[name] = (await connection.query(query)).rows[0].n;
  if (columns.length === 3) counts.invalidPostedReversalMirrors = (await connection.query(`
    SELECT count(*)::text n FROM ledger_transactions r
    LEFT JOIN ledger_transactions o ON o.id=r.reversal_of_transaction_id
    WHERE r.transaction_type='reversal' AND r.status='posted' AND (
      o.id IS NULL OR o.status<>'posted' OR o.transaction_type='reversal'
      OR (SELECT count(*) FROM ledger_entries WHERE transaction_id=r.id)<>(SELECT count(*) FROM ledger_entries WHERE transaction_id=o.id)
      OR EXISTS (SELECT 1 FROM ledger_entries oe WHERE oe.transaction_id=o.id AND NOT EXISTS (
        SELECT 1 FROM ledger_entries re WHERE re.transaction_id=r.id AND re.reversal_of_entry_id=oe.id AND re.wallet_id=oe.wallet_id AND re.amount::numeric=-oe.amount::numeric))
      OR EXISTS (SELECT 1 FROM ledger_entries re WHERE re.transaction_id=r.id AND NOT EXISTS (
        SELECT 1 FROM ledger_entries oe WHERE oe.transaction_id=o.id AND re.reversal_of_entry_id=oe.id AND re.wallet_id=oe.wallet_id AND re.amount::numeric=-oe.amount::numeric))
    )`)).rows[0].n;
  const settings = (await connection.query("SELECT setting_key,version,value FROM system_settings WHERE setting_key IN ('topup_rate','platform_fee','seller_hold_period') AND effective_from<=now() AND (effective_to IS NULL OR effective_to>now()) ORDER BY setting_key,version")).rows;
  const issues = [], warnings = [];
  const issue = (severity, code) => issues.push({ severity, code });
  for (const name of ['guard_ledger_entry_mutation', 'guard_ledger_transaction_mutation', 'assert_ledger_transaction_balanced']) {
    const installed = functions.filter(fn => fn.name === name);
    if (installed.length !== 1 || !installed[0].matches.includes('0003_ledger_reversal_transactions.sql')) issue('critical', `LEDGER_FUNCTION_REVIEW_REQUIRED:${name}`);
  }
  for (const [table, name, deferred, fragment] of [
    ['ledger_entries', 'ledger_balance_on_entry', true, 'assert_ledger_transaction_balanced()'],
    ['ledger_transactions', 'ledger_balance_on_transaction', true, 'assert_ledger_transaction_balanced()'],
    ['ledger_entries', 'ledger_entry_immutability', false, 'guard_ledger_entry_mutation()'],
    ['ledger_transactions', 'ledger_transaction_immutability', false, 'guard_ledger_transaction_mutation()'],
  ]) {
    const t = triggers.find(row => row.table_name === table && row.name === name);
    if (!t || !['O', 'A'].includes(t.enabled) || !t.definition.includes(fragment)
      || deferred && (!t.deferrable || !t.initially_deferred)
      || !deferred && (!/BEFORE/.test(t.definition) || !/INSERT/.test(t.definition))) issue('critical', `LEDGER_TRIGGER_REVIEW_REQUIRED:${name}`);
  }
  if (columns.length !== 3) issue('critical', 'REVERSAL_SCHEMA_INCOMPLETE');
  if (constraints.length !== 3 || constraints.some(row => !row.validated)) issue('critical', 'REVERSAL_CONSTRAINT_REVIEW_REQUIRED');
  if (indexes.length !== 2 || indexes.some(row => !/CREATE UNIQUE INDEX/.test(row.definition))) issue('critical', 'REVERSAL_UNIQUE_INDEX_REVIEW_REQUIRED');
  for (const [name, count] of Object.entries(counts)) {
    if (name === 'postedTransactions' || BigInt(count) === 0n) continue;
    // Valid reversals are expected after P1; inspect their mirrors instead of
    // treating the presence of any reversal as a pre-migration blocker.
    if (name === 'existingReversalTypeTransactions' && columns.length === 3) continue;
    if (name === 'nonNegatablePostedEntries') warnings.push({ severity: 'high', code: name, note: 'BIGINT_MIN cannot be negated; the reversal guard must reject these originals. Synthetic boundary fixtures may intentionally exercise this limit.' });
    else issue('critical', name);
  }
  const rate = settings.filter(s => s.setting_key === 'topup_rate'), fee = settings.filter(s => s.setting_key === 'platform_fee'), hold = settings.filter(s => s.setting_key === 'seller_hold_period');
  if (rate.length !== 1 || rate[0].value.amountVnd !== 100000 || rate[0].value.points !== 1000) issue('critical', 'TOPUP_RATE_REVIEW_REQUIRED');
  if (fee.length !== 1 || !Number.isSafeInteger(fee[0].value.feeBps) || fee[0].value.feeBps < 0 || fee[0].value.feeBps > 9999) issue('critical', 'FEE_POLICY_REVIEW_REQUIRED');
  if (hold.length !== 1 || !Number.isSafeInteger(hold[0].value.days) || hold[0].value.days < 0 || hold[0].value.days > 365) issue('critical', 'HOLD_POLICY_REVIEW_REQUIRED');
  await connection.query('ROLLBACK');
  const report = { generatedAt: new Date().toISOString(), database: expected, readOnly: true, performedFinancialWrites: false,
    scope: 'Read-only catalog and aggregate checks; not a certification of concurrency safety or production readiness.',
    candidates, functions, triggers: triggers.map(({ definition, ...row }) => row), reversalColumns: columns, reversalConstraints: constraints,
    reversalIndexes: indexes.map(row => ({ name: row.name, unique: /CREATE UNIQUE INDEX/.test(row.definition) })), counts,
    settings: settings.map(row => ({ key: row.setting_key, version: row.version })), issues, warnings,
    requiresOwnerApproval: true };
  if (process.argv.includes('--save')) writeFileSync(new URL('../docs/FINANCIAL-READINESS.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (process.argv.includes('--strict') && issues.length) process.exitCode = 2;
} catch (error) {
  if (connection) await connection.query('ROLLBACK').catch(() => {});
  // No exception message/stack/connection details, queries or parameters.
  console.error('Read-only financial preflight failed; no changes applied.');
  process.exitCode = 1;
} finally { connection?.release(); await pool.end(); }
