const toggle=document.querySelector('.toggle');
const nav=document.getElementById('nav');
function menu(open){
  toggle.setAttribute('aria-expanded',String(open));
  nav.classList.toggle('open',open);
}
document.documentElement.classList.add('enhanced');
toggle.addEventListener('click',event=>{
  const open=!nav.classList.contains('open');
  menu(open);
  if(open&&event.detail===0)nav.querySelector('a').focus();
});
document.addEventListener('click',e=>{ if(!toggle.contains(e.target))menu(false) });
document.addEventListener('focusin',e=>{ if(!nav.contains(e.target)&&!toggle.contains(e.target))menu(false) });
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&nav.classList.contains('open')){menu(false);toggle.focus()}
});

const film=document.querySelector('[data-film]');
const chat=document.querySelector('[data-chat]');
if(chat){
  const finish=playConversation(chat);
  const panel=document.getElementById('team-film');
  if(film&&panel) setupFilm(panel,finish);
}

// Each reply already occupies its final space. Only one temporary visual line changes.
// The original message, including the highlighted discount, stays available to screen readers.
function playConversation(stage){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const turns=[...stage.querySelectorAll('.turn')];
  const control=stage.querySelector('.chat-control');
  const draft=document.createElement('span');
  draft.setAttribute('aria-hidden','true');
  let timer, entrance;
  function finish(){
    entrance?.disconnect();
    clearTimeout(timer);
    draft.remove();
    for(const turn of turns)delete turn.dataset.phase;
    control.textContent='Replay';
    control.hidden=reduced.matches;
  }
  function show(index){
    const turn=turns[index];
    const line=turn.querySelector('p');
    const words=Array.from(line.textContent);
    let length=0;
    line.after(draft);
    draft.className='draft status';
    draft.textContent='Thinking…';
    turn.dataset.phase='active';
    function type(){
      draft.className='draft writing';
      length+=2;
      if(length>=words.length){
        draft.remove();
        delete turn.dataset.phase;
        if(index+1===turns.length)return finish();
        timer=setTimeout(()=>show(index+1),150);
        return;
      }
      draft.textContent=words.slice(0,length).join('');
      timer=setTimeout(type,52);
    }
    timer=setTimeout(()=>{
      draft.textContent='Vibing…';
      timer=setTimeout(type,390);
    },440);
  }
  function start(){
    if(reduced.matches||document.hidden)return finish();
    for(const turn of turns)turn.dataset.phase='waiting';
    control.hidden=false;
    control.textContent='Show all';
    const begin=()=>{
      if(document.documentElement.classList.contains('site-arriving'))return;
      entrance?.disconnect();
      show(0);
    };
    entrance=new MutationObserver(begin);
    entrance.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    begin();
  }
  control.addEventListener('click',()=>stage.querySelector('[data-phase]')?finish():start());
  reduced.addEventListener('change',finish);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()});
  start();
  return finish;
}

function setupFilm(panel,finishConversation){
  const play=chat.querySelector('.chat-play');
  const video=panel.querySelector('video');
  const back=panel.querySelector('.film-back');
  const full=panel.querySelector('.film-full');
  let opener;
  let expanded=false;
  play.hidden=false;

  function open(event){
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(!panel.open){
      opener=event.currentTarget;
      finishConversation();
      chat.setAttribute('inert','');
      panel.open=true;
      const compact=matchMedia('(max-width: 820px)').matches||navigator.connection?.saveData;
      video.poster=video.dataset.poster;
      video.src=compact?film.href:video.dataset.hd;
    }
    // Keep playback within the user gesture, including on mobile Safari.
    video.play().catch(()=>{ /* Native controls remain usable if playback is blocked. */ });
    video.focus({preventScroll:true});
    panel.scrollIntoView({block:'nearest'});
  }
  function close(){
    video.pause();
    video.removeAttribute('src');
    video.removeAttribute('poster');
    video.load();
    if(expanded)shrink();
    panel.open=false;
    chat.removeAttribute('inert');
    opener.focus();
  }
  play.addEventListener('click',open);
  chat.addEventListener('click',event=>{
    // Leave Replay, text selection and incidental touch gestures alone.
    if(event.target.closest('button')||!window.getSelection()?.isCollapsed)return;
    if(matchMedia('(hover: hover) and (pointer: fine)').matches)play.click();
  });
  film.addEventListener('click',open);
  back.addEventListener('click',close);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&panel.open&&!expanded&&!document.fullscreenElement&&!video.webkitDisplayingFullscreen)close();
  });

  // Some browsers advertise fullscreen but refuse it at request time.
  // Keep the same video and playback position when filling the window instead.
  function shrink(){
    panel.close();
    panel.open=true;
    expanded=false;
    full.querySelector('span').textContent='Full screen';
    full.focus({preventScroll:true});
  }
  panel.addEventListener('cancel',event=>{
    if(expanded){event.preventDefault();shrink()}
  });
  full.hidden=!(document.fullscreenEnabled||video.webkitEnterFullscreen||panel.showModal);
  full.addEventListener('click',async()=>{
    if(expanded)return shrink();
    try{
      if(document.fullscreenEnabled&&video.requestFullscreen){
        await video.requestFullscreen();
        return;
      }
      if(video.webkitEnterFullscreen)return video.webkitEnterFullscreen();
    }catch{ /* Use the window when the native request is denied. */ }
    if(!panel.open||!panel.showModal)return;
    panel.open=false;
    panel.showModal();
    expanded=true;
    full.querySelector('span').textContent='Exit full screen';
  });
}
const choices=[...document.querySelectorAll('.choice')];
const image=document.getElementById('view-shot');
const demo=document.getElementById('explore-link');
for(const choice of choices)choice.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  if(choice.hasAttribute('aria-current'))return;
  for(const other of choices)other.removeAttribute('aria-current');
  choice.setAttribute('aria-current','true');
  document.querySelector('.mobile-caption').textContent=choice.dataset.caption;
  image.src='assets/features/'+choice.dataset.view+'.webp';
  image.alt=choice.querySelector('span').textContent+' in Night Bloom';
  demo.href=choice.href;
  if(image.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    image.animate([{opacity:.55,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:280,easing:'ease-out'});
});
const picker=document.querySelector('.features-menu select');
if(picker){
  const sync=()=>{picker.value=document.querySelector('[data-feature][aria-current]')?.dataset.feature||'rooms'};
  picker.addEventListener('change',()=>{location.hash=picker.value});
  addEventListener('hashchange',()=>requestAnimationFrame(sync));
  addEventListener('DOMContentLoaded',sync);
}
