/* Image identification UI; input photos, OCR and similarity are kept in memory only. */
(function(root) {
  'use strict';
  const P = root.PakerPartsCore;
  root.PakerPartsUI = function({T, esc, openUrl, getJSON, toCanvas, findCodes, preprocess, enhance, clone}) {
    const $ = s => document.querySelector(s);
    const panel = $('#partsMain');
    const types = {
      all: T('Dowolna część'), charging: T('Płytka ładowania / USB'), board: T('Płyta główna'),
      flex: T('Taśma połączeniowa'), battery: T('Bateria'), back: T('Tył telefonu / obudowa'),
      screen: T('Wyświetlacz'), camera: T('Moduł aparatu'), laptop: T('Część laptopa')
    };
    panel.innerHTML = `
      <section class="card left"><h2>${T('Identyfikacja ze zdjęcia')}</h2><div class="pad grow">
      <p class="hint partHint">${T('Zrób zdjęcie całej części i zbliżenie oznaczeń. W miarę możliwości dodaj zdjęcie drugiej strony.')}</p>
      <label class="lbl" for="partType">${T('Rodzaj części')}</label>
      <select id="partType">${Object.keys(types).map(k=>'<option value="'+k+'">'+esc(types[k])+'</option>').join('')}</select>
      <div class="row partRow"><button class="btn pri" id="partPhoto">📷 ${T('Dodaj zdjęcie')}</button><button class="btn" id="partCam">🎥 ${T('Kamera')}</button><button class="btn" id="partClear">${T('Wyczyść')}</button></div>
      <input type="file" id="partFile" accept="image/*" hidden>
      <div id="partDrop" class="drop" role="button" tabindex="0">${T('Dodaj do 4 zdjęć tej samej części (lub przeciągnij je tutaj).')}</div>
      <div id="partVideoWrap" class="vwrap partVideo" hidden><video id="partVideo" playsinline muted></video><div class="vbar"><button class="btn pri" id="partShot">${T('Zrób zdjęcie')}</button><button class="btn" id="partCamOff">${T('Wyłącz kamerę')}</button></div></div>
      <div id="partPhotos" class="partPhotos"></div>
      <div id="partStatus" class="hint partHint" role="status" aria-live="polite"></div>
      <div class="partSection"><h3>${T('Odczytane oznaczenia')}</h3>
      <div id="partMarkings" class="row"></div>
      <label class="lbl partRow" for="partQuery">${T('Kod części lub model (sprawdź i popraw)')}</label>
      <input id="partQuery" maxlength="100" autocomplete="off" spellcheck="false" placeholder="SM-A525F / GH96-…">
      <p class="hint partHint">${T('Do internetu trafia tylko sprawdzone przez Ciebie zapytanie. Nie wpisuj IMEI ani numeru seryjnego.')}</p>
      <button class="btn pri partFull" id="partSearch">${T('Szukaj i porównaj zdjęcia')}</button>
      <div class="row partRow"><button class="btn" id="partGoogleImages">Google Images ↗</button><button class="btn" id="partLens">Google Lens ↗</button></div>
      <p class="hint partHint">${T('W Google Lens wybierz lub prześlij zdjęcie samodzielnie. Paker nie wysyła zdjęć do Google.')}</p></div>
      </div></section>
      <section class="card right"><h2>${T('Możliwe dopasowania')}</h2><div class="pad scroll">
      <p class="hint partHint">${T('Podobieństwo obrazu to wskazówka, nie pewność modelu ani potwierdzenie zgodności części.')}</p>
      <div id="partResults" aria-live="polite"></div>
      <div class="partSection"><h3>${T('Sprawdź dostępność w sklepach')}</h3>
      <p class="hint partHint">${T('Wyszukiwanie w trzech sklepach po kodzie lub modelu. Cenę, stan magazynowy i kompatybilność sprawdź na stronie sklepu.')}</p>
      <div id="partShops" class="partShops"></div></div>
      <div class="partSection"><h3>${T('Porównaj z własnym zdjęciem wzorcowym')}</h3>
      <input id="partRefName" maxlength="100" placeholder="${T('Model lub opis wzorca')}">
      <div class="row partRow"><button class="btn" id="partRefPick">${T('Dodaj zdjęcie wzorcowe')}</button><input type="file" id="partRefFile" accept="image/*" hidden></div></div>
      </div></section>`;
    let photos=[], refs=[], localRefs=[], active=false, busy=false, searching=false, loading=0, generation=0, queryEpoch=0, engine=null, stream=null, cameraEpoch=0, opening=false;
    const type=()=>$('#partType').value;
    const query=()=>P.safeQuery($('#partQuery').value);
    const status=msg=>{$('#partStatus').textContent=msg;};
    const stopCamera=()=>{
      const was=!!stream||opening; ++cameraEpoch; opening=false;
      if(stream) stream.getTracks().forEach(t=>t.stop());
      stream=null; $('#partVideo').srcObject=null; $('#partVideoWrap').hidden=true; return was;
    };
    const stop=()=>{
      const was=stopCamera()||busy||searching||loading>0;
      const wasSearching=searching; searching=false;
      ++generation; ++queryEpoch; busy=false; loading=0;
      if(engine){engine.close();engine=null;}
      if(was) status(T('Analiza przerwana.'));
      if(wasSearching) renderResults(T('Analiza przerwana.'));
      update();
      return was;
    };
    function update(){
      $('#partPhoto').disabled=photos.length+loading>=4||busy;
      $('#partCam').disabled=photos.length+loading>=4||busy;
      $('#partSearch').disabled=!photos.length||busy||searching||loading>0;
      $('#partRefPick').disabled=!photos.length||busy||localRefs.length>=8;
      renderShops();
    }
    function descriptor(canvas) {
      const c=toCanvas(canvas,160), g=c.getContext('2d');
      return P.describe(g.getImageData(0,0,c.width,c.height).data,c.width,c.height);
    }
    function imageFromFile(file) {
      return new Promise((resolve,reject)=>{
        if(!file || !file.size || file.size>25*1024*1024 || file.type && !/^image\//.test(file.type) && file.type!=='application/octet-stream') {reject(new Error('Invalid image'));return;}
        const url=URL.createObjectURL(file), image=new Image();
        const done=(err)=>{clearTimeout(timer);image.onload=image.onerror=null;URL.revokeObjectURL(url);if(err) reject(err);else resolve(image);};
        const timer=setTimeout(()=>done(new Error('Timeout')),15000);
        image.onload=()=>done(!image.naturalWidth||image.naturalWidth*image.naturalHeight>40000000?new Error('Size'):null);
        image.onerror=()=>done(new Error('Decode'));image.src=url;
      });
    }
    function renderPhotos() {
      $('#partPhotos').innerHTML=photos.map((p,i)=>`<div class="partThumb"><img alt="${T('Zdjęcie')} ${i+1}" src="${p.preview}"><div class="row"><button class="btn sm" data-part-remove="${i}" aria-label="${T('Usuń zdjęcie')} ${i+1}">✕</button><button class="btn sm" data-part-export="${i}">${T('Udostępnij zdjęcie')}</button></div></div>`).join('');
      $('#partPhotos').querySelectorAll('[data-part-remove]').forEach(b=>b.onclick=()=>{
        stop();photos.splice(+b.dataset.partRemove,1);refs=[];renderPhotos();renderMarkings();renderResults();update();
      });
      $('#partPhotos').querySelectorAll('[data-part-export]').forEach(b=>b.onclick=()=>exportPhoto(photos[+b.dataset.partExport]));
    }
    function exportPhoto(p){
      if(!p) return;
      if(root.PakerAndroid && root.PakerAndroid.sharePartPhoto) {
        if(!root.PakerAndroid.sharePartPhoto(p.preview)) status(T('Nie udało się udostępnić zdjęcia.'));
        return;
      }
      const a=document.createElement('a');a.href=p.preview;a.download='paker-part.jpg';document.body.appendChild(a);a.click();a.remove();
    }
    function renderMarkings(){
      const codes=[...new Set(photos.flatMap(p=>p.markings||[]))].slice(0,32);
      $('#partMarkings').innerHTML=codes.length?codes.map((v,i)=>`<button class="cand" data-part-code="${i}">${esc(v)}</button>`).join(''):'<span class="mut">'+T('Brak odczytanych oznaczeń. Możesz wyszukać po wyglądzie.')+'</span>';
      $('#partMarkings').querySelectorAll('[data-part-code]').forEach(b=>b.onclick=()=>{ $('#partQuery').value=codes[+b.dataset.partCode];changedQuery(); });
    }
    function renderShops(){
      const el=$('#partShops');if(!el) return;
      const shops=P.shopLinks(type(),$('#partQuery').value);
      el.innerHTML=shops.length?shops.map((s,i)=>`<div class="partShop"><strong>${esc(s.name)}</strong><button class="btn sm" data-part-shop="${i}">${T('Sprawdź dostępność')} ↗</button><button class="lnk" data-part-home="${i}">${esc(s.host)} ↗</button></div>`).join(''):'<p class="mut">'+T('Wybierz odczytane oznaczenie lub wpisz model, aby wyszukać część w sklepach.')+'</p>';
      el.querySelectorAll('[data-part-shop]').forEach(b=>b.onclick=()=>openUrl(shops[+b.dataset.partShop].url));
      el.querySelectorAll('[data-part-home]').forEach(b=>b.onclick=()=>openUrl(shops[+b.dataset.partHome].home));
    }
    function plain(value){
      // Attribution returned as HTML: keep inert text, never inject third-party markup.
      const t=document.createElement('template');t.innerHTML=String(value||'');return t.content.textContent.trim().slice(0,500);
    }
    function renderResults(msg){
      const ranked=P.rank(photos.map(p=>p.descriptor),[...refs,...localRefs]).slice(0,12);
      $('#partResults').innerHTML=(msg?'<p class="hint partHint">'+esc(msg)+'</p>':'')+(ranked.length?ranked.map((r,i)=>`
        <article class="partResult"><img src="${esc(r.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">
        <div><strong>${esc(r.title)}</strong><div class="partScore">${r.score===null?T('Brak porównania obrazu'):T('Podobieństwo obrazu')+': '+r.score+'/100'}</div>
        ${r.source?'<p class="hint partHint">'+esc([plain(r.attribution||r.artist),r.license].filter(Boolean).join(' · '))+'</p>':''}
        <div class="row">${r.source?'<button class="lnk" data-part-source="'+i+'">'+T('Źródło zdjęcia')+' ↗</button>':''}<button class="lnk" data-part-use="${i}">${T('Użyj jako zapytania')}</button></div>
        </div></article>`).join(''):'<p class="mut">'+T('Dodaj zdjęcie i wyszukaj pasujące części. Wyniki pojawią się tutaj.')+'</p>');
      $('#partResults').querySelectorAll('[data-part-source]').forEach(b=>b.onclick=()=>openUrl(ranked[+b.dataset.partSource].source));
      $('#partResults').querySelectorAll('[data-part-use]').forEach(b=>b.onclick=()=>{ $('#partQuery').value=ranked[+b.dataset.partUse].title.slice(0,100);++queryEpoch;searching=false;update();$('#partQuery').focus(); });
    }
    function changedQuery(){++queryEpoch;searching=false;refs=[];renderResults();update();}
    async function addPhoto(canvas, expected=generation, visualSource=canvas){
      if(!active||expected!==generation||photos.length>=4)return;
      const p={preview:toCanvas(canvas,1500).toDataURL('image/jpeg',.84),descriptor:descriptor(visualSource),markings:[]};
      photos.push(p);refs=[];searching=false;++queryEpoch;renderPhotos();renderMarkings();renderResults();busy=true;update();status(T('Rozpoznaję tekst…'));
      const id=generation;
      const add=text=>{p.markings=[...new Set([...p.markings,...P.markings(text)])].slice(0,24);};
      let partial=false;
      try{
        try{(await findCodes(canvas,true)).forEach(add);}catch(_){partial=true;}
        if(!active||id!==generation)return;
        engine=new root.PakerLocalOCR(); await engine.init();
        if(id!==generation)return;
        for(const pass of [()=>clone(canvas),()=>preprocess(clone(canvas)),()=>enhance(clone(canvas),true,1)]){
          if(id!==generation)return;
          const result=await engine.recognize(pass());if(id!==generation)return;add(result.text);
        }
      }catch(_){partial=true;}
      finally{
        if(id===generation){
          if(engine)engine.close();engine=null;busy=false;renderMarkings();
          if (!$('#partQuery').value.trim() && p.markings.length===1 && P.safeQuery(p.markings[0])) $('#partQuery').value=p.markings[0];
          update();
          status(partial?T('Odczyt oznaczeń niepełny. Porównanie obrazu pozostaje dostępne.'):p.descriptor?T('Zdjęcie gotowe do porównania.'):T('Za mało szczegółów obrazu. Dodaj ostrzejsze zdjęcie.'));
        }
      }
    }
    async function loadPhoto(file){
      if(!active||busy||photos.length+loading>=4)return;
      stopCamera();const id=generation;loading++;update();
      try{
        const im=await imageFromFile(file);
        if(id!==generation||!active)return;
        // Describe the decoded source directly, just as for remote references; avoid double resampling.
        await addPhoto(toCanvas(im,1800),id,im);
      }catch(_){if(id===generation)status(T('Nie udało się odczytać zdjęcia.'));}
      finally{if(id===generation){loading--;update();}}
    }
    async function camera(){
      if(stream||opening){stopCamera();return;}
      if(!active||busy||photos.length+loading>=4)return;
      opening=true;const id=++cameraEpoch;
      try{
        const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
        if(!active||id!==cameraEpoch){s.getTracks().forEach(t=>t.stop());return;}
        opening=false;stream=s;const v=$('#partVideo');v.srcObject=s;$('#partVideoWrap').hidden=false;await v.play();
        s.getVideoTracks().forEach(t=>t.addEventListener('ended',()=>{if(id===cameraEpoch)stopCamera();}));
      }catch(_){if(id===cameraEpoch){stopCamera();status(T('Nie udało się włączyć kamery.'));}}
    }
    async function refDescriptor(url){
      return new Promise(resolve=>{
        const im=new Image();im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';
        let done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);im.onload=im.onerror=null;resolve(v);};
        const timer=setTimeout(()=>{im.removeAttribute('src');finish(null);},9000);
        im.onload=()=>{try{finish(descriptor(im));}catch(_){finish(null);}};
        im.onerror=()=>finish(null);im.src=url;
      });
    }
    async function search(){
      const q=query(), plan=P.queryPlan(type(),$('#partQuery').value);
      if(q===null||!plan.length){status(T('Usuń prywatne identyfikatory z zapytania.'));return;}
      if(!photos.length||searching)return;
      searching=true;update();const id=++queryEpoch;refs=[];renderResults(T('Szukam zdjęć porównawczych…'));
      const seen=new Set(), candidates=[];
      let unavailable=false;
      // Use only reviewed query and the selected generic part type; source photos stay local.
      await Promise.all(plan.map(async term=>{
        try{
          const url='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch='+encodeURIComponent(term+' filetype:bitmap')+'&prop=imageinfo&iiprop=url%7Cmime%7Cextmetadata&iiurlwidth=360&iiextmetadatafilter=Artist%7CAttribution%7CLicenseShortName%7CAttributionRequired&format=json&formatversion=2&origin=*';
          const data=await getJSON(url,12000);
          if(id!==queryEpoch||!active)return;
          if(data.error)throw new Error('API error');
          for(const row of P.candidates(data)){if(!seen.has(row.source)){seen.add(row.source);candidates.push(row);}}
        }catch(_){unavailable=true;}
      }));
      if(id!==queryEpoch||!active)return;
      if(!candidates.length){searching=false;update();renderResults(unavailable?T('Źródło zdjęć niedostępne. Spróbuj Google Lens lub dodaj własny wzorzec.'):T('Nie znaleziono zdjęć w katalogu Wikimedia. Spróbuj Google Lens lub dodaj własny wzorzec.'));return;}
      // Bound concurrent image downloads. Only CORS-readable photos receive a visual score.
      const rows=candidates.slice(0,24);
      for(let i=0;i<rows.length;i+=4){
        if(id!==queryEpoch||!active)return;
        await Promise.all(rows.slice(i,i+4).map(async r=>{r.descriptor=await refDescriptor(r.img);}));
      }
      if(id!==queryEpoch||!active)return;
      refs=rows;searching=false;update();
      renderResults(rows.some(r=>r.descriptor)?T('Wyniki Wikimedia Commons (nazwy pochodzą ze źródeł).'):T('Zdjęcia znaleziono, ale nie można porównać ich pikseli.'));
    }
    async function loadRef(file){
      const name=$('#partRefName').value.trim(), id=generation;
      if(!active||!photos.length||!name||localRefs.length>=8){status(T('Wpisz model lub opis wzorca.'));return;}
      try{
        const img=await imageFromFile(file);
        if(!active||id!==generation||localRefs.length>=8)return;
        const c=toCanvas(img,1200);localRefs.push({title:name,img:c.toDataURL('image/jpeg',.75),descriptor:descriptor(img)});
        renderResults();update();
      }catch(_){if(id===generation)status(T('Nie udało się odczytać zdjęcia.'));}
    }
    $('#partPhoto').onclick=()=>$('#partFile').click();
    $('#partFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)loadPhoto(f);};
    $('#partDrop').onclick=()=>$('#partPhoto').click();
    $('#partDrop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#partPhoto').click();}};
    $('#partCam').onclick=camera;$('#partCamOff').onclick=stopCamera;
    $('#partShot').onclick=()=>{try{const v=$('#partVideo');if(!v.videoWidth||!v.videoHeight)return;const c=toCanvas(v,1800);stopCamera();addPhoto(c);}catch(_){status(T('Nie udało się odczytać zdjęcia.'));}};
    $('#partClear').onclick=()=>{stop();photos=[];refs=[];localRefs=[];$('#partQuery').value='';$('#partRefName').value='';status('');renderPhotos();renderMarkings();renderResults();update();};
    $('#partQuery').oninput=changedQuery;$('#partType').onchange=changedQuery;$('#partSearch').onclick=search;
    $('#partGoogleImages').onclick=()=>{const p=P.queryPlan(type(),$('#partQuery').value);if(p.length)openUrl('https://www.google.com/search?tbm=isch&q='+encodeURIComponent(p[0]));else status(T('Usuń prywatne identyfikatory z zapytania.'));};
    $('#partLens').onclick=()=>openUrl('https://lens.google.com/');
    $('#partRefPick').onclick=()=>$('#partRefFile').click();
    $('#partRefFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)loadRef(f);};
    panel.addEventListener('dragover',e=>{e.preventDefault();$('#partDrop').classList.add('over');});
    panel.addEventListener('dragleave',()=>$('#partDrop').classList.remove('over'));
    panel.addEventListener('drop',async e=>{e.preventDefault();$('#partDrop').classList.remove('over');for(const file of Array.from(e.dataTransfer.files).slice(0,4)){if(!active)break;await loadPhoto(file);}});
    document.addEventListener('paste',e=>{if(!active)return;for(const item of Array.from(e.clipboardData?.items||[])){if(item.kind==='file'&&/^image\//.test(item.type)){e.preventDefault();loadPhoto(item.getAsFile());break;}}});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera();});
    window.addEventListener('pagehide',stop);
    renderMarkings();renderResults();update();
    return { enter:()=>{active=true;update();}, leave:()=>{active=false;stop();}, stop };
  };
})(window);
