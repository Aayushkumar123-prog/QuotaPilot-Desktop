import assert from 'node:assert/strict'
import {defaults,workload,compare} from '../frontend/src/simulation.ts'
assert.deepEqual(compare(defaults),compare(defaults))
assert.notDeepEqual(workload(defaults),workload({...defaults,seed:3}))
for(const incident of ['None','Rate limit','Outage']){
 const config={...defaults,incident}
 for(const s of compare(config)){
 assert.equal(s.total,workload(config).length)
 assert.equal(s.total,s.rejected+s.success)
 assert.equal(s.calls,s.points.reduce((a,p)=>a+p.calls,0))
 assert.ok(s.calls<=s.total*3&&Number(s.utilization)<=100)
 assert.equal(s.byProvider.reduce((a,b)=>a+b),s.success)
 }
}
const quiet=compare({...defaults,incident:'None',rate:1,burst:1,capacity:[500,500,500]})
assert.ok(quiet.every(s=>s.rate==='100.0'))
assert.ok(quiet[2].p95<quiet[0].p95)
console.log("Seed, workload invariants, metrics and low-load counterexample passed")
