import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const read=p=>readFile(new URL('../../'+p,import.meta.url),'utf8');
const url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const compile=s=>url(ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText);
const locations=compile(await read('lib/projects/locations.ts'));
const companyLocations=compile((await read('lib/site/company-locations.ts')).replace('../projects/locations',locations));
const wards=url('export default '+await read('lib/projects/vietnam-wards.json'));
const wardAliases=url('export default '+await read('lib/projects/vietnam-ward-aliases.json'));
const wardHelpers=compile((await read('lib/projects/wards.ts')).replace('./vietnam-wards.json',wards).replace('./vietnam-ward-aliases.json',wardAliases));
const specialties=compile(await read('lib/site/company-specialties.ts'));
const groups=compile(await read('lib/site/company-groups.ts'));
const {companySearch}=await import(compile((await read('lib/site/company-search.ts')).replace('./company-specialties',specialties).replace('./company-locations',companyLocations).replace('../projects/locations',locations).replace('../projects/wards',wardHelpers).replaceAll('./company-specialties',specialties).replace('./company-groups',groups)));
const publicPaths=compile(await read('lib/site/public-paths.ts'));
const {companyResultsPath}=await import(compile((await read('lib/site/company-display.ts')).replace('./public-paths',publicPaths).replace('./company-groups',groups)));
test('Invalid search parameters use bounded defaults and mismatched wards are discarded',()=>{
  const result=companySearch({q:['bad'],province:'unknown',ward:'Phường Ba Đình',size:'100000',page:'-1',sort:'random'});
  assert.deepEqual(result,{group:'',specialty:'',minYear:'',maxYear:'',keyword:'',province:'',ward:'',size:12,page:1,sort:'newest'});
  assert.equal(companySearch({page:'10000000000'}).page,1);
  assert.equal(companySearch({province:'Hà Nội',ward:'Phường Ba Đình'}).ward,'Phường Ba Đình');
});
test('Search preserves valid sort and size while bounding long keywords',()=>{
  const result=companySearch({q:'a'.repeat(200),size:'48',page:'9999',sort:'name_desc'});
  assert.equal(result.keyword.length,100);assert.equal(result.size,48);assert.equal(result.page,9999);assert.equal(result.sort,'name_desc');
});
test('Returning from a company profile preserves the search, ordering and page size',()=>{
  const result=new URL(companyResultsPath({q:'Cơ điện',province:'Hà Nội',page:'2',size:'24',sort:'name_asc'}),'http://localhost');
  for(const [key,value] of Object.entries({q:'Cơ điện',province:'Hà Nội',page:'2',size:'24',sort:'name_asc'}))assert.equal(result.searchParams.get(key),value);
  assert.equal(result.hash,'#ket-qua');
});


test('Company specialties, founding year and extended sorts are validated',()=>{
  const result=companySearch({specialty:'mep',minYear:'2000',maxYear:'2020',sort:'established'});
  assert.equal(result.specialty,'mep');assert.equal(result.minYear,'2000');assert.equal(result.maxYear,'2020');assert.equal(result.sort,'established');
  const bad=companySearch({specialty:'sql',minYear:'1799',maxYear:'9999'});
  assert.equal(bad.specialty,'');assert.equal(bad.minYear,'');assert.equal(bad.maxYear,'');
});
test('Profile return links preserve detailed company filters',()=>{
  const link=new URL(companyResultsPath({specialty:'steel',minYear:'2000',maxYear:'2020',sort:'oldest'}),'http://localhost');
  assert.equal(link.searchParams.get('specialty'),'steel');assert.equal(link.searchParams.get('minYear'),'2000');assert.equal(link.searchParams.get('sort'),'oldest');
});

test('Partner groups survive profile navigation and reject unsupported values',()=>{
  const filters=companySearch({group:'consultant',specialty:'mep',province:'Hà Nội'});
  assert.equal(filters.group,'consultant');assert.equal(companySearch({group:'invalid'}).group,'');
  assert.equal(new URL(companyResultsPath({group:filters.group,specialty:filters.specialty}),'http://localhost').searchParams.get('group'),'consultant');
});


test('Other and overseas company filters are retained without Vietnamese wards',()=>{
  for(const province of ['Khác','Nước ngoài']) {
    const result=companySearch({province,ward:'Phường Ba Đình'});
    assert.equal(result.province,province);assert.equal(result.ward,'');
    assert.equal(new URL(companyResultsPath({province}),'http://localhost').searchParams.get('province'),province);
  }
});
const errors=url('export class AccessError extends Error {constructor(status,message){super(message);this.status=status;}}');
const {profileInput,inquiryInput}=await import(compile((await read('lib/site/company-workspace.ts')).replace('./company-specialties',specialties).replace('./company-locations',companyLocations).replace('../projects/locations',locations).replace('../auth/permissions',errors).replace('./company-groups',groups)));
test('Company owners may select overseas locations without expanding Vietnamese work-site choices',()=>{
  for(const province of ['Khác','Nước ngoài'])assert.equal(profileInput({trade:'Thi công xây dựng',province,portfolio:[]}).province,province);
  assert.throws(()=>profileInput({trade:'Thi công',province:'arbitrary',portfolio:[]}));
  assert.throws(()=>inquiryInput({province:'Nước ngoài'}));
});


test('All extended partner groups validate in profiles, filters and return links',async()=>{
 const {companyGroups,companyGroup,companyGroupLabel,companyGroupDescriptions}=await import(groups);
 assert.equal(new Set(companyGroups.map(([key])=>key)).size,companyGroups.length);
 for(const [group,label] of companyGroups){
  assert.equal(companyGroup(group),group);assert.equal(companyGroupLabel(group),label);assert.ok(companyGroupDescriptions[group]);
  assert.equal(companySearch({group}).group,group);
  assert.equal(profileInput({trade:'Dịch vụ xây dựng',province:'Hà Nội',partnerType:group,portfolio:[]}).partnerType,group);
  const href=new URL(companyResultsPath({group,province:'Hà Nội',page:'2'}),'http://localhost');assert.equal(href.searchParams.get('group'),group);
 }
 assert.equal(companyGroup('unsupported'),'');assert.throws(()=>profileInput({trade:'Thi công',province:'Hà Nội',partnerType:'unsupported',portfolio:[]}));
});


test('A company can select multiple actual services, while unknown and duplicate selections are rejected',async()=>{
 const {companySpecialties,companySpecialtyLabels,readCompanySpecialties}=await import(specialties);
 const input={trade:'Thi công xây dựng',province:'Hà Nội',partnerType:'contractor',portfolio:[],specialties:['steel','piling','foundation']};
 const valid=profileInput(input);assert.deepEqual(new Set(valid.specialties),new Set(input.specialties));
 assert.equal(companySpecialtyLabels(JSON.stringify(valid.specialties)).length,3);
 assert.deepEqual(readCompanySpecialties('invalid JSON'),[]);
 assert.deepEqual(profileInput({...input,specialties:undefined}).specialties,[]);
 for(const value of [['piling','piling'],['not-a-specialty'],'piling',null])assert.throws(()=>profileInput({...input,specialties:value}));
 for(const [key] of companySpecialties)assert.equal(companySearch({specialty:key}).specialty,key);
 assert.equal(companySearch({specialty:'piling'}).specialty,'piling');
});
