// Opens the demo at the screen named in the address, such as window.html#kanban,
// so each feature card on the website lands on the view it shows. The window has
// no routes of its own: this presses the same visible controls a visitor would.
(()=>{
  try{
    const back=document.getElementById('demo-back');
    const from=JSON.parse(sessionStorage.getItem('vsm-demo-return')||'null');
    if(back&&from&&typeof from.url==='string'&&new URL(from.url).origin===location.origin){
      back.href=from.url;
    }
  }catch{}
  const routes={
    rooms:[{selector:'.room-card[data-entry="room:field-test"]'}],
    staff:[{selector:'.room-card[data-entry="room:studio"]'}],
    boards:[{rail:'Boards'}],
    graph:[{rail:'Boards'},{label:'Boards Graph'}],
    kanban:[{rail:'Boards'},{label:'Tasks'},{label:'Kanban'}],
    timeline:[{rail:'Boards'},{label:'Task Timeline'}],
    agents:[{rail:'Settings'},{label:'Vibestaff'}],
    memory:[{rail:'Settings'},{label:'Long-term memory'}],
    voice:[{rail:'Settings'},{label:'Voice'}],
    skills:[{rail:'Skills'},{label:'Built-in'}],
    connections:[{rail:'Connections'}],
    stats:[{selector:'.room-card[data-entry="room:field-test"]'},{label:'Agent statistics'}],
    vibelink:[{rail:'Settings'},{label:'Vibelink'}],
    messenger:[{rail:'Settings'},{label:'Channels'}],
    settings:[{rail:'Settings'},{label:'Appearance'}],
  };
  const steps=routes[location.hash.slice(1)];
  if(!steps)return;
  const visible=node=>{const r=node.getBoundingClientRect();return r.width>0&&r.height>0;};
  const find=step=>{
    if(step.selector){const node=document.querySelector(step.selector);return node&&visible(node)?node:null;}
    const controls=[...document.querySelectorAll('button,[role=button],a')].filter(visible);
    if(step.rail)return controls.find(n=>n.classList.contains('rail-item')&&n.innerText.trim()===step.rail)||null;
    return controls.find(n=>{const label=n.getAttribute('aria-label')||n.title||n.innerText.trim();return label===step.label||label.startsWith(step.label+',')||label.split(String.fromCharCode(10))[0]===step.label;})||null;
  };
  const wait=(step,deadline)=>new Promise(resolve=>{
    const tick=()=>{const node=find(step);if(node||Date.now()>deadline)return resolve(node);setTimeout(tick,100);};
    tick();
  });
  (async()=>{
    // The project screen is ready once its room cards are drawn.
    const deadline=Date.now()+20000;
    if(!await wait({selector:'.room-card'},deadline))return;
    for(const step of steps){
      const node=await wait(step,deadline);
      if(!node)return;
      node.click();
    }
    history.replaceState(null,'',location.pathname);
  })();
})();
