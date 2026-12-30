'use strict';
// Isolated real Chromium UI smoke; never uses camera, history, network or installation.
const {mkdtempSync,writeFileSync,copyFileSync,readFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');const {join}=require('node:path');
const {pathToFileURL}=require('node:url');const {spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
const base=mkdtempSync(join(tmpdir(),'paker-imei-ui-'));
try{
 const shared=join(__dirname,'..','shared');
 for(const name of ['app.js','core.js','ocr-engine.js','parts-core.js','parts-ui.js','i18n.js','style.css','paker-theme.js','paker-icon-motion.js','paker-settings-sdk.js','settings-profile-ui.js','settings-profile.css'])copyFileSync(join(shared,name),join(base,name));
 const html=readFileSync(join(shared,'index.html'),'utf8').replace(/<script src="register-sw.js"><\/script>/,'').replace(/<script src="paker-ads.js"[^>]*><\/script>/,'').replace('</body>','<pre id="result">NOT RUN</pre><script src="test.js"></script></body>');
 writeFileSync(join(base,'index.html'),html);
 writeFileSync(join(base,'test.js'),`window.addEventListener('DOMContentLoaded',()=>{
  const result=document.getElementById('result');
  try{
   const check=(v,m)=>{if(!v)throw Error(m)};
   const get=id=>document.getElementById(id);
   const img=document.querySelector('.hero-ico');
   check(!!img && img.getAttribute('src')==='icon.png','static initial icon');
   if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    img.dispatchEvent(new Event('mouseenter'));check(img.getAttribute('src')==='icon-anim.webp','hover animation');
    img.dispatchEvent(new Event('mouseleave'));check(img.getAttribute('src')==='icon.png','leave restores still');
   }
   if(localStorage.getItem('imei-test-phase')==='applied'){
    check(document.documentElement.lang==='pl','actual app language after reload');
    check(document.documentElement.dataset.theme==='dark','actual theme after reload');
    
    check(localStorage.getItem('paker-imei-test-private')==='keep','unrelated key preserved');
    get('paker-settings').click();get('paker-profile-export').click();
    check(JSON.parse(get('paker-profile-text').value).language==='pl','actual export');
    result.textContent='PASS: IMEI UI preview and apply, language and theme after refresh';return;
   }
   localStorage.setItem('paker-imei-test-private','keep');
   get('paker-settings').click();
   get('paker-profile-export').click();const field=get('paker-profile-text');
   check(JSON.parse(field.value).language==='system','default preference');
   field.value=PakerSettings.exportProfile({language:'pl',theme:'dark'});get('paker-profile-preview').click();
   check(!get('paker-profile-apply').disabled,'preview enabled apply');
   check(localStorage.getItem('paker-lang')===null,'no write on preview');
   get('paker-profile-cancel').click();check(get('paker-profile-apply').disabled,'cancel');
   get('paker-profile-preview').click();
   localStorage.setItem('imei-test-phase','applied');get('paker-profile-apply').click();
  }catch(e){result.textContent='FAIL: '+e.message;}
 });`);
 const p=spawnSync(process.env.CHROMIUM||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--disable-sync','--user-data-dir='+join(base,'browser'),'--virtual-time-budget=5000','--dump-dom',pathToFileURL(join(base,'index.html')).href],{encoding:'utf8',timeout:30000,maxBuffer:4**20});
 if(p.error)throw p.error;assert.equal(p.status,0,p.stderr);
 const result=p.stdout.match(/<pre id="result">([^<]+)<\/pre>/)?.[1];assert.equal(result,'PASS: IMEI UI preview and apply, language and theme after refresh');console.log(result);
}finally{rmSync(base,{recursive:true,force:true});}

