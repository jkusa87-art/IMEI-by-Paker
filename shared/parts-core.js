/* Local evidence extraction and image similarity. Scores are heuristic, not model probabilities. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./parts-data.js'));
  else root.PakerPartsCore = factory(root.PakerPartsData);
})(typeof self !== 'undefined' ? self : this, function(DATA) {
  'use strict';
  const SIZE = 24;
  function markings(text) {
    const results = new Set();
    for (const raw of String(text || '').split(/[\r\n]+/).slice(0, 100)) {
      // Do not propose serials, MAC addresses, IMEI, QR URLs or contact details as part queries.
      if (/\b(?:imei\d*|imsi|iccid|meid|serial(?:\s*number)?|s\s*\/\s*n|sn|mac|e-?mail)\b|https?:|@|\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/i.test(raw)) continue;
      for (const match of raw.toUpperCase().match(/[A-Z0-9][A-Z0-9._/-]{2,}/g) || []) {
        const token = match.replace(/[._/-]+$/, '');
        if (token.length>32 || token.length<4 && !/^[A-Z]\d{2}$/.test(token) || !/\d/.test(token) || /\d{11,}/.test(token.replace(/[._/-]/g,''))) continue;
        if (!/[A-Z]/.test(token) && !/^\d{5,10}$/.test(token)) continue;
        if (/^(?:19|20)\d{2}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(token)) continue;
        results.add(token);
        if (results.size >= 24) return [...results];
      }
    }
    return [...results];
  }
  function safeQuery(value) {
    const q = String(value || '').trim().replace(/\s+/g,' ');
    if (q.length > 100 || /[\x00-\x1f<>@]|https?:|\b(?:imei\d*|imsi|iccid|meid|serial(?:\s*number)?|s\s*\/\s*n|sn|mac)\b|\d{11,}/i.test(q.replace(/(\d)[\s.-]+(?=\d)/g,'$1'))) return null;
    return q;
  }
  const TYPE_WORD = {all:'',charging:'ładowania',board:'płyta',flex:'taśma',battery:'bateria',back:'klapka',screen:'wyświetlacz',camera:'kamera',speaker:'głośnik',sim:'sim',laptop:'',frame:'korpus',glass:'szkło kamery',finger:'czytnik',buttons:'taśma przycisków',vibra:'wibracja',antenna:'antena'};
  const enc = encodeURIComponent;
  // Wyszukiwarki samych sklepów: tam są zdjęcia części, ceny i stany. Otwiera je użytkownik; program ich nie pobiera.
  const SHOPS = [
    {name:'GSMOK',host:'gsmok.pl',find:q=>'https://gsmok.pl/search?search_phrase='+enc(q)+'&submit_search=Szukaj'},
    {name:'Parts-Store',host:'parts-store.pl',find:q=>'https://parts-store.pl/search.php?text='+enc(q)},
    {name:'GSM-CLUB',host:'gsm-club.pl',find:q=>'https://gsm-club.pl/szukaj?controller=search&search_query='+enc(q)}
  ];
  /* Sklepy opisują części krótkim symbolem („A326”) albo nazwą („Redmi Note 10”). Kod części wystarcza sam. */
  function searchText(type, text) {
    const q=safeQuery(text);
    if(!q || !Object.prototype.hasOwnProperty.call(TYPE_WORD,type)) return '';
    const sm=/^(?:Samsung\s+)?(?:SM-)?([A-Z]\d{3})[A-Z]?\d?(?:\/DS)?$/i.exec(q);
    const model=sm?sm[1].toUpperCase():q.replace(/^(?:Samsung(?:\s+Galaxy)?|Xiaomi(?=\s+(?:Redmi|Poco|Mi))|Apple)\s+/i,'');
    const isCode=!sm&&/^[A-Za-z0-9._/-]+$/.test(q)&&/\d/.test(q)&&q.length>3&&!/^(?:iphone|redmi|poco)/i.test(q);
    return isCode||!TYPE_WORD[type]?model:model+' '+TYPE_WORD[type];
  }
  // Odpowiedź serwera rozpoznającego: tylko znane rodzaje i krótkie, czyste napisy.
  const LOOK = {charging:'charging',screen:'screen',battery:'battery',back:'back',frame:'frame',camera:'camera',camera_glass:'glass',main_flex:'flex',button_flex:'buttons',fingerprint:'finger',speaker:'speaker',earpiece:'speaker',vibrator:'vibra',antenna:'antenna',sim:'sim',board:'board',laptop:'laptop',other:'other',none:'none'};
  function lookResult(data) {
    const p=data&&data.part, own=k=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(LOOK,k)?LOOK[k]:'';
    const type=p?own(p.type):''; if(!type) return null;
    const n=Number(p.confidence), clean=(v,max)=>typeof v==='string'?v.replace(/[\x00-\x1f<>]/g,' ').trim().slice(0,max):'';
    const alt=p.alternative?own(p.alternative.type):'';
    return {type,confidence:Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n))):0,alternative:alt&&alt!==type&&alt!=='none'?alt:'',features:clean(p.features,160),code:clean(p.code,40)};
  }
  function shopLinks(type, text) {
    const term=searchText(type,text);
    return term?SHOPS.map(s=>({name:s.name,host:s.host,term,url:s.find(term)})):[];
  }
  /* ---------- odczytany napis -> co to za część ----------
     OCR myli podobne znaki, więc kod porównujemy też po sprowadzeniu ich do wspólnej postaci;
     takie trafienie jest oznaczane jako niepewne i użytkownik widzi, co zostało odczytane. */
  const LIKE = {O:'0',Q:'0',D:'0',I:'1',L:'1',Z:'2',S:'5',G:'6',B:'8'};
  const canon = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/[OQDILZSGB]/g,c=>LIKE[c]);
  let canonIndex = null;
  function index() {
    if (canonIndex) return canonIndex;
    canonIndex = new Map();
    for (const code of DATA.batteries.keys()) { const k=canon(code); if(!canonIndex.has(k)) canonIndex.set(k,[]); canonIndex.get(k).push(code); }
    return canonIndex;
  }
  const BATTERY = /\d{3,5}\s*m\s?A\s?h|\bLi-?\s?(?:ion|po)|\bbatter|lithium|limited\s*charge|akku|accu\b|\d[.,]\d+\s*Wh/i;
  const PRIVATE = /\b(?:imei\d*|imsi|iccid|meid|serial(?:\s*number)?|s\s*\/\s*n|sn|mac)\b|https?:|@/i;
  /* Pojemność i napięcie podajemy dopiero, gdy ta sama liczba powtórzyła się w odczycie – pojedynczy odczyt bywa błędny. */
  function facts(text) {
    const t=String(text||''), out={battery:BATTERY.test(t),mah:'',volt:''};
    const twice=(re,ok)=>{const n=new Map();for(const m of t.matchAll(re)){const v=+m[1].replace(',','.');if(ok(v))n.set(v,(n.get(v)||0)+1);}return [...n].filter(x=>x[1]>1).map(x=>x[0]);};
    const cap=twice(/\b(\d{3,5})\s*m\s?A\s?h/gi,n=>n>=200&&n<=25000), v=twice(/\b(\d[.,]\d{1,2})\s*V\b/g,n=>n>=3.6&&n<=3.95);
    if(cap.length) out.mah=Math.max(...cap)+' mAh';
    if(v.length) out.volt=v[0]+' V';
    return out;
  }
  function modelNames(models, code) {
    if(!models) return [];
    if(models[code]) return [models[code]];
    if(!/^SM-/.test(code)) return [];
    const base=code.replace(/[A-Z]\d?$/,'').slice(0,7), names=new Set();
    for(const k of Object.keys(models)) if(k.startsWith(base)) names.add(models[k]);
    return [...names].slice(0,4);
  }
  /* models: { 'SM-A525F': 'Samsung Galaxy A52 4G', … } z bazy TAC. Zwraca trafienia od najpewniejszego.
     sure = słowa, które OCR ocenił wysoko; kod spoza nich jest pewny dopiero, gdy odczytano go co najmniej dwa razy. */
  function identify(text, models, sure) {
    const f=facts(text), hits=new Map();
    const count=(where,w)=>String(where||'').toUpperCase().split(/[^A-Z0-9._/-]+/).filter(x=>x===w).length;
    const put=h=>{h.n=count(text,h.read);if(h.exact&&sure!==undefined&&!count(sure,h.read)&&h.n<2)h.exact=false;const old=hits.get(h.code);if(!old||h.exact&&!old.exact)hits.set(h.code,h);};
    const lines=String(text||'').toUpperCase().split(/[\r\n]+/).filter(l=>!PRIVATE.test(l)).slice(0,6000);
    for(const line of lines) {
      const tokens=line.match(/[A-Z0-9][A-Z0-9._/-]*[A-Z0-9]/g)||[];
      // „BN 59”: OCR potrafi rozdzielić duży kod
      for(const m of line.matchAll(/(?:^|[^A-Z0-9])(B[NMP])\s([0-9][0-9A-Z])(?![A-Z0-9])/g)) tokens.push(m[1]+m[2]);
      for(const token of tokens) {
        const bat=DATA.batteries.get(token);
        if(bat && (f.battery || token.length>4)) { put({type:'battery',code:token,read:token,exact:true,brand:bat.brand,models:bat.models}); continue; }
        // Samsung: EB-BA525ABY – cyfry z oznaczenia baterii to numer modelu
        const sam=/^E[B8]-?[B8]([A-Z])([0-9OISB]{3})[A-Z0-9]{0,4}$/.exec(token);
        if(sam) {
          const num=sam[2].replace(/[OISB]/g,c=>LIKE[c]), code='EB-B'+sam[1]+num, known=DATA.batteries.get(code), names=modelNames(models,'SM-'+sam[1]+num);
          if(known||names.length||f.battery) put({type:'battery',code,label:/^EB-B/.test(token)?token:code,read:token,exact:/^EB-?B/.test(token)&&num===sam[2],brand:'Samsung',models:known?known.models:names});
          continue;
        }
        if(f.battery && token.length>=4) {
          const near=(index().get(canon(token))||[]).filter(code=>code!==token);
          // Wzór kodu pasuje do producenta, ale nie ma go w tabeli: podajemy sam kod zamiast zgadywać.
          const maker=/^B[NMP]\d[0-9A-Z]$/.test(token)?'Xiaomi':/^HB\d{4,6}[A-Z0-9]{3,6}$/.test(token)?'Huawei / Honor':/^BLP[0-9A-Z]\d{2}$/.test(token)?'Oppo / Realme / OnePlus':'';
          if(!near.length&&maker) { put({type:'battery',code:token,read:token,exact:true,brand:maker,models:[]}); continue; }
          for(const code of near) put({type:'battery',code,read:token,exact:false,brand:DATA.batteries.get(code).brand,models:DATA.batteries.get(code).models});
        }
        const panel=/^(?:B|N|NV|NT|LP|LTN|LM|M)(1[0-7]\d)[A-Z]{2,3}[A-Z0-9.-]*\d[A-Z0-9.-]*$/.exec(token);
        if(panel) { put({type:'panel',code:token,read:token,exact:true,brand:'',models:[],size:(+panel[1]/10).toFixed(1)+'″'}); continue; }
        if(/^(?:NM-[A-Z]\d{3}|LA-[A-Z]?\d{3,4}P|DA0?[A-Z0-9]{2,6}MB[A-Z0-9]{2,6}|820-\d{4,5})(?:-?[A-Z0-9.]*)$/.test(token)) { put({type:'laptopBoard',code:token,read:token,exact:true,brand:'',models:[]}); continue; }
        if(/^AMS\d{3}[A-Z]{2}\d{2}/.test(token)) { put({type:'screen',code:token,read:token,exact:true,brand:'Samsung',models:[]}); continue; }
        if(/^GH\d{2}-\d{5}[A-Z]?$/.test(token)) { put({type:'part',code:token,read:token,exact:true,brand:'Samsung',models:[]}); continue; }
        if(models && token.length>=5) {
          for(const part of token.split(/[_/]/)) {
            const code=models[part]||/^SM-[A-Z]\d{3}/.test(part)?part:/^[AEFGJMNS]\d{3}[A-Z]\d?$/.test(part)?'SM-'+part:'';
            const names=code?modelNames(models,code):[];
            if(names.length) put({type:'model',code,read:token,exact:true,brand:'',models:names});
          }
        }
      }
    }
    // Dwa równorzędne niepewne odczyty tego samego napisu też pokazujemy; pewny wygrywa z niepewnym.
    const order={battery:0,panel:1,laptopBoard:1,screen:1,part:2,model:3};
    let list=[...hits.values()];
    if(list.some(h=>h.type==='battery'&&h.exact)) list=list.filter(h=>h.type!=='battery'||h.exact);
    list.sort((a,b)=>(b.exact-a.exact)||(order[a.type]-order[b.type])||(b.n-a.n)||(b.models.length>0)-(a.models.length>0));
    return {hits:list.slice(0,6),facts:f};
  }
  function describe(rgba, w, h) {
    if (!rgba || !Number.isInteger(w) || !Number.isInteger(h) || w < 8 || h < 8 || rgba.length !== w*h*4) return null;
    const pixel = (x,y) => (y*w+x)*4;
    const corners = [[0,0],[w-1,0],[0,h-1],[w-1,h-1]].map(([x,y])=>pixel(x,y));
    const bg = [0,1,2].map(c=>{const a=corners.map(i=>rgba[i+c]).sort((a,b)=>a-b);return (a[1]+a[2])/2;});
    const diff = i => Math.hypot(rgba[i]-bg[0],rgba[i+1]-bg[1],rgba[i+2]-bg[2]);
    let x0=0,y0=0,x1=w-1,y1=h-1;
    // Crop a plain background only when all corners agree. Reject tiny foreground specks.
    if (corners.every(i=>diff(i)<45)) {
      let left=w,right=-1,top=h,bottom=-1,n=0;
      for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
        const i=pixel(x,y); if(rgba[i+3]<25 || diff(i)<47) continue;
        left=Math.min(left,x); right=Math.max(right,x); top=Math.min(top,y); bottom=Math.max(bottom,y); n++;
      }
      if(n>w*h*.04 && right-left>=7 && bottom-top>=7) {
        const pad=Math.max(1,Math.round(Math.max(right-left,bottom-top)*.035));
        x0=Math.max(0,left-pad); x1=Math.min(w-1,right+pad); y0=Math.max(0,top-pad); y1=Math.min(h-1,bottom+pad);
      }
    }
    const grid=[], color=[0,0,0], gray=[];
    for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
      const ax=x0+Math.floor(x*(x1-x0+1)/SIZE), bx=Math.min(x1+1,x0+Math.ceil((x+1)*(x1-x0+1)/SIZE));
      const ay=y0+Math.floor(y*(y1-y0+1)/SIZE), by=Math.min(y1+1,y0+Math.ceil((y+1)*(y1-y0+1)/SIZE));
      let r=0,g=0,b=0,n=0;
      for(let yy=ay;yy<by;yy++) for(let xx=ax;xx<bx;xx++) {
        const i=pixel(xx,yy), a=rgba[i+3]/255;
        r+=rgba[i]*a+255*(1-a); g+=rgba[i+1]*a+255*(1-a); b+=rgba[i+2]*a+255*(1-a); n++;
      }
      if(!n) return null;
      r/=n;g/=n;b/=n; color[0]+=r;color[1]+=g;color[2]+=b;
      gray.push((r*.299+g*.587+b*.114)/255);
    }
    const mean=gray.reduce((s,x)=>s+x,0)/gray.length;
    const sd=Math.sqrt(gray.reduce((s,x)=>s+(x-mean)**2,0)/gray.length);
    if(sd<.028) return null;
    for(const v of gray) grid.push(Math.max(-2.5,Math.min(2.5,(v-mean)/sd)));
    return {grid, color:color.map(x=>x/(gray.length*255)), aspect:(x1-x0+1)/(y1-y0+1)};
  }
  function rotated(d, k) {
    let grid=d.grid;
    for(let j=0;j<k;j++){const next=[];for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) next.push(grid[(SIZE-1-x)*SIZE+y]);grid=next;}
    return {grid,color:d.color,aspect:k%2?1/d.aspect:d.aspect};
  }
  function compare(a,b) {
    if(!a || !b) return null;
    let best=0;
    for(let k=0;k<4;k++){
      const d=rotated(b,k);
      let dot=0,aa=0,bb=0,edgeDot=0,ea=0,eb=0;
      for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++){
        const i=y*SIZE+x, u=a.grid[i],v=d.grid[i];dot+=u*v;aa+=u*u;bb+=v*v;
        for(const z of [x+1<SIZE?i+1:-1,y+1<SIZE?i+SIZE:-1]) if(z>=0){
          const p=Math.abs(a.grid[z]-u),q=Math.abs(d.grid[z]-v);edgeDot+=p*q;ea+=p*p;eb+=q*q;
        }
      }
      const pattern=Math.max(0,dot/Math.sqrt(aa*bb||1));
      const edge=edgeDot/Math.sqrt(ea*eb||1);
      const color=1-a.color.reduce((s,v,i)=>s+Math.abs(v-d.color[i]),0)/3;
      const aspect=Math.exp(-Math.abs(Math.log(a.aspect/d.aspect)));
      // Edge/shape correlation dominates, color is a weak cue. Penalize unrelated layouts.
      const score=(.57*pattern+.28*edge+.08*color+.07*aspect)*(.45+.55*pattern);
      best=Math.max(best,score);
    }
    return Math.max(0,Math.min(100,Math.round(best*100)));
  }
  function rank(inputs, refs) {
    return refs.map(ref=>{
      const scores=inputs.map(i=>compare(i,ref.descriptor)).filter(s=>s!==null).sort((a,b)=>b-a);
      return {...ref,score:scores.length?scores[0]:null};
    }).sort((a,b)=>(b.score===null?-1:b.score)-(a.score===null?-1:a.score));
  }
  return { markings, safeQuery, searchText, shopLinks, lookResult, identify, facts, describe, compare, rank };
});
