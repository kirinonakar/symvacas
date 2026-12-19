import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleColumns} from '../editable-table.js';
import {createSummaryEvaluator} from '../statistics-request.js';

test('wide table windows include partial cells, overscan and the last column',()=>{
  assert.deepEqual(visibleColumns(100,0,400,72),{first:0,end:6,size:80});
  assert.deepEqual(visibleColumns(100,4072,400,72),{first:49,end:56,size:80});
  assert.equal(visibleColumns(100,7672,400,72).end,100);
  assert.equal(visibleColumns(2,0,400,72).end,2);
});

test('only successful literal summaries reuse their engine response',async()=>{
  const evaluate=createSummaryEvaluator();
  let calls=0;
  const run=(source,precision=30,ok=true)=>evaluate(source,{}, {precision},async()=>({ok,calls:++calls}));
  await run('stats([1,2])');await run('stats([1,2])');
  assert.equal(calls,1);
  await run('stats([1,3])');await run('stats([1,3])',50);
  await run('stats([Ans,3])');await run('stats([Ans,3])');
  await run('stats([0])',30,false);await run('stats([0])');
  assert.equal(calls,7);
});
