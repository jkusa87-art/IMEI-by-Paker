/* Local evidence extraction and image similarity. Scores are heuristic, not model probabilities. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerPartsCore = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  const SIZE = 24;
  const TYPES = {
    all: 'smartphone teardown',
    charging: 'mobile phone charging port daughterboard',
    board: 'mobile phone motherboard',
    flex: 'mobile phone flex ribbon cable',
    battery: 'mobile phone battery',
    back: 'smartphone rear housing back',
    screen: 'mobile phone display LCD OLED',
    camera: 'mobile phone camera module',
    laptop: 'laptop motherboard internal parts'
  };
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
  function queryPlan(type, text) {
    const q = safeQuery(text);
    if (q === null || !Object.prototype.hasOwnProperty.call(TYPES,type)) return [];
    return [...new Set(q ? [q + ' ' + TYPES[type], q] : [TYPES[type]])];
  }
  const SHOP_TYPES = {all:'część telefon',charging:'płytka ładowania',board:'płyta główna',flex:'taśma flex',battery:'bateria',back:'klapka obudowa',screen:'wyświetlacz',camera:'moduł aparatu',laptop:'część laptop'};
  const SHOPS = [{name:'GSMOK',host:'gsmok.pl'},{name:'Parts-Store',host:'parts-store.pl'},{name:'GSM-CLUB',host:'gsm-club.pl'}];
  function shopLinks(type, text) {
    const q=safeQuery(text);
    if(!q || !Object.prototype.hasOwnProperty.call(SHOP_TYPES,type)) return [];
    const term=/^[A-Za-z0-9._/-]+$/.test(q)&&/\d/.test(q)?q:q+' '+SHOP_TYPES[type];
    return SHOPS.map(s=>({...s,home:'https://'+s.host+'/',url:'https://www.google.com/search?q='+encodeURIComponent('site:'+s.host+' '+term)}));
  }
  function allowedImage(value) {
    try { const u = new URL(value); return u.protocol === 'https:' && u.hostname === 'upload.wikimedia.org' && !u.username && !u.password && !u.port ? u.href : null; } catch (_) { return null; }
  }
  function candidates(data) {
    const rows = [];
    for (const p of (data && data.query && Array.isArray(data.query.pages) ? data.query.pages : [])) {
      const i = p.imageinfo && p.imageinfo[0];
      if (!i || !/^image\/(?:jpeg|png|webp)$/.test(i.mime || '') || !p.title || !/^File:/.test(p.title)) continue;
      const meta = i.extmetadata || {};
      const val = k => typeof (meta[k] && meta[k].value) === 'string' ? meta[k].value : '';
      const license = val('LicenseShortName');
      // Reusable images only; file page and attribution are shown next to each thumbnail.
      if (!/^(?:CC BY(?:-SA)?(?: [0-9.]+)?|CC0(?: 1\.0)?|Public domain|PDM(?: 1\.0)?)$/i.test(license) || !val('Artist') && /^CC BY/i.test(license)) continue;
      const img = allowedImage(i.thumburl || i.url);
      if (!img) continue;
      const title = p.title.slice(5).replace(/\.(?:png|jpe?g|webp)$/i,'').replace(/_/g,' ');
      rows.push({ title, img, source: 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(p.title.replace(/ /g,'_')), license, artist: val('Artist'), attribution: val('Attribution'), attributionRequired: val('AttributionRequired') });
    }
    return rows;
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
  return { TYPES, markings, safeQuery, queryPlan, shopLinks, candidates, describe, compare, rank };
});
