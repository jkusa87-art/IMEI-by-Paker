'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const P=require('../shared/parts-core.js'), D=require('../shared/parts-data.js');
const MODELS={'SM-A525F':'Samsung Galaxy A52 4G','SM-A415F':'Samsung Galaxy A41','M2101K7AG':'Xiaomi Redmi Note 10'};
const first=(t,sure)=>P.identify(t,MODELS,sure).hits[0];
test('recognizes service markings but does not propose explicitly private identifiers',()=>{
  const text='P/N: GH96-12345A\nSM-A525F_SUB\nREV 0.3\nS/N: TEST12345\nIMEI: 001234567890128\nhttps://example.test/QR1234\n123456789012345';
  assert.deepEqual(P.markings(text),['GH96-12345A','SM-A525F_SUB']);
  for(const s of ['IMEI: 00 123456 789012 8','00 123456 789012 8','S/N: TEST12345','https://example.test','MAC: 12:34:56:78:90:AA']) {
    assert.equal(P.safeQuery(s),null,s);assert.deepEqual(P.shopLinks('charging',s),[]);assert.equal(P.searchText('all',s),'');
  }
  assert.equal(P.safeQuery('GH96-12345A'),'GH96-12345A');
  assert.equal(first('S/N: BN59 5000mAh'),undefined);
});
test('battery codes: exact, split, look-alike characters and unknown',()=>{
  let h=first('Li-ion Polymer 5000mAh\nModel: BN59');
  assert.equal(h.code,'BN59');assert.ok(h.exact);assert.deepEqual(h.models,['Redmi Note 10','Redmi Note 10S']);
  assert.equal(first('Li-ion\nBN 59').code,'BN59');
  h=first('Li-ion\nBNSA');assert.equal(h.code,'BN5A');assert.equal(h.exact,false);assert.equal(h.read,'BNSA');
  h=first('Li-ion\nBM9Z');assert.equal(h.code,'BM9Z');assert.equal(h.brand,'Xiaomi');assert.deepEqual(h.models,[]);
  assert.equal(first('BN59'),undefined,'a four-character code needs battery context');
  assert.equal(first('Li-ion\nBN59','').exact,false,'one low-confidence reading is not certain');
  assert.equal(first('Li-ion\nBN59','BN59').exact,true);
  assert.equal(first('Li-ion\nBN59\nBN59','').exact,true);
});
test('Samsung batteries carry the phone model; shared packs come from the table',()=>{
  let h=first('EB-BA415ABY 3500mAh');assert.equal(h.label,'EB-BA415ABY');assert.deepEqual(h.models,['Samsung Galaxy A41']);
  h=first('EB-BG781ABY Li-ion');assert.ok(h.models.includes('Galaxy A52'));assert.ok(h.models.includes('Galaxy S20 FE'));
});
test('model numbers, laptop panels and boards',()=>{
  assert.deepEqual(first('SUB_A525F_REV0.2').models,['Samsung Galaxy A52 4G']);
  assert.deepEqual(first('M2101K7AG').models,['Xiaomi Redmi Note 10']);
  const p=first('BOE\nNV156FHM-N48');assert.equal(p.type,'panel');assert.equal(p.size,'15.6″');
  assert.equal(first('NM-A311 Rev 1.0').type,'laptopBoard');
  assert.equal(first('GH96-12345A').type,'part');
  assert.equal(first('Hello world 2026'),undefined);
});
test('capacity and voltage only when read twice',()=>{
  assert.equal(P.facts('4500mAh').mah,'');
  assert.deepEqual(P.facts('5000mAh 3.87V 4.45V\n5000 mAh 3.87 V 4.45V 4900mAh'),{battery:true,mah:'5000 mAh',volt:'3.87 V'});
});
test('battery table is well formed',()=>{
  assert.ok(D.batteries.size>250);
  for(const [code,b] of D.batteries){assert.match(code,/^[A-Z0-9-]{4,14}$/,code);assert.ok(b.models.length&&b.models.every(m=>m&&m.length<40),code);}
});
test('three shop searches with short model names and safe URL encoding',()=>{
  const links=P.shopLinks('charging','SM-A326B/DS');
  assert.deepEqual(links.map(s=>s.host),['gsmok.pl','parts-store.pl','gsm-club.pl']);
  for(const s of links){const u=new URL(s.url);assert.equal(u.protocol,'https:');assert.equal(u.hostname,s.host);assert.ok([...u.searchParams.values()].includes('A326 ładowania'));}
  assert.ok([...new URL(P.shopLinks('all','X & Y=1')[1].url).searchParams.values()].includes('X & Y=1'));
  assert.deepEqual(P.shopLinks('charging',''),[]);
  assert.equal(P.searchText('battery','BN59'),'BN59');
  assert.equal(P.searchText('screen','Xiaomi Redmi Note 10'),'Redmi Note 10 wyświetlacz');
  assert.equal(P.searchText('back','Apple iPhone 13'),'iPhone 13 klapka');
});
function board(kind, rotation=0,size=96){
  const n=size, a=new Uint8ClampedArray(n*n*4);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    let u=x/n,v=y/n;
    if(rotation===1){const z=u;u=v;v=1-z;}
    const inside=u>.1&&u<.9&&v>.25&&v<.75;
    let color=[248,248,248];
    if(inside){
      color=[22,100,65];
      if(kind===1 && ((u<.32&&v>.39&&v<.61)||(u>.62&&u<.72&&v<.48))) color=[210,210,210];
      if(kind===2 && ((u>.48&&u<.78&&v>.52)||(u<.32&&v<.35))) color=[220,215,205];
      if(kind===1&&u>.42&&u<.57&&v>.28&&v<.64)color=[25,25,25];
    }
    const i=(y*n+x)*4;a.set([...color,255],i);
  }
  return P.describe(a,n,n);
}
test('pixel-based similarity ranks identical, rotated and distinct boards; blank not scored',()=>{
  const a=board(1),same=board(1),rot=board(1,1),different=board(2);
  assert.equal(P.compare(a,same),100);
  assert.ok(P.compare(a,rot)>75,String(P.compare(a,rot)));
  assert.ok(P.compare(a,rot)>P.compare(a,different),String(P.compare(a,different)));
  assert.equal(P.describe(new Uint8ClampedArray(96*96*4).fill(255),96,96),null);
  const ranked=P.rank([a],[{title:'Other',descriptor:different},{title:'Same',descriptor:same},{title:'Unknown',descriptor:null}]);
  assert.deepEqual(ranked.map(r=>r.title),['Same','Other','Unknown']);assert.equal(ranked[2].score,null);
});
test('server answer: only known part types and clean short text',()=>{
  const r=P.lookResult({part:{type:'camera_glass',confidence:'91.4',alternative:{type:'camera'},features:'<img onerror=1>'+'a'.repeat(300),code:5}});
  assert.equal(r.type,'glass');assert.equal(r.confidence,91);assert.equal(r.alternative,'camera');assert.ok(r.features.length<=160&&!/[<>]/.test(r.features));assert.equal(r.code,'');
  for(const bad of [null,{},{part:{}},{part:{type:'constructor'}},{part:{type:['screen']}}]) assert.equal(P.lookResult(bad),null);
  assert.equal(P.lookResult({part:{type:'none',confidence:999}}).confidence,100);
  assert.equal(P.shopLinks('glass','SM-A326B')[0].term,'A326 szkło kamery');
});
