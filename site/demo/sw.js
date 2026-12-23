// Native demo revision: 33c2aba636b8bc3103a8b074f95e153c17020f62794c3de457e6f5b37aa62891
/* Scope is only /demo/. Unknown requests and every mutation are refused.
 * No request is forwarded to a hub, an external host or the visitor's machine. */
const root=new URL('./',self.location.href);
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const denied=()=>json({ok:false,error:'This is a read-only interactive demo. No changes or agent runs are available.'},403);
let indexPromise;
const index=()=>indexPromise??=fetch(new URL('replay-index.json',root),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Demo index unavailable');return r.json();});
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
function canonical(url){const u=new URL(url);const q=[...u.searchParams].sort(([ak,av],[bk,bv])=>ak.localeCompare(bk)||av.localeCompare(bv));return u.pathname+(q.length?'?'+new URLSearchParams(q).toString():'');}
function samePath(path){return path.split('?')[0];}
async function showDenied(clientId){try{const c=await self.clients.get(clientId);c?.postMessage({type:'night-bloom-read-only'});}catch{}}
async function replay(event){const request=event.request,url=new URL(request.url);
  if(url.origin!==root.origin)return denied();
  // Ordinary navigation out of this scope is the explicit Back to website.
  if(request.mode==='navigate'&&url.pathname===new URL('../',root).pathname)return fetch(request);
  if(url.pathname.startsWith(root.pathname)){
    if(request.method!=='GET')return denied();
    // Only the static files within this demo directory may be retrieved.
    // The next document's scripts must use the current deployment index, not
    // a previously open demo's in-memory index.
    if(request.mode==='navigate'&&url.pathname.endsWith('/window.html'))indexPromise=undefined;
    return fetch(request);
  }
  const data=await index(),path=canonical(url),method=request.method;
  const reply=async item=>{
    const url=new URL(item.file,root);
    if(item.revision)url.searchParams.set('v',item.revision);
    const r=await fetch(url);if(!r.ok)return json({error:'Demo resource missing.'},404);const h=new Headers({'Content-Type':item.mime,'Cache-Control':'no-store'});if(item.download)h.set('Content-Disposition','attachment; filename="'+item.download.replace(/[^A-Za-z0-9_.-]/g,'_')+'"');return new Response(await r.arrayBuffer(),{status:item.status,headers:h});};
  if(url.pathname.startsWith('/api/')){
    // POST task-timeline-opening is a *read* in the native API. It can only
    // replay a previously captured immutable response, regardless of input.
    if(method==='POST'&&url.pathname===data.timelinePath)return reply(data.timeline);
    // The original client sends local window/diagnostic bookkeeping. The
    // demo has no telemetry or persisted window state; drop it, noiselessly.
    if(method==='POST'&&['/api/window','/api/window/finding'].includes(url.pathname))return new Response(null,{status:204});
    // Opening a room only marks it as looked at (the rail's open rooms); nothing changes, so it is not a refused edit.
    if(method==='POST'&&/^\/api\/rooms\/[^/]+\/open$/.test(url.pathname))return new Response(null,{status:204});
    if(method!=='GET'){void showDenied(event.clientId);return denied();}
    const exact=data.api[path];if(exact)return reply(exact);
    if(url.pathname===data.referencesPath){const refs=[...new Set(url.searchParams.getAll('ref'))],records=refs.flatMap(ref=>data.references.records[ref]?[data.references.records[ref]]:[]);return json({generation:data.references.generation,records,boards:data.references.boards});}
    // The native client changes harmless paging and sort parameters. A
    // limited, single-page fictional dataset can safely reuse the same read.
    if(url.pathname===data.recordPagePath){const board=url.searchParams.get('board'),stage=url.searchParams.get('stage')||'active';const match=data.recordPages[board+'|'+stage];if(match)return reply(match);}
    const fallback=data.uniqueApi[url.pathname];if(fallback)return reply(fallback);
    return json({ok:false,error:'This read is not part of the sample project.'},404);
  }
  if(method!=='GET')return denied();const asset=data.assets[url.pathname];if(asset)return reply(asset);
  return new Response('Not part of the demo.',{status:404});
}
self.addEventListener('fetch',event=>event.respondWith(replay(event).catch(()=>json({ok:false,error:'The demo could not load this sample.'},500))));
