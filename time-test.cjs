const fs=require('node:fs'),assert=require('node:assert/strict')
const html=fs.readFileSync('app/山海行.html','utf8')
const failure=new Function('codes',html.slice(html.indexOf('function railFailure('),html.indexOf('function legRequest('))+';return railFailure')({A:'AAA',B:'BBB'})
const good={a:'A',b:'B',s:'22:08',e:'00:30',n:'G1',len:'02:22',seats:['有']}
const row=(...legs)=>({legs,summary:'ok'})
const packet=(...rows)=>({from:'AAA',to:'BBB',date:'2026-12-30',rows})
const check=(p,n=1)=>failure(p,'A','B','2026-12-30',n)
for(const time of ['-----','--','',null,undefined,'24:00','09:65']){
 for(const key of ['s','e']){
  const bad={...good,n:'G357',[key]:time}
  const valid=row(good),p=packet(row(bad),valid)
  assert.equal(check(p),'')
  assert.deepEqual(p.rows,[valid]);assert.deepEqual(p.skippedTimes,['G357'])
  assert.equal(check(p),'')
  const both=row(good,good),q=packet(row(good,bad),both,row(bad,good))
  assert.equal(check(q,2),'');assert.deepEqual(q.rows,[both])
  const empty=packet(row(bad));assert.match(check(empty),/所有候选/);assert.match(check(empty),/所有候选/)
 }
}
assert.equal(check(packet()),'')
assert.ok(check(packet(row(good),row(good,good))))
assert.ok(check(packet(row(good),{legs:[]})))
assert.ok(check({...packet(row(good)),date:'2026-12-31'}))
assert.ok(check({...packet(row(good)),from:'CCC'}))
assert.ok(check({error:'http:429'}))
assert.ok(check({error:'verify'}))
console.log('PASS time filtering, transfers, overnight, all invalid, empty, format, metadata, throttle and verification')
