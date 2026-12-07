(async()=>{
  const message=document.getElementById('launch-status');
  try{
    if(!navigator.serviceWorker)throw Error('This browser does not support the demo’s isolated replay.');
    await navigator.serviceWorker.register('./sw.js',{scope:'./'});
    await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller)await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('The demo is taking longer than expected. Try reloading this page.')),12000);
      navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timeout);resolve();},{once:true});
    });
    location.replace('./window.html');
  }catch(error){message.textContent=error.message||'The demo could not be opened.';}
})();
