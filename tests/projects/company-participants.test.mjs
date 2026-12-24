import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTs} from '../seller/load-typescript.mjs';
const {projectParticipants}=await import(await loadTs(new URL('../../lib/projects/participants.ts',import.meta.url)));
const {projectPrivacyIssues}=await import(await loadTs(new URL('../../lib/projects/privacy.ts',import.meta.url)));
const {publicProject}=await import(await loadTs(new URL('../../lib/projects/contracts.ts',import.meta.url)));
const id='12345678-1234-1234-1234-123456789012';
const row={name:'Công ty xây dựng phù hợp',companyId:id,role:'design_consultant',scope:'Thiết kế cơ sở',stage:'',status:'unverified',source:'',checkedOn:'',contact:''};
test('Directory participant IDs and design role round-trip while arbitrary URLs and verification claims are rejected',()=>{
 assert.equal(projectParticipants([row])[0].companyId,id);assert.equal(projectParticipants([row])[0].role,'design_consultant');
 for(const invalid of [{...row,companyId:'bad'},{...row,companyHref:'https://bad.invalid'},{...row,verified:true},{...row,status:'verified'}])assert.throws(()=>projectParticipants([invalid]));
 assert.equal(projectParticipants([{...row,name:'a'.repeat(300)}])[0].name.length,300);
 assert.throws(()=>projectParticipants([{...row,name:'a'.repeat(301)}]));
});
test('Legacy manual participants remain editable without a company ID',()=>{
 const {companyId,...manual}=row;assert.equal(projectParticipants([manual])[0].companyId,undefined);
});

test('Public directory linking is explicit and preserves old private snapshots',()=>{
 assert.equal(projectParticipants([row])[0].publicListing,undefined);
 const linked=projectParticipants([{...row,publicListing:true,companyProvince:'Hà Nội'}])[0];
 assert.equal(linked.publicListing,true);assert.equal(linked.companyProvince,'Hà Nội');
 assert.equal(projectParticipants([{...row,publicListing:false}])[0].publicListing,false);
 for(const publicListing of ['true',1,{},null])assert.throws(()=>projectParticipants([{...row,publicListing}]));
});
test('Company associations remain protected in public text, projections and SEO inputs',()=>{
 const version={id:'version',versionNo:1,title:'Dự án riêng',category:'industrial',provinceCode:'HN',districtName:null,projectStage:'Thiết kế',sizeMinSqm:null,sizeMaxSqm:null,publicSummary:'Mô tả công khai',publicData:{},pricePoints:0n,privateData:{participants:[row]}};
 const projected=JSON.stringify(publicProject({id:'project',slug:'project',publishedAt:null},version));
 assert(!projected.includes(id));assert(!projected.includes(row.name));assert(!projected.includes('companyId'));
 assert(projectPrivacyIssues({...version,publicSummary:id},{participants:[row]}).length>0);
 assert.equal(projectPrivacyIssues(version,{participants:[row]}).length,0);
});
