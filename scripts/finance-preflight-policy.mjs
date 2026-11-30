import { createHash } from 'node:crypto';

export const isolatedFinancialDatabase = 'construction_marketplace_migration_test';
export function assertIsolatedFinancialTarget(connectionString) {
  let target;
  try { target = new URL(connectionString ?? ''); } catch { throw new Error('Invalid isolated test configuration.'); }
  const allowedSslModes = ['disable', 'prefer', 'require', 'verify-ca', 'verify-full', 'no-verify'];
  if (!['postgres:', 'postgresql:'].includes(target.protocol)
    || !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
    || decodeURIComponent(target.pathname.slice(1)) !== isolatedFinancialDatabase
    || [...target.searchParams.keys()].some(key => key !== 'sslmode')
    || target.searchParams.getAll('sslmode').length > 1
    || target.searchParams.has('sslmode') && !allowedSslModes.includes(target.searchParams.get('sslmode'))) {
    throw new Error('Refusing a database outside the approved local isolated target.');
  }
}
export function financialFingerprint(value) {
  return createHash('sha256').update(value.replace(/\r\n/g, '\n').trim()).digest('hex');
}
export function candidateTriggerFunctions(source) {
  const functions = {};
  const pattern = /CREATE OR REPLACE FUNCTION\s+(\w+)\(\)\s+RETURNS\s+trigger\s+AS\s+\$\$([\s\S]*?)\$\$\s+LANGUAGE\s+plpgsql/gi;
  for (const match of source.matchAll(pattern)) functions[match[1]] = financialFingerprint(match[2]);
  return functions;
}
