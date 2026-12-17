// The recorded project is static and fictional. This replaces only the
// event transport for the demo client; no socket is opened to a real hub.
(()=>{
  if(!navigator.serviceWorker?.controller){location.replace('./');return;}
  const data=window.__NIGHT_BLOOM_REPLAY__;
  if(!data)throw Error('The demo snapshot is missing.');
  const realDate=Date,start=performance.now(),now=()=>data.capturedAt+performance.now()-start;
  class DemoDate extends realDate{constructor(...args){super(...(args.length?args:[now()]));}static now(){return Math.floor(now());}}
  window.Date=DemoDate;
  class SnapshotSocket extends EventTarget{
    static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
    readyState=0;bufferedAmount=0;protocol='';extensions='';binaryType='blob';
    constructor(url){super();const u=new URL(url,location.href);if(u.host!==location.host||u.pathname!=='/ws')throw Error('Demo sockets are disabled.');this.url=u.href;
      setTimeout(()=>{if(this.readyState!==0)return;this.readyState=1;this.dispatchEvent(new Event('open'));this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data.snapshot)}));},5);}
    send(){/* No events are sent to a server. */}
    close(){if(this.readyState===3)return;this.readyState=3;this.dispatchEvent(new CloseEvent('close',{code:1000,wasClean:true}));}
  }
  window.WebSocket=SnapshotSocket;
  // Enter the single native project once, rather than opening the generic
  // Welcome page. The click goes through VSM's own project navigation.
  const enter=()=>{const button=[...document.querySelectorAll('button,[role=button]')].find(b=>b.getAttribute('aria-label')==='Night Bloom, 4 viberooms');if(!button)return false;button.click();return true;};
  // A cold internet connection may take longer than local preview. Wait for
  // the actual project control (or a project already opened), not a short boot
  // timer that could run out while the native client is downloading.
  let entered=false;const attempt=()=>{if(entered)return;if(document.querySelector('.room-card[data-entry^="room:"]')||enter())entered=true;};
  const initialObserver=new MutationObserver(()=>{attempt();if(entered)initialObserver.disconnect();});
  initialObserver.observe(document.documentElement,{subtree:true,childList:true});setTimeout(attempt,0);
  // No external popup, install, filesystem launcher or live connection is
  // available in this browsing-only environment.
  window.open=()=>null;
  const note=()=>{const n=document.getElementById('demo-read-only-note');if(n){n.hidden=false;clearTimeout(note.timer);note.timer=setTimeout(()=>n.hidden=true,3000);}};
  const blockedAction=b=>{const text=(b.getAttribute('aria-label')||b.innerText||'').trim().replace(/^\+\s*/, '');return /^(?:Hire (?:a Vibestaff|\w+)|Open a viberoom|Start from a template|New (?:task|note|plan|TODO|issue|design decision|discussion)|Create project|Delete project|Close project|Change workspace|Save to a folder|Wake up|Reconnect|Hush the viberoom|Add rule|Invite agent|Send message|Restart|Install|Edit|Move work)(?:\s|$)/i.test(text);};
  const decorate=()=>{
    for(const b of document.querySelectorAll('button,[role=button]'))if(blockedAction(b)&&!b.classList.contains('demo-disabled')){b.classList.add('demo-disabled');b.setAttribute('aria-disabled','true');}
    for(const p of document.querySelectorAll('.boards-meta[role=status]'))if(/^(?:Connecting to shared changes|Live updates are unavailable)/.test(p.textContent))p.textContent='Recorded project snapshot · live changes disabled.';
    for(const input of document.querySelectorAll('[placeholder],#input[data-placeholder]')){
      for(const attr of ['placeholder','data-placeholder','aria-placeholder']){
        if(input.getAttribute(attr)?.startsWith('Read-only until') ||
           (input.id==='input' && input.hasAttribute(attr) && input.getAttribute(attr)!=='Read-only demo · messages cannot be sent'))
          input.setAttribute(attr,'Read-only demo · messages cannot be sent');
      }
    }
  };
  let scheduled=false;const observer=new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;decorate();});});
  observer.observe(document.documentElement,{subtree:true,childList:true,attributeFilter:['data-placeholder','aria-placeholder']});
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button,[role=button]');if(b&&blockedAction(b)){e.preventDefault();e.stopImmediatePropagation();note();return;}
    const a=e.target.closest?.('a[href]');if(!a)return;
    const raw=a.getAttribute('href');if(!raw||raw.startsWith('#'))return;
    const u=new URL(raw,location.href);
    if(a.id==='demo-back')return;
    if(u.origin!==location.origin||!['http:','https:','blob:'].includes(u.protocol)){e.preventDefault();note();}
  },true);
  // Denied operations are returned as explicit 403s by the service worker,
  // and we also make the read-only state obvious in the original UI.
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='night-bloom-read-only')note();});
})();
