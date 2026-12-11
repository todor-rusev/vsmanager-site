(async()=>{
  const message=document.getElementById('launch-status');
  try{
    if(!navigator.serviceWorker)throw Error('This browser does not support the demo’s isolated replay.');
    const previous=navigator.serviceWorker.controller;
    const registration=await navigator.serviceWorker.register('./sw.js',{scope:'./'});
    if(previous)await registration.update();
    await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller||registration.installing||registration.waiting)await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('The demo is taking longer than expected. Try reloading this page.')),12000);
      const ready=()=>{if(!navigator.serviceWorker.controller||registration.installing||registration.waiting)return;clearTimeout(timeout);navigator.serviceWorker.removeEventListener('controllerchange',ready);resolve();};
      navigator.serviceWorker.addEventListener('controllerchange',ready);ready();
    });
    location.replace('./window.html'+location.hash);
  }catch(error){message.textContent=error.message||'The demo could not be opened.';}
})();
