'use strict';
// Trusted Android build-tool outputs only. No shell, signing, install, or upload.
const {spawnSync}=require('node:child_process');
const {isAbsolute}=require('node:path');
const Policy=require('./update-policy.cjs');
const bad=(stage='arguments')=>{const e=Error('APK_METADATA_INVALID');e.stage=stage;throw e;};
function parseMetadata(badging,certs){
 if(typeof badging!=='string'||typeof certs!=='string'||badging.length>1048576||certs.length>1048576)bad('output-size');
 const packages=badging.split(/\r?\n/).filter(x=>x.startsWith('package:'));
 if(packages.length!==1)bad('package-line-count');
 const line=packages[0];
 const ids=[...line.matchAll(/(?:^|\s)name='([^']+)'(?=\s|$)/g)];
 const versions=[...line.matchAll(/(?:^|\s)versionCode='([0-9]+)'(?=\s|$)/g)];
 if(ids.length!==1||versions.length!==1)bad('package-field-count');
 const id=ids[0][1],version=Number(versions[0][1]);
 if(!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(id)||id.length>255||!Number.isSafeInteger(version)||version<1||version>2100000000)bad('package-field-value');
 // Build Tools 37 uses scheme labels for the verified signer instead of "#1".
 // Only the observed documented non-rotation formats are accepted.
 const rows=certs.split(/\r?\n/).filter(x=>/certificate SHA-256 digest:/i.test(x)&&!/^Source Stamp Signer(?::)? certificate SHA-256 digest:/.test(x));
 if(rows.length<1||rows.length>8)bad('signer-line-count');
 const seen=new Set(),digests=[];let format=null;
 for(const raw of rows){
  const legacy=/^Signer #([1-9][0-9]*) certificate SHA-256 digest: ([a-fA-F0-9]{64})\s*$/.exec(raw);
  const modern=/^(V2|V3\.0) Signer: certificate SHA-256 digest: ([a-fA-F0-9]{64})\s*$/.exec(raw);
  const m=legacy||modern;
  if(!m)bad('signer-field-value');
  const kind=legacy?'legacy':'modern';
  if(format&&format!==kind||seen.has(m[1]))bad('signer-field-value');
  format=kind;seen.add(m[1]);digests.push(m[2].toLowerCase());
 }
 // New tool reports its selected verified scheme. Do not infer rotation,
 // mixed certificates, or multi-signer semantics for the new format.
 if(format==='modern'&&rows.length!==1)bad('signer-field-value');
 if(new Set(digests).size!==digests.length)bad('duplicate-signer');
 return Object.freeze({packageId:id,versionCode:version,certificateSha256:Object.freeze(digests),signatureVerified:true});
}
function execute(bin,args,run){
 const result=run(bin,args,{encoding:'utf8',timeout:120000,maxBuffer:1048576,windowsHide:true,shell:false});
 if(!result||result.error||result.signal||result.status!==0||typeof result.stdout!=='string')throw Error('APK_TOOL_FAILED');
 return result.stdout;
}
function inspect(apksigner,aapt,apk,run=spawnSync){
 // Absolute paths prevent option injection and PATH lookup for these executables.
 if(![apksigner,aapt,apk].every(x=>typeof x==='string'&&isAbsolute(x)))bad();
 const certs=execute(apksigner,['verify','--print-certs',apk],run);
 const badging=execute(aapt,['dump','badging',apk],run);
 return parseMetadata(badging,certs);
}
function report(apksigner,aapt,previous,candidate,run=spawnSync,diagnostic=()=>{}){
 let source='previous';
 try{
  const prev=inspect(apksigner,aapt,previous,run);source='candidate';const next=inspect(apksigner,aapt,candidate,run);
  return Policy.evaluateAndroidUpgrade(prev,next);
 }catch(e){diagnostic(source,e.stage||'tool');return Object.freeze({status:'blocked',reasons:Object.freeze([e.message==='APK_TOOL_FAILED'?'apk-tool-verification-failed':'invalid-tool-metadata'])});}
}
if(require.main===module){
 const args=process.argv.slice(2);
 const result=args.length===4?report(...args,spawnSync,(source,stage)=>console.error('APK metadata check:',source,stage)):{status:'blocked',reasons:['invalid-tool-arguments']};
 console.log(JSON.stringify(result));
 process.exitCode=result.status==='metadata-compatible'?0:1;
}
module.exports=Object.freeze({inspect,report});
