'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../js/sync-core.js'),{fixture}=require('../benchmarks/fixture.cjs'),{run}=require('../benchmarks/performance.cjs');
test('synthetic workload is a valid, deterministic event stream with no conflicts',async()=>{
 const f=fixture({recipes:12,days:14});
 assert.deepEqual(f,fixture({recipes:12,days:14}));
 const actual=await run(14,12);
 assert.equal(actual.events,44);assert.equal(actual.cooked,7);assert.equal(actual.planDays,15);
 assert.ok(actual.protocolUtf8Bytes>0&&actual.localUtf8Bytes>0);
});
test('ten years of mock changes at 3/day fit; ten/day exceed the current write limit',()=>{
 const f=fixture({recipes:500,days:3650});
 assert.equal(f.events.length,10961);
 assert.equal(f.data.recipes.length,500);
 assert.equal(Object.keys(f.data.cooked).length,1825);
 assert.ok(f.events.length<S.WRITE_LIMIT);
 assert.ok(3650*10+11>S.WRITE_LIMIT);
 // Larger scenario cannot be sent by repeatedly increasing the hard limit.
 assert.throws(()=>S.decode([S.HEADER,...Array(S.MAX_EVENTS+1).fill(['x','{}'])]),/zu groß/);
});
