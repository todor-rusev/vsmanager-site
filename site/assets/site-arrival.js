// Website lifecycle only. The cast and the motion are the native VSM scene.
(() => {
  const root=document.documentElement,splash=document.getElementById('site-arrival');
  if(!splash||!root.classList.contains('site-arriving'))return;
  let finished=false,scene=null,timeout;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function finish(){
    if(finished)return;finished=true;clearTimeout(timeout);scene?.dispose();
    splash.classList.add('gone');
    const remove=()=>{root.classList.remove('site-arriving');splash.remove();};
    if(reduced)remove();else setTimeout(remove,220);
  }
  // A fault or a slow resource never holds the marketing page indefinitely.
  timeout=setTimeout(finish,5500);
  try {
    scene=window.VIBEROOM_ARRIVAL.create(splash);
    // The native scene plays once, as in VSM; when the first paint's fonts
    // are ready, do not wait for release API, analytics or below-fold images.
    Promise.all([scene.arrived,document.fonts?.ready??Promise.resolve()]).then(finish,finish);
  }catch{finish();}
})();
