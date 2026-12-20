const test=require('node:test');const assert=require('node:assert/strict');const path=require('node:path');
const A=require('./apk-metadata.cjs');
const root=path.resolve('synthetic-build-tools'),sign=path.join(root,'apksigner'),aapt=path.join(root,'aapt'),old=path.join(root,'old.apk'),next=path.join(root,'new.apk');
const sha='a'.repeat(64),sha2='b'.repeat(64);
const cert=(digests=[sha])=>digests.map((d,i)=>'Signer #'+(i+1)+' certificate SHA-256 digest: '+d).join('\n');
const badging=(version=100,pkg='io.github.jkusa87art.imei')=>"package: name='"+pkg+"' versionCode='"+version+"' versionName='1.0.0'\nsdkVersion:'23'\n";
function runner(opt={}){
 const calls=[];return {calls,run(bin,args,options){calls.push([bin,args,options]);const candidate=args.at(-1)===next;return {status:opt.fail&&candidate?1:0,stdout:bin===sign?(candidate?opt.nextCert??cert():opt.oldCert??cert()):(candidate?opt.nextBadging??badging(101):badging(100))};}};
}
test('real command argument shape, verified metadata, no shell',()=>{const r=runner();assert.deepEqual(A.report(sign,aapt,old,next,r.run),{status:'metadata-compatible',reasons:[]});assert.deepEqual(r.calls.map(x=>x[1]),[['verify','--print-certs',old],['dump','badging',old],['verify','--print-certs',next],['dump','badging',next]]);assert.ok(r.calls.every(x=>x[2].shell===false));});
test('failed apksigner process blocks even with plausible stdout',()=>{const r=runner({fail:true});assert.deepEqual(A.report(sign,aapt,old,next,r.run).reasons,['apk-tool-verification-failed']);assert.equal(r.calls.length,3);});
test('distinct signed metadata failure reasons',()=>{for(const [opt,reason] of [[{nextBadging:badging(100)},'version-code-not-increased'],[{nextBadging:badging(101,'org.other.app')},'package-id-mismatch'],[{nextCert:cert([sha2])},'certificate-mismatch']]){const r=runner(opt);assert.deepEqual(A.report(sign,aapt,old,next,r.run).reasons,[reason]);}});
test('reject duplicate or malformed package and signer metadata',()=>{for(const opt of [{nextBadging:badging(100)+badging(101)},{nextBadging:"package: name='a.b' versionCode='100' versionCode='101'"},{nextBadging:badging('001x')},{nextCert:''},{nextCert:cert(['xyz'])},{nextCert:cert([sha,sha])},{nextCert:cert([sha])+'\n'+cert([sha2])}]){const r=runner(opt);assert.deepEqual(A.report(sign,aapt,old,next,r.run).reasons,['invalid-tool-metadata']);}});
test('relative or missing tool and file paths forbidden; no commands executed',()=>{const r=runner();assert.deepEqual(A.report('apksigner',aapt,old,next,r.run).reasons,['invalid-tool-metadata']);assert.equal(r.calls.length,0);});
test('multi signer order independent and source stamp does not substitute for app signer',()=>{let r=runner({oldCert:cert([sha,sha2]),nextCert:cert([sha2.toUpperCase(),sha])});assert.equal(A.report(sign,aapt,old,next,r.run).status,'metadata-compatible');r=runner({nextCert:'Source Stamp Signer certificate SHA-256 digest: '+sha});assert.deepEqual(A.report(sign,aapt,old,next,r.run).reasons,['invalid-tool-metadata']);});
test('output excludes raw file paths, digests and tool stdout',()=>{const r=runner({nextCert:cert([sha2])});assert.equal(JSON.stringify(A.report(sign,aapt,old,next,r.run)),'{"status":"blocked","reasons":["certificate-mismatch"]}');});
test('aapt exit or timeout cannot become compatible',()=>{
 for(const failure of [{status:1,stdout:badging(101)},{status:0,error:new Error('timeout'),stdout:badging(101)},{status:null,signal:'SIGTERM',stdout:badging(101)}]){
  const r=A.report(sign,aapt,old,next,(bin,args)=>bin===sign?{status:0,stdout:cert()}:failure);
  assert.deepEqual(r.reasons,['apk-tool-verification-failed']);
 }
});

test('safe diagnostic identifies failing side and field without raw metadata',()=>{const r=runner({nextCert:''}),d=[];assert.equal(A.report(sign,aapt,old,next,r.run,(...x)=>d.push(x)).status,'blocked');assert.deepEqual(d,[['candidate','signer-line-count',[]]]);});

test('safe diagnostic preserves label only for SDK-range signer, not digest or subject',()=>{const r=runner({nextCert:'Signer (minSdkVersion=24, maxSdkVersion=32) certificate SHA-256 digest: '+sha+'\nSigner #1 certificate DN: CN=private'}),d=[];assert.equal(A.report(sign,aapt,old,next,r.run,(...x)=>d.push(x)).status,'blocked');assert.deepEqual(d,[['candidate','signer-line-count',['Signer (minSdkVersion=24, maxSdkVersion=32) certificate SHA-256 digest:']]]);assert.ok(!JSON.stringify(d).includes(sha));});
