// Real application frames, not a simulated UI. The static first image and
// the noscript links keep the example useful even when JavaScript is off.
for (const player of document.querySelectorAll('[data-demo-player]')) {
  const steps=[...player.querySelectorAll('[data-demo-step]')];
  const image=player.querySelector('[data-demo-image]'), caption=player.querySelector('[data-demo-caption]');
  const enlarge=player.querySelector('[data-demo-enlarge]'), counter=player.querySelector('.demo-count');
  const play=player.querySelector('[data-demo-play]'), next=player.querySelector('[data-demo-next]');
  if(!steps.length||!image||!caption||!enlarge||!play||!next)continue;
  let current=0,timer=null;
  const stop=()=>{if(timer!==null)clearTimeout(timer);timer=null;play.textContent=current===steps.length-1?'Replay demonstration':'Play demonstration';play.setAttribute('aria-pressed','false');};
  const show=index=>{
    const newIndex=Math.max(0,Math.min(index,steps.length-1));current=newIndex;
    const step=steps[current], d=step.dataset;
    image.src=d.src;image.alt=d.alt;enlarge.href=d.src;
    const title=document.createElement('strong');title.textContent=d.title;
    caption.replaceChildren(title,' ',d.caption);
    if(counter)counter.textContent=`${current+1} / ${steps.length}`;
    for(const [i,item] of steps.entries()){if(i===current)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');}
    next.textContent=current===steps.length-1?'Back to start':'Next frame →';
    if(timer===null)play.textContent=current===steps.length-1?'Replay demonstration':'Play demonstration';
    if(current+1<steps.length)new Image().src=steps[current+1].dataset.src;
  };
  const advance=()=>{if(current===steps.length-1){stop();return;}show(current+1);timer=setTimeout(advance,current===2?3300:2400);};
  play.addEventListener('click',()=>{if(timer!==null){stop();return;}if(current===steps.length-1)show(0);play.textContent='Pause demonstration';play.setAttribute('aria-pressed','true');timer=setTimeout(advance,2200);});
  next.addEventListener('click',()=>{stop();show(current===steps.length-1?0:current+1);});
  for(const [i,step] of steps.entries())step.addEventListener('click',()=>{stop();show(i);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  player.querySelector('[data-demo-controls]').hidden=false;
  play.setAttribute('aria-pressed','false');show(0);
}
