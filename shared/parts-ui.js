/* Zakładka „Część”: zdjęcie -> odczytany kod -> co to jest i do czego pasuje. Zdjęcia i odczyt zostają w pamięci urządzenia. */
(function(root) {
  'use strict';
  const P = root.PakerPartsCore;
  root.PakerPartsUI = function({T, esc, openUrl, getJSON, toCanvas, findCodes, enhance, clone, toast, copy}) {
    const $ = s => document.querySelector(s);
    const panel = $('#partsMain');
    const android = root.PakerAndroid || null;
    const touch = !!android || !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
    const types = {
      all: T('Dowolna część'), battery: T('Bateria'), screen: T('Wyświetlacz'), charging: T('Płytka ładowania / USB'), board: T('Płyta główna'),
      flex: T('Taśma połączeniowa'), back: T('Tył telefonu / obudowa'), camera: T('Moduł aparatu'), laptop: T('Część laptopa')
    };
    const HIT = {
      battery: {ico:'🔋', name:T('Bateria'), type:'battery'}, panel: {ico:'🖥️', name:T('Matryca laptopa'), type:'laptop'},
      laptopBoard: {ico:'🧩', name:T('Płyta główna'), type:'laptop'}, screen: {ico:'📱', name:T('Wyświetlacz'), type:'screen'},
      part: {ico:'🔧', name:T('Część'), type:'all'}, model: {ico:'📱', name:T('Model'), type:'all'}
    };
    panel.innerHTML = `
      <section class="card left"><div class="pad grow">
        <div id="partIntro" class="partIntro"><div class="partIco" aria-hidden="true">🔎</div><h2>${T('Co to za część?')}</h2>
          <p>${T('Sfotografuj napisy na części. Program odczyta kod i poda, do czego ona pasuje.')}</p></div>
        <div id="partPhotos" class="partPhotos"></div>
        <div id="partWork" class="partWork" hidden><div class="prog" role="progressbar" aria-label="OCR" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="partBar"></i></div>
          <button class="btn sm" id="partStop">${T('Przerwij')}</button></div>
        <div id="partStatus" class="partStatus" role="status" aria-live="polite"></div>
        <div class="bigrow" id="partButtons">
          <button class="btn pri big" id="partCam"><span aria-hidden="true">📷</span>${T('Zrób zdjęcie')}</button>
          <button class="btn big" id="partPhoto"><span aria-hidden="true">🖼️</span>${T('Z galerii')}</button>
        </div>
        <input type="file" id="partFile" accept="image/*" hidden><input type="file" id="partShotFile" accept="image/*" capture="environment" hidden>
        <p class="hint center" id="partTip">${T('Najlepiej z bliska i ostro, bez odblasków. Zdjęcie może być obrócone.')}</p>
        ${touch ? '' : `<div id="partDrop" class="drop">${T('Dodaj do 4 zdjęć tej samej części (lub przeciągnij je tutaj).')}</div>`}
        <div id="partVideoWrap" class="vwrap partVideo" hidden><video id="partVideo" playsinline muted></video><div class="vbar"><button class="btn pri" id="partShot">${T('Zrób zdjęcie')}</button><button class="btn" id="partCamOff">${T('Wyłącz kamerę')}</button></div></div>
      </div></section>
      <section class="card right" id="partResultCard" hidden><div class="pad scroll">
        <div id="partResults" aria-live="polite"></div>
        <div class="partFind"><label class="lbl" for="partQuery">${T('Kod części lub model (sprawdź i popraw)')}</label>
          <div class="inrow"><input id="partQuery" maxlength="100" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="BN59, EB-BA525ABY, SM-A525F…"></div>
          <div id="partMarkings" class="cands"></div></div>
        <div class="partFind" id="partShopBox"><h3>${T('Sprawdź dostępność w sklepach')}</h3><div id="partShops" class="partShops"></div>
          <button class="btn wide" id="partGoogleImages">${T('Zobacz zdjęcia w Google')} ↗</button></div>
        <div class="partFind"><button class="btn wide" id="partLens">${T('Szukaj zdjęciem w Google Lens')} ↗</button>
          <p class="note">${T('To zdjęcie trafi do Google dopiero po naciśnięciu przycisku.')}</p></div>
        <details class="partFind"><summary>${T('Porównaj z własnym zdjęciem wzorcowym')}</summary>
          <label class="lbl" for="partType">${T('Rodzaj części')}</label>
          <select id="partType">${Object.keys(types).map(k=>'<option value="'+k+'">'+esc(types[k])+'</option>').join('')}</select>
          <label class="lbl partRow" for="partRefName">${T('Model lub opis wzorca')}</label><input id="partRefName" maxlength="100">
          <button class="btn partRow" id="partRefPick">${T('Dodaj zdjęcie wzorcowe')}</button><input type="file" id="partRefFile" accept="image/*" hidden>
          <div id="partRefs"></div><p class="note">${T('Podobieństwo obrazu to wskazówka, nie pewność modelu ani potwierdzenie zgodności części.')}</p></details>
      </div></section>`;
    let photos=[], localRefs=[], active=false, busy=false, loading=0, generation=0, engine=null, stream=null, cameraEpoch=0, opening=false, models=null, edited=false, found={hits:[],facts:{}};
    const loadModels=()=>models?Promise.resolve(models):getJSON('tac/models.json',15000).then(m=>(models=m)).catch(()=>null);
    const type=()=>$('#partType').value;
    const status=msg=>{$('#partStatus').textContent=msg;};
    const bar=f=>{const n=Math.round(f*100);$('#partBar').style.width=n+'%';$('#partBar').parentElement.setAttribute('aria-valuenow',String(n));};
    const stopCamera=()=>{
      const was=!!stream||opening; ++cameraEpoch; opening=false;
      if(stream) stream.getTracks().forEach(t=>t.stop());
      stream=null; $('#partVideo').srcObject=null; $('#partVideoWrap').hidden=true; return was;
    };
    const stop=()=>{
      const cam=stopCamera(), work=busy||loading>0;
      ++generation; busy=false; loading=0;
      if(engine){engine.close();engine=null;}
      if(work) {status(T('Analiza przerwana.'));render(true);}
      update();
      return cam||work;
    };
    function update(){
      const full=photos.length+loading>=4, any=photos.length>0;
      $('#partPhoto').disabled=$('#partCam').disabled=full||busy;
      $('#partWork').hidden=!(busy||loading>0);
      $('#partButtons').hidden=busy||loading>0||full;
      $('#partButtons').classList.toggle('again',any);
      $('#partIntro').hidden=any||loading>0;
      $('#partTip').hidden=busy||loading>0||any&&found.hits.some(h=>h.exact);
      $('#partRefPick').disabled=!any||busy||localRefs.length>=8;
      renderShops();
    }
    function descriptor(canvas) {
      const c=toCanvas(canvas,160), g=c.getContext('2d');
      return P.describe(g.getImageData(0,0,c.width,c.height).data,c.width,c.height);
    }
    function imageFromFile(file) {
      return new Promise((resolve,reject)=>{
        if(!file || !file.size || file.size>40*1024*1024 || file.type && !/^image\//.test(file.type) && file.type!=='application/octet-stream') {reject(new Error('Invalid image'));return;}
        const url=URL.createObjectURL(file), image=new Image();
        const done=(err)=>{clearTimeout(timer);image.onload=image.onerror=null;if(err){URL.revokeObjectURL(url);reject(err);}else{setTimeout(()=>URL.revokeObjectURL(url),30000);resolve(image);}};
        const timer=setTimeout(()=>done(new Error('Timeout')),20000);
        // Aparaty 50 Mpx są w porządku: obraz od razu zmniejszamy przy rysowaniu.
        image.onload=()=>done(!image.naturalWidth||image.naturalWidth*image.naturalHeight>110000000?new Error('Size'):null);
        image.onerror=()=>done(new Error('Decode'));image.src=url;
      });
    }
    function renderPhotos() {
      $('#partPhotos').innerHTML=photos.map((p,i)=>`<div class="partThumb"><img alt="${T('Zdjęcie')} ${i+1}" src="${p.preview}"><button class="partDel" data-part-remove="${i}" aria-label="${T('Usuń zdjęcie')} ${i+1}">✕</button></div>`).join('')
        +(photos.length?`<button class="btn sm partNew" id="partClear">${T('Nowa część')}</button>`:'');
      $('#partPhotos').querySelectorAll('[data-part-remove]').forEach(b=>b.onclick=()=>{
        stop();photos.splice(+b.dataset.partRemove,1);if(!photos.length){clear();return;}
        status('');renderPhotos();analyse();render(true);update();
      });
      if(photos.length) $('#partClear').onclick=clear;
    }
    function clear(){
      stop();photos=[];localRefs=[];edited=false;found={hits:[],facts:{}};$('#partQuery').value='';$('#partRefName').value='';$('#partType').value='all';status('');
      renderPhotos();render(false);renderRefs();update();
    }
    const allText=()=>photos.map(p=>p.text).join('\n');
    function analyse(){
      found=P.identify(allText(),models,photos.map(p=>p.sure).join('\n'));
      const h=found.hits[0];
      if(!edited){
        $('#partType').value=h?HIT[h.type].type:found.facts.battery?'battery':'all';
        const codes=markings();
        $('#partQuery').value=h?(h.label||h.code):codes.length===1&&P.safeQuery(codes[0])?codes[0]:'';
      }
      // Ten sam niepewny odczyt po raz drugi: dalsze przebiegi już nic nie zmienią.
      return !!(h&&(h.exact||h.type==='battery'&&h.n>=2&&found.hits.length===1));
    }
    const markings=()=>[...new Set(photos.flatMap(p=>P.markings(p.sure)))].filter(c=>!/^(?:\d+(?:[.,]\d+)?(?:WH|V|MAH|A|W|MM)|(?:19|20)\d{6})$/.test(c)).slice(0,10);
    const card=(ico,title,sub,body)=>`<article class="partHit"><div class="partHead"><span class="partIco sm" aria-hidden="true">${ico}</span><div><small>${esc(sub)}</small><strong>${esc(title)}</strong></div></div>${body}</article>`;
    function render(done){
      const show=photos.length>0&&(done||found.hits.length>0);
      $('#partResultCard').hidden=!show;
      if(!show){$('#partResults').innerHTML='';return;}
      const f=found.facts, chips=x=>x.filter(Boolean).map(v=>`<span class="chip">${esc(v)}</span>`).join('');
      if(found.hits.length){
        // Najpewniejszy odczyt na wierzchu; przy niepewnym pokazujemy wszystkie możliwości.
        const first=found.hits[0], list=first.exact?[first]:found.hits.filter(h=>h.type===first.type);
        $('#partResults').innerHTML=list.map(h=>{
          const v=HIT[h.type], names=h.models.map(m=>h.brand&&m.toLowerCase().startsWith(h.brand.toLowerCase()+' ')?m.slice(h.brand.length+1):m);
          return card(v.ico,h.label||h.code,[v.name,h.brand].filter(Boolean).join(' · '),
            `<div class="chips">${chips([h.size,h.type==='battery'?f.mah:'',h.type==='battery'?f.volt:''])}</div>`
            +(names.length?`<h3>${T('Pasuje do')}</h3><ul class="partFits">${names.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:`<p class="note">${T('Kodu nie ma w bazie programu. Sprawdź go w internecie.')}</p>`)
            +(h.exact?'':`<div class="alert warn">${T('Kod odczytany niepewnie – porównaj z napisem na części.')} (${esc(h.read)})</div>`)
            +`<button class="btn sm" data-part-copy="${esc(h.label||h.code)}">⧉ ${T('Kopiuj')}</button>`);
        }).join('')+(first.models.length?`<p class="note">${T('Lista urządzeń pochodzi z danych sklepów z częściami. Przed zakupem porównaj kod i złącze.')}</p>`:'');
      } else {
        $('#partResults').innerHTML=card(f.battery?'🔋':'❔',f.battery?T('Bateria'):T('Nie rozpoznałem tej części'),f.battery?T('Nie rozpoznałem tej części'):'',
          `<div class="chips">${chips([f.mah,f.volt])}</div><p>${T('Dodaj ostrzejsze zdjęcie samego napisu albo poszukaj po wyglądzie w Google Lens.')}</p>`);
      }
      $('#partLens').classList.toggle('pri',!found.hits.length);
      $('#partResults').querySelectorAll('[data-part-copy]').forEach(b=>b.onclick=async()=>{if(await copy(b.dataset.partCopy))toast(T('Skopiowano'));});
      const codes=(found.hits[0]&&found.hits[0].exact?[]:markings()).filter(c=>!found.hits.some(h=>h.read===c||h.code===c||h.label===c));
      $('#partMarkings').innerHTML=codes.length?`<span class="mut small">${T('Inne odczytane napisy')}</span>`+codes.map((v,i)=>`<button class="cand" data-part-code="${i}">${esc(v)}</button>`).join(''):'';
      $('#partMarkings').querySelectorAll('[data-part-code]').forEach(b=>b.onclick=()=>{$('#partQuery').value=codes[+b.dataset.partCode];edited=true;renderShops();});
    }
    function renderShops(){
      const el=$('#partShops'), q=$('#partQuery').value.trim(), shops=P.shopLinks(type(),q);
      $('#partShopBox').hidden=!q;
      el.innerHTML=q&&!shops.length?`<p class="alert warn">${T('Usuń prywatne identyfikatory z zapytania.')}</p>`:shops.map((s,i)=>`<button class="btn" data-part-shop="${i}">${esc(s.name)} ↗</button>`).join('');
      $('#partGoogleImages').hidden=!shops.length;
      el.querySelectorAll('[data-part-shop]').forEach(b=>b.onclick=()=>openUrl(shops[+b.dataset.partShop].url));
    }
    function renderRefs(){
      const rows=P.rank(photos.map(p=>p.descriptor),localRefs);
      $('#partRefs').innerHTML=rows.map(r=>`<article class="partResult"><img src="${esc(r.img)}" alt=""><div><strong>${esc(r.title)}</strong><div class="partScore">${r.score===null?T('Brak porównania obrazu'):T('Podobieństwo obrazu')+': '+r.score+'/100'}</div></div></article>`).join('');
    }
    async function addPhoto(src, expected=generation){
      if(!active||expected!==generation||photos.length>=4)return;
      const full=toCanvas(src,4000);
      const p={preview:toCanvas(full,1600).toDataURL('image/jpeg',.86),descriptor:descriptor(src),text:'',sure:''};
      photos.push(p);busy=true;bar(.03);renderPhotos();render(false);renderRefs();update();status(T('Rozpoznaję tekst…'));
      const id=generation, alive=()=>id===generation&&active;
      let failed=false;
      const add=text=>{if(!alive())return true;p.text+='\n'+text;const sure=analyse();render(false);renderShops();return sure;};
      try{
        await loadModels();
        if(!alive())return;
        let sure=false;
        try{for(const code of await findCodes(toCanvas(full,2000),true)){p.sure+='\n'+code;sure=add(code)||sure;}}catch(_){/* OCR czyta dalej */}
        if(!alive())return;
        if(!sure){
          engine=new root.PakerLocalOCR(); await engine.init();
          if(!alive())return;
          await root.PakerPartsOCR.read(full,{engine,enhance,clone,alive,onStep:bar,onText:(text,words)=>{
            p.sure+='\n'+words.filter(w=>w.conf>=70).map(w=>w.text).join('\n');return add(text);
          }});
        }
      }catch(_){failed=true;}
      finally{
        if(id===generation){
          if(engine)engine.close();engine=null;busy=false;bar(1);
          analyse();render(true);update();
          status(failed&&!found.hits.length?T('Nie udało się odczytać zdjęcia.'):'');
          if(root.matchMedia&&root.matchMedia('(max-width: 860px)').matches)setTimeout(()=>$('#partResultCard').scrollIntoView({behavior:'smooth',block:'start'}),60);
        }
      }
    }
    async function loadPhoto(file){
      if(!active||busy||photos.length+loading>=4)return;
      stopCamera();const id=generation;loading++;bar(.01);update();status(T('Rozpoznaję tekst…'));
      let im=null;
      try{im=await imageFromFile(file);}catch(_){if(id===generation)status(T('Nie udało się odczytać zdjęcia.'));}
      if(id!==generation)return;
      loading--;update();
      if(im&&active)try{await addPhoto(im,id);}catch(_){if(id===generation){busy=false;update();status(T('Nie udało się odczytać zdjęcia.'));}}
    }
    async function camera(){
      // Na telefonie zdjęcie robi aplikacja aparatu: pełna rozdzielczość i ostrzenie, których podgląd wideo nie ma.
      if(touch&&!(android&&android.hasCamera&&!android.hasCamera())){$('#partShotFile').click();return;}
      if(stream||opening){stopCamera();return;}
      if(!active||busy||photos.length+loading>=4)return;
      opening=true;const id=++cameraEpoch;
      try{
        const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:3840},height:{ideal:2160}},audio:false});
        if(!active||id!==cameraEpoch){s.getTracks().forEach(t=>t.stop());return;}
        opening=false;stream=s;const v=$('#partVideo');v.srcObject=s;$('#partVideoWrap').hidden=false;await v.play();
        s.getVideoTracks().forEach(t=>t.addEventListener('ended',()=>{if(id===cameraEpoch)stopCamera();}));
      }catch(_){if(id===cameraEpoch){stopCamera();status(T('Nie udało się włączyć kamery.'));}}
    }
    async function lens(){
      const p=photos[photos.length-1];if(!p)return;
      if(android&&android.openLens){if(!android.openLens(p.preview))status(T('Nie udało się udostępnić zdjęcia.'));return;}
      // Przeglądarka i komputer: zdjęcie do schowka, wklejenie w Lens; bez schowka – zapis pliku.
      try{
        const im=new Image();im.src=p.preview;await im.decode();
        const blob=await new Promise(r=>toCanvas(im,1600).toBlob(r,'image/png'));
        await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
        toast(T('Zdjęcie skopiowane – wklej je w Google Lens (Ctrl+V).'));
      }catch(_){const a=document.createElement('a');a.href=p.preview;a.download='paker-part.jpg';document.body.appendChild(a);a.click();a.remove();}
      openUrl('https://lens.google.com/');
    }
    async function loadRef(file){
      const name=$('#partRefName').value.trim(), id=generation;
      if(!active||!photos.length||!name||localRefs.length>=8){toast(T('Wpisz model lub opis wzorca.'));return;}
      try{
        const img=await imageFromFile(file);
        if(!active||id!==generation||localRefs.length>=8)return;
        localRefs.push({title:name,img:toCanvas(img,1200).toDataURL('image/jpeg',.75),descriptor:descriptor(img)});
        renderRefs();update();
      }catch(_){if(id===generation)toast(T('Nie udało się odczytać zdjęcia.'));}
    }
    const picked=fn=>e=>{const f=e.target.files[0];e.target.value='';if(f)fn(f);};
    $('#partPhoto').onclick=()=>$('#partFile').click();
    $('#partFile').onchange=picked(loadPhoto);$('#partShotFile').onchange=picked(loadPhoto);
    $('#partCam').onclick=camera;$('#partCamOff').onclick=stopCamera;$('#partStop').onclick=stop;
    $('#partShot').onclick=()=>{try{const v=$('#partVideo');if(!v.videoWidth||!v.videoHeight)return;const c=toCanvas(v,4000);stopCamera();addPhoto(c);}catch(_){status(T('Nie udało się odczytać zdjęcia.'));}};
    $('#partQuery').oninput=()=>{edited=true;renderShops();};$('#partType').onchange=renderShops;
    $('#partGoogleImages').onclick=()=>{const q=P.searchText(type(),$('#partQuery').value);if(q)openUrl('https://www.google.com/search?tbm=isch&q='+encodeURIComponent(q));};
    $('#partLens').onclick=lens;
    $('#partRefPick').onclick=()=>$('#partRefFile').click();$('#partRefFile').onchange=picked(loadRef);
    const drop=$('#partDrop');
    if(drop){
      drop.onclick=()=>$('#partPhoto').click();
      panel.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('over');});
      panel.addEventListener('dragleave',()=>drop.classList.remove('over'));
      panel.addEventListener('drop',async e=>{e.preventDefault();drop.classList.remove('over');for(const file of Array.from(e.dataTransfer.files).slice(0,4)){if(!active)break;await loadPhoto(file);}});
    }
    document.addEventListener('paste',e=>{if(!active)return;for(const item of Array.from(e.clipboardData?.items||[])){if(item.kind==='file'&&/^image\//.test(item.type)){e.preventDefault();loadPhoto(item.getAsFile());break;}}});
    // Wyjście z programu wyłącza tylko kamerę. Odczyt zdjęcia trwa dalej i wynik czeka po powrocie.
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera();});
    window.addEventListener('pagehide',stop);
    render(false);update();
    return { enter:()=>{active=true;update();loadModels();}, leave:()=>{stop();active=false;}, stop, pause:stopCamera };
  };
})(window);
