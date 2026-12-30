{
// ───────── Outils musicaux ─────────
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const L='CDEFGAB',FR=['Do','Ré','Mi','Fa','Sol','La','Si'],SEMI=[0,2,4,5,7,9,11],ACC={'-2':'♭♭','-1':'♭',0:'',1:'♯',2:'𝄪'};
const parse=s=>{const m=/^([A-G])(bb|b|##|#)?(\d)?$/.exec(s);return{s:L.indexOf(m[1]),a:{bb:-2,b:-1,'#':1,'##':2}[m[2]]||0,o:+(m[3]??4)}};
const midi=n=>{n=typeof n=='string'?parse(n):n;return 12*(n.o+1)+SEMI[n.s]+n.a};
const str=n=>L[n.s]+({'-2':'bb','-1':'b',1:'#',2:'##'}[n.a]||'')+n.o;
const fr=n=>{n=typeof n=='string'?parse(n):n;return FR[n.s]+ACC[n.a]};
const up=(n,d,h)=>{n=typeof n=='string'?parse(n):n;const i=n.o*7+n.s+d,r={s:i%7,o:Math.floor(i/7),a:0};r.a=midi(n)+h-midi(r);return r};
const spell=m=>{const t=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'][m%12];return t+(Math.floor(m/12)-1)};
const pc=m=>((m%12)+12)%12,rnd=a=>a[Math.floor(Math.random()*a.length)],shuf=a=>a.map(x=>[Math.random(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
const SCALES={
 maj:['Majeure',[0,2,4,5,7,9,11]],min:['Mineure naturelle',[0,2,3,5,7,8,10]],harm:['Mineure harmonique',[0,2,3,5,7,8,11]],melo:['Mineure mélodique (montante)',[0,2,3,5,7,9,11]],
 pmaj:['Pentatonique majeure',[0,2,4,7,9],[0,1,2,4,5]],pmin:['Pentatonique mineure',[0,3,5,7,10],[0,2,3,4,6]],blues:['Blues',[0,3,5,6,7,10],[0,2,3,4,4,6]],
 dor:['Mode dorien',[0,2,3,5,7,9,10]],phr:['Mode phrygien',[0,1,3,5,7,8,10]],lyd:['Mode lydien',[0,2,4,6,7,9,11]],mix:['Mode mixolydien',[0,2,4,5,7,9,10]],loc:['Mode locrien',[0,1,3,5,6,8,10]]};
const CH={
 M:['majeur','',[[0,0],[2,4],[4,7]]],m:['mineur','m',[[0,0],[2,3],[4,7]]],d:['diminué','dim',[[0,0],[2,3],[4,6]]],a:['augmenté','aug',[[0,0],[2,4],[4,8]]],
 s2:['suspendu 2','sus2',[[0,0],[1,2],[4,7]]],s4:['suspendu 4','sus4',[[0,0],[3,5],[4,7]]],
 7:['septième de dominante','7',[[0,0],[2,4],[4,7],[6,10]]],M7:['septième majeure','maj7',[[0,0],[2,4],[4,7],[6,11]]],m7:['mineur septième','m7',[[0,0],[2,3],[4,7],[6,10]]],
 h7:['demi-diminué','m7♭5',[[0,0],[2,3],[4,6],[6,10]]],d7:['septième diminuée','dim7',[[0,0],[2,3],[4,6],[6,9]]]};
const chord=(r,t)=>CH[t][2].map(([d,h])=>up(r,d,h));
const scale=(r,t)=>SCALES[t][1].map((h,i)=>up(r,(SCALES[t][2]||[0,1,2,3,4,5,6])[i],h));
const INT=[[1,1,'seconde mineure'],[1,2,'seconde majeure'],[2,3,'tierce mineure'],[2,4,'tierce majeure'],[3,5,'quarte juste'],[3,6,'quarte augmentée'],[4,6,'quinte diminuée'],[4,7,'quinte juste'],[5,8,'sixte mineure'],[5,9,'sixte majeure'],[6,10,'septième mineure'],[6,11,'septième majeure'],[7,12,'octave juste']];
const KEYS=['Gb','Db','Ab','Eb','Bb','F','C','G','D','A','E','B','F#'],RELM=['Eb','Bb','F','C','G','D','A','E','B','F#','C#','G#','D#'];
const FING={C:['12312345','54321321'],F:['12341234','54321321'],B:['12312345','43214321'],Bb:['41231234','32143213'],Eb:['31234123','32143213'],Ab:['34123123','32143213'],Db:['23123412','32143213'],Gb:['23412312','43213214'],'F#':['23412312','43213214']};
'GDAE'.split('').forEach(k=>FING[k]=FING.C);

// ───────── Portée en SVG ─────────
// Notation : "C4:4 D4:8_ E4:8 | r:2 C4+E4+G4:1", "//" sépare main droite et main gauche, "_" relie les croches.
function read(v){let t=0;const ev=[],bars=[];for(const k of v.trim().split(/\s+/)){if(k=='|'){bars.push(t);continue}const[n,d='4']=k.split(':'),dot=d.includes('.'),tri=d.includes('t'),len=parseInt(d),b=4/len*(dot?1.5:1)*(tri?2/3:1);ev.push({t,b,len,dot,tri,join:d.endsWith('_'),rest:n=='r',n:n=='r'?[]:n.split('+').map(parse)});t+=b}return{ev,bars,end:t}}
function staff(src,{c='sol',k=0,t='',lab=null}={}){
 const vs=src.split('//').map(read),grand=vs.length>1,clefs=grand?['sol','fa']:[c],Y0=i=>i*90,base={sol:30,fa:18};
 let g='',lo=-22,hi=62+(grand?90:0),x=52;const put=(s,x,y,z,e='')=>`<text x="${x}" y="${y}" font-size="${z}" font-family="'Noto Music','Segoe UI Symbol',serif" ${e}>${s}</text>`;
 const yOf=(i,cl,idx)=>Y0(i)+40-(idx-base[cl])*5;
 const sh=[38,35,39,36,33,37,34],fl=[34,37,33,36,32,35,31],ks=(k>0?sh:fl).slice(0,Math.abs(k));
 clefs.forEach((cl,i)=>ks.forEach((q,j)=>g+=put(k>0?'♯':'♭',x+j*10,yOf(i,cl,q-(cl=='fa'?14:0))+(k>0?6:5),23)));
 x+=ks.length*10+(ks.length?8:0);
 if(t){clefs.forEach((_,i)=>t.split('/').forEach((d,j)=>g+=`<text x="${x+8}" y="${Y0(i)+18+j*20}" font-size="25" font-weight="700" font-family="Bodoni Moda,serif" style="font-variation-settings:'opsz' 6" text-anchor="middle">${d}</text>`));x+=30}
 x+=12;
 const H=(grand?90:0)+40,times=[...new Set(vs.flatMap(v=>v.ev.map(e=>e.t)))].sort((a,b)=>a-b),bars=new Set(vs.flatMap(v=>v.bars)),X={};
 const kalt=s=>k>0?+('FCGDAEB'.indexOf(L[s])<k):k<0?-('BEADGCF'.indexOf(L[s])<-k):0;
 const mem=vs.map(()=>({}));const need=new Map();
 times.forEach((tt,ti)=>{if(bars.has(tt)&&tt>0){g+=`<path d="M${x-8} 0V${H}" stroke="currentColor"/>`;x+=12;mem.forEach((_,i)=>mem[i]={})}
  let extra=0;vs.forEach((v,i)=>v.ev.filter(e=>e.t==tt).forEach(e=>e.n.forEach(n=>{const id=n.o*7+n.s,was=mem[i][id]??kalt(n.s);if(was!=n.a){need.set(n,n.a==0?'♮':ACC[n.a]);extra=12;mem[i][id]=n.a}})));
  x+=extra;X[tt]=x;const next=times[ti+1]??vs[0].end;x+=30+Math.min(26,(next-tt)*9)});
 vs.forEach((v,i)=>{const cl=clefs[i];let beam=[];v.ev.forEach(e=>{const xx=X[e.t];
  if(e.rest){const ch={1:'𝄻',2:'𝄼',4:'𝄽',8:'𝄾',16:'𝄿'}[e.len];g+=e.len<3?`<path d="M${xx-6} ${Y0(i)+(e.len==1?10:15)}h13v5h-13z" fill="currentColor"/>`:put(ch,xx-5,Y0(i)+REST,34);if(e.dot)g+=`<circle cx="${xx+12}" cy="${Y0(i)+15}" r="2" fill="currentColor"/>`;return}
  const ids=e.n.map(n=>n.o*7+n.s),ys=ids.map(q=>yOf(i,cl,q)),mn=Math.min(...ys),mx=Math.max(...ys),dn=!e.join&&!beam.length?((mn+mx)/2<Y0(i)+20):false;
  e.n.forEach((n,j)=>{const y=ys[j],sec=ids.includes(ids[j]-1)&&!ids.includes(ids[j]-2)?12:0,cx=xx+sec;
   for(let q=base[cl]-2;q>=ids[j];q-=2)g+=`<path d="M${cx-11} ${yOf(i,cl,q)}h22" stroke="currentColor"/>`;
   for(let q=base[cl]+10;q<=ids[j];q+=2)g+=`<path d="M${cx-11} ${yOf(i,cl,q)}h22" stroke="currentColor"/>`;
   g+=`<ellipse cx="${cx}" cy="${y}" rx="6.6" ry="4.6" transform="rotate(-20 ${cx} ${y})" ${e.len<3?'fill="none" stroke-width="2.2"':'fill="currentColor"'} stroke="currentColor"/>`;
   if(e.dot)g+=`<circle cx="${cx+12}" cy="${y-(ids[j]%2==base[cl]%2?3:0)}" r="2" fill="currentColor"/>`;
   if(need.has(n))g+=put(need.get(n),xx-21,y+6,23)});
  lo=Math.min(lo,mn-42);hi=Math.max(hi,mx+16);
  if(e.len>1){const sx=dn?xx-6:xx+6,ye=dn?mx+34:mn-34;if(dn)hi=Math.max(hi,ye+6);
   if(e.join||beam.length){beam.push({sx,y:mx,ye,len:e.len,tri:e.tri});if(!e.join){const top=Math.min(...beam.map(b=>b.ye)),a=beam[0].sx,z=beam.at(-1).sx;beam.forEach(b=>g+=`<path d="M${b.sx} ${b.y-1}V${top}" stroke="currentColor" stroke-width="1.5"/>`);g+=`<path d="M${a-.7} ${top}H${z+.7}v5H${a-.7}z" fill="currentColor"/>`;
     beam.forEach((b,j)=>{if(b.len==16){const nx=beam[j+1]?.len==16?beam[j+1].sx:beam[j-1]?.len==16?b.sx:b.sx-8;g+=`<path d="M${Math.min(b.sx,nx)} ${top+8}H${Math.max(b.sx,nx)}v4H${Math.min(b.sx,nx)}z" fill="currentColor"/>`}});
     if(beam[0].tri){g+=`<text x="${(a+z)/2}" y="${top-5}" font-size="14" font-weight="700" text-anchor="middle">3</text>`;lo=Math.min(lo,top-20)}beam=[]}}
   else{g+=`<path d="M${sx} ${dn?mn+1:mx-1}V${ye}" stroke="currentColor" stroke-width="1.5"/>`;if(e.len>4)for(let f=0;f<Math.log2(e.len/4);f++){const s=dn?-1:1,y=ye+s*f*8;g+=`<path d="M${sx} ${y}q2 ${s*9} 9 ${s*13}q3 ${s*5} 0 ${s*11}q0 ${-s*9} -9 ${-s*13}z" fill="currentColor"/>`}}}
 })});
 if(lab){const w=lab.split(' ');times.forEach((tt,i)=>w[i]&&(g+=`<text x="${X[tt]}" y="${hi+14}" font-size="13" font-weight="600" text-anchor="middle">${w[i].replace(/~/g,' ')}</text>`));hi+=20}
 const W=x+4;let l='';clefs.forEach((cl,i)=>{for(let j=0;j<5;j++)l+=`<path d="M4 ${Y0(i)+j*10}H${W}" stroke="currentColor" stroke-width=".9"/>`;l+=cl=='sol'?put('𝄞',9,Y0(i)+GY,GS):put('𝄢',9,Y0(i)+FY,FS)});
 l+=`<path d="M${W} 0V${H}${grand?`M4 0V${H}`:''}" stroke="currentColor" stroke-width="1.6"/>`;if(grand)l+=`<path d="M1 0q-9 20 -4 42q3 14 -4 23q7 9 4 23q-5 22 4 42q-14 -18 -9 -42q3 -14 -5 -23q8 -9 5 -23q-5 -24 9 -42z" fill="currentColor"/>`;
 const x0=grand?-14:0,sc=1.25;return`<svg viewBox="${x0} ${lo} ${W+4-x0} ${hi-lo}" width="${(W+4-x0)*sc}" height="${(hi-lo)*sc}" fill="currentColor" role="img" aria-label="Portée">${g+l}</svg>`}
const GY=30,GS=40,FY=37,FS=40,REST=30;

// ───────── Son ─────────
let ac,out,playing=[],quietUntil=0;
function audio(){if(!ac){ac=new(window.AudioContext||webkitAudioContext)();const c=ac.createDynamicsCompressor();out=ac.createGain();out.gain.value=.55;out.connect(c);c.connect(ac.destination)}if(ac.state=='suspended')ac.resume().catch(()=>{});return ac}
function tone(m,at=0,dur=1.2,vol=1){audio();const t=Math.max(at,ac.currentTime),f=440*2**((m-69)/12),g=ac.createGain(),lp=ac.createBiquadFilter(),dec=Math.max(.9,3.6-(m-36)/20);
 lp.type='lowpass';lp.frequency.setValueAtTime(Math.min(9000,f*9),t);lp.frequency.exponentialRampToValueAtTime(Math.max(300,f*2),t+dec);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.32*vol,t+.004);g.gain.exponentialRampToValueAtTime(.1*vol,t+.35);g.gain.exponentialRampToValueAtTime(.0006,t+Math.max(dur+.25,.5)+(dur>1?dec*.4:0));
 const end=t+dur+dec*.5+.3,os=[1,2,3,4,5,6].map((h,i)=>{const o=ac.createOscillator(),q=ac.createGain();o.frequency.value=f*h*Math.sqrt(1+.0003*h*h);q.gain.value=[1,.5,.28,.16,.08,.05][i];o.connect(q);q.connect(lp);o.start(t);o.stop(end);return o});lp.connect(g);g.connect(out);
 quietUntil=Math.max(quietUntil,end);playing.push({g,os,end});playing=playing.filter(p=>p.end>ac.currentTime)}
function click(at,strong){audio();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=strong?1700:1150;g.gain.setValueAtTime(.35,at);g.gain.exponentialRampToValueAtTime(.001,at+.05);o.connect(g);g.connect(out);o.start(at);o.stop(at+.06)}
let timers=[];const later=(f,ms)=>timers.push(setTimeout(f,ms));
function stop(){timers.forEach(clearTimeout);timers=[];playing.forEach(p=>{try{p.g.gain.cancelScheduledValues(0);p.g.gain.setTargetAtTime(0,ac.currentTime,.03);p.os.forEach(o=>o.stop(ac.currentTime+.2))}catch{}});playing=[];quietUntil=0;light([])}
function play(src,bpm=84,show=true){stop();audio();const t0=ac.currentTime+.08,b=60/bpm;src.split('//').map(read).forEach(v=>v.ev.forEach(e=>e.n.forEach(n=>{const m=midi(n);tone(m,t0+e.t*b,e.b*b*.95);if(show){later(()=>mark(m,'lit',1),80+e.t*b*1000);later(()=>mark(m,'lit',0),80+(e.t+e.b*.92)*b*1000)}})))}

// ───────── Clavier ─────────
const kb=$('#kb'),LOW=36,HIGH=84;{let w=0,h='';for(let m=LOW;m<=HIGH;m++){const black=[1,3,6,8,10].includes(m%12),n=spell(m);
 h+=black?`<button class="b" tabindex="-1" data-m="${m}" style="left:${w/29*100}%" aria-label="${fr(n)}"><i></i></button>`:`<button class="w${m==60?' mid':''}" tabindex="-1" data-m="${m}" aria-label="${fr(n)}"><i></i><span>${fr(n)}</span></button>`;if(!black)w++}kb.innerHTML=h}
const key=m=>kb.querySelector(`[data-m="${m}"]`);
function mark(m,c,on,txt){const k=key(m);if(k){k.classList.toggle(c,!!on);if(txt!==undefined)k.firstChild.textContent=txt}}
function light(ms,fing=[],scroll){$$('#kb button').forEach(k=>{k.classList.remove('lit','good','bad');k.firstChild.textContent=''});ms.forEach((m,i)=>mark(m,'lit',1,fing[i]||''));if(scroll&&ms.length)center(ms[0]+4)}
function center(m){const k=key(m)||key(60),b=$('#keys');b.scrollLeft=k.offsetLeft-b.clientWidth/2}
let onNote=null,live=[],liveT=0;
function note(m,sound=true){if(sound)tone(m,0,1.1);mark(m,'lit',1);setTimeout(()=>mark(m,'lit',0),260);
 const now=performance.now();live=now-liveT<900?[...new Set([...live,m])].slice(-6):[m];liveT=now;$('#status').textContent=fr(spell(m))+(m==60?' central':'');drawLive();onNote?.(m)}
function drawLive(){const p=$('#live');if(!p)return;const s=[...live].sort((a,b)=>a-b),j=a=>a.length?a.map(spell).join('+')+':1':'r:1';p.innerHTML=staff(j(s.filter(m=>m>=60))+'//'+j(s.filter(m=>m<60)));$('#liven').textContent=s.map(m=>fr(spell(m))).join(' · ')+nameChord(s)}
function nameChord(s){const p=[...new Set(s.map(pc))];if(p.length<3)return'';for(const r of [pc(s[0]),...p])for(const t in CH){const q=CH[t][2].map(x=>pc(r+x[1]));if(q.length==p.length&&q.every(x=>p.includes(x)))return' = '+fr(spell(r+60))+' '+CH[t][0]}return''}
kb.addEventListener('pointerdown',e=>{const k=e.target.closest('button');if(k){note(+k.dataset.m)}});
kb.addEventListener('contextmenu',e=>e.preventDefault());
const CODES={KeyA:60,KeyW:61,KeyS:62,KeyE:63,KeyD:64,KeyF:65,KeyT:66,KeyG:67,KeyY:68,KeyH:69,KeyU:70,KeyJ:71,KeyK:72};
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT/.test(e.target.tagName)||$('#dlg').open)return;if(e.code=='Space'&&$('#tap')&&rh){e.preventDefault();tap();return}if(CODES[e.code])note(CODES[e.code])});
$('#names').onclick=e=>{const m=kb.classList.toggle('mute');e.target.setAttribute('aria-pressed',!m);e.target.textContent=m?'Afficher les noms':'Noms des notes'};
$('#fold').onclick=e=>{const f=document.body.classList.toggle('fold');e.target.textContent=f?'Afficher le clavier':'Replier';e.target.setAttribute('aria-expanded',!f);if(!f)center(65)};

// ───────── Piano réel : micro et MIDI ─────────
let stream=null;const cmsg=t=>$('#cmsg').textContent=t;
$('#connect').onclick=()=>$('#dlg').showModal();$('#close').onclick=()=>$('#dlg').close();
$('#mic').onclick=async()=>{if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;$('#mic').textContent='Activer le micro';$('#connect').textContent='Mon piano';cmsg('Micro coupé.');return}
 try{audio();stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});$('#mic').textContent='Couper le micro';$('#connect').textContent='Micro actif';cmsg('Micro actif. Joue une note : elle doit s’allumer sur le clavier.');listen(stream)}
 catch(e){stream=null;cmsg(e.name=='NotFoundError'?'Aucun micro trouvé sur cet appareil.':'Le micro n’est pas disponible ici. Les touches à l’écran et le clavier de l’ordinateur fonctionnent toujours.')}};
function pitch(buf,sr){let r=0;for(const v of buf)r+=v*v;r=Math.sqrt(r/buf.length);if(r<.008)return[0,r];const N=buf.length>>1,maxL=Math.min(N,Math.floor(sr/60)),minL=Math.floor(sr/2200),d=new Float32Array(maxL+1);let sum=0;
 for(let l=1;l<=maxL;l++){let s=0;for(let i=0;i<N;i+=2){const q=buf[i]-buf[i+l];s+=q*q}sum+=s;d[l]=sum?s*l/sum:1}
 for(let l=minL;l<maxL;l++)if(d[l]<.13){while(l+1<maxL&&d[l+1]<d[l])l++;const a=d[l-1],b=d[l],c=d[l+1],k=a+c-2*b;return[sr/(l+(k?(a-c)/(2*k):0)),r]}return[0,r]}
function listen(st){const src=ac.createMediaStreamSource(st),an=ac.createAnalyser();an.fftSize=4096;src.connect(an);const buf=new Float32Array(4096);let last=0,cnt=0,held=0,pr=0;
 const loop=()=>{if(stream!=st){src.disconnect();return}setTimeout(loop,45);if(ac.currentTime<quietUntil&&playing.length)return;an.getFloatTimeDomainData(buf);const[f,r]=pitch(buf,ac.sampleRate),m=f?Math.round(69+12*Math.log2(f/440)):0;
  if(r>pr*1.6&&r>.015)held=0;pr=r;if(!m){cnt=0;if(r<.008)held=0;return}cnt=m==last?cnt+1:1;last=m;if(cnt==2&&m!=held||cnt>2&&!held){held=m;note(m,false)}};loop()}
$('#midi').onclick=async()=>{try{if(!navigator.requestMIDIAccess)throw 0;const a=await navigator.requestMIDIAccess(),bind=()=>{let n=[];a.inputs.forEach(i=>{n.push(i.name);i.onmidimessage=e=>{const[s,m,v]=e.data;if((s&240)==144&&v)note(m,false)}});cmsg(n.length?'Connecté : '+n.join(', '):'MIDI autorisé, mais aucun piano détecté. Branche-le et allume-le.');if(n.length)$('#connect').textContent='Piano connecté'};a.onstatechange=bind;bind()}catch{cmsg('Le MIDI n’est pas disponible ici, ou l’accès a été refusé. Autorise-le dans Chrome ou Edge, ou utilise le micro.')}};

// ───────── Progression (navigateur, puis compte si disponible) ─────────
let P={done:{},ex:{},weak:{}};const PK='solfege-piano-1';
try{P={...P,...JSON.parse(localStorage.getItem(PK)||'{}')}}catch{}
const merge=q=>{for(const k in q.done||{})if(!P.done[k]||q.done[k].t>P.done[k].t)P.done[k]=q.done[k];for(const k in q.ex||{})if(!P.ex[k]||q.ex[k].n>P.ex[k].n){P.ex[k]=q.ex[k];if(q.weak?.[k])P.weak[k]=q.weak[k]}};
let ref=null,st=0;function save(){try{localStorage.setItem(PK,JSON.stringify(P))}catch{}clearTimeout(st);st=setTimeout(push,1200)}
async function push(){if(!ref)return;try{const s=await ref.get();if(s.metadata?.fromCache)return;if(s.exists)merge(JSON.parse(JSON.stringify(s.data())));await ref.set(JSON.parse(JSON.stringify(P)))}catch{}}
(async()=>{try{const[db,u]=await Promise.all([window.claude?.use?.('db'),window.claude?.use?.('user')]);if(!db||!u)return;const id=await u.id();if(!id)return;const r=db.doc('data/users/'+id+'/progres'),s=await r.get();if(s.exists)merge(JSON.parse(JSON.stringify(s.data())));ref=r;try{localStorage.setItem(PK,JSON.stringify(P))}catch{}if(/^#?(parcours|exercices)?$/.test(location.hash))route()}catch{}})();
const isDone=i=>!!P.done[i]?.v,setDone=(i,v)=>{P.done[i]={v,t:Date.now()};save()};

// ───────── Leçons ─────────
const S=(n,cap,o={})=>({n,cap,...o});
const U=[
['Le clavier','Se repérer sur les 88 touches avant de lire la moindre note.',[
{id:'touches',t:'Les touches blanches',x:'touches',b:[
`<p>Le clavier répète le même motif : <strong>deux touches noires, puis trois touches noires</strong>. Ce motif suffit pour trouver n'importe quelle note.</p><p>Il y a sept notes naturelles : do, ré, mi, fa, sol, la, si. Le <strong>do</strong> est juste à gauche du groupe de deux noires, le <strong>fa</strong> juste à gauche du groupe de trois.</p>`,
S('C4:4 D4:4 E4:4 F4:4 | G4:4 A4:4 B4:4 C5:4','Du do central au do suivant. Regarde les touches s’allumer.',{lab:'Do Ré Mi Fa Sol La Si Do'}),
`<h3>L'octave</h3><p>D'un do au do suivant, on parcourt une <strong>octave</strong>. Les deux notes portent le même nom car la seconde vibre exactement deux fois plus vite : le la du diapason est à 440 Hz, le la au-dessus à 880 Hz.</p>`,
S('C3:2 C4:2 | C5:1','Trois do à trois hauteurs.',{c:'grand'}),
`<h3>Les noms anglo-saxons</h3><p>Les partitions de chansons utilisent des lettres. L'alphabet commence au la : A = la, B = si, C = do, D = ré, E = mi, F = fa, G = sol.</p>`],
r:'Do est à gauche des deux noires, fa à gauche des trois noires. À droite, le son est plus aigu.',
q:[['Où se trouve le fa ?',['Juste à gauche du groupe de trois noires','Juste à droite du groupe de trois noires','Entre les deux noires'],'Entre les deux noires du petit groupe se trouve le ré.'],['Quelle note désigne la lettre G ?',['Sol','La','Ré'],'A = la, B = si, C = do, D = ré, E = mi, F = fa, G = sol.'],['Quelle distance sépare deux do voisins ?',['Une octave','Une quinte','Un ton'],'Une octave contient sept notes naturelles et douze demi-tons.']]},
{id:'alterations',t:'Dièses, bémols et demi-tons',x:'touches',b:[
`<p>Le <strong>demi-ton</strong> est la plus petite distance du piano : d'une touche à sa voisine immédiate, noire ou blanche. Deux demi-tons font un <strong>ton</strong>.</p><p>Le <strong>dièse (♯)</strong> monte la note d'un demi-ton. Le <strong>bémol (♭)</strong> la descend d'un demi-ton. Le <strong>bécarre (♮)</strong> annule l'altération.</p>`,
S('F4:4 F#4:4 G4:4 Gb4:4','Fa, fa dièse, sol, sol bémol : la 2e et la 4e note sont la même touche.',{lab:'Fa Fa♯ Sol Sol♭'}),
`<p>Une même touche a donc plusieurs noms : fa♯ et sol♭ sont <strong>enharmoniques</strong>. Le nom dépend du contexte, comme la tonalité du morceau.</p><p>Entre <strong>mi et fa</strong>, et entre <strong>si et do</strong>, il n'y a pas de touche noire : ces notes ne sont séparées que d'un demi-ton. Mi♯ se joue donc sur la touche fa.</p>`,
S('E4:2 F4:2 | B4:2 C5:2','Les deux demi-tons naturels.'),
`<p>Dans une mesure, une altération reste valable jusqu'à la barre de mesure suivante, pour la même note à la même hauteur.</p>`],
r:'Touche voisine = demi-ton. Mi–fa et si–do sont les deux demi-tons entre notes naturelles.',
q:[['Quelle distance y a-t-il entre mi et fa ?',['Un demi-ton','Un ton','Un ton et demi'],'Aucune touche noire ne les sépare.'],['Quel est l’autre nom de do♯ ?',['Ré♭','Si♯','Ré♯'],'Do♯ et ré♭ sont la même touche.'],['Combien de demi-tons contient une octave ?',['12','8','7'],'Sept touches blanches et cinq noires.']]},
{id:'mains',t:'Posture et doigtés',b:[
`<p>Les doigts sont numérotés de la même façon aux deux mains : <strong>1 = pouce</strong>, 2 = index, 3 = majeur, 4 = annulaire, 5 = auriculaire. Ces chiffres apparaissent sur la partition.</p>`,
S('C4:4 D4:4 E4:4 F4:4 | G4:1','Position de do, main droite : un doigt par touche.',{lab:'1 2 3 4 5'}),
S('C3:4 D3:4 E3:4 F3:4 | G3:1','La même position, main gauche : l’auriculaire est sur le do.',{c:'fa',lab:'5 4 3 2 1'}),
`<h3>S'installer</h3><ul><li>Assieds-toi sur la moitié avant du tabouret, les pieds à plat.</li><li>Règle la hauteur pour que l'avant-bras soit à peu près horizontal.</li><li>Garde les doigts arrondis, comme autour d'une balle, et les poignets souples.</li><li>Arrête-toi si une douleur apparaît : jouer ne doit pas faire mal.</li></ul><h3>Le passage du pouce</h3><p>Cinq doigts ne suffisent pas pour huit notes. En montant à la main droite, le pouce passe <strong>sous</strong> le majeur : 1-2-3, puis 1-2-3-4-5.</p>`,
S('C4:8_ D4:8_ E4:8_ F4:8 G4:8_ A4:8_ B4:8_ C5:8','Gamme de do, main droite : le pouce revient sur fa.',{t:'4/4',lab:'1 2 3 1 2 3 4 5',bpm:60})],
r:'Le pouce est toujours le doigt 1, aux deux mains. Garde le même doigté à chaque répétition.',
q:[['Quel doigt porte le numéro 1 à la main gauche ?',['Le pouce','L’auriculaire','L’index'],'La numérotation part du pouce aux deux mains.'],['Dans la gamme de do montante, main droite, sur quelle note passe le pouce ?',['Fa','Sol','Mi'],'Do-ré-mi avec 1-2-3, puis fa avec le pouce.'],['Que faire en cas de douleur ?',['S’arrêter et vérifier sa position','Continuer plus lentement','Jouer plus fort'],'La détente est la base de la technique.']]}]],
['Lire les notes','La clé de sol, la clé de fa, puis les deux ensemble.',[
{id:'cle-sol',t:'La clé de sol',x:'lecture',b:[
`<p>La portée a cinq lignes et quatre interlignes, comptés de bas en haut. Plus une note est placée haut, plus elle est aiguë.</p><p>La clé de sol s'enroule autour de la <strong>deuxième ligne : c'est le sol</strong>. Elle sert surtout à la main droite.</p>`,
S('G4:1','Le sol, sur la ligne qu’entoure la clé.',{lab:'Sol'}),
S('E4:4 G4:4 B4:4 D5:4 F5:4','Sur les lignes : mi, sol, si, ré, fa.',{lab:'Mi Sol Si Ré Fa'}),
S('F4:4 A4:4 C5:4 E5:4','Dans les interlignes : fa, la, do, mi.',{lab:'Fa La Do Mi'}),
`<p>Pour lire vite, retiens trois repères : <strong>do central</strong> (sous la portée, avec une petite ligne), <strong>sol</strong> (2e ligne) et <strong>do</strong> (3e interligne). Compte ensuite l'écart depuis le repère le plus proche.</p>`],
r:'Lignes : mi sol si ré fa. Interlignes : fa la do mi.',
q:[['Quelle note est sur la 3e ligne ?',['Si','Sol','La'],'Mi, sol, si : la 3e ligne est le si.'],['Quelle note est dans le premier interligne ?',['Fa','Mi','La'],'Interlignes : fa, la, do, mi.'],['Où s’écrit le do central ?',['Sous la portée, avec une ligne supplémentaire','Sur la première ligne','Dans le 3e interligne'],'Le 3e interligne porte le do une octave plus haut.']]},
{id:'cle-fa',t:'La clé de fa',x:'lecture',b:[
`<p>La clé de fa sert surtout à la main gauche. Ses deux points encadrent la <strong>quatrième ligne : c'est le fa</strong> situé sous le do central.</p>`,
S('F3:1','Le fa, entre les deux points.',{c:'fa',lab:'Fa'}),
S('G2:4 B2:4 D3:4 F3:4 A3:4','Sur les lignes : sol, si, ré, fa, la.',{c:'fa',lab:'Sol Si Ré Fa La'}),
S('A2:4 C3:4 E3:4 G3:4','Dans les interlignes : la, do, mi, sol.',{c:'fa',lab:'La Do Mi Sol'}),
`<p>Ne lis pas la clé de fa en décalant la clé de sol : apprends ses propres repères, <strong>fa</strong> (4e ligne), <strong>do</strong> (2e interligne) et <strong>do central</strong> (au-dessus de la portée).</p>`],
r:'Lignes : sol si ré fa la. Interlignes : la do mi sol.',
q:[['Quelle note est sur la ligne du bas en clé de fa ?',['Sol','Mi','Fa'],'En clé de sol ce serait un mi.'],['Quelle note est dans le 2e interligne ?',['Do','La','Mi'],'La, do, mi, sol.'],['Où s’écrit le do central en clé de fa ?',['Au-dessus de la portée','Sous la portée','Sur la 3e ligne'],'Il est sur la première ligne supplémentaire au-dessus.']]},
{id:'systeme',t:'Les deux mains ensemble',x:'lecture',b:[
`<p>Au piano, une accolade réunit les deux portées. Ce qui est aligné verticalement se joue <strong>en même temps</strong>.</p>`,
S('E4:4 D4:4 C4:4 D4:4 | E4:2 C4:2 // C3:2 G2:2 | C3:1','Main droite en haut, main gauche en bas.',{t:'4/4'}),
`<p>Le do central est le point de rencontre : une ligne sous la portée du haut, une ligne au-dessus de celle du bas. C'est la même touche.</p>`,
S('C4:1 // C4:1','Un seul do central, deux écritures.'),
`<h3>Lignes supplémentaires</h3><p>Elles prolongent la portée. On continue simplement d'alterner lignes et interlignes.</p>`,
S('G5:4 A5:4 B5:4 C6:4','Au-dessus de la clé de sol.',{lab:'Sol La Si Do'}),
`<p>L'indication <strong>8va</strong> au-dessus de la portée demande de jouer une octave plus haut ; <strong>8vb</strong> en dessous, une octave plus bas.</p>`],
r:'Lis verticalement : ce qui est aligné sonne ensemble.',
q:[['Le do central écrit en clé de sol et en clé de fa correspond à…',['La même touche','Deux touches à une octave','Deux touches voisines'],'Les deux portées se rejoignent sur cette note.'],['Que signifie 8va au-dessus de la portée ?',['Jouer une octave plus haut','Jouer huit fois','Jouer avec huit notes par mesure'],'La notation évite d’écrire trop de lignes supplémentaires.'],['La portée du bas est le plus souvent jouée par…',['La main gauche','La main droite','La pédale'],'Des exceptions existent : la partition le précise alors.']]}]],
['Le rythme','Combien de temps durent les notes, et comment les compter.',[
{id:'durees',t:'Figures de notes et silences',x:'rythme',b:[
`<p>La forme d'une note indique sa durée. Chaque figure vaut <strong>la moitié</strong> de la précédente.</p><table><tr><th>Note</th><th>Silence</th><th>Durée en noires</th></tr><tr><td>Ronde</td><td>Pause</td><td>4</td></tr><tr><td>Blanche</td><td>Demi-pause</td><td>2</td></tr><tr><td>Noire</td><td>Soupir</td><td>1</td></tr><tr><td>Croche</td><td>Demi-soupir</td><td>1/2</td></tr><tr><td>Double croche</td><td>Quart de soupir</td><td>1/4</td></tr></table>`,
S('B4:1 | B4:2 B4:2 | B4:4 B4:4 B4:4 B4:4 | B4:8_ B4:8 B4:8_ B4:8 B4:8_ B4:8 B4:8_ B4:8','Ronde, blanches, noires, croches : chaque mesure dure quatre temps.',{t:'4/4'}),
S('r:1 | r:2 B4:2 | r:4 B4:4 r:4 B4:4 | r:8 B4:8 r:8 B4:8 B4:2','Les silences se comptent comme les notes.',{t:'4/4'}),
`<p>Compte à voix haute : « 1, 2, 3, 4 » pour des noires, « 1 et 2 et » pour des croches, « 1-é-et-a » pour des doubles.</p>`],
r:'Ronde 4, blanche 2, noire 1, croche ½, double ¼. Chaque note a son silence.',
q:[['Combien de croches durent autant qu’une blanche ?',['4','2','8'],'Une blanche vaut 2 noires, donc 4 croches.'],['Quel silence dure autant qu’une noire ?',['Le soupir','La pause','Le demi-soupir'],'Le demi-soupir correspond à la croche.'],['Une ronde vaut…',['2 blanches','2 noires','3 blanches'],'4 noires, donc 2 blanches.']]},
{id:'mesure',t:'Mesures et chiffrage',x:'rythme',b:[
`<p>Les barres verticales découpent la musique en <strong>mesures</strong> de même durée. Le chiffrage le précise au début :</p><ul><li>le chiffre du haut donne le <strong>nombre</strong> d'unités par mesure ;</li><li>le chiffre du bas donne <strong>quelle figure</strong> est l'unité : 2 = blanche, 4 = noire, 8 = croche.</li></ul>`,
S('C4:4 E4:4 G4:4 E4:4 | C4:1','4/4 : quatre noires. Le premier temps est fort, le troisième l’est un peu moins.',{t:'4/4'}),
S('C4:4 E4:4 G4:4 | E4:4 G4:4 C5:4 | C4:2.','3/4 : la valse, un temps fort puis deux faibles.',{t:'3/4',bpm:130}),
S('C4:4 G4:4 | E4:4 C4:4','2/4 : la marche.',{t:'2/4'}),
`<p>Le signe <strong>C</strong> équivaut à 4/4. Le <strong>C barré</strong> équivaut à 2/2 : deux temps par mesure, à la blanche.</p><p>Une <strong>anacrouse</strong> est une mesure de départ incomplète : la mélodie commence avant le premier temps fort, comme dans « Joyeux anniversaire ».</p>`],
r:'En haut : combien. En bas : quelle figure.',
q:[['Dans une mesure à 3/4, il y a…',['3 noires','4 noires','3 croches'],'Le 4 désigne la noire.'],['Que désigne le 8 dans 6/8 ?',['La croche','La blanche','Le nombre de temps'],'La mesure contient six croches.'],['Qu’est-ce qu’une anacrouse ?',['Des notes avant le premier temps fort','Un silence final','Un accent sur le dernier temps'],'On la rencontre au début du morceau.']]},
{id:'points',t:'Points, liaisons et doubles croches',x:'rythme',b:[
`<p>Le <strong>point</strong> ajoute à la note la moitié de sa durée. Une blanche pointée vaut 3 noires, une noire pointée vaut une noire et demie.</p>`,
S('C4:2. D4:4 | E4:4. F4:8 G4:2','Blanche pointée, puis le rythme très courant « noire pointée, croche ».',{t:'4/4'}),
`<p>La <strong>liaison de prolongation</strong> relie deux notes de même hauteur : on joue la première et on tient la durée totale. La <strong>liaison d'expression</strong> relie des notes différentes : on les joue sans interruption, legato.</p><h3>Doubles croches</h3>`,
S('C4:16_ D4:16_ E4:16_ F4:16 G4:8_ E4:8 C4:8_ D4:16_ E4:16 C4:4','Quatre doubles, deux croches, une croche et deux doubles.',{t:'4/4',bpm:66})],
r:'Le point ajoute la moitié. Une liaison entre deux notes identiques les additionne.',
q:[['Combien de noires vaut une blanche pointée ?',['3','2 et demie','4'],'2 + la moitié de 2.'],['Deux do identiques reliés par une liaison se jouent…',['Une fois, en tenant la durée totale','Deux fois, legato','Deux fois, détachés'],'C’est la liaison de prolongation.'],['Combien de doubles croches dans une noire ?',['4','2','8'],'Une croche vaut 2 doubles, une noire 4.']]},
{id:'ternaire',t:'Ternaire, triolets et syncopes',x:'rythme',b:[
`<p>En <strong>binaire</strong>, le temps se divise en deux. En <strong>ternaire</strong>, il se divise en trois. À 6/8, on ressent <strong>deux temps</strong>, chacun valant une noire pointée.</p>`,
S('C4:8_ E4:8_ G4:8 C5:8_ G4:8_ E4:8 | C4:2.','6/8 : UN-deux-trois QUATRE-cinq-six.',{t:'6/8',bpm:90}),
`<p>Le <strong>triolet</strong> place trois notes égales dans la durée de deux, au sein d'une mesure binaire.</p>`,
S('C4:4 D4:4 C4:8t_ D4:8t_ E4:8t F4:4','Le triolet remplit un seul temps.',{t:'4/4',bpm:72}),
`<p>La <strong>syncope</strong> attaque un son sur une partie faible et le prolonge sur la partie forte. Le <strong>contretemps</strong> joue sur la partie faible et laisse un silence sur la forte.</p>`,
S('C4:8 E4:4 E4:4 E4:4 C4:8 | r:8 E4:8 r:8 E4:8 r:8 E4:8 r:8 E4:8','Mesure 1 : syncopes. Mesure 2 : contretemps.',{t:'4/4'}),
`<p>En jazz et en blues, les croches écrites égales se jouent souvent <strong>swing</strong> : la première longue, la seconde courte.</p>`],
r:'6/8 se bat à deux temps. Un triolet de croches dure une noire.',
q:[['Combien de temps bat-on à 6/8 ?',['2','6','3'],'Chaque temps est une noire pointée, soit trois croches.'],['Un triolet de croches dure…',['Une noire','Une noire et demie','Une blanche'],'Trois croches dans la durée de deux.'],['Qu’est-ce qu’une syncope ?',['Un son attaqué sur un temps faible et tenu sur le fort','Un silence sur le temps faible','Une accélération'],'Avec un silence sur le temps fort, c’est un contretemps.']]},
{id:'tempo',t:'Tempo et nuances',b:[
`<p>Le <strong>tempo</strong> est la vitesse de la pulsation, en battements par minute (bpm). Les plages sont indicatives.</p><table><tr><th>Terme</th><th>Caractère</th><th>Environ</th></tr><tr><td>Largo</td><td>Très lent, large</td><td>40–60</td></tr><tr><td>Adagio</td><td>Lent</td><td>66–76</td></tr><tr><td>Andante</td><td>Allant</td><td>76–108</td></tr><tr><td>Moderato</td><td>Modéré</td><td>108–120</td></tr><tr><td>Allegro</td><td>Vif</td><td>120–168</td></tr><tr><td>Presto</td><td>Très rapide</td><td>168–200</td></tr></table><p><em>Ritardando</em> : ralentir. <em>Accelerando</em> : accélérer. <em>A tempo</em> : revenir au tempo.</p><h3>Les nuances</h3><p>Du plus doux au plus fort : <strong>pp</strong> (pianissimo), <strong>p</strong> (piano), <strong>mp</strong> (mezzo piano), <strong>mf</strong> (mezzo forte), <strong>f</strong> (forte), <strong>ff</strong> (fortissimo).</p><p>Un soufflet qui s'ouvre (&lt;) est un <em>crescendo</em>, un soufflet qui se ferme (&gt;) un <em>decrescendo</em>. Le piano doit son nom à cette capacité : <em>piano-forte</em>, doux et fort.</p><p>Au clavier, la nuance vient de la <strong>vitesse d'enfoncement</strong> de la touche.</p>`],
r:'pp < p < mp < mf < f < ff. Travaille lentement, avec le métronome de la page Outils.',
q:[['Que veut dire mf ?',['Moyennement fort','Très fort','De plus en plus fort'],'Mezzo forte.'],['Lequel est le plus lent ?',['Largo','Andante','Allegro'],'Allegro est vif, andante est allant.'],['Que signifie ritardando ?',['Ralentir','Accélérer','Jouer plus doux'],'Souvent abrégé rit.']]}]],
['Gammes et tonalités','Pourquoi certaines notes vont ensemble.',[
{id:'majeure',t:'La gamme majeure',x:'gamme',b:[
`<p>Une gamme majeure suit toujours la même suite d'écarts : <strong>ton, ton, demi-ton, ton, ton, ton, demi-ton</strong>.</p>`,
S('C4:4 D4:4 E4:4 F4:4 G4:4 A4:4 B4:4 C5:4','Do majeur : uniquement des touches blanches.',{lab:'Do Ré Mi Fa Sol La Si Do'}),
`<p>À partir d'une autre note, il faut des altérations pour garder ces écarts. En sol majeur, le septième degré doit être à un demi-ton du sol : on joue fa♯.</p>`,
S('G4:4 A4:4 B4:4 C5:4 D5:4 E5:4 F#5:4 G5:4','Sol majeur : un fa♯.',{lab:'Sol La Si Do Ré Mi Fa♯ Sol'}),
S('F4:4 G4:4 A4:4 Bb4:4 C5:4 D5:4 E5:4 F5:4','Fa majeur : un si♭.',{lab:'Fa Sol La Si♭ Do Ré Mi Fa'}),
`<p>Chaque nom de note apparaît une seule fois. C'est pourquoi on écrit si♭ et non la♯ en fa majeur.</p>`],
r:'T – T – ½ – T – T – T – ½, depuis n’importe quelle note.',
q:[['Entre quels degrés sont les demi-tons de la gamme majeure ?',['3–4 et 7–8','2–3 et 5–6','4–5 et 7–8'],'En do : mi–fa et si–do.'],['Quelle altération contient sol majeur ?',['Fa♯','Si♭','Do♯'],'Le 7e degré doit être à un demi-ton de la tonique.'],['Pourquoi écrit-on si♭ en fa majeur ?',['Pour utiliser chaque nom de note une fois','Parce que si♭ est plus grave que la♯','Parce que la♯ n’existe pas'],'Fa sol la si♭ do ré mi : sept noms différents.']]},
{id:'armures',t:'Armures et cycle des quintes',x:'armure',b:[
`<p>L'<strong>armure</strong> regroupe au début de la portée les altérations valables pendant tout le morceau, à toutes les octaves.</p><p>Ordre des dièses : <strong>fa do sol ré la mi si</strong>. L'ordre des bémols est l'inverse : <strong>si mi la ré sol do fa</strong>.</p>`,
S('D4:4 F#4:4 A4:4 D5:4','Ré majeur : fa♯ et do♯ à la clé.',{k:2}),
S('Eb4:4 G4:4 Bb4:4 Eb5:4','Mi♭ majeur : si♭, mi♭, la♭.',{k:-3}),
`<h3>Trouver la tonalité majeure</h3><ul><li><strong>Avec des dièses</strong> : monte d'un demi-ton depuis le dernier dièse. Dernier dièse do♯ → ré majeur.</li><li><strong>Avec des bémols</strong> : prends l'avant-dernier bémol. Si♭, mi♭, la♭ → mi♭ majeur.</li><li><strong>À savoir par cœur</strong> : aucune altération = do majeur, un bémol = fa majeur.</li></ul><p>Chaque quinte ascendante ajoute un dièse : do, sol, ré, la, mi, si… Chaque quinte descendante ajoute un bémol : do, fa, si♭, mi♭… C'est le <strong>cycle des quintes</strong>, à manipuler dans <a href="#outils">Outils</a>.</p>`],
r:'Dernier dièse + un demi-ton, ou avant-dernier bémol, donne la tonalité majeure.',
q:[['Trois dièses à la clé : quelle tonalité majeure ?',['La majeur','Mi majeur','Ré majeur'],'Fa♯ do♯ sol♯ : sol♯ + un demi-ton = la.'],['Quel est le premier bémol de l’armure ?',['Si♭','Fa♭','Mi♭'],'Si mi la ré sol do fa.'],['Quatre bémols : quelle tonalité majeure ?',['La♭ majeur','Ré♭ majeur','Mi♭ majeur'],'Si♭ mi♭ la♭ ré♭ : l’avant-dernier est la♭.']]},
{id:'mineures',t:'Les gammes mineures',x:'gamme',b:[
`<p>Chaque tonalité majeure a une <strong>relative mineure</strong> avec la même armure. Elle commence une tierce mineure (trois demi-tons) plus bas : do majeur → la mineur.</p><p>La gamme mineure a trois formes.</p>`,
S('A3:4 B3:4 C4:4 D4:4 E4:4 F4:4 G4:4 A4:4','Naturelle : les notes de l’armure.',{lab:'La Si Do Ré Mi Fa Sol La'}),
S('A3:4 B3:4 C4:4 D4:4 E4:4 F4:4 G#4:4 A4:4','Harmonique : le 7e degré est haussé, ce qui crée un écart d’un ton et demi entre fa et sol♯.',{lab:'La Si Do Ré Mi Fa Sol♯ La'}),
S('A3:4 B3:4 C4:4 D4:4 E4:4 F#4:4 G#4:4 A4:4','Mélodique montante : les 6e et 7e degrés sont haussés. En descendant, on revient à la forme naturelle.',{lab:'La Si Do Ré Mi Fa♯ Sol♯ La'}),
`<h3>Majeur ou mineur ?</h3><p>L'armure ne suffit pas. Regarde la dernière note de basse, l'accord final, et cherche la sensible : avec une armure vide, des sol♯ répétés suggèrent la mineur.</p>`],
r:'Relative mineure = même armure, trois demi-tons plus bas.',
q:[['Quelle est la relative mineure de sol majeur ?',['Mi mineur','Ré mineur','Si mineur'],'Trois demi-tons sous sol : mi.'],['Quel degré est haussé dans la mineure harmonique ?',['Le 7e','Le 6e','Le 3e'],'Il devient une vraie sensible, à un demi-ton de la tonique.'],['Quelle note confirme la mineur dans un morceau sans armure ?',['Sol♯','Fa♯','Si♭'],'C’est la sensible de la.']]},
{id:'degres',t:'Les degrés et leur fonction',x:'gamme',b:[
`<p>Chaque note d'une gamme est un <strong>degré</strong>, noté en chiffres romains.</p><table><tr><th>Degré</th><th>Nom</th><th>En do majeur</th></tr><tr><td>I</td><td>Tonique</td><td>Do</td></tr><tr><td>II</td><td>Sus-tonique</td><td>Ré</td></tr><tr><td>III</td><td>Médiante</td><td>Mi</td></tr><tr><td>IV</td><td>Sous-dominante</td><td>Fa</td></tr><tr><td>V</td><td>Dominante</td><td>Sol</td></tr><tr><td>VI</td><td>Sus-dominante</td><td>La</td></tr><tr><td>VII</td><td>Sensible</td><td>Si</td></tr></table><p>La <strong>tonique</strong> est le repos. La <strong>dominante</strong> crée une tension. La <strong>sensible</strong> est attirée par la tonique, un demi-ton au-dessus.</p>`,
S('C4:4 D4:4 E4:4 F4:4 | G4:4 A4:4 B4:2','La gamme s’arrête sur la sensible : elle appelle une suite.'),
S('B4:2 C5:2','La sensible se résout sur la tonique.'),
`<p>La <strong>médiante</strong> décide du mode : à quatre demi-tons de la tonique, la gamme est majeure ; à trois, elle est mineure.</p>`],
r:'I = repos, V = tension, VII = attirance vers I.',
q:[['Quel est le nom du 5e degré ?',['Dominante','Médiante','Sensible'],'Sol en do majeur.'],['Quelle est la sensible de ré majeur ?',['Do♯','Do','Mi'],'Un demi-ton sous ré.'],['Quel degré distingue le majeur du mineur ?',['Le 3e','Le 5e','Le 4e'],'La tierce, majeure ou mineure.']]},
{id:'modes',t:'Pentatoniques, blues et modes',b:[
`<p>La <strong>pentatonique majeure</strong> garde cinq notes de la gamme majeure : elle retire les degrés 4 et 7, donc tous les demi-tons.</p>`,
S('C4:4 D4:4 E4:4 G4:4 A4:4 C5:4','Do pentatonique majeure.',{lab:'Do Ré Mi Sol La Do'}),
S('A3:4 C4:4 D4:4 Eb4:4 E4:4 G4:4 A4:4','Gamme blues de la : la pentatonique mineure et une « note bleue », mi♭.',{lab:'La Do Ré Mi♭ Mi Sol La'}),
`<p>Pour improviser tout de suite, utilise les cinq touches noires : elles forment une pentatonique.</p><h3>Les sept modes</h3><p>On garde les touches blanches, mais on change la note de repos.</p><table><tr><th>Mode</th><th>Départ</th><th>Couleur</th></tr><tr><td>Ionien</td><td>Do</td><td>La gamme majeure</td></tr><tr><td>Dorien</td><td>Ré</td><td>Mineur, 6e haussée</td></tr><tr><td>Phrygien</td><td>Mi</td><td>Mineur, 2e abaissée</td></tr><tr><td>Lydien</td><td>Fa</td><td>Majeur, 4e haussée</td></tr><tr><td>Mixolydien</td><td>Sol</td><td>Majeur, 7e abaissée</td></tr><tr><td>Éolien</td><td>La</td><td>La mineure naturelle</td></tr><tr><td>Locrien</td><td>Si</td><td>Mineur, 2e et 5e abaissées</td></tr></table>`,
S('D4:4 E4:4 F4:4 G4:4 A4:4 B4:4 C5:4 D5:4','Ré dorien.'),S('F4:4 G4:4 A4:4 B4:4 C5:4 D5:4 E5:4 F5:4','Fa lydien.')],
r:'Un mode garde les mêmes notes, mais change la note de repos.',
q:[['Combien de notes différentes contient une pentatonique ?',['5','6','7'],'Penta signifie cinq.'],['Quel mode part de ré sur les touches blanches ?',['Dorien','Lydien','Phrygien'],'Do ionien, ré dorien, mi phrygien, fa lydien.'],['Qu’est-ce qui distingue le mixolydien du majeur ?',['La 7e abaissée','La 4e haussée','La 3e abaissée'],'Sol mixolydien a un fa naturel.']]}]],
['Les intervalles','La distance entre deux notes, brique de toutes les mélodies.',[
{id:'intervalles',t:'Nommer un intervalle',x:'interv',b:[
`<p>Pour trouver le <strong>nom</strong>, compte les notes, celles de départ et d'arrivée comprises. De do à mi : do, ré, mi, donc une <strong>tierce</strong>.</p>`,
S('C4+D4:2 C4+E4:2 C4+F4:2 C4+G4:2 C4+A4:2 C4+B4:2 C4+C5:2','Tous les intervalles depuis do.',{lab:'2de 3ce 4te 5te 6te 7e 8ve'}),
`<p>Joué note après note, l'intervalle est <strong>mélodique</strong>. Joué d'un coup, il est <strong>harmonique</strong>.</p><h3>Lire par intervalles</h3><p>Les bons lecteurs reconnaissent surtout des formes : de ligne à ligne voisine, c'est une tierce ; de ligne à l'interligne voisin, une seconde. Une quinte saute une ligne : ligne 1 à ligne 3.</p>`,
S('E4:4 G4:4 B4:4 A4:4 | G4:4 F4:4 E4:2','Repère les tierces, puis les secondes.')],
r:'On compte la première et la dernière note.',
q:[['Quel intervalle va de ré à la ?',['Une quinte','Une quarte','Une sixte'],'Ré mi fa sol la : cinq notes.'],['D’une ligne à la ligne voisine, l’intervalle est…',['Une tierce','Une seconde','Une quarte'],'On passe par l’interligne.'],['Un intervalle harmonique se joue…',['En même temps','Note après note','À la main gauche seulement'],'Mélodique signifie successif.']]},
{id:'qualites',t:'Majeur, mineur, juste',x:'interv',b:[
`<p>Do–mi et ré–fa sont deux tierces, mais la première a 4 demi-tons et la seconde 3. Il faut donc une <strong>qualité</strong>.</p><table><tr><th>Intervalle</th><th>Demi-tons</th></tr><tr><td>Seconde mineure / majeure</td><td>1 / 2</td></tr><tr><td>Tierce mineure / majeure</td><td>3 / 4</td></tr><tr><td>Quarte juste</td><td>5</td></tr><tr><td>Triton (quarte augmentée ou quinte diminuée)</td><td>6</td></tr><tr><td>Quinte juste</td><td>7</td></tr><tr><td>Sixte mineure / majeure</td><td>8 / 9</td></tr><tr><td>Septième mineure / majeure</td><td>10 / 11</td></tr><tr><td>Octave juste</td><td>12</td></tr></table>`,
S('C4:4 E4:4 C4+E4:2 | C4:4 Eb4:4 C4+Eb4:2','Tierce majeure, puis tierce mineure.'),
S('C4:4 G4:4 C4+G4:2 | C4:4 F#4:4 C4+F#4:2','Quinte juste, puis quarte augmentée.'),
`<p>Secondes, tierces, sixtes et septièmes sont <strong>majeures ou mineures</strong>. Unissons, quartes, quintes et octaves sont <strong>justes</strong>. Un demi-ton de plus que majeur ou juste donne <strong>augmenté</strong> ; un demi-ton de moins que mineur ou juste donne <strong>diminué</strong>.</p>`],
r:'Tierce mineure 3, tierce majeure 4, quarte 5, quinte 7, octave 12.',
q:[['Combien de demi-tons dans une quinte juste ?',['7','5','6'],'De do à sol.'],['Quel intervalle va de ré à fa ?',['Une tierce mineure','Une tierce majeure','Une seconde majeure'],'Trois demi-tons.'],['Une quarte peut-elle être majeure ?',['Non, elle est juste, augmentée ou diminuée','Oui','Seulement en do'],'Majeur et mineur concernent 2de, 3ce, 6te, 7e.']]},
{id:'renverser',t:'Renversements et consonances',x:'oreille',b:[
`<p>Renverser un intervalle, c'est faire passer la note grave à l'octave supérieure. La somme des deux noms fait toujours <strong>9</strong> : une tierce devient une sixte, une quarte devient une quinte.</p>`,
S('C4+E4:2 E4+C5:2 | C4+F4:2 F4+C5:2','Tierce majeure → sixte mineure ; quarte → quinte.'),
`<p>Majeur devient mineur, augmenté devient diminué, juste reste juste.</p><h3>Consonance et dissonance</h3><p>Octaves, quintes, tierces et sixtes sonnent stables : ce sont des <strong>consonances</strong>. Secondes, septièmes et triton créent une tension : ce sont des <strong>dissonances</strong>. La musique avance en alternant les deux.</p>`,
S('B3+F4:2 C4+E4:2','Le triton si–fa se resserre vers do–mi.'),
`<h3>Reconnaître à l'oreille</h3><p>Associe chaque intervalle à un début de mélodie que tu connais. Par exemple, « La Marseillaise » monte d'une quarte sur « en-fants », et « Joyeux anniversaire » commence par une seconde majeure après la note répétée.</p>`],
r:'Un intervalle et son renversement totalisent 9 en nom, 12 en demi-tons.',
q:[['Que devient une tierce renversée ?',['Une sixte','Une quinte','Une septième'],'3 + 6 = 9.'],['Lequel est dissonant ?',['La septième majeure','La quinte juste','La sixte majeure'],'Onze demi-tons, très tendu.'],['Un intervalle majeur renversé devient…',['Mineur','Majeur','Juste'],'La tierce majeure donne une sixte mineure.']]}]],
['Les accords','Empiler des notes pour accompagner et harmoniser.',[
{id:'triades',t:'Les accords de trois notes',x:'accord',b:[
`<p>Une <strong>triade</strong> empile deux tierces : fondamentale, tierce, quinte. Une touche blanche sur deux suffit pour en trouver une.</p><table><tr><th>Accord</th><th>Demi-tons depuis la fondamentale</th></tr><tr><td>Majeur</td><td>0 – 4 – 7</td></tr><tr><td>Mineur</td><td>0 – 3 – 7</td></tr><tr><td>Diminué</td><td>0 – 3 – 6</td></tr><tr><td>Augmenté</td><td>0 – 4 – 8</td></tr></table>`,
S('C4+E4+G4:2 C4+Eb4+G4:2 | C4+Eb4+Gb4:2 C4+E4+G#4:2','Do majeur, mineur, diminué, augmenté.',{lab:'majeur mineur diminué augmenté',bpm:60}),
`<p>Seule la tierce sépare le majeur du mineur : bouge le doigt du milieu d'un demi-ton et la couleur change.</p><p>À la main droite, le doigté habituel est 1-3-5 ; à la main gauche, 5-3-1.</p>`],
r:'Majeur : 4 puis 3 demi-tons. Mineur : 3 puis 4.',
q:[['Quelles notes forment fa majeur ?',['Fa la do','Fa la♭ do','Fa sol do'],'Quatre demi-tons de fa à la, trois de la à do.'],['Comment passer de majeur à mineur ?',['Baisser la tierce d’un demi-ton','Baisser la quinte d’un demi-ton','Monter la fondamentale'],'La quinte reste juste.'],['Quel accord a pour écarts 0–3–6 ?',['Diminué','Augmenté','Mineur'],'Deux tierces mineures empilées.']]},
{id:'inversions',t:'Les renversements d’accords',x:'accord',b:[
`<p>Les mêmes notes peuvent s'empiler dans un autre ordre. C'est la <strong>note la plus grave</strong> qui donne le renversement.</p>`,
S('C4+E4+G4:2 E4+G4+C5:2 G4+C5+E5:2','Fondamental (do à la basse), 1er renversement (mi), 2e renversement (sol).',{lab:'5 6 6/4',bpm:60}),
`<p>Au-dessous, le <strong>chiffrage</strong> classique : 5 pour l'état fondamental, 6 pour le premier renversement, 6/4 pour le deuxième. En notation moderne, on écrit la basse après une barre : C/E est un do majeur avec mi à la basse.</p><h3>À quoi ça sert</h3><p>À éviter les grands sauts : la main reste sur place et garde les notes communes.</p>`,
S('C4+E4+G4:2 C4+F4+A4:2 | B3+D4+G4:2 C4+E4+G4:2','Do, fa, sol, do en bougeant à peine la main.',{bpm:66})],
r:'La basse détermine le renversement, pas l’ordre des autres notes.',
q:[['Mi sol do, de bas en haut, est…',['Do majeur, 1er renversement','Mi mineur','Do majeur, 2e renversement'],'La tierce est à la basse.'],['Que signifie G/B ?',['Sol majeur avec si à la basse','Sol ou si au choix','Sol et si joués ensemble seulement'],'C’est le 1er renversement de sol.'],['Pourquoi utiliser des renversements ?',['Pour limiter les déplacements de la main','Pour jouer plus fort','Pour changer de tonalité'],'On garde les notes communes.']]},
{id:'septiemes',t:'Les accords de septième',x:'accord',b:[
`<p>Ajoute une troisième tierce et tu obtiens un accord de quatre notes.</p><table><tr><th>Type</th><th>Symbole</th><th>Demi-tons</th></tr><tr><td>De dominante</td><td>C7</td><td>0 – 4 – 7 – 10</td></tr><tr><td>Majeure</td><td>Cmaj7</td><td>0 – 4 – 7 – 11</td></tr><tr><td>Mineure</td><td>Cm7</td><td>0 – 3 – 7 – 10</td></tr><tr><td>Demi-diminué</td><td>Cm7♭5</td><td>0 – 3 – 6 – 10</td></tr><tr><td>Diminuée</td><td>Cdim7</td><td>0 – 3 – 6 – 9</td></tr></table>`,
S('C4+E4+G4+Bb4:2 C4+E4+G4+B4:2 | C4+Eb4+G4+Bb4:2 C4+Eb4+Gb4+Bb4:2','C7, Cmaj7, Cm7, Cm7♭5.',{lab:'C7 Cmaj7 Cm7 Cm7♭5',bpm:56}),
`<p>La <strong>septième de dominante</strong> est la plus importante : elle contient un triton qui demande une résolution. G7 (sol si ré fa) mène à do.</p>`,
S('G3+B3+D4+F4:2 G3+C4+E4:2','G7 se résout sur do : si monte à do, fa descend à mi.',{bpm:56})],
r:'G7 → C : la sensible monte, la septième descend.',
q:[['Quelles notes forment G7 ?',['Sol si ré fa','Sol si ré fa♯','Sol si♭ ré fa'],'Avec fa♯, c’est Gmaj7.'],['Quel accord est 0–4–7–11 ?',['Septième majeure','Septième de dominante','Mineur septième'],'La septième est à un demi-ton de l’octave.'],['Vers quel accord tend D7 ?',['Sol','La','Do'],'Une quinte plus bas.']]},
{id:'diatoniques',t:'Les accords d’une tonalité',x:'accord',b:[
`<p>En construisant une triade sur chaque degré, avec les seules notes de la gamme, on obtient toujours le même schéma en majeur :</p><p><strong>I majeur, ii mineur, iii mineur, IV majeur, V majeur, vi mineur, vii° diminué.</strong></p>`,
S('C4+E4+G4:4 D4+F4+A4:4 E4+G4+B4:4 F4+A4+C5:4 G4+B4+D5:4 A4+C5+E5:4 B4+D5+F5:4','Les sept accords de do majeur.',{lab:'I ii iii IV V vi vii°',bpm:60}),
`<p>Les majuscules désignent les accords majeurs, les minuscules les mineurs. Ce schéma vaut dans les douze tonalités : en sol majeur, IV est do et V est ré.</p><p>En mineur, on emploie le plus souvent i, iv et <strong>V majeur</strong>, grâce à la sensible de la gamme harmonique. En la mineur : la m, ré m, mi majeur.</p>`,
S('A3+C4+E4:2 A3+D4+F4:2 | G#3+B3+E4:2 A3+C4+E4:2','i, iv, V, i en la mineur.',{bpm:66})],
r:'En majeur, I, IV et V sont majeurs ; ii, iii et vi mineurs ; vii diminué.',
q:[['Quel est l’accord vi de do majeur ?',['La mineur','La majeur','Mi mineur'],'La do mi.'],['Quel est l’accord V de ré majeur ?',['La majeur','Sol majeur','La mineur'],'Ré mi fa♯ sol la.'],['Quel degré donne un accord diminué en majeur ?',['vii','ii','iii'],'Si ré fa en do majeur.']]},
{id:'symboles',t:'Lire une grille d’accords',x:'accord',b:[
`<p>Les recueils de chansons donnent la mélodie et des symboles. La lettre donne la fondamentale, la suite donne le type.</p><table><tr><th>Symbole</th><th>Se lit</th><th>Notes</th></tr><tr><td>C</td><td>Do majeur</td><td>Do mi sol</td></tr><tr><td>Am</td><td>La mineur</td><td>La do mi</td></tr><tr><td>Dsus4</td><td>Ré, quarte à la place de la tierce</td><td>Ré sol la</td></tr><tr><td>Csus2</td><td>Do, seconde à la place de la tierce</td><td>Do ré sol</td></tr><tr><td>Cadd9</td><td>Do majeur avec un ré</td><td>Do mi sol ré</td></tr><tr><td>C6</td><td>Do majeur avec la sixte</td><td>Do mi sol la</td></tr><tr><td>C9</td><td>C7 avec un ré</td><td>Do mi sol si♭ ré</td></tr><tr><td>F/G</td><td>Fa majeur sur basse sol</td><td>Sol + fa la do</td></tr></table>`,
S('D4+G4+A4:2 D4+F#4+A4:2','Dsus4 puis D : la quarte se résout sur la tierce.',{bpm:60}),
`<p>Façon simple d'accompagner : la main gauche joue la fondamentale, la main droite l'accord.</p>`,
S('C4+E4+G4:4 C4+E4+G4:4 C4+E4+G4:2 | C4+E4+A4:4 C4+E4+A4:4 C4+E4+A4:2 // C3:1 | A2:1','C puis Am.',{t:'4/4'})],
r:'Lettre = fondamentale. Rien = majeur, m = mineur, 7 = septième de dominante.',
q:[['Que veut dire le m dans Em ?',['Mineur','Majeur','Médium'],'Mi mineur : mi sol si.'],['Que contient un accord sus4 ?',['Une quarte à la place de la tierce','Quatre notes','Une quarte en plus de la tierce'],'L’accord n’est donc ni majeur ni mineur.'],['Quelle différence entre C7 et Cmaj7 ?',['Si♭ dans C7, si dans Cmaj7','Aucune','Mi♭ dans C7, mi dans Cmaj7'],'Septième mineure contre septième majeure.']]}]],
['L’harmonie','Enchaîner les accords pour créer tension et repos.',[
{id:'cadences',t:'Les cadences',x:'cadence',b:[
`<p>Une <strong>cadence</strong> est la ponctuation d'une phrase musicale.</p><h3>Parfaite : V → I</h3><p>Le point final.</p>`,
S('B3+D4+G4:2 C4+E4+G4:2 // G2:2 C3:2','Sol, do.',{bpm:56}),`<h3>Plagale : IV → I</h3><p>Une conclusion douce, le « amen » des hymnes.</p>`,S('C4+F4+A4:2 C4+E4+G4:2 // F2:2 C3:2','Fa, do.',{bpm:56}),
`<h3>Demi-cadence : … → V</h3><p>Une virgule : la phrase reste ouverte.</p>`,S('C4+E4+G4:2 B3+D4+G4:2 // C3:2 G2:2','Do, sol.',{bpm:56}),`<h3>Rompue : V → vi</h3><p>On attend do, on arrive ailleurs.</p>`,S('B3+D4+G4:2 C4+E4+A4:2 // G2:2 A2:2','Sol, la mineur.',{bpm:56})],
r:'V–I conclut, IV–I adoucit, V suspend, V–vi surprend.',
q:[['Quelle cadence conclut le plus nettement ?',['Parfaite','Demi-cadence','Rompue'],'V → I.'],['En do majeur, fa puis do forme une cadence…',['Plagale','Parfaite','Rompue'],'IV → I.'],['Une demi-cadence se termine sur…',['V','I','vi'],'La phrase reste en suspens.']]},
{id:'progressions',t:'Les progressions courantes',x:'cadence',b:[
`<p>Trois familles suffisent pour comprendre la plupart des grilles : <strong>tonique</strong> (I, vi, iii), <strong>sous-dominante</strong> (IV, ii) et <strong>dominante</strong> (V, vii°). Le trajet habituel est repos → départ → tension → repos.</p>`,
S('C4+E4+G4:2 B3+D4+G4:2 | C4+E4+A4:2 C4+F4+A4:2 // C3:2 G2:2 | A2:2 F2:2','I – V – vi – IV : très fréquente dans la pop.',{bpm:80}),
S('C4+E4+G4:2 C4+E4+A4:2 | C4+F4+A4:2 B3+D4+G4:2 // C3:2 A2:2 | F2:2 G2:2','I – vi – IV – V : les ballades des années 50.',{bpm:80}),
S('C4+F4+A4:2 B3+F4+G4:2 | B3+E4+G4:1 // D3:2 G2:2 | C3:1','ii – V – I : la base du jazz, ici Dm7, G7, Cmaj7.',{bpm:70}),
`<h3>Le blues en douze mesures</h3><p>En do : quatre mesures de C7, deux de F7, deux de C7, une de G7, une de F7, une de C7, une de G7.</p><p>Travaille chaque progression en do, puis transpose-la en sol et en fa : les chiffres romains ne changent pas.</p>`],
r:'Pense en degrés : une progression apprise se joue dans douze tonalités.',
q:[['I – V – vi – IV en sol majeur donne…',['Sol, ré, mi mineur, do','Sol, do, ré, mi mineur','Sol, ré, la mineur, do'],'I sol, V ré, vi mi m, IV do.'],['Quel accord appartient à la famille sous-dominante ?',['ii','iii','vii°'],'ii et IV partagent deux notes.'],['Quelle progression est la base du jazz ?',['ii – V – I','I – IV – I','V – IV – I'],'Dm7 G7 Cmaj7 en do.']]},
{id:'voix',t:'Conduire les voix',b:[
`<p>Imagine que chaque note d'un accord est chantée par une personne. La <strong>conduite des voix</strong> cherche des lignes faciles à chanter.</p><ul><li>Garde les notes communes sur place.</li><li>Déplace les autres par mouvement conjoint, vers la note la plus proche.</li><li>Résous la sensible vers la tonique et la septième vers le bas.</li><li>Privilégie un mouvement contraire entre la basse et les voix hautes.</li></ul>`,
S('C4+E4+G4:2 F4+A4+C5:2 | G4+B4+D5:2 C5+E5+G5:2','Sans conduite : tout saute.',{bpm:72}),S('C4+E4+G4:2 C4+F4+A4:2 | B3+F4+G4:2 C4+E4+G4:2','Avec conduite : la main glisse.',{bpm:72}),
`<p>En style classique, on évite les <strong>quintes et octaves parallèles</strong> : deux voix qui gardent cet écart en bougeant perdent leur indépendance. La pop et le rock, eux, les emploient librement.</p><p>Dans le grave, espace les notes : un accord serré sous le do de la clé de fa sonne confus.</p>`],
r:'Notes communes sur place, les autres au plus près.',
q:[['Que faire d’une note commune à deux accords ?',['La garder à la même place','La monter d’une octave','La supprimer'],'C’est la base d’un enchaînement fluide.'],['Où va la septième d’un accord de dominante ?',['Elle descend d’un degré','Elle monte d’une octave','Elle reste toujours en place'],'Fa → mi dans G7 → C.'],['Dans le grave, il vaut mieux…',['Espacer les notes','Serrer les notes','Doubler la tierce'],'Les intervalles serrés y sont brouillés.']]},
{id:'modulation',t:'Emprunts et modulations',b:[
`<p>Une <strong>dominante secondaire</strong> traite un accord comme une tonique passagère en le précédant de sa propre dominante. En do majeur, D7 mène à sol : on l'écrit V/V.</p>`,
S('C4+E4+G4:2 C4+D4+F#4+A4:2 | B3+D4+G4:2 C4+E4+G4:2 // C3:2 D3:2 | G2:2 C3:2','Do, D7, sol, do. Le fa♯ signale l’emprunt.',{bpm:66}),
`<p>L'<strong>emprunt</strong> au mode mineur colore une progression majeure. Le plus connu : IV puis iv.</p>`,
S('C4+E4+G4:2 C4+F4+A4:2 | C4+F4+Ab4:2 C4+E4+G4:2 // C3:2 F2:2 | F2:2 C3:2','Do, fa majeur, fa mineur, do.',{bpm:66}),
`<h3>Moduler</h3><p>Moduler, c'est s'installer dans une nouvelle tonalité et la confirmer par une cadence. Les tonalités voisines sur le cycle des quintes sont les plus faciles à atteindre, car elles ne diffèrent que d'une altération.</p><p>L'<strong>accord pivot</strong> appartient aux deux tonalités : la mineur est vi en do et ii en sol.</p>`,
S('C4+E4+G4:2 C4+E4+A4:2 | C4+D4+F#4+A4:2 B3+D4+G4:2 // C3:2 A2:2 | D3:2 G2:2','De do à sol : do, la m (pivot), D7, sol.',{bpm:66})],
r:'Une altération étrangère à l’armure est souvent la sensible d’une nouvelle tonique.',
q:[['Quelle est la dominante de la dominante en do majeur ?',['Ré majeur ou D7','Sol majeur','Fa majeur'],'Ré est la dominante de sol.'],['Qu’est-ce qu’un accord pivot ?',['Un accord commun aux deux tonalités','Le dernier accord du morceau','Un accord sans tierce'],'Il facilite la transition.'],['Quelle tonalité est la plus proche de do majeur ?',['Sol majeur','Mi majeur','Fa♯ majeur'],'Un seul dièse de différence.']]}]],
['Jouer un morceau','Relier la théorie au répertoire et bien démarrer au piano.',[
{id:'accompagner',t:'Formules d’accompagnement',b:[
`<p>Un accord peut s'accompagner de nombreuses façons. Commence par la main gauche seule.</p>`,
S('C3+E3+G3:1 | C3:4 E3:4 G3:4 E3:4','Accord plaqué, puis arpégé.',{c:'fa',t:'4/4'}),
S('C3:8_ G3:8_ E3:8_ G3:8 C3:8_ G3:8_ E3:8_ G3:8','Basse d’Alberti : grave, aigu, milieu, aigu. Typique de Mozart.',{c:'fa',t:'4/4',bpm:80}),
S('C3:4 E3+G3:4 E3+G3:4 | G2:4 F3+G3:4 F3+G3:4','Valse : basse, accord, accord.',{c:'fa',t:'3/4',bpm:120}),
S('C3:8_ G3:8_ C4:8_ G3:8 A2:8_ E3:8_ A3:8_ E3:8','Quinte et octave ouvertes : pop et ballades.',{c:'fa',t:'4/4',bpm:80}),
`<p>L'accompagnement doit rester <strong>plus doux que la mélodie</strong>. C'est l'un des premiers défis au piano.</p>`],
r:'Plaqué, arpégé, Alberti, valse : quatre formules qui couvrent beaucoup de morceaux.',
q:[['Dans quel ordre joue-t-on la basse d’Alberti ?',['Grave, aigu, milieu, aigu','Grave, milieu, aigu, milieu','Aigu, milieu, grave, milieu'],'Do sol mi sol.'],['Quelle main doit ressortir le plus souvent ?',['Celle qui joue la mélodie','Toujours la gauche','Les deux également'],'La mélodie passe avant l’accompagnement.'],['Un accord arpégé se joue…',['Note après note','D’un seul coup','À deux mains obligatoirement'],'Plaqué signifie d’un coup.']]},
{id:'pedale',t:'Articulations, pédales et ornements',b:[
`<h3>Articulations</h3><ul><li><strong>Legato</strong> (liaison courbe) : relâche une touche au moment où la suivante s'enfonce.</li><li><strong>Staccato</strong> (point au-dessus ou au-dessous) : note courte et rebondie.</li><li><strong>Tenuto</strong> (trait) : note tenue et légèrement appuyée.</li><li><strong>Accent</strong> (&gt;) : attaque plus marquée.</li></ul><h3>Pédales</h3><p>La pédale de droite, <strong>forte</strong>, lève les étouffoirs : les notes continuent de sonner. Elle est notée <em>Ped.</em> et relâchée au signe *. On la change juste <strong>après</strong> avoir joué le nouvel accord, sinon les harmonies se mélangent.</p><p>La pédale de gauche, <strong>una corda</strong>, adoucit et change le timbre. Celle du milieu varie : <em>tonale</em> sur beaucoup de pianos à queue, sourdine sur beaucoup de pianos droits.</p><h3>Ornements</h3><ul><li><strong>Trille (tr)</strong> : alternance rapide avec la note supérieure.</li><li><strong>Mordant</strong> : aller-retour rapide avec une note voisine.</li><li><strong>Gruppetto</strong> : la note est entourée par ses deux voisines.</li><li><strong>Appoggiature</strong> : petite note qui s'appuie sur la suivante.</li></ul>`,
S('D5:16_ C5:16_ D5:16_ C5:16 D5:16_ C5:16_ D5:16_ C5:16 C5:2','Un trille écrit en toutes notes.',{t:'4/4',bpm:80})],
r:'Change la pédale juste après l’accord, en écoutant la clarté.',
q:[['Quand change-t-on la pédale forte ?',['Juste après avoir joué le nouvel accord','Bien avant l’accord','À la fin du morceau'],'C’est la pédale syncopée.'],['Un point au-dessus d’une note signifie…',['Staccato','Note pointée','Accent'],'Le point qui allonge la note est placé à sa droite.'],['Quelle pédale prolonge le son ?',['Celle de droite','Celle de gauche','Aucune'],'Elle lève les étouffoirs.']]},
{id:'dechiffrer',t:'Déchiffrer et analyser',x:'lecture',b:[
`<p>Avant de poser les mains, prends une minute pour observer :</p><ol><li>Les clés, l'armure et la tonalité probable.</li><li>Le chiffrage, le tempo et le rythme le plus difficile.</li><li>Les notes extrêmes, pour placer les mains.</li><li>Les répétitions : une section identique ne s'apprend qu'une fois.</li><li>Les accords cachés dans les arpèges et les cadences.</li></ol><p>Joue ensuite lentement, sans t'arrêter pour corriger, en regardant une mesure à l'avance.</p><h3>Les reprises</h3><p>Deux points devant une double barre : on rejoue la section. <strong>1.</strong> et <strong>2.</strong> indiquent des fins différentes. <strong>D.C. al Fine</strong> : reprendre au début jusqu'à <em>Fine</em>. <strong>D.S.</strong> : reprendre au signe.</p><h3>Les formes</h3><p><strong>AB</strong> binaire, <strong>ABA</strong> ternaire, <strong>ABACA</strong> rondo, <strong>thème et variations</strong>, <strong>couplet-refrain</strong>. La <strong>forme sonate</strong> expose deux thèmes, les développe, puis les réexpose.</p>`,
S('E4:4 E4:4 F4:4 G4:4 | G4:4 F4:4 E4:4 D4:4 | C4:4 C4:4 D4:4 E4:4 | E4:4. D4:8 D4:2 // C3+G3:1 | G2+G3:1 | C3+G3:1 | G2+G3:1','Beethoven, « Ode à la joie ». Do majeur, 4/4, mélodie conjointe, demi-cadence à la fin.',{t:'4/4',bpm:100})],
r:'Observer, jouer lentement, ne pas s’arrêter, regarder en avance.',
q:[['Que regarder en premier ?',['La clé, l’armure et la mesure','La dernière page','Les ornements'],'Ce sont les règles du morceau.'],['Que signifie D.C. al Fine ?',['Reprendre au début jusqu’à Fine','Jouer plus doucement jusqu’à la fin','Répéter la dernière mesure'],'Da capo : depuis la tête.'],['Quelle est la forme ABA ?',['Ternaire','Binaire','Rondo'],'Le retour de A encadre B.']]},
{id:'semaine',t:'Tes premières semaines au piano',b:[
`<p>Mieux vaut <strong>20 minutes par jour</strong> que deux heures le dimanche. Une séance type :</p><table><tr><th>Durée</th><th>Travail</th></tr><tr><td>3 min</td><td>Installation et cinq notes conjointes, mains séparées</td></tr><tr><td>5 min</td><td>Une gamme et ses accords I, IV, V</td></tr><tr><td>4 min</td><td>Lecture de notes ou rythme dans les exercices</td></tr><tr><td>8 min</td><td>Le morceau en cours, par passages de deux à quatre mesures</td></tr></table><h3>Semaine 1</h3><p>Position de do, cinq doigts, mains séparées. Repère tous les do et tous les fa.</p><h3>Semaine 2</h3><p>« Ode à la joie » main droite, puis des rondes à la main gauche.</p><h3>Semaine 3</h3><p>Gamme de do sur une octave avec passage du pouce. Accords do, fa, sol.</p><h3>Semaine 4</h3><p>Un premier morceau mains ensemble, lentement. Ajoute sol majeur.</p><h3>Bien travailler un passage</h3><ul><li>Mains séparées, puis ensemble à un tempo où tu ne fais aucune faute.</li><li>Après trois essais propres, augmente le métronome de 4 à 6 bpm.</li><li>Isole l'enchaînement difficile, pas la page entière.</li></ul><p>Un professeur, même pour quelques cours, corrigera ta posture : une application ne peut pas la voir.</p>`],
r:'Court, quotidien, lent et précis.',
q:[['Quelle organisation est la plus efficace ?',['20 minutes chaque jour','2 heures une fois par semaine','Une heure quand l’envie vient'],'La régularité ancre les gestes.'],['Quand accélérer le métronome ?',['Après plusieurs essais sans faute','Dès le premier essai','Jamais'],'Augmente par petites étapes.'],['Que faire d’une mesure difficile ?',['L’isoler et la travailler lentement','Recommencer le morceau du début','La passer'],'On répète la difficulté, pas ce qui est acquis.']]}]]];
const ALL=U.flatMap(u=>u[2]);

// ───────── Exercices ─────────
const kName=(k,m)=>fr((m?RELM:KEYS)[k+6])+(m?' mineur':' majeur');
const range=(a,b)=>{const r=[];for(let i=a;i<=b;i++)r.push(L[i%7]+Math.floor(i/7));return r};
const ROOTS=['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const notesOf=a=>a.map(str).join('+');
const EX={
lecture:{t:'Lire les notes',d:'Joue la note affichée, ou choisis son nom.',lv:['Clé de sol','Clé de fa','Les deux clés','Lignes supplémentaires'],
 pool:l=>[...(l!=1?range(l==3?26:28,l==3?42:38).map(n=>['sol',n]):[]),...(l&&l!=3?range(18,28).map(n=>['fa',n]):[]),...(l==3?range(14,30).map(n=>['fa',n]):[])],
 make:([c,n])=>({ask:'Quelle est cette note ?',fig:staff(n+':1',{c}),ch:FR,ok:fr(n),one:midi(n),why:`C’est un ${fr(n).toLowerCase()}.`,after:n+':2'})},
touches:{t:'Trouver les touches',d:'Une note est demandée : joue-la à n’importe quelle octave.',lv:['Touches blanches','Toutes les touches','Lettres anglaises'],
 pool:l=>l==1?['C#','Db','D#','Eb','F#','Gb','G#','Ab','A#','Bb','C','F','B','E']:l==2?[...'CDEFGAB'].map(x=>x+'!'):[...'CDEFGAB'],
 make:k=>{const n=k.replace('!','');return{ask:k!=n?`Joue ${n}`:`Joue ${fr(n).toLowerCase()}`,set:[pc(midi(n+4))],why:`${k!=n?n+' = ':''}${fr(n)} est maintenant allumé.`,after:n+'4:2'}}},
interv:{t:'Nommer les intervalles',d:'Lis deux notes et trouve la distance qui les sépare.',lv:['Nom seul','Avec la qualité'],
 pool:l=>INT.map((_,i)=>[l,i]).filter(([l,i])=>l||![5,6].includes(i)),
 make:([l,i])=>{const I=INT[i],N=l?I[2]:I[2].split(' ')[0];let a,b;do{a=parse(rnd([...'CDEFGAB'])+4);b=up(a,I[0],I[1])}while(Math.abs(b.a)>1);const all=l?INT.map(x=>x[2]):['seconde','tierce','quarte','quinte','sixte','septième','octave'];return{ask:'Quel est cet intervalle ?',fig:staff(`${str(a)}:2 ${str(b)}:2`),ch:l?shuf([N,...shuf(all.filter(x=>x!=N)).slice(0,3)]):all,ok:N,why:`${fr(a)} – ${fr(b)} : ${I[2]}, ${I[1]} demi-ton${I[1]>1?'s':''}.`,after:`${str(a)}:4 ${str(b)}:4 ${str(a)}+${str(b)}:2`}}},
armure:{t:'Reconnaître les armures',d:'Trouve la tonalité d’après les altérations à la clé.',lv:['Majeures, jusqu’à 4','Toutes les majeures','Mineures'],
 pool:l=>{const m=l?6:4,r=[];for(let k=-m;k<=m;k++)r.push([k,l==2]);return r},
 make:([k,m])=>{const ok=kName(k,m),near=[k-1,k+1,-k,k-2,k+2,k+3,k-3].filter(x=>Math.abs(x)<7&&x!=k);return{ask:`Quelle tonalité ${m?'mineure':'majeure'} ?`,fig:staff('r:1',{k}),ch:shuf([ok,...[...new Set(near)].slice(0,3).map(x=>kName(x,m))]),ok,why:k?`${Math.abs(k)} ${k>0?'dièse':'bémol'}${Math.abs(k)>1?'s':''} à la clé : ${ok}.`:`Aucune altération : ${ok}.`}}},
accord:{t:'Construire les accords',d:'Joue toutes les notes de l’accord demandé, dans l’ordre que tu veux.',lv:['Majeurs et mineurs','Les quatre triades','Septièmes'],
 pool:l=>ROOTS.flatMap(r=>[['M','m'],['M','m','d','a'],['7','M7','m7','h7']][l].map(t=>[r,t])).filter(([r,t])=>chord(r,t).every(n=>Math.abs(n.a)<2)),
 make:([r,t])=>{const c=chord(r+4,t);return{ask:`Joue ${fr(r).toLowerCase()} ${CH[t][0]} (${r.replace('b','♭').replace('#','♯')}${CH[t][1]})`,set:c.map(n=>pc(midi(n))),why:c.map(fr).join(' – '),after:notesOf(c)+':2'}}},
gamme:{t:'Jouer les gammes',d:'Joue la gamme en montant, de tonique à tonique.',lv:['Majeures faciles','Toutes les majeures','Mineures harmoniques'],len:5,
 pool:l=>l==0?['C','G','D','F','Bb'].map(r=>[r,'maj']):l==1?ROOTS.map(r=>[r,'maj']):['A','E','D','B','G','C','F#','F'].map(r=>[r,'harm']),
 make:([r,t])=>{const s=scale(r+(midi(r+4)>65?3:4),t);s.push(up(s[0],7,12));return{ask:`Joue la gamme de ${fr(r).toLowerCase()} ${t=='maj'?'majeur':'mineur harmonique'}`,seq:s.map(n=>pc(midi(n))),names:s.map(fr),why:s.map(fr).join(' '),after:s.map(n=>str(n)+':8').join(' ')}}},
oreille:{t:'Entendre les intervalles',d:'Écoute deux notes et reconnais leur distance.',lv:['Tierces, quinte, octave','Jusqu’à la quinte','Tous'],
 pool:l=>[[2,3,7,12],[0,1,2,3,4,7],[...INT.keys()].filter(i=>i!=6)][l].map(i=>[l,i]),
 make:([l,i])=>{const I=INT[i],a=48+Math.floor(Math.random()*13),lab=i==5?'triton':I[2],set=[[2,3,7,12],[0,1,2,3,4,7],[...INT.keys()].filter(i=>i!=6)][l].map(j=>j==5?'triton':INT[j][2]),n=`${spell(a)}:4 ${spell(a+I[1])}:4 ${spell(a)}+${spell(a+I[1])}:2`;return{ask:'Quel intervalle entends-tu ?',hear:n,ch:set.length<7?set:shuf([lab,...shuf(set.filter(x=>x!=lab)).slice(0,5)]),ok:lab,why:`${lab}, ${I[1]} demi-ton${I[1]>1?'s':''}.`,after:n}}},
couleur:{t:'Entendre les accords',d:'Majeur, mineur ou autre : reconnais la couleur.',lv:['Majeur ou mineur','Quatre triades','Septièmes'],
 pool:l=>[['M','m'],['M','m','d','a'],['7','M7','m7','d7']][l].map(t=>[l,t]),
 make:([l,t])=>{const c=chord(rnd(['C4','D4','Eb4','F4','G3','A3','Bb3']),t),n=notesOf(c)+':2 '+c.map(x=>str(x)+':8').join(' ');return{ask:'Quel accord entends-tu ?',hear:n,ch:[['M','m'],['M','m','d','a'],['7','M7','m7','d7']][l].map(x=>CH[x][0]),ok:CH[t][0],why:`${fr(c[0])} ${CH[t][0]} : ${c.map(fr).join(' ')}.`,after:n}}},
cadence:{t:'Entendre les cadences',d:'Écoute l’accord de do, puis reconnais la fin de phrase.',lv:['Parfaite ou plagale','Les quatre cadences'],
 pool:l=>['parfaite','plagale','demi-cadence','rompue'].slice(0,l?4:2).map(k=>[l,k]),
 make:([l,k])=>{const H={parfaite:['F','G','C'],plagale:['G','F','C'],'demi-cadence':['F','C','G'],rompue:['F','G','A']}[k],V={C:['C4+E4+G4','C3'],F:['C4+F4+A4','F2'],G:['B3+D4+G4','G2'],A:['C4+E4+A4','A2']},s=['C',...H],n=[0,1].map(i=>s.map(x=>V[x][i]+':2').join(' ')).join(' // ');return{ask:'Quelle cadence termine la phrase ?',hear:n,ch:['parfaite','plagale','demi-cadence','rompue'].slice(0,l?4:2),ok:k,why:{parfaite:'V → I : parfaite.',plagale:'IV → I : plagale.','demi-cadence':'Arrivée sur V : demi-cadence.',rompue:'V → vi : rompue.'}[k],after:n}}},
rythme:{t:'Frapper le rythme',d:'Suis la mesure de préparation, puis frappe le rythme écrit.',lv:['Noires et blanches','Croches et silences','Pointés et syncopes','Doubles et triolets'],rh:true}};
const RH=[['4 4 4 4','2 4 4','4 4 2','2 2','4 2 4'],['8_ 8 4 8_ 8 4','4 8_ 8 4 4','r4 4 8_ 8 4','4 r4 8_ 8 4','2 8_ 8 8_ 8'],['4. 8 4 4','2. 4','8 4 8 2','4. 8 4. 8','r8 8 4 r8 8 4'],['16_ 16_ 16_ 16 4 8_ 8 4','8_ 16_ 16 4 8_ 16_ 16 4','8t_ 8t_ 8t 4 8t_ 8t_ 8t 4','16_ 16_ 8 4 16_ 16_ 8 4','4 8t_ 8t_ 8t 8_ 8 4']];
const rhStr=p=>p.split(' ').map(x=>x[0]=='r'?'r:'+x.slice(1):'B4:'+x).join(' ');

// ───────── Vues ─────────
const app=$('#app');let run=null,rh=null;
const figure=(f,i)=>`<figure><div class="scroll">${staff(f.n,{...f,c:f.c=='grand'?'sol':f.c})}</div><figcaption><button class="btn" data-fig="${i}">Écouter</button><span>${f.cap}</span></figcaption></figure>`;
function home(){const next=ALL.find(l=>!isDone(l.id)),n=ALL.filter(l=>isDone(l.id)).length;live=[48,60,64,67];
 app.innerHTML=`<section class="hero"><div class="wrap"><div><h1>La théorie musicale, les mains sur le clavier</h1><p>${n?`${n} leçon${n>1?'s':''} acquise${n>1?'s':''} sur ${ALL.length}.`:`${ALL.length} leçons, de la première touche aux modulations. Avance dans l’ordre ou choisis un thème.`}</p><a class="btn" href="#${next?next.id:'exercices'}">${next?(n?'Continuer : ':'Commencer : ')+next.t:'Tout est acquis : s’exercer'}</a></div><div class="paper"><div id="live"></div><p><span id="liven"></span></p></div></div></section>
 <div class="wrap">${U.map(u=>`<section class="unit"><div><h2>${u[0]}</h2><p>${u[1]}</p></div><ul>${u[2].map(l=>`<li><a href="#${l.id}"><span class="dot ${isDone(l.id)?'f':''}" role="img" aria-label="${isDone(l.id)?'Acquise':'À faire'}"></span>${l.t}</a></li>`).join('')}</ul></section>`).join('')}</div>`;drawLive()}
function lesson(l){const i=ALL.indexOf(l),nx=ALL[i+1],u=U.find(u=>u[2].includes(l)),figs=l.b.filter(x=>x.n),solved=new Set();
 app.innerHTML=`<article class="wrap lesson"><a href="#parcours">Parcours</a> · ${u[0]}<h1>${l.t}</h1>${l.b.map(x=>x.n?figure(x,figs.indexOf(x)):x).join('')}<div class="keep"><h3 style="margin:0 0 6px">À retenir</h3><p>${l.r}</p></div>
 <h2>Vérifie que c'est compris</h2>${l.q.map((q,j)=>`<div class="q" data-q="${j}"><p>${q[0]}</p><div class="opts">${shuf(q[1].map((c,k)=>`<button class="btn" data-k="${k}">${c}</button>`)).join('')}</div><p class="msg" aria-live="polite"></p></div>`).join('')}
 <div class="row" style="margin-top:20px"><button class="btn" id="done"></button>${l.x?`<a class="btn" href="#ex-${l.x}">S’exercer : ${EX[l.x].t.toLowerCase()}</a>`:''}${nx?`<a class="btn main" href="#${nx.id}">Suite : ${nx.t}</a>`:`<a class="btn main" href="#exercices">Aller aux exercices</a>`}</div></article>`;
 const d=$('#done'),lab=()=>d.textContent=isDone(l.id)?'Leçon acquise (annuler)':'Marquer comme acquise';lab();d.onclick=()=>{setDone(l.id,!isDone(l.id));lab()};
 $$('[data-fig]').forEach(b=>b.onclick=()=>{const f=figs[b.dataset.fig];center(midi(read(f.n.split('//')[0]).ev.find(e=>e.n.length).n[0])+4);play(f.n,f.bpm||84)});
 $$('.q').forEach(q=>q.onclick=e=>{const b=e.target.closest('[data-k]');if(!b||solved.has(q))return;const ok=b.dataset.k=='0';b.classList.add(ok?'ok':'ko');q.querySelector('.msg').textContent=ok?'Exact. '+l.q[q.dataset.q][2]:'Pas tout à fait. Essaie une autre réponse.';if(ok){solved.add(q);if(solved.size==l.q.length&&!isDone(l.id)){setDone(l.id,true);lab()}}})}
function exList(){app.innerHTML=`<div class="wrap"><h1>Exercices</h1><p style="margin-top:12px">Chaque série compte dix questions, cinq pour les gammes. Ce que tu rates revient plus souvent.</p><div class="exs">${Object.entries(EX).map(([k,x])=>{const s=P.ex[k];return`<a href="#ex-${k}"><h3>${x.t}</h3><p>${x.d}</p><b>${s?`${Math.round(100*s.ok/s.n)} % de réussite sur ${s.n} réponse${s.n>1?'s':''}`:'Pas encore essayé'}</b></a>`}).join('')}</div></div>`}
let lvl={};try{lvl=JSON.parse(localStorage.getItem('solfege-lvl')||'{}')}catch{}
function exo(k){const x=EX[k];lvl[k]??=0;app.innerHTML=`<div class="wrap play"><a href="#exercices">Exercices</a><div class="row" style="justify-content:space-between;margin-top:10px"><h2>${x.t}</h2><select id="lv" aria-label="Niveau">${x.lv.map((l,i)=>`<option value="${i}" ${i==lvl[k]?'selected':''}>${l}</option>`).join('')}</select></div><div id="zone"></div></div>`;
 $('#lv').onchange=e=>{lvl[k]=+e.target.value;try{localStorage.setItem('solfege-lvl',JSON.stringify(lvl))}catch{}stop();x.rh?rythme(k):start(k)};x.rh?rythme(k):start(k)}
function score(k,ok,item){const s=P.ex[k]??={ok:0,n:0};s.n++;if(ok)s.ok++;if(item){const w=(P.weak[k]??={});w[item]=Math.max(0,Math.min(6,(w[item]||0)+(ok?-1:2)))}save()}
function start(k){run={k,i:0,ok:0,len:EX[k].len||10,pool:EX[k].pool(lvl[k]),last:''};ask()}
function pick(r){const w=P.weak[r.k]||{},c=r.pool.filter(p=>JSON.stringify(p)!=r.last),ws=c.map(p=>1+(w[JSON.stringify(p)]||0));let z=Math.random()*ws.reduce((a,b)=>a+b,0);const j=ws.findIndex(v=>(z-=v)<0);return c[j<0?0:j]}
function ask(){const r=run;if(r.i>=r.len){onNote=null;$('#zone').innerHTML=`<p class="ask">${r.ok} sur ${r.len}</p><p>${r.ok==r.len?'Sans faute : passe au niveau suivant.':r.ok>=r.len*.8?'Solide. Encore une série pour ancrer.':'Les questions ratées reviendront plus souvent dans la prochaine série.'}</p><div class="row"><button class="btn main" id="again">Nouvelle série</button><a class="btn" href="#exercices">Autres exercices</a></div>`;$('#again').onclick=()=>start(r.k);return}
 const it=pick(r),q=EX[r.k].make(it);r.last=JSON.stringify(it);let over=false,got=[],wrong=false;light([]);
 $('#zone').innerHTML=`<div class="bar" role="progressbar" aria-label="Avancement" aria-valuemin="0" aria-valuemax="${r.len}" aria-valuenow="${r.i}"><i style="width:${r.i/r.len*100}%"></i></div><p class="ask">${q.ask}</p>${q.fig?`<figure><div class="scroll">${q.fig}</div></figure>`:''}${q.hear?`<p><button class="btn main" id="hear">Écouter</button></p>`:''}${q.ch?`<div class="opts">${q.ch.map(c=>`<button class="btn" data-c="${c}">${c}</button>`).join('')}</div>`:''}<p class="msg" id="m" aria-live="polite">${q.seq?'Commence par '+q.names[0].toLowerCase()+'.':''}</p><div class="row" id="nx" style="margin-top:12px">${q.ch?'':'<button class="btn" id="sol">Voir la réponse</button>'}</div>`;
 const end=ok=>{if(over)return;over=true;r.i++;if(ok)r.ok++;score(r.k,ok,r.last);$('#m').textContent=(ok?'Exact. ':'Réponse : ')+q.why;$$('[data-c]').forEach(b=>{if(b.dataset.c==q.ok)b.classList.add('ok')});
  if(!ok&&q.after){play(q.after);if(!q.hear){const ms=read(q.after.split('//')[0]).ev.flatMap(e=>e.n.map(midi));later(()=>light(ms,[],true),2600)}}
  $('#nx').innerHTML='<button class="btn main" id="go">Suivant</button>';const go=()=>{if(run!=r||!$('#go'))return;stop();ask()};$('#go').onclick=go;if(ok)later(go,q.fig||q.hear?1300:1000);else $('#go').focus({preventScroll:true})};
 $$('[data-c]').forEach(b=>b.onclick=()=>{if(over)return;if(b.dataset.c!=q.ok)b.classList.add('ko');end(b.dataset.c==q.ok)});
 if($('#sol'))$('#sol').onclick=()=>end(false);if(q.hear){$('#hear').onclick=()=>play(q.hear,84,over);if(r.i)play(q.hear,84,false)}
 const flash=(m,c)=>{mark(m,c,1);setTimeout(()=>mark(m,c,0),450)};
 onNote=m=>{if(over)return;if(q.one!==undefined){if(m==q.one){flash(m,'good');end(true)}else if(pc(m)==pc(q.one)){$('#m').textContent='Bonne note, mais à une autre octave. Compare avec le do central.'}else{flash(m,'bad');end(false)}}
  else if(q.set){if(q.set.includes(pc(m))){if(!got.includes(pc(m)))got.push(pc(m));if(q.set.length==1)flash(m,'good');else mark(m,'good',1);if(got.length==q.set.length)end(!wrong);else $('#m').textContent=`${got.length} note${got.length>1?'s':''} sur ${q.set.length}.`}else{flash(m,'bad');if(q.set.length==1||wrong)end(false);else{wrong=true;$('#m').textContent=`${fr(spell(m))} n’est pas dans l’accord. Il te reste un essai.`}}}
  else if(q.seq){if(pc(m)==q.seq[got.length]){got.push(m);flash(m,'good');$('#m').textContent=q.names.slice(0,got.length).join(' ');if(got.length==q.seq.length)end(!wrong)}else{flash(m,'bad');if(wrong)end(false);else{wrong=true;$('#m').textContent=`${fr(spell(m))} n’est pas la suivante. Vérifie l’écart, il te reste un essai.`}}}}}
function rythme(k){run=null;rh=null;const p=[rnd(RH[lvl[k]]),rnd(RH[lvl[k]])].map(rhStr).join(' | ');
 $('#zone').innerHTML=`<figure><div class="scroll two">${p.split(' | ').map((m,i)=>staff(m,{t:i?'':'4/4'})).join('')}</div></figure><div class="row"><button class="btn main" id="rs">Démarrer</button><button class="btn" id="rl">Écouter le modèle</button><button class="btn" id="rn">Autre rythme</button><label for="rb">Tempo <select id="rb">${[50,60,72,84,100].map(b=>`<option ${b==(lvl.bpm||60)?'selected':''}>${b}</option>`)}</select></label></div><p class="msg" id="m" aria-live="polite">Quatre clics, puis à toi. Frappe la zone ci-dessous ou la barre d’espace.</p><button class="btn" id="tap">Frapper ici</button>`;
 const bpm=()=>+$('#rb').value;$('#rb').onchange=()=>{lvl.bpm=bpm();try{localStorage.setItem('solfege-lvl',JSON.stringify(lvl))}catch{}};
 $('#rl').onclick=()=>{rh=null;play(p,bpm(),false)};$('#rn').onclick=()=>{stop();rythme(k)};$('#tap').onpointerdown=e=>{e.preventDefault();tap()};
 $('#rs').onclick=()=>{stop();$('#rs').blur();audio();const b=60/bpm(),t0=ac.currentTime+.15,lat=ac.outputLatency||ac.baseLatency||0;for(let i=0;i<12;i++)click(t0+i*b,i%4==0);
  const v=read(p);const me=rh={t:t0+4*b+lat,exp:v.ev.filter(e=>!e.rest).map(e=>e.t*b),hit:[],b};for(let i=0;i<4;i++)later(()=>{if($('#m'))$('#m').textContent=`${i+1}…`},(150+i*b*1000));later(()=>{if($('#m'))$('#m').textContent='À toi !'},150+3.8*b*1000);
  later(()=>{if(rh!=me||!$('#m'))return;rh=null;const tol=Math.min(.15,b*.22),left=[...me.hit];let ok=0,sum=0;me.exp.forEach(x=>{const j=left.findIndex(h=>Math.abs(h-x)<=tol);if(j>=0){sum+=left[j]-x;left.splice(j,1);ok++}});const good=ok==me.exp.length&&!left.length,av=ok?Math.round(sum/ok*1000):0;score(k,good);$('#m').textContent=!me.hit.length?'Aucune frappe reçue. Relance quand tu es prêt·e.':`${ok} frappe${ok>1?'s':''} juste${ok>1?'s':''} sur ${me.exp.length}${left.length?`, ${left.length} en trop ou décalée${left.length>1?'s':''}`:''}. ${good?'Rythme réussi.':''} ${Math.abs(av)>35?(av>0?`Tu es en retard d’environ ${av} ms.`:`Tu es en avance d’environ ${-av} ms.`):''}`},150+12*b*1000+300)}}
function tap(){if(!rh)return;rh.hit.push(ac.currentTime-rh.t);const b=$('#tap');b.classList.add('ok');setTimeout(()=>b.classList.remove('ok'),90)}

// ───────── Outils ─────────
let T={r:'C',k:'s:maj',bpm:72,sig:4};try{T={...T,...JSON.parse(localStorage.getItem('solfege-tools')||'{}')}}catch{}
let met=null;
function tools(){app.innerHTML=`<div class="wrap tools"><section class="wide"><h1 style="margin-bottom:18px">Gammes et accords</h1><div class="row"><select id="tr" aria-label="Tonique">${['C','C#','Db','D','Eb','E','F','F#','Gb','G','Ab','A','Bb','B'].map(r=>`<option value="${r}">${fr(r)} (${r.replace('b','♭').replace('#','♯')})</option>`).join('')}</select><select id="tk" aria-label="Type"><optgroup label="Gammes">${Object.entries(SCALES).map(([k,s])=>`<option value="s:${k}">${s[0]}</option>`).join('')}</optgroup><optgroup label="Accords">${Object.entries(CH).map(([k,c])=>`<option value="c:${k}">Accord ${c[0]}</option>`).join('')}</optgroup></select></div><div id="tout"></div></section>
 <section><h2>Cycle des quintes</h2><svg id="circle" viewBox="-150 -150 300 300" role="group" aria-label="Cycle des quintes"></svg><p id="cinfo" style="margin-top:12px"></p></section>
 <section><h2>Métronome</h2><p><span class="big" id="bv"></span> bpm</p><input type="range" id="bpm" min="40" max="208" aria-label="Tempo"><div class="beats" id="beats"></div><div class="row"><button class="btn main" id="ms">Démarrer</button><label for="sig">Temps <select id="sig">${[2,3,4,6].map(n=>`<option>${n}</option>`).join('')}</select></label><button class="btn" id="tt">Taper le tempo</button></div></section></div>`;
 const keep=()=>{try{localStorage.setItem('solfege-tools',JSON.stringify(T))}catch{}};
 $('#tr').value=T.r;$('#tk').value=T.k;
 const show=()=>{stop();const[ty,k]=T.k.split(':'),o=midi(T.r+4)>66?3:4;let ns,src,info,fg=[];
  if(ty=='s'){ns=scale(T.r+o,k);ns.push(up(ns[0],7,12));src=ns.map(n=>str(n)+':4').join(' ');const iv=ns.slice(1).map((n,i)=>midi(n)-midi(ns[i]));info=`Écarts : ${iv.map(x=>x==1?'½':x==2?'1':'1½').join(' – ')} (en tons).`;const f=k=='maj'&&FING[T.r];if(f){fg=f[0].split('');info+=` Doigté, main droite : ${fg.join(' ')}. Main gauche : ${f[1].split('').join(' ')}.`}}
  else{ns=chord(T.r+o,k);src=notesOf(ns)+':2 '+ns.map(n=>str(n)+':4').join(' ');info=`Symbole : ${T.r.replace('b','♭').replace('#','♯')}${CH[k][1]}. Demi-tons depuis la fondamentale : ${CH[k][2].map(x=>x[1]).join(' – ')}.`}
  const name=fr(T.r)+' '+(ty=='s'?(/^Mode/.test(SCALES[k][0])?', ':', gamme ')+SCALES[k][0].toLowerCase():CH[k][0]);$('#tout').innerHTML=`<figure><div class="scroll">${staff(src)}</div><figcaption><button class="btn" id="tp">Écouter</button><span><strong>${name}</strong> : ${ns.map(fr).join(' ')}</span></figcaption></figure><p>${info}</p>`;
  const ms=ns.map(midi);light(ms,fg,true);$('#tp').onclick=()=>{play(src,120);later(()=>light(ms,fg),read(src).end*500+500)};circle()};
 const circle=()=>{const cur=T.r=='C#'?'Db':T.r,ord=['C','G','D','A','E','B','F#','Db','Ab','Eb','Bb','F'],si=ord.indexOf(cur=='Gb'?'F#':cur);const P2=(r,a)=>[r*Math.sin(a),-r*Math.cos(a)].map(v=>v.toFixed(1)).join(' ');
  $('#circle').innerHTML=ord.map((r,i)=>{const a=(i-.5)*Math.PI/6,b=(i+.5)*Math.PI/6,mid=i*Math.PI/6,k=i<7?i:i-12,rel=RELM[k+6],d=(i-si+12)%12,[x,y]=P2(120,mid).split(' '),[u,v]=P2(84,mid).split(' ');return`<g data-r="${r}" tabindex="0" role="button" aria-label="${fr(r)} majeur" class="${d==0?'sel':d==1||d==11?'near':''}"><path d="M${P2(146,a)}A146 146 0 0 1 ${P2(146,b)}L${P2(62,b)}A62 62 0 0 0 ${P2(62,a)}z"/><text x="${x}" y="${+y+6}" font-size="17">${r=='F#'?'Fa♯/Sol♭':fr(r)}</text><text x="${u}" y="${+v+5}" font-size="13">${fr(rel)}m</text></g>`.replace('font-size="17">Fa♯/','font-size="13">Fa♯/')}).join('');
  const k=si<7?si:si-12,kk=T.r=='Gb'?-6:k,n=Math.abs(kk);$('#cinfo').textContent=`${fr(KEYS[kk+6])} majeur et ${fr(RELM[kk+6]).toLowerCase()} mineur : ${n?`${n} ${kk>0?'dièse':'bémol'}${n>1?'s':''} (${(kk>0?'FCGDAEB':'BEADGCF').slice(0,n).split('').map(x=>fr(x).toLowerCase()+(kk>0?'♯':'♭')).join(', ')})`:'aucune altération'}. En jaune, les tonalités voisines.`;
  $$('#circle g').forEach(g=>{const f=()=>{T.r=g.dataset.r;$('#tr').value=T.r;keep();show()};g.onclick=f;g.onkeydown=e=>{if(e.key=='Enter'||e.key==' '){e.preventDefault();f();$(`#circle [data-r="${T.r}"]`)?.focus()}}})};
 $('#tr').onchange=e=>{T.r=e.target.value;keep();show()};$('#tk').onchange=e=>{T.k=e.target.value;keep();show()};
 const beats=n=>$('#beats').innerHTML=Array.from({length:T.sig},(_,i)=>`<i class="${i==n?'on':''}"></i>`).join('');
 $('#bpm').value=T.bpm;$('#sig').value=T.sig;$('#bv').textContent=T.bpm;beats(-1);
 const setB=v=>{T.bpm=Math.max(40,Math.min(208,Math.round(v)));$('#bpm').value=T.bpm;$('#bv').textContent=T.bpm;keep()};
 $('#bpm').oninput=e=>setB(+e.target.value);$('#sig').onchange=e=>{T.sig=+e.target.value;beats(-1);keep()};
 let taps=[];$('#tt').onclick=()=>{const n=performance.now();taps=taps.filter(t=>n-t<4000);taps.push(n);if(taps.length>1)setB(60000*(taps.length-1)/(n-taps[0]))};
 $('#ms').onclick=()=>{if(met){stopMet();$('#ms').textContent='Démarrer';beats(-1);return}audio();let n=0,next=ac.currentTime+.1;met=setInterval(()=>{while(next<ac.currentTime+.12){const i=n%T.sig;click(next,i==0);setTimeout(()=>met&&$('#beats')&&beats(i),Math.max(0,(next-ac.currentTime)*1000));next+=60/T.bpm;n++}},25);$('#ms').textContent='Arrêter'};
 show()}
function stopMet(){clearInterval(met);met=null}

function route(){stop();stopMet();onNote=null;run=null;rh=null;const h=location.hash.slice(1);document.body.classList.toggle('tap',h=='ex-rythme');const l=ALL.find(x=>x.id==h),e=h.startsWith('ex-')&&EX[h.slice(3)]&&h.slice(3);
 l?lesson(l):e?exo(e):h=='exercices'?exList():h=='outils'?tools():home();
 $$('header nav a').forEach(a=>{const c=a.hash=='#'+(e||h=='exercices'?'exercices':h=='outils'?'outils':'parcours');c?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});app.scrollTop=0}
addEventListener('hashchange',route);route();center(65);
}
