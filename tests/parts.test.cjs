'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const P=require('../shared/parts-core.js');
test('recognizes service markings but does not propose explicitly private identifiers',()=>{
  const text='P/N: GH96-12345A\nSM-A525F_SUB\nREV 0.3\nS/N: TEST12345\nIMEI: 001234567890128\nhttps://example.test/QR1234\n123456789012345';
  assert.deepEqual(P.markings(text),['GH96-12345A','SM-A525F_SUB']);
  for(const s of ['IMEI: 00 123456 789012 8','00 123456 789012 8','S/N: TEST12345','https://example.test','MAC: 12:34:56:78:90:AA']) {
    assert.equal(P.safeQuery(s),null,s);assert.deepEqual(P.shopLinks('charging',s),[]);
  }
  assert.equal(P.safeQuery('GH96-12345A'),'GH96-12345A');
  assert.equal(P.safeQuery('Samsung Galaxy A52'),'Samsung Galaxy A52');
  assert.deepEqual(P.queryPlan('charging',''),['mobile phone charging port daughterboard']);
  assert.deepEqual(P.queryPlan('charging','A525F'),['A525F mobile phone charging port daughterboard','A525F']);
});
test('exactly three scoped shop searches and safe URL encoding',()=>{
  const links=P.shopLinks('charging','SM-A525F & USB');
  assert.deepEqual(links.map(s=>s.host),['gsmok.pl','parts-store.pl','gsm-club.pl']);
  for(const s of links){const u=new URL(s.url);assert.equal(u.hostname,'www.google.com');assert.ok(u.searchParams.get('q').startsWith('site:'+s.host+' '));assert.match(u.searchParams.get('q'),/SM-A525F & USB/);}
  assert.deepEqual(P.shopLinks('charging',''),[]);
});
test('licensed Wikimedia raster thumbnails only, safe host and attribution',()=>{
  const row=(over={})=>({title:'File:TEST phone.png',imageinfo:[{mime:'image/png',thumburl:'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/Test.png/360px-Test.png',extmetadata:{LicenseShortName:{value:'CC BY-SA 4.0'},Artist:{value:'Author'}},...over}]});
  const payload={query:{pages:[row(),row({thumburl:'https://evil.example/x'}),row({mime:'image/svg+xml'}),row({extmetadata:{LicenseShortName:{value:'CC BY-NC 4.0'}}})]}};
  const items=P.candidates(payload);assert.equal(items.length,1);assert.equal(items[0].title,'TEST phone');assert.ok(items[0].source.startsWith('https://commons.wikimedia.org/wiki/'));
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
