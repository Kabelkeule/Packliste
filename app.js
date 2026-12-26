// Anmeldung, Firebase und Offline-Betrieb. Die App darunter spricht nur mit dem kleinen Speicher-Objekt aus store().
{
const G=i=>document.getElementById(i),MAIL='wir@packliste.example';
let done;const ready=new Promise(r=>done=r);
window.claude={use:n=>n==='db'?ready:Promise.resolve(null)};
const say=(m,form)=>{G('gate').hidden=false;G('g-msg').textContent=m;G('g-form').hidden=!form};
const ls={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k){try{localStorage.setItem(k,'1')}catch{}}};
const RULES='Firebase lässt den Zugriff nicht zu. Prüfe die Sicherheitsregeln aus der Anleitung (Schritt 4).';
const bad=e=>window.plFail?.(e);
function store(fs){
  // Schreiben wartet nicht auf den Server: offline merkt sich Firestore alles und überträgt es später
  const go=p=>{p.catch(bad);return Promise.resolve()},wrap=d=>({id:d.id,exists:d.exists,data:()=>d.data()});
  const err=e=>x=>{if(x.code==='permission-denied')say(RULES);e?.(x)};
  // Gespeicherte Daten gelten erst als vollständig, wenn dieses Gerät einmal beim Server war
  const cached=(k,q)=>{if(!q.metadata.fromCache)ls.set('pl-synced-'+k);return q.metadata.fromCache&&!ls.get('pl-synced-'+k)};
  return{
    doc:p=>{const r=fs.doc(p);return{id:r.id,set:d=>go(r.set(d)),update:d=>go(r.update(d)),delete:()=>go(r.delete()),onSnapshot:(n,e)=>r.onSnapshot(s=>n(wrap(s)),err(e))}},
    collection:c=>({doc:()=>fs.collection(c).doc(),onSnapshot:(n,e)=>fs.collection(c).onSnapshot({includeMetadataChanges:true},q=>{
      if(c==='tpl'&&!q.metadata.fromCache)G('imp').hidden=!q.empty;
      n({docs:q.docs.map(wrap),metadata:{fromCache:cached(c,q)}})},err(e))})}}
let fs;
G('imp-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;const m=G('imp-msg');
  try{const j=JSON.parse(await f.text()),b=fs.batch();let n=0;
    for(const c of['tpl','items'])for(const[id,x]of Object.entries(j[c]||{}))if(/^[\w-]+$/.test(id)&&typeof x.text==='string'){b.set(fs.doc(c+'/'+id),x);n++}
    if(!n)throw 0;const nm=j.names;if(typeof nm?.p1==='string'&&typeof nm?.p2==='string')b.set(fs.doc('meta/names'),{p1:nm.p1,p2:nm.p2});m.textContent='Wird übernommen …';await b.commit();m.textContent=''}
  catch(x){m.textContent=x?.code?'Das hat nicht geklappt. Prüfe deine Internetverbindung.':'Diese Datei passt nicht. Wähle packliste-daten.json.'}e.target.value=''};
const net=()=>{G('net').hidden=navigator.onLine};addEventListener('online',net);addEventListener('offline',net);net();
G('g-form').onsubmit=async e=>{e.preventDefault();const b=G('g-go');b.disabled=true;
  try{await firebase.auth().signInWithEmailAndPassword(MAIL,G('g-code').value);G('g-code').value=''}
  catch(x){say(({'auth/network-request-failed':'Keine Internetverbindung. Für die erste Anmeldung brauchst du Netz.','auth/too-many-requests':'Zu viele Versuche. Warte ein paar Minuten.','auth/operation-not-allowed':'In Firebase ist die Anmeldung mit E-Mail und Passwort noch nicht eingeschaltet (Schritt 3).','auth/configuration-not-found':'In Firebase ist die Anmeldung noch nicht eingerichtet (Schritt 3).'})[x.code]||(/api-key/.test(x.code)?'Der Inhalt von config.js stimmt nicht (Schritt 5).':'Der Zugangscode stimmt nicht.'),true)}
  b.disabled=false};
(async()=>{
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  let t='';try{t=await(await fetch('config.js')).text()}catch{}
  const cfg={};for(const m of t.matchAll(/(apiKey|authDomain|projectId|storageBucket|messagingSenderId|appId)["'“”„]?\s*:\s*["'“”„‘’`]([^"'“”„‘’`]+)/g))cfg[m[1]]=m[2].trim();
  if(!cfg.apiKey||!cfg.projectId)return say('Fast fertig: In config.js fehlen noch deine Firebase-Daten (Schritt 5 der Anleitung).');
  firebase.initializeApp(cfg);fs=firebase.firestore();
  const emu=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&cfg.projectId==='demo-packliste';
  if(emu){firebase.auth().useEmulator('http://127.0.0.1:9099',{disableWarnings:true});fs.useEmulator('127.0.0.1',8080)}
  await fs.enablePersistence({synchronizeTabs:true}).catch(()=>{});
  let open=false;
  firebase.auth().onAuthStateChanged(u=>{if(u){G('gate').hidden=true;if(!open){open=true;done(store(fs))}}else if(open)location.reload();else say('Gib den Code ein, den ihr festgelegt habt.',true)});
})();
}

// Die Packliste
{
const $=i=>document.getElementById(i),P=['p1','p2'],K=[...P,'flug'],N={p1:'Name 1',p2:'Name 2',flug:'Flugzeug'},BEI={p1:'bei Name 1',p2:'bei Name 2',flug:'im Flugzeug-Koffer'}; // P: Personen („Für beide“), K: alle Koffer
const CATS=['Dokumente & Geld','Kleidung','Bad & Gesundheit','Technik','Unterwegs','Sonstiges'];
const HINT=[/pass|ausweis|visum|ticket|geld|karte|führerschein|buchung|versicherung/,/shirt|hose|jacke|pull|sock|schuh|kleid|rock|jeans|mütze|schal|bikini|bade(hose|anzug|sachen)|unterwäsche|bh\b|slip|boxer|hemd|bluse|gürtel|mantel|schlafanzug|pyjama|sandale|flipflop|outfit|hut\b|hoodie/,/zahn|creme|deo|shampoo|dusch|seife|medi|tablette|pflaster|rasier|make|parfum|bürste|kamm|föhn|tampon|binde|kontaktlinse|handtuch|kosmetik|balsam/,/lade|kabel|handy|laptop|kamera|kopfhörer|adapter|powerbank|tablet|akku|kindle|lampe/,/flasche|buch|kissen|rucksack|tasche|schirm|snack|sonnenbrille|schlafsack|spiel|strandtuch/];
// Alphabetisch nach deutschen Regeln (Ä wie A, Groß- und Kleinschreibung egal)
const coll=new Intl.Collator('de',{numeric:true}),abc=(a,b)=>coll.compare(a.text,b.text)||(a.id<b.id?-1:1);
const norm=t=>t.toLowerCase().replace(/[\s-]+/g,' ').trim(),same=(a,b)=>norm(a)===norm(b);
const guess=t=>{const s=t.toLowerCase();const k=tpl.find(x=>same(x.text,t));if(k)return k.cat;const i=HINT.findIndex(r=>r.test(s));return CATS[i<0?5:i]};
const PEN='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg>';
const ico=d=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const EYE=ico('<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/><path d="M4 20L20 4"/>'),BIN=ico('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>');

let tHid;
{const el=(t,id,txt,c)=>{const e=document.createElement(t);if(id)e.id=id;e.textContent=txt||'';e.className=c||'';if(t==='button')e.type='button';return e};
  const m=el('button','t-mode','','out');m.style.cssText='width:100%;margin-top:10px';$('t-all').after(m);
  const g=el('div','t-hid'),b=el('button','t-back','Alle wieder einblenden','out');b.style.cssText='width:100%;margin-top:12px';g.append(el('h3'),el('ul'),b);
  const h=el('button','hide','','out');h.style.cssText='flex:1 1 100%;order:-1';const l=el('button','learn','In die Vorlage übernehmen','out');l.style.cssText='flex:1 1 100%;order:-1';$('del').before(h,l);tHid=g}
let db=null,items=[],tpl=[],tplReady=false,editTpl=null,editNew=null,hideMode=false,tplWho='p1',ready=false,view='all',onlyOpen=false,editId=null,undoFn=null,toastT,tripT,tripSaved='';
const rows=new Map(),chain=new Map();
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};

const toast=(m,u,label)=>{$('undo').textContent=label||'Rückgängig';clearTimeout(toastT);(document.querySelector('dialog[open]')||document.body).append($('toast'));$('msg').textContent=m;undoFn=u||null;$('undo').hidden=!u;$('toast').hidden=false;toastT=setTimeout(()=>{$('toast').hidden=true;undoFn=null},u?8000:5000)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const fail=e=>toast(e?.code==='not-found'?'Nicht gespeichert. Der Eintrag wurde gerade gelöscht.':e?.code==='permission-denied'?'Nicht gespeichert. Firebase lässt den Zugriff nicht zu.':e?.code==='resource-exhausted'?'Das Tageslimit von Firebase ist erreicht. Morgen geht es weiter.':'Nicht gespeichert. Prüfe deine Verbindung und versuch es noch einmal.');
// Pro Dokument immer nur ein Schreibvorgang gleichzeitig
function write(path,fn){
  const run=async()=>{for(let i=0;;i++)try{return await fn(db.doc(path))}catch(e){if(i>2||!['unavailable','resource_exhausted'].includes(e?.code))throw e;await wait(700*(i+1)+Math.random()*500)}};
  const p=(chain.get(path)||Promise.resolve()).catch(()=>{}).then(run);
  chain.set(path,p);
  const end=()=>{if(chain.get(path)===p)chain.delete(path)};p.then(end,end);return p}
async function many(jobs){let i=0,err=null;await Promise.all([0,1,2,3].map(async()=>{while(i<jobs.length&&!err){const j=jobs[i++];try{await write(j[0],j[1])}catch(e){err=e}}}));if(err)fail(err);return !err}
const can=()=>{if(ready)return true;toast('Die Listen sind noch nicht verbunden.');return false};
const path=id=>'items/'+id;
const body=x=>({who:x.who,text:x.text,qty:x.qty,cat:x.cat,done:x.done,at:x.at,...(x.tid?{tid:x.tid}:{})});
const newPath=()=>'items/'+db.collection('items').doc().id;
const put=x=>[x.id?path(x.id):newPath(),d=>d.set(body(x))];
const seen=()=>view==='all'?K:[view];
const whose=()=>view==='all'?'alle Koffer':'den Koffer '+N[view];

function row(x){
  let li=rows.get(x.id);
  if(!li){li=document.createElement('li');li.innerHTML='<label><input type="checkbox"><span class="t"><b></b><span></span></span></label><button type="button">'+PEN+'</button>';
    const id=x.id;
    li.querySelector('input').id='x-'+id;
    li.querySelector('input').onchange=e=>{const v=e.target.checked;if(!can()){e.target.checked=!v;return}write(path(id),d=>d.update({done:v})).catch(er=>{fail(er);draw()})};
    li.querySelector('button').onclick=()=>openEdit(id);
    for(const[c,svg,f]of[['off',EYE,hideItem],['bin',BIN,x=>remove([x],'„'+x.text+'“ aus dem Koffer gelöscht.')]]){const b=document.createElement('button');b.type='button';b.className=c;b.innerHTML=svg;b.onclick=()=>{const x=items.find(y=>y.id===id);if(x&&can())f(x)};li.append(b)}
    li.querySelectorAll('button').forEach(b=>b.style.width='38px');li.lastChild.style.marginRight='-8px';li.querySelector('.t').style.hyphens='auto';rows.set(id,li)}
  li.classList.toggle('done',x.done);li.querySelector('input').checked=x.done;
  li.querySelector('b').textContent=x.qty>1?x.qty+'× ':'';li.querySelector('.t span').textContent=x.text;
  li.querySelector('button').setAttribute('aria-label',x.text+' bearbeiten');li.querySelector('.off').setAttribute('aria-label',x.text+' für diese Reise ausblenden');li.querySelector('.bin').setAttribute('aria-label',x.text+' aus dem Koffer löschen');return li}
function place(parent,kids){kids.forEach((k,i)=>{if(parent.children[i]!==k)parent.insertBefore(k,parent.children[i]||null)});while(parent.children.length>kids.length)parent.lastElementChild.remove()}
const groups={};
const query=w=>{const s=$('in-'+w).value.trim();return/^\d*\s*[x×]?$/i.test(s)?'':norm(parse(s).text)};
const hit=(t,q)=>norm(t).includes(q);
let openK=null,openAt=0;
const has=(w,t)=>items.find(x=>x.who===w&&t.ids.includes(x.tid))||inCase(w,t.text);
// Jeder Koffer hat eine eigene Vorlage; „Für beide“ zeigt die von Name 1 und Name 2 zusammengefasst (of: wem die Sache gehört)
const tplOf=(k,hid)=>{const tp=hid?tpl:tpl.filter(t=>!t.hid);if(K.includes(k))return tp.filter(t=>t.who===k);const m=new Map();for(const w of P)for(const t of tp)if(t.who===w){const n=norm(t.text),e=m.get(n);if(e){e.ids.push(t.id);e.of.push(w)}else m.set(n,{...t,ids:[t.id],of:[w]})}return[...m.values()]};
// Vorschläge und „neu hinzufügen“ für ein Suchfeld: k ist all oder p1
function drawSug(k){const who=k==='all'?P:[k],i=$('in-'+k),q=k==='all'&&view!=='all'?'':query(k),lack=t=>who.filter(w=>(k!=='all'||t.of.includes(w))&&!has(w,t)),own=tplOf(k);
  const show=q||(openK===k&&(k!=='all'||view==='all')),l=show?own.filter(t=>(!q||hit(t.text,q))&&lack(t).length).sort((a,b)=>q?!norm(a.text).startsWith(q)-!norm(b.text).startsWith(q)||abc(a,b):CATS.indexOf(a.cat)-CATS.indexOf(b.cat)||abc(a,b)):[];
  const box=$('sug-'+k),ul=box.lastChild,top=ul.scrollTop,full=show&&!q&&tplReady&&own.length>0&&!l.length;
  box.hidden=!l.length&&!full;box.querySelector('h3').textContent=full?'Alles aus der Vorlage ist schon eingepackt':k==='flug'?'Vorlage Flugzeug':'Vorlage Sommerurlaub';box.querySelector('.shut').hidden=!!q;
  let cat='';
  place(ul,l.flatMap(t=>{const li=document.createElement('li'),b=document.createElement('button'),n=document.createElement('span'),e=document.createElement('em'),m=lack(t);b.type='button';n.textContent=(t.qty>1?t.qty+'× ':'')+t.text;e.textContent=k!=='all'?'Einpacken':m.length>1?'Für beide':(t.of.length>1?'Nur noch ':'Für ')+N[m[0]];b.append(n,e);const pen=document.createElement('button');pen.type='button';pen.className='pen';pen.innerHTML=PEN;pen.setAttribute('aria-label',t.text+' in der Vorlage bearbeiten');pen.onclick=()=>openEdit(t.id,null,t);li.append(b,pen);
    b.onclick=()=>{const m=lack(t);if(!can()||!m.length)return;const z=parse(i.value.trim()).qty;i.value='';if(!touch.matches)i.focus({preventScroll:true});snap();
      many(m.map((w,y)=>pack(w,t,z>1?z:t.qty,y)));draw();toast('„'+t.text+'“ liegt jetzt '+m.map(w=>BEI[w]).join(' und ')+'.')};if(q||t.cat===cat)return[li];cat=t.cat;const g=document.createElement('li');g.className='g';g.textContent=cat;return[g,li]}));ul.scrollTop=top;return l.length}
const pack=(w,t,qty,k=0)=>{const d=inTpl(t.text,w)||t;return put({who:w,text:d.text,qty,cat:d.cat,done:false,at:Date.now()+k,tid:d.id})};
function drawNew(k){const m=parse($('in-'+k).value.trim()),q=k==='all'&&view!=='all'?'':query(k),b=$('new-'+k);
  b.hidden=!q||(k==='all'?P:[k]).every(w=>inCase(w,m.text))||(k==='all'?P:[k]).every(w=>tplOf(w).some(t=>same(t.text,m.text)));b.textContent='+ „'+(m.qty>1?m.qty+'× ':'')+m.text+'“ '+(k==='all'?'für beide ':'')+'neu hinzufügen'}
function draw(){
  // Platz nach unten, damit jedes Suchfeld ganz nach oben rutschen kann und nicht hinter der Tastatur liegt
  document.querySelector('main').style.paddingBottom=openK&&innerWidth<680?'100vh':'';
  const sug={};['all',...K].forEach(k=>sug[k]=drawSug(k));['all',...K].forEach(drawNew);for(const w of K)$('b-tpl-'+w).hidden=!!query(w)||!$('sug-'+w).hidden;
  const ids=new Set(items.map(x=>x.id));for(const k of rows.keys())if(!ids.has(k))rows.delete(k);
  $('cases').classList.toggle('two',view==='all');$('addAll').hidden=view!=='all';
  document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===view));
  $('open').setAttribute('aria-pressed',onlyOpen);
  $('b-clear').textContent=view==='all'?'Listen leeren':'Liste leeren';
  for(const w of K){
    const c=$('c-'+w),all=items.filter(x=>x.who===w),d=all.filter(x=>x.done).length;c.hidden=!seen().includes(w);
    c.querySelector('.n').textContent=all.length?(d===all.length?'Alles gepackt':d+' von '+all.length+' gepackt'):'';
    c.querySelector('.track i').style.width=(all.length?d/all.length*100:0)+'%';
    const q=query(w)||(view==='all'?query('all'):''),show=q?all.filter(x=>hit(x.text,q)):onlyOpen?all.filter(x=>!x.done):all;
    place(c.querySelector('.list'),CATS.map(k=>{const l=show.filter(x=>x.cat===k);if(!l.length)return null;
      const g=groups[w+k]??=(()=>{const e=document.createElement('div');e.append(document.createElement('h3'),document.createElement('ul'));e.firstChild.textContent=k;return e})();
      place(g.lastChild,l.map(row));return g}).filter(Boolean));
    const em=c.querySelector('.empty');em.hidden=!ready||show.length>0||(sug[w]>0);em.textContent=q?'Dazu liegt noch nichts im Koffer.':all.length?'Nichts mehr offen.':'Der Koffer ist noch leer. Trag oben etwas ein'+(tplOf(w).length?' oder nimm die Vorlage.':'.')}
}
function setView(v){view=v;store.set('pl-view',v);draw()}

function parse(s){const m=s.match(/^(\d{1,2})\s*(?:[x×]\s*|\s)(.+)$/i);return m&&+m[1]>0?{qty:+m[1],text:m[2].trim()}:{qty:1,text:s}}
const inCase=(w,t,not)=>items.find(x=>x.who===w&&x.id!==not&&same(x.text,t));
const inTpl=(t,w,not)=>tpl.find(x=>(!w||x.who===w)&&x.id!==not&&same(x.text,t));
const more=(base,l,q)=>()=>many(l.map(x=>[base+x.id,d=>d.update({qty:Math.min(99,x.qty+q)})]));
document.querySelectorAll('.add').forEach(f=>f.onsubmit=e=>{e.preventDefault();const i=f.querySelector('input'),s=i.value.trim(),w=f.dataset.who;if(!s||!can())return;
  const p=parse(s),back=ok=>{if(!ok&&!i.value){i.value=s;draw()}};
  if(w==='tpl'){if(!tplReady)return;i.value='';snap();const d=inTpl(p.text,tplWho);
    if(d?.hid)return toast('„'+d.text+'“ ist für diese Reise ausgeblendet.',()=>hide(d.ids,false),'Einblenden');
    if(d)return toast('„'+d.text+'“ steht schon in der Vorlage.',more('tpl/',[d],p.qty),'Menge +'+p.qty);
    i.value=s;return openNew('tpl',p,i)}
  i.value='';if(!touch.matches)i.focus();snap();draw();
  const all=w==='all'?P:[w],dup=all.map(q=>inCase(q,p.text)).filter(Boolean),neu=all.filter(q=>!inCase(q,p.text));
  if(dup.length)toast('„'+dup[0].text+'“ steht schon '+dup.map(x=>BEI[x.who]).join(' und ')+'.',more('items/',dup,p.qty),'Menge +'+p.qty);
  if(!neu.length)return;
  // Steht die Sache genau so in der Vorlage, kommt sie direkt in den Koffer. Alles andere öffnet erst das Fenster.
  const t=neu.map(q=>inTpl(p.text,q));
  if(t.every(Boolean))many(neu.flatMap((q,k)=>[...learn(q,t[k]).jobs,pack(q,t[k],p.qty>1?p.qty:t[k].qty,k)])).then(back);else{i.value=s;draw();openNew(neu.length>1?'all':neu[0],p,i)}});

const err=m=>{$('e-err').textContent=m||'';$('e-err').hidden=!m};
// Neuer Eintrag: gleiches Fenster wie beim Bearbeiten, gespeichert wird erst mit „Speichern“
function openNew(w,p,input){editNew={w,input};editId=null;editTpl=null;err();$('h-edit').textContent=w==='tpl'?'Neu in der Vorlage':'Neu hinzufügen';$('e-text').value=p.text;$('e-qty').value=p.qty;$('e-cat').value=guess(p.text);
  $('l-who').hidden=w==='tpl';$('copy').hidden=$('del').hidden=$('hide').hidden=$('learn').hidden=true;$('e-all')?.remove();
  if(w==='all'){const o=document.createElement('option');o.id='e-all';o.value='all';o.textContent=P.map(q=>N[q]).join(' und ');$('e-who').prepend(o)}
  if(w!=='tpl')$('e-who').value=w;
  if(touch.matches)document.activeElement?.blur();$('d-edit').showModal();if(touch.matches)document.activeElement?.blur()}
// Neues kommt immer auch in die Vorlage des Koffers, damit es bei der nächsten Reise wieder da ist
const learn=(w,f,k=0)=>{const d=inTpl(f.text,w);if(d)return{id:d.id,jobs:d.hid?[['tpl/'+d.id,x=>x.update({hid:false})]]:[]};
  const id=db.collection('tpl').doc().id;return{id,jobs:[['tpl/'+id,x=>x.set({text:f.text,qty:f.qty,cat:f.cat,who:w,at:Date.now()+k})]]}};
function saveNew(f){const{w,input}=editNew;
  if(w==='tpl'){if(inTpl(f.text,tplWho))return err('„'+f.text+'“ steht schon in der Vorlage.');
    const id=db.collection('tpl').doc().id;input.value='';$('d-edit').close();
    return many([['tpl/'+id,d=>d.set({text:f.text,qty:f.qty,cat:f.cat,who:tplWho,at:Date.now()})]]).then(ok=>{if(ok){trows.get(id)?.scrollIntoView({block:'center'});toast('„'+f.text+'“ steht jetzt unter '+f.cat+'.')}})}
  const all=f.who==='all'?P:[f.who],neu=all.filter(q=>!inCase(q,f.text));
  if(!neu.length)return err('„'+f.text+'“ steht schon '+all.map(q=>BEI[q]).join(' und ')+'.');
  input.value='';$('d-edit').close();
  many(neu.flatMap((q,k)=>{const l=learn(q,f,k);return[...l.jobs,put({...f,who:q,done:false,at:Date.now()+k,tid:l.id})]})).then(ok=>ok&&toast('„'+f.text+'“ liegt jetzt '+neu.map(q=>BEI[q]).join(' und ')+' und steht in der Vorlage.'));draw()}
function openEdit(id,d,t){const x=t||items.find(y=>y.id===id);if(!x)return;editId=id;editTpl=t||null;editNew=null;$('del').hidden=false;$('e-all')?.remove();d=d||x;err();$('h-edit').textContent=t?'Vorlage von '+t.of.map(w=>N[w]).join(' und '):'Eintrag bearbeiten';$('e-text').value=d.text;$('e-qty').value=d.qty;$('e-cat').value=d.cat;$('l-who').hidden=$('copy').hidden=!!editTpl;$('hide').hidden=!editTpl;$('learn').hidden=!!t||!!inTpl(x.text,x.who);if(t)$('hide').textContent=t.hid?'Wieder einblenden':'Für diese Reise ausblenden';
  if(!t){$('e-who').value=d.who;$('copy').replaceChildren(...K.filter(w=>w!==x.who).map(w=>{const b=document.createElement('button');b.type='button';b.className='out';b.textContent=w==='flug'?'Ins Flugzeug kopieren':'Für '+N[w]+' kopieren';b.onclick=()=>copyTo(w);return b}))}if(!$('d-edit').open)$('d-edit').showModal()}
const form=()=>({text:$('e-text').value.trim(),qty:Math.min(99,Math.max(1,Math.round(+$('e-qty').value)||1)),cat:$('e-cat').value,who:$('e-who').value});
$('f-edit').onsubmit=e=>{e.preventDefault();const f=form(),id=editId;if(!f.text||!can())return;
  if(editNew)return saveNew(f);
  if(editTpl){const e=editTpl,f2={};for(const k of['text','qty','cat'])if(f[k]!==e[k])f2[k]=f[k];
    const docs=tpl.filter(y=>e.ids.includes(y.id));if(!docs.length||!Object.keys(f2).length)return $('d-edit').close();
    for(const y of docs)if(!same(y.text,f.text)&&inTpl(f.text,y.who,y.id))return err('„'+f.text+'“ steht schon in der Vorlage von '+N[y.who]+'.');
    const jobs=new Map();for(const y of docs){jobs.set('tpl/'+y.id,d=>d.update(f2));{const c=has(y.who,y);if(c)jobs.set(path(c.id),d=>d.update({...f2,tid:y.id}))}}
    $('d-edit').close();many([...jobs]);return}
  const x=items.find(y=>y.id===id);if(!x)return $('d-edit').close();
  if((!same(x.text,f.text)||x.who!==f.who)&&inCase(f.who,f.text,id))return err('„'+f.text+'“ steht schon '+BEI[f.who]+'.');
  $('d-edit').close();write(path(id),d=>d.update(f)).catch(fail)};
const copyTo=o=>{const x=items.find(y=>y.id===editId);if(!x||!can())return;const f=form();if(!f.text)return;if(inCase(o,f.text))return err('„'+f.text+'“ steht schon '+BEI[o]+'.');$('d-edit').close();many([put({...f,who:o,done:false,at:Date.now()})]).then(ok=>ok&&toast('Liegt jetzt auch '+BEI[o]+'.'))};
const remove=(l,m)=>many(l.map(x=>[path(x.id),d=>d.delete()])).then(ok=>ok&&toast(m,()=>many(l.map(put))));
$('del').onclick=()=>{if(!can())return;const id=editId;
  if(editTpl){const l=tpl.filter(y=>editTpl.ids.includes(y.id));$('d-edit').close();if(l.length)many(l.map(y=>['tpl/'+y.id,d=>d.delete()])).then(ok=>ok&&toast('„'+l[0].text+'“ aus der Vorlage gelöscht.',()=>many(l.map(y=>['tpl/'+y.id,d=>d.set({text:y.text,qty:y.qty,cat:y.cat,who:y.who,at:y.at,hid:y.hid})]))));return}
  const x=items.find(y=>y.id===id);$('d-edit').close();if(x)remove([x],'„'+x.text+'“ gelöscht.')};
$('d-edit').onclose=()=>{editId=null;editNew=null;snap()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

const find=t=>has(tplWho,t);
const trows=new Map(),tgroups={};
function trow(t){let li=trows.get(t.id);
  if(!li){const id=t.id;li=document.createElement('li');li.innerHTML='<button type="button" class="pack"><span></span><em></em></button><button type="button">'+PEN+'</button>';
    li.firstChild.onclick=()=>{const x=tpl.find(y=>y.id===id);if(!x||!can())return;if(x.hid||hideMode)return void hide([id],!x.hid);const f=find(x);many([f?[path(f.id),d=>d.delete()]:pack(tplWho,x,x.qty)])};
    li.lastChild.onclick=()=>openEdit(id,null,tpl.find(y=>y.id===id));trows.set(id,li)}
  const on=!!find(t)&&!hideMode&&!t.hid;li.firstChild.setAttribute('aria-pressed',on);li.querySelector('span').textContent=(t.qty>1?t.qty+'× ':'')+t.text;li.querySelector('em').textContent=t.hid?'Einblenden':hideMode?'Ausblenden':on?'Im Koffer':'Einpacken';li.querySelector('span').style.opacity=t.hid?.65:1;li.lastChild.setAttribute('aria-label',t.text+' in der Vorlage bearbeiten');return li}
function drawTpl(){const own=tplOf(tplWho);$('h-tpl').textContent=tplWho==='flug'?'Vorlage Flugzeug':'Sommerurlaub '+N[tplWho];$('d-tpl').style.setProperty('--c','var(--'+tplWho+')');const ids=new Set(tpl.map(t=>t.id));for(const k of trows.keys())if(!ids.has(k))trows.delete(k);
  const cats=CATS.map(k=>{const l=own.filter(t=>t.cat===k);if(!l.length)return null;const g=tgroups[k]??=(()=>{const e=document.createElement('div');e.append(document.createElement('h3'),document.createElement('ul'));e.firstChild.textContent=k;return e})();place(g.lastChild,l.map(trow));return g}).filter(Boolean);
  const gone=tplOf(tplWho,true).filter(t=>t.hid);
  if(gone.length){tHid.firstChild.textContent='Für diese Reise ausgeblendet ('+gone.length+')';place(tHid.children[1],gone.map(trow))}
  place($('t-list'),gone.length?[...cats,tHid]:cats);
  $('t-mode').textContent=hideMode?'Fertig mit Ausblenden':'Sachen für diese Reise ausblenden';$('t-mode').setAttribute('aria-pressed',hideMode);$('t-mode').hidden=!own.length&&!hideMode;
  const all=own.length,n=own.filter(find).length;$('t-info').textContent=!tplReady?'Vorlage wird geladen …':all?n+' von '+all+' '+(tplWho==='flug'?'im Flugzeug-Koffer':BEI[tplWho]):'Die Vorlage ist leer. Trag unten etwas ein.';
  if(hideMode)$('t-info').textContent='Tippe auf alles, was diesmal nicht mitkommt.';$('t-all').hidden=n===all||hideMode;$('t-all').textContent=n?'Restliche '+(all-n)+' einpacken':'Alle '+all+' einpacken'}
// Ausblenden gilt nur für diese Reise: Die Sache bleibt in der Vorlage (hid) und kommt beim Leeren der Koffer zurück
const hide=(ids,v)=>many(ids.map(i=>['tpl/'+i,d=>d.update({hid:v})]));
// Aus dem Koffer ausblenden: raus aus dem Koffer und bis zur nächsten Reise auch aus den Vorschlägen
const hideItem=x=>{const d=tpl.find(t=>t.who===x.who&&t.id===x.tid)||inTpl(x.text,x.who),t='tpl/'+(d?d.id:db.collection('tpl').doc().id);
  many([[t,q=>d?q.update({hid:true}):q.set({text:x.text,qty:x.qty,cat:x.cat,who:x.who,at:Date.now(),hid:true})],[path(x.id),q=>q.delete()]]).then(ok=>ok&&toast('„'+x.text+'“ ist für diese Reise ausgeblendet.',()=>many([[t,q=>d?q.update({hid:d.hid}):q.delete()],put(x)])))};
$('t-mode').onclick=()=>{hideMode=!hideMode;drawTpl()};
tHid.lastChild.onclick=()=>{if(can())hide(tplOf(tplWho,true).filter(t=>t.hid).map(t=>t.id),false)};
$('learn').onclick=()=>{const x=items.find(y=>y.id===editId);if(!x||!can())return;$('d-edit').close();const l=learn(x.who,x);many([...l.jobs,[path(x.id),d=>d.update({tid:l.id})]]).then(ok=>ok&&toast('„'+x.text+'“ steht jetzt in der Vorlage.'))};
$('hide').onclick=()=>{const t=editTpl;if(!t||!can())return;$('d-edit').close();hide(t.ids,!t.hid).then(ok=>ok&&toast('„'+t.text+(t.hid?'“ ist wieder da.':'“ ist für diese Reise ausgeblendet.'),()=>hide(t.ids,t.hid)))};
$('t-all').onclick=()=>{if(can())many(tplOf(tplWho).filter(t=>!find(t)).map((t,k)=>pack(tplWho,t,t.qty,k)))};
for(const w of K)$('b-tpl-'+w).onclick=()=>{if(!can())return;tplWho=w;hideMode=false;drawTpl();$('d-tpl').showModal();$('d-tpl').scrollTop=0};
$('b-reset').onclick=()=>{if(!can())return;const l=items.filter(x=>x.done&&seen().includes(x.who));if(!l.length)return toast('Es ist nichts abgehakt.');
  const to=v=>many(l.map(x=>[path(x.id),d=>d.update({done:v})]));to(false).then(ok=>ok&&toast('Haken entfernt für '+whose()+'.',()=>to(true)))};
$('b-clear').onclick=()=>{if(!can())return;const l=items.filter(x=>seen().includes(x.who)),h=tpl.filter(t=>t.hid&&seen().includes(t.who)).map(t=>t.id);if(!l.length&&!h.length)return toast('Hier ist schon alles leer.');
  many([...l.map(x=>[path(x.id),d=>d.delete()]),...h.map(i=>['tpl/'+i,d=>d.update({hid:false})])]).then(ok=>ok&&toast((l.length?l.length+(l.length===1?' Eintrag':' Einträge')+' gelöscht.':'')+(h.length?' Ausgeblendetes ist wieder da.':''),()=>many([...l.map(put),...h.map(i=>['tpl/'+i,d=>d.update({hid:true})])])))};
$('undo').onclick=()=>{const f=undoFn;$('toast').hidden=true;undoFn=null;f&&f()};
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{setView(b.dataset.v);snap()});
$('open').onclick=()=>{onlyOpen=!onlyOpen;draw();snap()};

function setNames(n){for(const w of P){const v=String(n?.[w]??'').trim().slice(0,14)||(w==='p1'?'Name 1':'Name 2');N[w]=v;BEI[w]='bei '+v;
    $('v-'+w).textContent=v;$('c-'+w).querySelector('h2').textContent=v;$('c-'+w).setAttribute('aria-label','Packliste '+v);$('in-'+w).setAttribute('aria-label','Bei '+v+' suchen oder hinzufügen');$('in-'+w).form.lastElementChild.setAttribute('aria-label','Für '+v+' hinzufügen');
    $('e-who').querySelector('[value='+w+']').textContent=v}
  document.querySelector('h1').textContent='Packliste von '+N.p1+' und '+N.p2;draw();drawTpl()}
$('b-names').onclick=()=>{if(!can())return;for(const w of P)$('nm-'+w).value=N[w];$('nm-err').hidden=true;$('d-names').showModal()};
$('f-names').onsubmit=e=>{e.preventDefault();const n={};for(const w of P)n[w]=$('nm-'+w).value.trim();if(!n.p1||!n.p2)return;if(same(n.p1,n.p2))return $('nm-err').hidden=false;$('d-names').close();write('meta/names',d=>d.set(n)).catch(fail)};
function saveTrip(){clearTimeout(tripT);const v=$('trip').value.trim();if(!ready||v===tripSaved)return;tripSaved=v;write('meta/trip',d=>d.set({name:v})).catch(fail)}
$('trip').oninput=()=>{clearTimeout(tripT);tripT=setTimeout(saveTrip,800)};$('trip').onchange=saveTrip;
$('trip').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};

const state=()=>({view,onlyOpen,drafts:Object.fromEntries(['all','tpl',...K].map(k=>[k,$('in-'+k).value])),edit:editId&&!editTpl?{id:editId,...form()}:null});
const snap=()=>window.claude?.hot?.snapshot?.(state);
addEventListener('input',snap);
// Handy: Solange die Vorlage zu ist, liegt eine unsichtbare Fläche (tap-…) über dem Feld. Der erste Tipp trifft sie und
// klappt nur die Vorlage auf, der zweite trifft das Feld selbst, und iOS öffnet die Tastatur ganz normal.
const touch=matchMedia('(pointer:coarse)'),hints={};
const lock=k=>{const i=$('in-'+k);hints[k]??=i.placeholder;i.placeholder=hints[k];$('tap-'+k).hidden=!(touch.matches&&tplOf(k).length>0)};
const toTop=k=>{if(innerWidth<680)setTimeout(()=>$('in-'+k).form.scrollIntoView({block:'start'}),300)};
const unfold=k=>{if(openK===k)return;if(openK)lock(openK);openK=k;openAt=Date.now();$('tap-'+k).hidden=true;$('sug-'+k).lastChild.scrollTop=0;draw()};
const shut=()=>{const k=openK;if(!k)return;openK=null;lock(k);if(document.activeElement===$('in-'+k))$('in-'+k).blur();draw()};
// Zuklappen erst nach dem Klick, damit nichts unter dem Finger verrutscht
document.addEventListener('click',e=>{const p=e.composedPath(),k=openK;if(!k||(Date.now()-openAt<400&&!e.target.closest('.shut'))||p.some(n=>n.nodeName==='DIALOG'||n.id==='toast'))return;if(e.target.closest('.shut')||!p.some(n=>n.id==='sug-'+k||n.id==='new-'+k||n===$('in-'+k).form))shut()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))shut()});
for(const w of ['all',...K]){$('new-'+w).onclick=()=>$('in-'+w).form.requestSubmit();$('in-'+w).addEventListener('input',draw);$('in-'+w).addEventListener('focus',()=>{unfold(w);if(hints[w])$('in-'+w).placeholder=hints[w];toTop(w)});
  $('tap-'+w).onclick=()=>{const a=document.activeElement;if(a?.matches('.add input'))a.blur();unfold(w);$('in-'+w).placeholder='Nochmal tippen zum Schreiben';toTop(w)}}

async function start(s){
  s=s||{};$('e-cat').innerHTML=CATS.map(c=>`<option>${c.replace('&','&amp;')}</option>`).join('');
  const v=s.view||store.get('pl-view');if(v==='all'||K.includes(v))view=v;onlyOpen=!!s.onlyOpen;
  for(const k in s.drafts||{})if($('in-'+k))$('in-'+k).value=s.drafts[k];
  let back=s.edit;draw();
  const note=m=>{$('note').textContent=m;$('note').hidden=!m};
  const slow=setTimeout(()=>note('Die Verbindung dauert länger als sonst. Die Listen erscheinen, sobald sie da sind.'),10000);
  try{db=await window.claude?.use?.('db')}catch{db=null}
  if(!db){clearTimeout(slow);note('Die Listen lassen sich hier nicht laden. Lade die Seite neu.');return}
  const dead=()=>{clearTimeout(slow);ready=false;note('Die Verbindung ist abgebrochen. Lade die Seite neu, um weiterzupacken.')};
  db.collection('items').onSnapshot(q=>{
    items=q.docs.map(d=>{const x=d.data()||{};return{id:d.id,who:x.who,text:String(x.text??''),qty:Math.max(1,+x.qty||1),cat:CATS.includes(x.cat)?x.cat:'Sonstiges',done:!!x.done,at:+x.at||0,tid:x.tid}}).filter(x=>K.includes(x.who)).sort(abc);
    if(!q.metadata.fromCache){ready=true;clearTimeout(slow);note('')}
    draw();drawTpl();if(back&&ready){const b=back;back=null;openEdit(b.id,b)}
  },dead);
  db.collection('tpl').onSnapshot(q=>{
    tpl=q.docs.map(d=>{const x=d.data()||{},who=K.includes(x.who)?x.who:'p1';return{id:d.id,who,ids:[d.id],of:[who],text:String(x.text??''),qty:Math.max(1,+x.qty||1),cat:CATS.includes(x.cat)?x.cat:'Sonstiges',at:+x.at||0,hid:!!x.hid}}).sort(abc);
    if(!q.metadata.fromCache)tplReady=true;['all',...K].forEach(k=>{if(openK!==k&&document.activeElement!==$('in-'+k))lock(k)});drawTpl();draw()},()=>{tplReady=false;drawTpl()});
  db.doc('meta/names').onSnapshot(d=>setNames(d.exists?d.data():null),()=>{});
  db.doc('meta/trip').onSnapshot(d=>{const n=d.exists?String(d.data().name??''):'';if(document.activeElement!==$('trip')){$('trip').value=n;tripSaved=n}},()=>{});
}
window.plFail=fail;start();
}
