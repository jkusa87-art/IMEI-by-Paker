const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const S=require('../shared/paker-settings-sdk.js');const I=require('../shared/i18n.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/\r\n/g,'\n');
test('SDK scripts load before existing gear and cache includes all three assets',()=>{
 const html=read('shared/index.html'),names=['paker-settings-sdk.js','settings-profile-ui.js','paker-theme.js'];
 for(let i=1;i<names.length;i++)assert.ok(html.indexOf(names[i-1])>=0&&html.indexOf(names[i-1])<html.indexOf(names[i]));
 assert.match(html,/href="settings-profile\.css"/);
 assert.match(read('shared/paker-theme.js'),/profileCleanup = window.PakerProfileUI.mount/);
 assert.match(read('shared/paker-theme.js'),/storage: window.localStorage/);assert.match(read('shared/paker-theme.js'),/if \(profileCleanup\) \{ var pc = profileCleanup; profileCleanup = null; pc\(\)/);
 for(const n of [...names,'settings-profile.css'])assert.ok(read('web/sw.js').includes("'"+n+"'"));
 assert.match(read('sync.sh'),/cp -r shared\/\. "\$d\/"/);
});
test('existing native language key and system fallback with 45 combinations',()=>{
 assert.match(read('shared/app.js'),/localStorage.getItem\('paker-lang'\)/);
 assert.match(read('shared/app.js'),/if \(saved === 'system'\) saved = ''/);
 for(const language of [...S.LOCALES,'system'])for(const theme of S.THEMES){
  const m=new Map([['paker-imei-history','SYNTHETIC-PRIVATE'],['paker-imei-consent','false']]);
  const st=S.createLegacyStore({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
  const plan=st.prepareImport(S.exportProfile({language,theme}));assert.equal(m.size,2);
  assert.equal(st.applyFromUi(plan),'applied');assert.equal(I.pick(m.get('paker-lang')==='system'?'':m.get('paker-lang'),['pl-PL','en']),language==='system'?'pl':language);
  assert.equal(m.get('paker-theme'),theme);assert.equal(m.get('paker-imei-history'),'SYNTHETIC-PRIVATE');assert.equal(m.get('paker-imei-consent'),'false');
  assert.deepEqual(Object.keys(JSON.parse(S.exportProfile(st.read().appearance))),['schemaVersion','kind','language','theme']);
 }
});
test('no change to IMEI privacy controls or service-worker identifier query handling',()=>{
 const sw=read('web/sw.js'),app=read('shared/app.js');
 assert.match(sw,/if \(u.search\) return/);assert.match(sw,/referrerPolicy:'no-referrer'/);
 assert.match(app,/history.replaceState\(null, '', location.pathname \+ location.hash\)/);
 assert.match(read('shared/index.html'),/name="referrer" content="no-referrer"/);
});

test('motion SDK is local, static first and cached offline, and installer respects reduced motion',()=>{
 const html=read('shared/index.html'),app=read('shared/app.js'),sw=read('web/sw.js');
 assert.ok(html.indexOf('paker-icon-motion.js')<html.indexOf('app.js'));
 assert.match(app,/src="icon\.png" data-anim="icon-anim\.webp"/);
 assert.match(app,/PakerIconMotion\.attach/);
 assert.match(app,/PakerIconMotion\.stopAll/);
 assert.match(sw,/'paker-icon-motion\.js'/);
 assert.match(sw,/paker-imei-v\d+/);
 assert.match(read('shared/style.css'),/prefers-reduced-motion: reduce/);
 assert.match(read('desktop/installer/imei.nsi'),/SystemParametersInfoW\(i 0x1042/);
});
test('motion SDK: one bounded playback; reduced motion, failure and background restore the static icon',()=>{
 const create=require('../shared/paker-icon-motion.js');
 let timer,change,visibility;const events={},media={matches:false,addEventListener(_,fn){change=fn;}};
 const img={src:'icon.png',getAttribute(k){return k==='src'?'icon.png':'icon-anim.webp';},closest(){return null;},addEventListener(k,fn){events[k]=fn;},contains(){return false;}};
 const doc={hidden:false,addEventListener(_,fn){visibility=fn;}};
 const motion=create({document:doc,matchMedia(){return media;},setTimeout(fn,ms){assert.equal(ms,1600);timer=fn;return 1;},clearTimeout(){timer=null;}});
 const root={querySelectorAll(){return [img];}};motion.attach(root);motion.attach(root);
 events.mouseenter();assert.equal(img.src,'icon-anim.webp');timer();assert.equal(img.src,'icon.png');
 events.touchstart();media.matches=true;change();assert.equal(img.src,'icon.png');
 events.mouseenter();assert.equal(img.src,'icon.png');media.matches=false;
 events.mouseenter();doc.hidden=true;visibility();assert.equal(img.src,'icon.png');doc.hidden=false;
 events.mouseenter();events.error();assert.equal(img.src,'icon.png');events.mouseenter();assert.equal(img.src,'icon.png');
});

