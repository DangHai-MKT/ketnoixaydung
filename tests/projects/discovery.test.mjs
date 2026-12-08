import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTs} from '../seller/load-typescript.mjs';
const {companyTopicKeys,companyProjectCategory,discoveryProvince,topicLinks,specialtyLinks,uniqueDiscoveryLinks}=await import(await loadTs(new URL('../../lib/site/discovery.ts',import.meta.url)));
test('Related topics use public specialties and preserve supported filters',()=>{
  assert(companyTopicKeys('THIẾT KẾ CƠ ĐIỆN; PCCC').includes('mep'));assert(companyTopicKeys('THIẾT KẾ CƠ ĐIỆN; PCCC').includes('fire'));
  assert.equal(companyProjectCategory('Thi công nhà xưởng công nghiệp'),'industrial');
  assert.equal(companyProjectCategory('Nhà xưởng; nhà ở dân dụng'),'');
  assert.equal(discoveryProvince('HN'),'Hà Nội');assert.equal(discoveryProvince('Bình Dương'),'TP. Hồ Chí Minh');assert.equal(discoveryProvince('Không biết'),'');
  const links=topicLinks('HN','industrial');const project=links.find(link=>link.href.startsWith('/projects'));
  assert.equal(new URL(project.href,'https://example.com').searchParams.get('province'),'Hà Nội');
  assert.equal(new URL(project.href,'https://example.com').searchParams.get('category'),'industrial');
  assert(specialtyLinks('HN','PCCC').every(link=>link.href.includes('specialty=fire')));
});
test('Cross links exclude duplicate/self URLs and unsafe destinations',()=>{
  const link=href=>({href,title:'A',description:'B'});
  const result=uniqueDiscoveryLinks(['/self','/projects','/projects','//outside.invalid','/\\outside.invalid','javascript:alert(1)','/find-partners'].map(link),'/self');
  assert.deepEqual(result.map(link=>link.href),['/projects','/find-partners']);
  assert.equal(uniqueDiscoveryLinks(Array.from({length:20},(_,i)=>link('/p/'+i))).length,8);
});
