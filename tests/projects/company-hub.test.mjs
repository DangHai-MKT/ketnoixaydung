import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../../lib/site/company-hub.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {latestCompanyClaims,companyProfileTasks}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
test('Only the latest request for each company is actionable, while historical rows remain unchanged',()=>{
 const rows=[{id:'old',companyId:'a',status:'rejected',createdAt:'2026-01-01'},{id:'current',companyId:'a',status:'approved',createdAt:'2026-02-01'},{id:'other',companyId:'b',status:'pending',createdAt:'2026-03-01'}];
 assert.deepEqual(latestCompanyClaims(rows).map(row=>row.id),['other','current']);assert.equal(rows[0].id,'old');
});
test('Completion suggestions reflect actual missing information and point to the correct form sections',()=>{
 const empty=companyProfileTasks({});assert.equal(empty.length,4);assert.equal(empty[0].anchor,'company-profile-contact');
 const complete={phone:'0901234567',specialties:'["civil"]',experience:'Thi công nhà phố',workspaceMedia:'["file-id"]'};
 assert.deepEqual(companyProfileTasks(complete),[]);
 assert.equal(companyProfileTasks({...complete,phone:'',email:'company@example.invalid'}).length,0);
 assert.equal(companyProfileTasks({...complete,specialties:'invalid'}).some(task=>task.anchor==='company-profile-services'),true);
});
