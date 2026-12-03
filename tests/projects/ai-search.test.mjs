import assert from 'node:assert/strict';
import test from 'node:test';
import {loadTs} from '../seller/load-typescript.mjs';
const {companyProfileSummary,projectProfileSummary}=await import(await loadTs(new URL('../../lib/site/public-profile-summary.ts',import.meta.url)));
const {default:robots}=await import(await loadTs(new URL('../../app/robots.ts',import.meta.url)));
test('Company summary uses actual facts without inventing credentials',()=>{
  const summary=companyProfileSummary({name:'Công ty A',trade:'Cơ điện; Nhà xưởng',province:'Đồng Nai',market:'Miền Nam'});
  assert(summary.includes('Công ty A tại Đồng Nai'));assert(summary.includes('Cơ điện; Nhà xưởng'));assert(summary.includes('Miền Nam'));
  assert(!/đã xác minh|hàng đầu|chứng chỉ/.test(summary));
});
test('Project fallback does not spread protected facts or contacts into a snippet',()=>{
  const summary=projectProfileSummary({title:'Nhà máy A',category:'industrial',provinceCode:'HN',districtName:'Ba Đình',projectStage:'Thiết kế',privateData:{exactLocation:'SECRET',contactPhone:'0912345678'},publicData:{}});
  assert(summary.includes('Hà Nội'));assert(summary.includes('Thiết kế'));assert(!summary.includes('SECRET'));assert(!summary.includes('0912345678'));
});
test('Search bots keep private routes restricted and preview remains blocked',t=>{
  const old=process.env.SITE_URL;
  t.after(()=>{if(old===undefined)delete process.env.SITE_URL;else process.env.SITE_URL=old;});
  process.env.SITE_URL='';assert.equal(robots().rules.disallow,'/');
  process.env.SITE_URL='https://ketnoixaydung.vn';
  const result=robots();assert.equal(result.sitemap,'https://ketnoixaydung.vn/sitemap.xml');
  for(const bot of ['OAI-SearchBot','Googlebot','Bingbot']){
    const rule=result.rules.find(rule=>Array.isArray(rule.userAgent)&&rule.userAgent.includes(bot));
    assert(rule);assert(rule.allow.includes('/'));assert(rule.allow.includes('/api/projects/*/files/'));
    for(const path of ['/api/','/admin/','/seller/','/buyer/','/account/'])assert(rule.disallow.includes(path));
  }
});
