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
  if('serviceWorker'in navigator){const sw=navigator.serviceWorker,had=!!sw.controller,born=Date.now();let once=false;
    // Neue Fassung da: gleich nach dem Öffnen still neu laden, später nur anbieten
    const neu=()=>{if(once)return;once=true;const busy=document.querySelector('dialog[open]')||document.activeElement?.matches('input,select');if(Date.now()-born<15000&&!busy)location.reload();else window.plToast?.('Es gibt eine neue Fassung der Packliste.',()=>location.reload(),'Neu laden')};
    sw.addEventListener('message',e=>{if(e.data==='neu')neu()});sw.addEventListener('controllerchange',()=>{if(had)neu()});sw.register('sw.js',{updateViaCache:'none'}).catch(()=>{})}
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
const $=i=>document.getElementById(i),P=['p1','p2'],K=[...P,'flug'],DEF={p1:'Name 1',p2:'Name 2',flug:'Flugzeug'},N={...DEF},PERS=[...P]; // P: Personen, K: alle vorhandenen Koffer
const bei=w=>P.includes(w)?'bei '+N[w]:'im Koffer „'+N[w]+'“',tplName=w=>P.includes(w)?'Vorlage Sommerurlaub':'Vorlage '+N[w];
const BASE=['Dokumente & Geld','Kleidung','Bad & Gesundheit','Technik','Unterwegs','Sonstiges'];
// catList: alle Kategorien in ihrer Reihenfolge, CATS: nur die Namen, REST: Auffangkategorie, baseName: heutiger Name der eingebauten (null: gelöscht)
let catList=BASE.map((name,i)=>({id:'base'+i,name,at:i})),baseName=[...BASE],REST='Sonstiges';const CATS=[...BASE];
const HINT=[/pass|ausweis|visum|ticket|geld|karte|führerschein|buchung|versicherung/,/shirt|hose|jacke|pull|sock|schuh|kleid|rock|jeans|mütze|schal|bikini|bade(hose|anzug|sachen)|unterwäsche|bh\b|slip|boxer|hemd|bluse|gürtel|mantel|schlafanzug|pyjama|sandale|flipflop|outfit|hut\b|hoodie/,/zahn|creme|deo|shampoo|dusch|seife|medi|tablette|pflaster|rasier|make|parfum|bürste|kamm|föhn|tampon|binde|kontaktlinse|handtuch|kosmetik|balsam/,/lade|kabel|handy|laptop|kamera|kopfhörer|adapter|powerbank|tablet|akku|kindle|lampe/,/flasche|buch|kissen|rucksack|tasche|schirm|snack|sonnenbrille|schlafsack|spiel|strandtuch/];
// Alphabetisch nach deutschen Regeln (Ä wie A, Groß- und Kleinschreibung egal)
const coll=new Intl.Collator('de',{numeric:true}),abc=(a,b)=>coll.compare(a.text,b.text)||(a.id<b.id?-1:1);
const norm=t=>t.toLowerCase().replace(/[\s-]+/g,' ').trim(),same=(a,b)=>norm(a)===norm(b);
const guess=t=>{const s=t.toLowerCase();const k=tpl.find(x=>same(x.text,t));if(k)return k.cat;const i=HINT.findIndex(r=>r.test(s));return baseName[i]??REST};
const PEN='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg>';
const ico=d=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const EYE=ico('<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/><path d="M4 20L20 4"/>'),BIN=ico('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>');

// Diese Fenster legt das Skript selbst an, damit zum Aktualisieren app.js allein genügt
const flugHtml=$('c-flug').outerHTML;
for(const i of['b-names','addAll','allBox'])$(i)?.remove();document.querySelectorAll('.tap').forEach(e=>e.remove()); // Reste älterer Fassungen von index.html
{const st=document.createElement('style');st.textContent=`.seg{flex-wrap:wrap;max-width:none}
#d-man h3{margin-top:22px}#d-man li{min-height:48px}#d-man li .t{flex:1;padding:6px 0}#d-man li small{color:var(--soft);font-size:14px;margin-left:8px}
#d-man .dot{flex:none;width:16px;height:16px;border-radius:5px;margin-right:12px}#d-man .add{margin-top:10px}#d-man .add .key{width:48px;padding:0;font-size:26px;line-height:1}
dialog:focus-visible{outline:none}#ask-t p{margin:0 0 12px}#ask-y{background:#b3213f;color:#fff}
.mtop{display:flex;justify-content:space-between;align-items:center;gap:12px}.mtop h2{margin:0}
#m-err,#r-err{margin:10px 0;font-weight:600;color:light-dark(#b01030,#ff93a8)}`;document.head.append(st);
  $('e-cat').closest('.pair').insertAdjacentHTML('afterend','<label id="l-ncat" hidden>Name der neuen Kategorie<input id="e-ncat" maxlength="30" autocomplete="off"></label>');
  $('b-clear').insertAdjacentHTML('afterend','<button class="out" id="b-man">Koffer und Kategorien</button>');
  document.body.insertAdjacentHTML('beforeend',`<dialog id="d-man" aria-labelledby="h-man"><div class="mtop"><h2 id="h-man">Koffer und Kategorien</h2><button type="button" data-close>Fertig</button></div>
<p id="m-err" role="alert" hidden></p>
<h3>Koffer</h3><ul id="m-cases"></ul><form class="add" id="m-fcase"><input id="m-case" aria-label="Neuer Koffer" placeholder="Neuer Koffer" maxlength="20" autocomplete="off" enterkeyhint="done"><button class="key" aria-label="Koffer hinzufügen">+</button></form>
<h3>Kategorien</h3><ul id="m-cats"></ul><form class="add" id="m-fcat"><input id="m-cat" aria-label="Neue Kategorie" placeholder="Neue Kategorie" maxlength="30" autocomplete="off" enterkeyhint="done"><button class="key" aria-label="Kategorie hinzufügen">+</button></form></dialog>
<dialog id="d-ren" aria-labelledby="h-ren"><form id="f-ren"><h2 id="h-ren"></h2><label>Name<input id="r-name" required autocomplete="off"></label><p id="r-err" role="alert" hidden></p><div class="acts"><button class="key">Speichern</button><button type="button" data-close>Abbrechen</button></div></form></dialog>
<dialog id="d-ask" aria-labelledby="h-ask"><h2 id="h-ask"></h2><div id="ask-t"></div><label id="ask-l" hidden>Sachen verschieben nach<select id="ask-s"></select></label><div class="acts"><button type="button" class="key" id="ask-y"></button><button type="button" class="out" id="ask-n" hidden></button><button type="button" class="out" data-close autofocus>Abbrechen</button></div></dialog>`)}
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
const body=x=>({who:x.who,text:x.text,qty:x.qty,cat:x.raw??x.cat,done:x.done,at:x.at,...(x.tid?{tid:x.tid}:{})});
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
    for(const[c,svg,f]of[['off',EYE,hideItem],['bin',BIN,binItem]]){const b=document.createElement('button');b.type='button';b.className=c;b.innerHTML=svg;b.onclick=()=>{const x=items.find(y=>y.id===id);if(x&&can())f(x)};li.append(b)}
    li.querySelectorAll('button').forEach(b=>b.style.width='38px');li.lastChild.style.marginRight='-8px';li.querySelector('.t').style.hyphens='auto';rows.set(id,li)}
  li.classList.toggle('done',x.done);li.querySelector('input').checked=x.done;
  li.querySelector('b').textContent=x.qty>1?x.qty+'× ':'';li.querySelector('.t span').textContent=x.text;
  li.querySelector('button').setAttribute('aria-label',x.text+' bearbeiten');li.querySelector('.off').setAttribute('aria-label',x.text+' für diese Reise ausblenden');li.querySelector('.bin').setAttribute('aria-label',x.text+' ganz löschen, auch aus der Vorlage');return li}
function place(parent,kids){kids.forEach((k,i)=>{if(parent.children[i]!==k)parent.insertBefore(k,parent.children[i]||null)});while(parent.children.length>kids.length)parent.lastElementChild.remove()}
const groups={};
const query=w=>{const s=$('in-'+w).value.trim();return/^\d*\s*[x×]?$/i.test(s)?'':norm(parse(s).text)};
const hit=(t,q)=>norm(t).includes(q);
let openK=null,openAt=0;
const has=(w,t)=>items.find(x=>x.who===w&&t.ids.includes(x.tid))||inCase(w,t.text);
// Jeder Koffer hat eine eigene Vorlage
const tplOf=(k,hid)=>tpl.filter(t=>t.who===k&&(hid||!t.hid));
// Vorschläge und „neu hinzufügen“ für das Suchfeld eines Koffers
function drawSug(k){const i=$('in-'+k),q=query(k),own=tplOf(k);
  const show=q||openK===k,l=show?own.filter(t=>(!q||hit(t.text,q))&&!has(k,t)).sort((a,b)=>q?!norm(a.text).startsWith(q)-!norm(b.text).startsWith(q)||abc(a,b):CATS.indexOf(a.cat)-CATS.indexOf(b.cat)||abc(a,b)):[];
  const box=$('sug-'+k),ul=box.lastChild,top=ul.scrollTop,full=show&&!q&&tplReady&&own.length>0&&!l.length;
  box.hidden=!l.length&&!full;box.querySelector('h3').textContent=full?'Alles aus der Vorlage ist schon eingepackt':tplName(k);box.querySelector('.shut').hidden=!!q;
  let cat='';
  place(ul,l.flatMap(t=>{const li=document.createElement('li'),b=document.createElement('button'),n=document.createElement('span'),e=document.createElement('em');b.type='button';n.textContent=(t.qty>1?t.qty+'× ':'')+t.text;e.textContent='Einpacken';b.append(n,e);const pen=document.createElement('button');pen.type='button';pen.className='pen';pen.innerHTML=PEN;pen.setAttribute('aria-label',t.text+' in der Vorlage bearbeiten');pen.onclick=()=>openEdit(t.id,null,t);li.append(b,pen);
    b.onclick=()=>{if(!can()||has(k,t))return;guard(k,[t.text],()=>{const z=parse(i.value.trim()).qty;i.value='';if(!touch.matches)i.focus({preventScroll:true});snap();
      many([pack(k,t,z>1?z:t.qty)]);draw();toast('„'+t.text+'“ liegt jetzt '+bei(k)+'.')})};if(q||t.cat===cat)return[li];cat=t.cat;const g=document.createElement('li');g.className='g';g.textContent=cat;return[g,li]}));ul.scrollTop=top;return l.length}
const pack=(w,t,qty,k=0)=>{const d=inTpl(t.text,w)||t;return put({who:w,text:d.text,qty,cat:d.cat,done:false,at:Date.now()+k,tid:d.id})};
function drawNew(k){const m=parse($('in-'+k).value.trim()),b=$('new-'+k);
  b.hidden=!query(k)||!!inCase(k,m.text)||tplOf(k).some(t=>same(t.text,m.text));b.textContent='+ „'+(m.qty>1?m.qty+'× ':'')+m.text+'“ neu hinzufügen'}
function draw(){
  // Platz nach unten, damit jedes Suchfeld ganz nach oben rutschen kann und nicht hinter der Tastatur liegt
  document.querySelector('main').style.paddingBottom=openK&&innerWidth<680?'100vh':'';
  const sug={};K.forEach(k=>sug[k]=drawSug(k));K.forEach(drawNew);for(const w of K)$('b-tpl-'+w).hidden=!!query(w)||!$('sug-'+w).hidden;
  const ids=new Set(items.map(x=>x.id));for(const k of rows.keys())if(!ids.has(k))rows.delete(k);
  $('cases').classList.toggle('two',view==='all');
  document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===view));
  $('open').setAttribute('aria-pressed',onlyOpen);
  $('b-clear').textContent=view==='all'?'Listen leeren':'Liste leeren';
  for(const w of K){
    const c=$('c-'+w),all=items.filter(x=>x.who===w),d=all.filter(x=>x.done).length;c.hidden=!seen().includes(w);
    c.querySelector('.n').textContent=all.length?(d===all.length?'Alles gepackt':d+' von '+all.length+' gepackt'):'';
    c.querySelector('.track i').style.width=(all.length?d/all.length*100:0)+'%';
    const q=query(w),show=q?all.filter(x=>hit(x.text,q)):onlyOpen?all.filter(x=>!x.done):all;
    place(c.querySelector('.list'),CATS.map(k=>{const l=show.filter(x=>x.cat===k);if(!l.length)return null;
      const g=groups[w+k]??=(()=>{const e=document.createElement('div');e.append(document.createElement('h3'),document.createElement('ul'));e.firstChild.textContent=k;return e})();
      place(g.lastChild,l.map(row));return g}).filter(Boolean));
    const em=c.querySelector('.empty');em.hidden=!ready||show.length>0||(sug[w]>0);em.textContent=q?'Dazu liegt noch nichts im Koffer.':all.length?'Nichts mehr offen.':'Der Koffer ist noch leer. Trag oben etwas ein'+(tplOf(w).length?' oder nimm die Vorlage.':'.')}
}
function setView(v){view=v;want=null;store.set('pl-view',v);draw()}

function parse(s){const m=s.match(/^(\d{1,2})\s*(?:[x×]\s*|\s)(.+)$/i);return m&&+m[1]>0?{qty:+m[1],text:m[2].trim()}:{qty:1,text:s}}
const inCase=(w,t,not)=>items.find(x=>x.who===w&&x.id!==not&&same(x.text,t));
const inTpl=(t,w,not)=>tpl.find(x=>(!w||x.who===w)&&x.id!==not&&same(x.text,t));
const more=(base,l,q)=>()=>many(l.map(x=>[base+x.id,d=>d.update({qty:Math.min(99,x.qty+q)})]));
const wireAdd=f=>f.onsubmit=e=>{e.preventDefault();const i=f.querySelector('input'),s=i.value.trim(),w=f.dataset.who;if(!s||!can())return;
  const p=parse(s),back=ok=>{if(!ok&&!i.value){i.value=s;draw()}};
  if(w==='tpl'){if(!tplReady)return;i.value='';snap();const d=inTpl(p.text,tplWho);
    if(d?.hid)return toast('„'+d.text+'“ ist für diese Reise ausgeblendet.',()=>hide(d.ids,false),'Einblenden');
    if(d)return toast('„'+d.text+'“ steht schon in der Vorlage.',more('tpl/',[d],p.qty),'Menge +'+p.qty);
    i.value=s;return openNew('tpl',p,i)}
  i.value='';if(!touch.matches)i.focus();snap();draw();
  const dup=inCase(w,p.text);
  if(dup)return toast('„'+dup.text+'“ steht schon '+bei(w)+'.',more('items/',[dup],p.qty),'Menge +'+p.qty);
  // Steht die Sache genau so in der Vorlage, kommt sie direkt in den Koffer. Alles andere öffnet erst das Fenster.
  const t=inTpl(p.text,w);
  i.value=s;draw();if(t)guard(w,[t.text],()=>{i.value='';draw();many([...learn(w,t).jobs,pack(w,t,p.qty>1?p.qty:t.qty)]).then(back)});else openNew(w,p,i)};
document.querySelectorAll('form[data-who]').forEach(wireAdd);

const err=m=>{$('e-err').textContent=m||'';$('e-err').hidden=!m};
// Neuer Eintrag: gleiches Fenster wie beim Bearbeiten, gespeichert wird erst mit „Speichern“
function openNew(w,p,input){editNew={w,input};editId=null;editTpl=null;err();$('h-edit').textContent=w==='tpl'?'Neu in der Vorlage':'Neu hinzufügen';$('e-text').value=p.text;$('e-qty').value=p.qty;$('e-cat').value=guess(p.text);catField();
  $('l-who').hidden=w==='tpl';$('l-who').firstChild.data='In welchem Koffer';$('copy').hidden=$('del').hidden=$('hide').hidden=$('learn').hidden=true;$('e-all')?.remove();
  if(P.includes(w)&&P.length>1){const o=document.createElement('option');o.id='e-all';o.value='all';o.textContent=P.map(q=>N[q]).join(' und ');$('e-who').prepend(o)}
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
  if(!neu.length)return err('„'+f.text+'“ steht schon '+all.map(q=>bei(q)).join(' und ')+'.');
  guard(f.who,[f.text],()=>{input.value='';$('d-edit').close();
  many(neu.flatMap((q,k)=>{const l=learn(q,f,k);return[...l.jobs,put({...f,who:q,done:false,at:Date.now()+k,tid:l.id})]})).then(ok=>ok&&toast('„'+f.text+'“ liegt jetzt '+neu.map(q=>bei(q)).join(' und ')+' und steht in der Vorlage.'));draw()})}
function openEdit(id,d,t){const x=t||items.find(y=>y.id===id);if(!x)return;editId=id;editTpl=t||null;editNew=null;$('del').hidden=false;$('e-all')?.remove();d=d||x;err();$('h-edit').textContent=t?'Vorlage von '+t.of.map(w=>N[w]).join(' und '):'Eintrag bearbeiten';$('e-text').value=d.text;$('e-qty').value=d.qty;$('e-cat').value=CATS.includes(d.cat)?d.cat:REST;catField();$('l-who').hidden=false;$('l-who').firstChild.data=t?'In welcher Vorlage':'In welchem Koffer';$('e-who').value=d.who;$('copy').hidden=!!editTpl;$('hide').hidden=!editTpl;$('learn').hidden=!!t||!!inTpl(x.text,x.who);if(t)$('hide').textContent=t.hid?'Wieder einblenden':'Für diese Reise ausblenden';
  if(!t){$('copy').replaceChildren(...K.filter(w=>w!==x.who).map(w=>{const b=document.createElement('button');b.type='button';b.className='out';b.textContent=P.includes(w)?'Für '+N[w]+' kopieren':'In „'+N[w]+'“ kopieren';b.onclick=()=>copyTo(w);return b}))}if(!$('d-edit').open)$('d-edit').showModal()}
const form=()=>({text:$('e-text').value.trim(),qty:Math.min(99,Math.max(1,Math.round(+$('e-qty').value)||1)),cat:$('e-cat').value==='+'?(n=>CATS.find(c=>same(c,n))||n)($('e-ncat').value.trim()):$('e-cat').value,who:$('e-who').value});
// Eine neu eingetippte Kategorie anlegen; ohne Namen gibt es einen Hinweis
const catOk=f=>{if(!f.cat||f.cat==='+'){err('Gib der neuen Kategorie einen Namen.');return false}addCat(f.cat);return true};
$('f-edit').onsubmit=e=>{e.preventDefault();const f=form(),id=editId;if(!f.text||!can()||!catOk(f))return;
  if(editNew)return saveNew(f);
  if(editTpl){const y=tpl.find(t=>t.id===id);if(!y)return $('d-edit').close();
    const f2={},move=f.who!==y.who;for(const k of['text','qty','cat'])if(f[k]!==y[k])f2[k]=f[k];
    if(!move&&!Object.keys(f2).length)return $('d-edit').close();
    if((move||!same(y.text,f.text))&&inTpl(f.text,f.who,id))return err('„'+f.text+'“ steht schon in der Vorlage von '+N[f.who]+'.'+(move?' Du kannst es hier einfach löschen.':''));
    // Beim Verschieben wechselt nur die Vorlage. Was schon im Koffer liegt, bleibt dort.
    const c=has(y.who,y),jobs=[['tpl/'+id,d=>d.update(move?{...f2,who:f.who}:f2)]];if(c&&Object.keys(f2).length)jobs.push([path(c.id),d=>d.update({...f2,tid:id})]);
    $('d-edit').close();many(jobs).then(ok=>ok&&move&&toast('„'+f.text+'“ steht jetzt in der Vorlage von '+N[f.who]+'.'+(c?' Im Koffer „'+N[y.who]+'“ bleibt es liegen.':''),()=>many([putTpl(y),...(c?[put(c)]:[])])));return}
  const x=items.find(y=>y.id===id);if(!x)return $('d-edit').close();
  if((!same(x.text,f.text)||x.who!==f.who)&&inCase(f.who,f.text,id))return err('„'+f.text+'“ steht schon '+bei(f.who)+'.');
  const go=()=>{$('d-edit').close();write(path(id),d=>d.update(f)).catch(fail)};if(same(x.text,f.text)&&x.who===f.who)go();else guard(f.who,[f.text],go,id)};
const copyTo=o=>{const x=items.find(y=>y.id===editId);if(!x||!can())return;const f=form();if(!f.text||!catOk(f))return;if(inCase(o,f.text))return err('„'+f.text+'“ steht schon '+bei(o)+'.');guard(o,[f.text],()=>{$('d-edit').close();many([put({...f,who:o,done:false,at:Date.now()})]).then(ok=>ok&&toast('Liegt jetzt auch '+bei(o)+'.'))},x.id)};
// Vor jedem Löschen: ein Fenster, das genau sagt, was passiert. Erst der rote Knopf löscht. moveTo: Auswahl „verschieben nach“
function ask(title,lines,btn,fn,moveTo,soft){$('h-ask').textContent=title;$('ask-t').replaceChildren(...lines.filter(Boolean).map(l=>{const e=document.createElement('p');e.textContent=l;return e}));
  $('ask-l').hidden=!moveTo;$('ask-s').replaceChildren(...(moveTo||[]).map(c=>{const o=document.createElement('option');o.textContent=o.value=c;return o}));
  $('ask-n').hidden=!soft?.alt;if(soft?.alt){$('ask-n').textContent=soft.alt[0];$('ask-n').onclick=()=>{$('d-ask').close();if(can())soft.alt[1]()}}
  $('ask-y').style.cssText=soft?'background:var(--key);color:var(--onkey)':'';$('ask-y').textContent=btn;$('ask-y').onclick=()=>{const to=$('ask-s').value;$('d-ask').close();if(can())fn(to)};$('d-ask').showModal()}
// Die Koffer der Personen dürfen dasselbe enthalten. Kommt etwas in einen anderen Koffer, das bei einer Person schon drin ist, erst nachfragen.
// texts: Namen der Sachen, go(l): ausführen, l sind die Positionen in texts; notId: Eintrag, der gerade verschoben oder kopiert wird
function guard(w,texts,go,notId){const all=texts.map((_,i)=>i),at=t=>P.filter(q=>inCase(q,t,notId)),dup=P.includes(w)?[]:all.filter(i=>at(texts[i]).length);
  if(!dup.length)return go(all);const rest=all.filter(i=>!dup.includes(i)),one=dup.length===1;
  ask(one?'„'+texts[dup[0]]+'“ ist schon eingetragen':dup.length+' Sachen sind schon eingetragen',[one?'Steht schon im Koffer '+at(texts[dup[0]]).map(q=>'von '+N[q]).join(' und ')+'.':dup.map(i=>texts[i]+' ('+at(texts[i]).map(q=>N[q]).join(', ')+')').join(', ')+'.',(one?'Soll es':'Sollen sie')+' trotzdem auch in den Koffer „'+N[w]+'“?'],rest.length?'Alle hinzufügen':'Trotzdem hinzufügen',()=>go(all),null,{alt:rest.length?['Nur die anderen',()=>go(rest)]:null})}
const things=n=>n===1?'1 Sache':n+' Sachen',tplOwner=w=>P.includes(w)?'aus der Vorlage von '+N[w]:'aus der Vorlage „'+N[w]+'“';
const del=p=>[p,d=>d.delete()],putTpl=y=>['tpl/'+y.id,d=>d.set({text:y.text,qty:y.qty,cat:y.raw,who:y.who,at:y.at,hid:y.hid})];
// Mülleimer: ganz weg, aus dem Koffer und aus der Vorlage dieses Koffers. Für „nur diesmal nicht“ gibt es hideItem
const binItem=x=>{const l=tpl.filter(t=>t.who===x.who&&(t.id===x.tid||same(t.text,x.text))),also=K.filter(w=>w!==x.who&&(inCase(w,x.text)||inTpl(x.text,w)));
  ask('„'+x.text+'“ löschen?',['Wird aus dem Koffer „'+N[x.who]+'“ gelöscht'+(l.length?' und '+tplOwner(x.who)+'. Die App schlägt es dort auch bei der nächsten Reise nicht mehr vor.':'.'),also.length&&'Bei '+also.map(w=>N[w]).join(' und ')+' bleibt es stehen.',l.length&&'Kommt es nur diesmal nicht mit? Dann brich ab und nimm das durchgestrichene Auge.'],'Löschen',()=>{
    if($('d-edit').open)$('d-edit').close();many([del(path(x.id)),...l.map(t=>del('tpl/'+t.id))]).then(ok=>ok&&toast('„'+x.text+'“ gelöscht.',()=>many([put(x),...l.map(putTpl)])))})};
$('del').onclick=()=>{if(!can())return;
  if(!editTpl){const x=items.find(y=>y.id===editId);return x?binItem(x):$('d-edit').close()}
  const t=editTpl,l=tpl.filter(y=>t.ids.includes(y.id));if(!l.length)return $('d-edit').close();
  ask('„'+t.text+'“ löschen?',['Wird '+tplOwner(t.who)+' gelöscht. Die App schlägt es dort nicht mehr vor, auch nicht bei der nächsten Reise.',has(t.who,t)&&'Im Koffer liegt es schon. Dort bleibt es, bis du es selbst löschst.'],'Löschen',()=>{
    $('d-edit').close();many(l.map(y=>del('tpl/'+y.id))).then(ok=>ok&&toast('„'+t.text+'“ aus der Vorlage gelöscht.',()=>many(l.map(putTpl))))})};
$('d-edit').onclose=()=>{editId=null;editNew=null;snap()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

const find=t=>has(tplWho,t);
const trows=new Map(),tgroups={};
function trow(t){let li=trows.get(t.id);
  if(!li){const id=t.id;li=document.createElement('li');li.innerHTML='<button type="button" class="pack"><span></span><em></em></button><button type="button">'+PEN+'</button>';
    li.firstChild.onclick=()=>{const x=tpl.find(y=>y.id===id);if(!x||!can())return;if(x.hid||hideMode)return void hide([id],!x.hid);const f=find(x);if(!f)return guard(tplWho,[x.text],()=>many([pack(tplWho,x,x.qty)]));
      ask('„'+f.text+'“ herausnehmen?',['Wird aus dem Koffer „'+N[tplWho]+'“ genommen'+(f.done?', samt Haken':'')+'.','In der Vorlage bleibt es stehen, du kannst es jederzeit wieder einpacken.'],'Herausnehmen',()=>many([del(path(f.id))]).then(ok=>ok&&toast('„'+f.text+'“ herausgenommen.',()=>many([put(f)]))))};
    li.lastChild.onclick=()=>openEdit(id,null,tpl.find(y=>y.id===id));trows.set(id,li)}
  const on=!!find(t)&&!hideMode&&!t.hid;li.firstChild.setAttribute('aria-pressed',on);li.querySelector('span').textContent=(t.qty>1?t.qty+'× ':'')+t.text;li.querySelector('em').textContent=t.hid?'Einblenden':hideMode?'Ausblenden':on?'Im Koffer':'Einpacken';li.querySelector('span').style.opacity=t.hid?.65:1;li.lastChild.setAttribute('aria-label',t.text+' in der Vorlage bearbeiten');return li}
function drawTpl(){const own=tplOf(tplWho);$('h-tpl').textContent=P.includes(tplWho)?'Sommerurlaub '+N[tplWho]:tplName(tplWho);$('d-tpl').style.setProperty('--c','var(--'+tplWho+')');const ids=new Set(tpl.map(t=>t.id));for(const k of trows.keys())if(!ids.has(k))trows.delete(k);
  const cats=CATS.map(k=>{const l=own.filter(t=>t.cat===k);if(!l.length)return null;const g=tgroups[k]??=(()=>{const e=document.createElement('div');e.append(document.createElement('h3'),document.createElement('ul'));e.firstChild.textContent=k;return e})();place(g.lastChild,l.map(trow));return g}).filter(Boolean);
  const gone=tplOf(tplWho,true).filter(t=>t.hid);
  if(gone.length){tHid.firstChild.textContent='Für diese Reise ausgeblendet ('+gone.length+')';place(tHid.children[1],gone.map(trow))}
  place($('t-list'),gone.length?[...cats,tHid]:cats);
  $('t-mode').textContent=hideMode?'Fertig mit Ausblenden':'Sachen für diese Reise ausblenden';$('t-mode').setAttribute('aria-pressed',hideMode);$('t-mode').hidden=!own.length&&!hideMode;
  const all=own.length,n=own.filter(find).length;$('t-info').textContent=!tplReady?'Vorlage wird geladen …':all?n+' von '+all+' '+bei(tplWho):'Die Vorlage ist leer. Trag unten etwas ein.';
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
$('t-all').onclick=()=>{if(!can())return;const w=tplWho,l=tplOf(w).filter(t=>!find(t));guard(w,l.map(t=>t.text),is=>many(is.map((i,k)=>pack(w,l[i],l[i].qty,k))))};
const wireTpl=w=>$('b-tpl-'+w).onclick=()=>{if(!can())return;tplWho=w;hideMode=false;drawTpl();$('d-tpl').showModal();$('d-tpl').scrollTop=0};
K.forEach(wireTpl);
$('b-reset').onclick=()=>{if(!can())return;const l=items.filter(x=>x.done&&seen().includes(x.who));if(!l.length)return toast('Es ist nichts abgehakt.');
  const to=v=>many(l.map(x=>[path(x.id),d=>d.update({done:v})]));to(false).then(ok=>ok&&toast('Haken entfernt für '+whose()+'.',()=>to(true)))};
$('b-clear').onclick=()=>{if(!can())return;const l=items.filter(x=>seen().includes(x.who)),h=tpl.filter(t=>t.hid&&seen().includes(t.who)).map(t=>t.id);if(!l.length&&!h.length)return toast('Hier ist schon alles leer.');
  ask(view==='all'?'Alle Koffer leeren?':'Koffer „'+N[view]+'“ leeren?',[l.length&&things(l.length)+(l.length===1?' wird':' werden')+' herausgenommen, samt Haken'+(view==='all'?', aus '+K.map(w=>N[w]).join(', ')+'.':'.'),'Die Vorlagen bleiben erhalten.',h.length&&things(h.length)+(h.length===1?', die für diese Reise ausgeblendet war, ist':', die für diese Reise ausgeblendet waren, sind')+' danach wieder in der Vorlage sichtbar.'],'Leeren',()=>
    many([...l.map(x=>del(path(x.id))),...h.map(i=>['tpl/'+i,d=>d.update({hid:false})])]).then(ok=>ok&&toast('Geleert.',()=>many([...l.map(put),...h.map(i=>['tpl/'+i,d=>d.update({hid:true})])]))))};
$('undo').onclick=()=>{const f=undoFn;$('toast').hidden=true;undoFn=null;f&&f()};
const wireTab=b=>b.onclick=()=>{setView(b.dataset.v);snap()};
document.querySelectorAll('[data-v]').forEach(wireTab);
$('open').onclick=()=>{onlyOpen=!onlyOpen;draw();snap()};

function saveTrip(){clearTimeout(tripT);const v=$('trip').value.trim();if(!ready||v===tripSaved)return;tripSaved=v;write('meta/trip',d=>d.set({name:v})).catch(fail)}
$('trip').oninput=()=>{clearTimeout(tripT);tripT=setTimeout(saveTrip,800)};$('trip').onchange=saveTrip;
$('trip').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};

const state=()=>({view,onlyOpen,drafts:Object.fromEntries(['tpl',...K].map(k=>[k,$('in-'+k).value])),edit:editId&&!editTpl?{id:editId,...form()}:null});
const snap=()=>window.claude?.hot?.snapshot?.(state);
addEventListener('input',snap);
// Ein Tipp ins Suchfeld klappt die Vorlage auf und öffnet zugleich die Tastatur
const touch=matchMedia('(pointer:coarse)');
const toTop=k=>{if(innerWidth<680)setTimeout(()=>$('in-'+k).form.scrollIntoView({block:'start'}),300)};
const unfold=k=>{if(openK===k)return;openK=k;openAt=Date.now();$('sug-'+k).lastChild.scrollTop=0;draw()};
const shut=()=>{const k=openK;if(!k)return;openK=null;if(document.activeElement===$('in-'+k))$('in-'+k).blur();draw()};
// Zuklappen erst nach dem Klick, damit nichts unter dem Finger verrutscht
document.addEventListener('click',e=>{const p=e.composedPath(),k=openK;if(!k||(Date.now()-openAt<400&&!e.target.closest('.shut'))||p.some(n=>n.nodeName==='DIALOG'||n.id==='toast'))return;if(e.target.closest('.shut')||!p.some(n=>n.id==='sug-'+k||n.id==='new-'+k||n===$('in-'+k).form))shut()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))shut()});
const wireField=w=>{$('new-'+w).onclick=()=>$('in-'+w).form.requestSubmit();$('in-'+w).addEventListener('input',draw);$('in-'+w).addEventListener('focus',()=>{unfold(w);toTop(w)})};
K.forEach(wireField);

// ---- Eigene Koffer (Sammlung cases) und Kategorien (Sammlung cats) ----
const COLORS=['#7a3e9d','#a34a00','#2f6b3a','#8a5a00','#5a5f66','#a0305f'],baseK=[...K];
let nameDoc={},gone=[]; // meta/names: Namen der eingebauten Koffer und welche davon gelöscht sind
let ownCases=[],want=null;
function mount(c){const w=c.id,t=document.createElement('template');t.innerHTML=flugHtml.replaceAll('flug',w);$('cases').append(t.content);
  const tab=document.createElement('button');tab.id='v-'+w;tab.dataset.v=w;document.querySelector('.seg').append(tab);
  const o=document.createElement('option');o.value=w;$('e-who').append(o);
  $('b-tpl-'+w).style.cssText='width:100%;margin-top:10px;border-color:var(--line)';
  K.push(w);wireAdd($('in-'+w).form);wireTpl(w);wireTab(tab);wireField(w)}
function unmount(w){if(openK===w)openK=null;if(tplWho===w)$('d-tpl').close();$('c-'+w).remove();$('v-'+w).remove();$('e-who').querySelector('[value="'+w+'"]').remove();K.splice(K.indexOf(w),1);if(tplWho===w)tplWho=K[0];if(view===w)setView('all')}
function setCases(l){ownCases=l;syncCases()}
function setNames(n){nameDoc=n||{};gone=baseK.filter(w=>nameDoc.gone?.includes?.(w));syncCases()}
function syncCases(){let ids=[...baseK.filter(w=>!gone.includes(w)),...ownCases.map(c=>c.id)];if(!ids.length)ids=[baseK[0]];
  for(const w of ids)if(!K.includes(w))mount({id:w});
  for(const w of K.filter(w=>!ids.includes(w)))unmount(w);
  for(const w of baseK)N[w]=String(nameDoc[w]??'').trim().slice(0,20)||DEF[w];
  for(const c of ownCases){N[c.id]=c.name;document.documentElement.style.setProperty('--'+c.id,c.color)}
  if(ids.some((w,i)=>K[i]!==w)||K.length!==$('cases').children.length||[...$('cases').children].some((e,i)=>e.id!=='c-'+ids[i])){K.splice(0,K.length,...ids);for(const w of K){$('cases').append($('c-'+w));$('v-all').parentElement.append($('v-'+w))}}
  P.splice(0,P.length,...PERS.filter(w=>K.includes(w)));
  if(want&&K.includes(want)){view=want;want=null}
  labels()}
function labels(){for(const w of K){const v=N[w],f=$('in-'+w).form;$('v-'+w).textContent=v;$('c-'+w).querySelector('h2').textContent=v;$('c-'+w).setAttribute('aria-label','Packliste '+v);$('in-'+w).setAttribute('aria-label',v+': suchen oder hinzufügen');f.lastElementChild.setAttribute('aria-label',v+': hinzufügen');$('e-who').querySelector('[value="'+w+'"]').textContent=v;$('b-tpl-'+w).textContent=tplName(w);}
  document.querySelector('h1').textContent=P.length?'Packliste von '+P.map(w=>N[w]).join(' und '):'Packliste';draw();drawTpl();drawMan()}
const fit=x=>{x.cat=CATS.includes(x.raw)?x.raw:REST;return x};
function setCats(l){const on=BASE.map((n,i)=>{const o=l.find(c=>c.id==='base'+i);return o?.gone?null:{id:'base'+i,name:o?.name||n,at:i}}),last=on.pop(),seenN=new Set();
  baseName=[...on,last].map(c=>c&&c.name);
  catList=[...on,...l.filter(c=>!/^base\d$/.test(c.id)),last].filter(c=>c&&!seenN.has(norm(c.name))&&seenN.add(norm(c.name)));
  if(!catList.length)catList=[{id:'base5',name:BASE[5],at:5}];
  CATS.splice(0,CATS.length,...catList.map(c=>c.name));REST=last?last.name:CATS.at(-1);
  items.forEach(fit);tpl.forEach(fit);fillCats();draw();drawTpl();drawMan()}
// Auswahlfeld im Bearbeiten-Fenster, mit „Neue Kategorie …“ am Ende
function fillCats(){const s=$('e-cat'),v=s.value;s.replaceChildren(...[...CATS,'+'].map(c=>{const o=document.createElement('option');o.value=c;o.textContent=c==='+'?'Neue Kategorie …':c;return o}));if(v)s.value=v==='+'||CATS.includes(v)?v:REST}
const catField=()=>{$('l-ncat').hidden=$('e-cat').value!=='+'};
$('e-cat').onchange=()=>{catField();if(!$('l-ncat').hidden){$('e-ncat').value='';$('e-ncat').focus()}};
const addCat=n=>{if(!CATS.some(c=>same(c,n)))write('cats/'+db.collection('cats').doc().id,d=>d.set({name:n,at:Date.now()})).catch(fail)};

const mErr=m=>{$('m-err').textContent=m||'';$('m-err').hidden=!m};
function drawMan(){const line=(name,info,color,edit,bin)=>{const li=document.createElement('li'),t=document.createElement('span');if(color){const d=document.createElement('span');d.className='dot';d.style.background=color;li.append(d)}
    t.className='t';t.textContent=name;if(info){const m=document.createElement('small');m.textContent=info;t.append(m)}li.append(t);
    for(const[svg,f,l]of[[PEN,edit,' umbenennen'],[BIN,bin,' löschen']])if(f){const b=document.createElement('button');b.type='button';b.innerHTML=svg;b.setAttribute('aria-label',name+l);b.onclick=f;li.append(b)}return li};
  $('m-cases').replaceChildren(...K.map(w=>{const n=items.filter(x=>x.who===w).length;return line(N[w],n?things(n):'leer','var(--'+w+')',()=>renCase(w),()=>delCase(w))}));
  $('m-cats').replaceChildren(...catList.map(c=>{const n=items.filter(x=>x.cat===c.name&&K.includes(x.who)).length;return line(c.name,n?things(n):'leer','',()=>renCat(c),()=>delCat(c))}))}
$('b-man').onclick=()=>{if(!can())return;mErr();drawMan();$('d-man').showModal();if(touch.matches)document.activeElement?.blur();$('d-man').scrollTop=0};
$('m-fcase').onsubmit=e=>{e.preventDefault();const n=$('m-case').value.trim();if(!n||!can())return;if(K.some(w=>same(N[w],n)))return mErr('Einen Koffer „'+n+'“ gibt es schon.');mErr();$('m-case').value='';
  const used=ownCases.map(c=>c.color),color=COLORS.find(c=>!used.includes(c))||COLORS[ownCases.length%COLORS.length];
  write('cases/'+db.collection('cases').doc().id,d=>d.set({name:n,color,at:Date.now()})).then(()=>toast('Koffer „'+n+'“ angelegt.'),fail)};
$('m-fcat').onsubmit=e=>{e.preventDefault();const n=$('m-cat').value.trim();if(!n||!can())return;if(n==='+'||CATS.some(c=>same(c,n)))return mErr('Die Kategorie „'+n+'“ gibt es schon.');mErr();$('m-cat').value='';addCat(n)};
let renFn=null;
const rename=(title,val,max,fn)=>{$('h-ren').textContent=title;$('r-name').maxLength=max;$('r-name').value=val;$('r-err').hidden=true;renFn=fn;$('d-ren').showModal()};
$('f-ren').onsubmit=e=>{e.preventDefault();const n=$('r-name').value.trim();if(!n||!can())return;const m=renFn(n);$('r-err').textContent=m||'';$('r-err').hidden=!m;if(!m)$('d-ren').close()};
const namesJob=(n,g)=>{const all={...Object.fromEntries(baseK.map(k=>[k,N[k]])),...n,gone:g};return['meta/names',d=>d.set(all)]};
const renCase=w=>rename('Koffer umbenennen',N[w],20,n=>{if(K.some(k=>k!==w&&same(N[k],n)))return 'Einen Koffer „'+n+'“ gibt es schon.';
  if(baseK.includes(w))many([namesJob({[w]:n},gone)]);else write('cases/'+w,d=>d.update({name:n})).catch(fail)});
const putCat=(c,off)=>['cats/'+c.id,d=>d.set({name:c.name,at:c.at,...(off?{gone:true}:{})})];
const moveCat=(l,to)=>l.map(([p,x])=>[p,d=>d.update({cat:to??x.raw})]),inCat=c=>[...items.filter(x=>x.cat===c.name).map(x=>[path(x.id),x]),...tpl.filter(x=>x.cat===c.name).map(x=>['tpl/'+x.id,x])];
const renCat=c=>rename('Kategorie umbenennen',c.name,30,n=>{if(n==='+'||CATS.some(k=>k!==c.name&&same(k,n)))return 'Die Kategorie „'+n+'“ gibt es schon.';if(n===c.name)return;
  many([putCat({...c,name:n}),...moveCat(inCat(c),n)])});
const putCase=c=>['cases/'+c.id,d=>d.set({name:c.name,color:c.color,at:c.at})];
function delCase(w){if(!can())return;if(K.length<2)return mErr('Ein Koffer muss übrig bleiben. Leg zuerst einen neuen an.');mErr();
  const c=ownCases.find(x=>x.id===w),l=items.filter(x=>x.who===w),t=tpl.filter(x=>x.who===w),name=N[w],before=[...gone];
  ask('Koffer „'+name+'“ löschen?',[l.length?things(l.length)+' darin '+(l.length===1?'wird':'werden')+' gelöscht, samt Haken.':'Der Koffer ist leer.',t.length&&'Auch seine Vorlage mit '+things(t.length)+' wird gelöscht. Sie steht dann bei der nächsten Reise nicht mehr zur Verfügung.','Die anderen Koffer und ihre Vorlagen bleiben unverändert. Das gilt auf allen Geräten.'],'Koffer löschen',()=>
    many([...l.map(x=>del(path(x.id))),...t.map(x=>del('tpl/'+x.id)),c?del('cases/'+w):namesJob({},[...before,w])]).then(ok=>ok&&toast('Koffer „'+name+'“ gelöscht.',()=>many([c?putCase(c):namesJob({},before),...t.map(putTpl),...l.map(put)]))))}
function delCat(c){if(!can())return;if(CATS.length<2)return mErr('Eine Kategorie muss übrig bleiben. Leg zuerst eine neue an.');mErr();
  const l=inCat(c),n=l.filter(([p])=>p.startsWith('items')).length,t=l.length-n,rest=CATS.filter(k=>k!==c.name),to0=rest.includes(REST)?REST:rest.at(-1);
  ask('Kategorie „'+c.name+'“ löschen?',['Nur die Überschrift verschwindet, in allen Koffern und Vorlagen.',l.length?[n&&things(n)+' in den Koffern',t&&(t===1?'1 Eintrag':t+' Einträge')+' in den Vorlagen'].filter(Boolean).join(' und ')+(l.length===1?' wird':' werden')+' nicht gelöscht, sondern in eine andere Kategorie verschoben.':'Sie ist leer, es wird nichts verschoben.'],'Kategorie löschen',to=>
    many([/^base/.test(c.id)?putCat(c,true):del('cats/'+c.id),...moveCat(l,to||to0)]).then(ok=>ok&&toast('Kategorie „'+c.name+'“ gelöscht.',()=>many([putCat(c),...moveCat(l)]))),l.length?rest:null);if(l.length)$('ask-s').value=to0}
document.querySelectorAll('#d-man [data-close],#d-ren [data-close],#d-ask [data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

async function start(s){
  s=s||{};fillCats();
  const v=s.view||store.get('pl-view');if(v==='all'||K.includes(v))view=v;else want=v;onlyOpen=!!s.onlyOpen;
  for(const k in s.drafts||{})if($('in-'+k))$('in-'+k).value=s.drafts[k];
  let back=s.edit;draw();
  const note=m=>{$('note').textContent=m;$('note').hidden=!m};
  const slow=setTimeout(()=>note('Die Verbindung dauert länger als sonst. Die Listen erscheinen, sobald sie da sind.'),10000);
  try{db=await window.claude?.use?.('db')}catch{db=null}
  if(!db){clearTimeout(slow);note('Die Listen lassen sich hier nicht laden. Lade die Seite neu.');return}
  const dead=()=>{clearTimeout(slow);ready=false;note('Die Verbindung ist abgebrochen. Lade die Seite neu, um weiterzupacken.')};
  db.collection('items').onSnapshot(q=>{
    items=q.docs.map(d=>{const x=d.data()||{};return{id:d.id,who:x.who,text:String(x.text??''),qty:Math.max(1,+x.qty||1),raw:String(x.cat??REST),done:!!x.done,at:+x.at||0,tid:x.tid}}).map(fit).sort(abc);
    if(!q.metadata.fromCache){ready=true;clearTimeout(slow);note('')}
    draw();drawTpl();drawMan();if(back&&ready){const b=back;back=null;openEdit(b.id,b)}
  },dead);
  db.collection('tpl').onSnapshot(q=>{
    tpl=q.docs.map(d=>{const x=d.data()||{},who=x.who||'p1';return{id:d.id,who,ids:[d.id],of:[who],text:String(x.text??''),qty:Math.max(1,+x.qty||1),raw:String(x.cat??REST),at:+x.at||0,hid:!!x.hid}}).map(fit).sort(abc);
    if(!q.metadata.fromCache)tplReady=true;drawTpl();draw()},()=>{tplReady=false;drawTpl()});
  const list=(c,f,g)=>db.collection(c).onSnapshot(q=>g(q.docs.map(d=>({id:d.id,...f(d.data()||{})})).filter(x=>x.name).sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1))),()=>{});
  list('cases',x=>({name:String(x.name??'').trim().slice(0,20),color:/^#[0-9a-f]{6}$/i.test(x.color)?x.color:COLORS[0],at:+x.at||0}),setCases);
  list('cats',x=>({name:String(x.name??'').trim().slice(0,30),at:+x.at||0,gone:!!x.gone}),setCats);
  db.doc('meta/names').onSnapshot(d=>setNames(d.exists?d.data():null),()=>{});
  db.doc('meta/trip').onSnapshot(d=>{const n=d.exists?String(d.data().name??''):'';if(document.activeElement!==$('trip')){$('trip').value=n;tripSaved=n}},()=>{});
}
window.plFail=fail;window.plToast=toast;start();
}
