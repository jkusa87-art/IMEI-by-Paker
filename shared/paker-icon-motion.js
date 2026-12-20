/* Paker Design System / Paker SDK: accessible, bounded icon motion. */
(function(root,factory){
  if(typeof module==='object' && module.exports) module.exports=factory;
  else root.PakerIconMotion=factory(root);
})(typeof window==='undefined'?globalThis:window,function(env){
  'use strict';
  const media=env.matchMedia('(prefers-reduced-motion: reduce)');
  const active=new Set(), bound=new WeakSet();
  const stopAll=()=>{ for(const stop of Array.from(active)) stop(); };
  const changed=()=>{ if(media.matches) stopAll(); };
  if(media.addEventListener) media.addEventListener('change',changed);
  else if(media.addListener) media.addListener(changed);
  if(env.document) env.document.addEventListener('visibilitychange',()=>{if(env.document.hidden)stopAll();});
  function bind(img) {
    if(bound.has(img)) return;
    const still=img.getAttribute('src'), anim=img.getAttribute('data-anim');
    if(!still||!anim) return;
    bound.add(img);
    const host=img.closest('.app,.mgr')||img;
    let timer=null, failed=false;
    function off(){
      if(timer!==null){env.clearTimeout(timer);timer=null;}
      if(active.delete(off)) img.src=still;
    }
    function on(){
      if(media.matches||failed||active.has(off))return;
      active.add(off);
      img.src=anim;
      timer=env.setTimeout(off,1600);
    }
    host.addEventListener('mouseenter',on);
    host.addEventListener('mouseleave',off);
    host.addEventListener('focusin',on);
    host.addEventListener('focusout',e=>{if(!e.relatedTarget||!host.contains(e.relatedTarget))off();});
    host.addEventListener('touchstart',on,{passive:true});
    host.addEventListener('touchcancel',off);
    img.addEventListener('error',()=>{if(active.has(off)){failed=true;off();}});
  }
  return {attach(root){root.querySelectorAll('img[data-anim]').forEach(bind);}, stopAll};
});
