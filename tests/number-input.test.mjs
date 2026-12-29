import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../lib/number-input.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {formatNumberInput:format,parseNumberInput:parse,numberInputError:error}=await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
test('groups integer and fractional inputs without losing precision',()=>{
  for(const [raw,display] of [['',''],['0','0'],['1000','1,000'],['1000000000','1,000,000,000'],['9223372036854775807','9,223,372,036,854,775,807'],['1234567.50','1,234,567.50'],['1000.','1,000.']])assert.equal(format(raw),display);
});
test('pasted separators are removed before submission; decimal precision is explicit',()=>{
  assert.equal(parse('1,000,000'),'1000000');
  assert.equal(parse('1,234.50',2),'1234.50');
  assert.equal(parse('.5',2),'0.5');
  for(const value of ['1e6','100 VND','-100','1.25','12345678901234567890'])assert.equal(parse(value),null);
  assert.equal(parse('1.234',2),null);
});
test('bounds and step validation use exact amounts, including large POINT balances',()=>{
  assert.equal(error('100000','100000','10000000','100'),'');
  assert.match(error('99999','100000'),/tối thiểu/);
  assert.match(error('10000001',undefined,'10000000'),/tối đa/);
  assert.match(error('100001','100000','10000000','100'),/theo bước/);
  assert.equal(error('0.35','0.05','1','0.1'),'');
  assert.match(error('9223372036854775808',undefined,'9223372036854775807'),/tối đa/);
  assert.match(error('100.'),/đầy đủ/);
});
