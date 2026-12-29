import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function load(relative) {
  const source = await readFile(new URL(relative, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}
const { requireActive, requireRoles, requireOwner, requireRoleGrant, roles, adminRoles } = await load('../../lib/auth/permissions.ts');
const { safeReturnTo, validateCredentials, initialRegistrationIntent, registrationDestination,registrationVerificationPath,isCompanyClaimDestination,emailVerificationPath,pageReturnTo,projectReturnTo,requiresVerifiedBusinessEmail } = await load('../../lib/auth/validation.ts');
const actor = (grants = ['buyer'], status = 'active') => ({ id: 'a', displayName: 'Test', email: 'a@example.invalid', roles: grants, status });
const rejects = (fn, status) => assert.throws(fn, (error) => error.status === status);

test('anonymous requests require authentication', () => {
  rejects(() => requireActive(null), 401);
  rejects(() => requireRoles(null, ['buyer']), 401);
  rejects(() => requireOwner(null, 'a'), 401);
});
test('every role is blocked when suspended or closed', () => {
  for (const role of roles) for (const status of ['suspended', 'closed']) {
    rejects(() => requireActive(actor([role], status)), 403);
    rejects(() => requireRoles(actor([role], status), [role]), 403);
    rejects(() => requireOwner(actor([role], status), 'a'), 403);
  }
});
test('role matrix grants only explicitly allowed roles', () => {
  for (const role of roles) for (const allowed of roles) {
    if (role === allowed) assert.equal(requireRoles(actor([role]), [allowed]).id, 'a');
    else rejects(() => requireRoles(actor([role]), [allowed]), 403);
  }
  rejects(() => requireRoles(actor(), adminRoles), 403);
  for (const role of adminRoles) assert.equal(requireRoles(actor(['buyer', role]), adminRoles).id, 'a');
});
test('resource ownership never grants an implicit admin bypass', () => {
  assert.equal(requireOwner(actor(), 'a').id, 'a');
  rejects(() => requireOwner(actor(), 'b'), 403);
  rejects(() => requireOwner(actor(['super_admin']), 'b'), 403);
});
test('role assignment requires super admin, another target, and a valid role', () => {
  for (const role of roles.filter((role) => role !== 'super_admin')) rejects(() => requireRoleGrant(actor([role]), 'b', 'seller'), 403);
  rejects(() => requireRoleGrant(actor(['super_admin']), 'a', 'seller'), 403);
  rejects(() => requireRoleGrant(actor(['super_admin']), 'b', 'admin'), 400);
  for (const role of roles) assert.equal(requireRoleGrant(actor(['buyer', 'super_admin']), 'b', role), role);
});
test('return URLs stay internal and avoid auth loops', () => {
  assert.equal(safeReturnTo('/seller?tab=listings'), '/seller?tab=listings');
  for (const value of [null, '', 'https://evil.invalid', '//evil.invalid', '/\\evil.invalid', '/%2f/evil.invalid', '/%5cevil.invalid', '/%0aevil', '/login', '/register?next=/login', '/l%6fgin', '/a/..//evil.invalid', '/a/%2e%2e//evil.invalid', '/%zz']) {
    assert.equal(safeReturnTo(value), '/account', String(value));
  }
});
test('credentials validate bounds, names, and email', () => {
  assert.equal(validateCredentials('a@example.invalid', '12345678', 'Tên hợp lệ'), null);
  for (const [email, password, name] of [['bad', '12345678', 'A'], ['a@example.invalid', 'short', 'A'], ['a@example.invalid', 'x'.repeat(129), 'A'], ['a@example.invalid', '12345678', ' '], ['a@example.invalid', '12345678', 'x'.repeat(201)]]) assert.ok(validateCredentials(email, password, name));
});


test('Registration intent selects onboarding without assigning privileged roles',()=>{
  assert.equal(initialRegistrationIntent(null),'buyer');
  assert.equal(initialRegistrationIntent('/projects?category=industrial'),'buyer');
  for(const next of ['/become-seller','/seller','/seller/register','/seller/application'])assert.equal(initialRegistrationIntent(next),'seller');
  assert.equal(initialRegistrationIntent('/sellerish'),'buyer');
  assert.equal(registrationDestination('seller','/projects'),'/become-seller');
  assert.equal(registrationDestination('buyer',null),'/workspace');
  assert.equal(registrationDestination('buyer','/projects/abc?view=public'),'/projects/abc?view=public');
  assert.equal(registrationDestination('buyer','/become-seller'),'/workspace');
  for(const next of ['https://evil.invalid','//evil.invalid','/%5cevil.invalid','/login','/register'])assert.equal(registrationDestination('buyer',next),'/workspace');
});

test('Company claim survives registration and email verification without seller onboarding',()=>{
  const next='/account/company-claims/new?company=1234';
  assert.equal(initialRegistrationIntent(next),'buyer');
  assert.equal(isCompanyClaimDestination(next),true);
  assert.equal(isCompanyClaimDestination('/account/company-inquiries/new'),false);
  const verification=new URL(registrationVerificationPath('buyer',next),'https://example.invalid');
  assert.equal(verification.pathname,'/verify-email');
  assert.equal(verification.searchParams.get('next'),next);
  assert.equal(verification.searchParams.has('seller'),false);
});
test('Verification return links remain internal and avoid recursive verification pages',()=>{
  for(const next of ['https://evil.invalid','//evil.invalid','/%5cevil.invalid','/verify-email?next=/verify-email'])assert.equal(registrationVerificationPath('buyer',next),'/verify-email');
  assert.equal(registrationVerificationPath('seller','/account/company-claims/new'),'/verify-email?seller=1');
  const next='/tuyen-dung?trade=accounting#ket-qua';
  assert.equal(new URL(registrationVerificationPath('buyer',next),'https://example.invalid').searchParams.get('next'),next);
});
test('Layout guards preserve the actual protected route and query inside their scope',()=>{
 const target='/account/company-claims/new?company=123';
 assert.equal(pageReturnTo('/account',target),target);
 assert.equal(pageReturnTo('/account/company-claims/new',target),target);
 for(const invalid of ['https://evil.invalid','//evil.invalid','/admin/users','/accounting','/seller/projects/new'])assert.equal(pageReturnTo('/account',invalid),'/account');
 assert.equal(pageReturnTo('/account/recruitment/new','/account/company-claims/new'),'/account/recruitment/new');
 assert.equal(new URL(emailVerificationPath(target),'https://example.invalid').searchParams.get('next'),target);
 assert.equal(new URL(emailVerificationPath('/seller/projects/new'),'https://example.invalid').searchParams.get('next'),'/seller/projects/new');
 assert.equal(emailVerificationPath('/become-seller'),'/verify-email?seller=1');
 assert.equal(safeReturnTo(['/account','/admin']),'/account');
});
test('Topup continuation only accepts internal project details, never arbitrary destinations',()=>{
 const project='/projects/00000000-0000-4000-8000-000000000001';
 assert.equal(projectReturnTo(project),project);
 assert.equal(projectReturnTo('/du-an/nha-may-dong-nai#tong-quan'),'/du-an/nha-may-dong-nai#tong-quan');
 for(const path of ['/admin/users','/account/wallet','https://evil.invalid','//evil.invalid','/projects/invalid','/du-an/../admin',null,['/du-an/test']])assert.equal(projectReturnTo(path),undefined);
});
test('Company workflows require the same verified email as their backend services',()=>{
 for(const path of ['/account/company-claims/new?company=x','/account/companies/x','/account/company-inquiries/new','/account/recruitment/new'])assert.equal(requiresVerifiedBusinessEmail(path),true);
 for(const path of ['/account','/account/wallet','/account/companies-other','/projects/test'])assert.equal(requiresVerifiedBusinessEmail(path),false);
});
