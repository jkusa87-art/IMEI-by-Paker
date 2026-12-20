/* Paker Update Policy 0.1.0: deterministic comparison of externally verified APK metadata.
 * Does not verify APKs, authenticate caller data, download, install, sign or publish. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PakerUpdatePolicy=api;})(typeof globalThis==='undefined'?window:globalThis,function(){
  'use strict';
  const VERSION='0.1.0';
  const KEYS=Object.freeze(['packageId','versionCode','certificateSha256','signatureVerified']);
  const digest=v=>typeof v==='string'&&/^[a-fA-F0-9]{64}$/.test(v);
  const pkg=v=>typeof v==='string'&&v.length<=255&&/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(v);
  const code=v=>Number.isSafeInteger(v)&&v>0&&v<=2100000000;
  function valid(m){
    return !!m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length===KEYS.length&&KEYS.every(k=>Object.hasOwn(m,k))&&pkg(m.packageId)&&code(m.versionCode)&&Array.isArray(m.certificateSha256)&&m.certificateSha256.length>=1&&m.certificateSha256.length<=8&&Array.from(m.certificateSha256).every(digest)&&new Set(m.certificateSha256.map(x=>x.toLowerCase())).size===m.certificateSha256.length&&typeof m.signatureVerified==='boolean';
  }
  function sameSigners(a,b){return a.map(x=>x.toLowerCase()).sort().join(',')===b.map(x=>x.toLowerCase()).sort().join(',');}
  const out=(status,reasons)=>Object.freeze({status,reasons:Object.freeze(reasons)});
  // An existing app update always requires verified metadata for BOTH APKs,
  // exact package and signer set; rotation/lineage requires a separate verified process.
  function evaluateAndroidUpgrade(previous,candidate){
    if(previous==null)return out('blocked',['previous-metadata-required']);
    if(!valid(previous)||!valid(candidate))return out('blocked',['invalid-metadata']);
    const reasons=[];
    if(!previous.signatureVerified)reasons.push('previous-signature-unverified');
    if(!candidate.signatureVerified)reasons.push('candidate-signature-unverified');
    if(previous.packageId!==candidate.packageId)reasons.push('package-id-mismatch');
    if(!sameSigners(previous.certificateSha256,candidate.certificateSha256))reasons.push('certificate-mismatch');
    if(candidate.versionCode<=previous.versionCode)reasons.push('version-code-not-increased');
    return reasons.length?out('blocked',reasons):out('metadata-compatible',[]);
  }
  return Object.freeze({VERSION,evaluateAndroidUpgrade});
});
