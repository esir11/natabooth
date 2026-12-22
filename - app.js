'use strict';
/* ========== helpers ========== */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>p+'_'+Math.random().toString(36).slice(2,9);
const slug=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||uid('c');
function toast(m){const t=document.createElement('div');t.className='toast';t.textContent=m;$('#toasts').append(t);setTimeout(()=>{t.style.opacity=0;t.style.transition='.4s';setTimeout(()=>t.remove(),400)},2600)}
function modal(html,onMount){const m=$('#modal');m.innerHTML=`<div class="mbox">${html}</div>`;m.classList.add('on');m.onclick=e=>{if(e.target===m)closeModal()};onMount&&onMount($('.mbox',m))}
function closeModal(){const m=$('#modal');m.classList.remove('on');m.innerHTML=''}
function confirmBox(msg,yes='Delete'){return new Promise(res=>{modal(`<h3>Are you sure?</h3><p>${msg}</p><div class="actions"><button class="btn" id="cn">Cancel</button><button class="btn danger" id="cy">${yes}</button></div>`,b=>{$('#cn',b).onclick=()=>{closeModal();res(false)};$('#cy',b).onclick=()=>{closeModal();res(true)}})})}
const blobURLs=new Map();
function urlOf(key,blob){if(!blobURLs.has(key))blobURLs.set(key,URL.createObjectURL(blob));return blobURLs.get(key)}
function loadImg(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src})}
const canvasToBlob=(c,t='image/png')=>new Promise(r=>c.toBlob(r,t));
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const counter=(k,d=1)=>{const v=(+sessionStorage.getItem(k)||0)+d;sessionStorage.setItem(k,v);return v};

/* ========== IndexedDB ========== */
const DB={db:null,open(){return new Promise((ok,no)=>{const r=indexedDB.open('natabooth',1);r.onupgradeneeded=()=>{['frames','stickers','categories'].forEach(s=>r.result.createObjectStore(s,{keyPath:'id'}))};r.onsuccess=()=>{this.db=r.result;ok()};r.onerror=()=>no(r.error)})},
 tx(s,m,fn){return new Promise((ok,no)=>{const t=this.db.transaction(s,m),q=fn(t.objectStore(s));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)})},
 all(s){return this.tx(s,'readonly',o=>o.getAll())},get(s,id){return this.tx(s,'readonly',o=>o.get(id))},put(s,v){return this.tx(s,'readwrite',o=>o.put(v))},del(s,id){return this.tx(s,'readwrite',o=>o.delete(id))}};

/* ========== drawing primitives ========== */
function heart(c,x,y,s){c.beginPath();c.moveTo(x,y+s*.35);c.bezierCurveTo(x-s*.9,y-s*.2,x-s*.45,y-s*.8,x,y-s*.3);c.bezierCurveTo(x+s*.45,y-s*.8,x+s*.9,y-s*.2,x,y+s*.35);c.closePath()}
function star(c,x,y,s,n=5,inner=.5){c.beginPath();for(let i=0;i<n*2;i++){const a=-Math.PI/2+i*Math.PI/n,r=i%2?s*inner:s;c[i?'lineTo':'moveTo'](x+Math.cos(a)*r,y+Math.sin(a)*r)}c.closePath()}
function sparkle(c,x,y,s){c.beginPath();c.moveTo(x,y-s);c.quadraticCurveTo(x,y,x+s,y);c.quadraticCurveTo(x,y,x,y+s);c.quadraticCurveTo(x,y,x-s,y);c.quadraticCurveTo(x,y,x,y-s);c.closePath()}
function flower(c,x,y,s,petal='#fff',mid='#F7D774'){c.fillStyle=petal;for(let i=0;i<5;i++){const a=i*Math.PI*2/5;c.beginPath();c.ellipse(x+Math.cos(a)*s*.5,y+Math.sin(a)*s*.5,s*.4,s*.28,a,0,7);c.fill();c.stroke()}c.fillStyle=mid;c.beginPath();c.arc(x,y,s*.25,0,7);c.fill();c.stroke()}
function bow(c,x,y,s,col='#F4C5D5',edge='#B77D91'){c.fillStyle=col;c.strokeStyle=edge;c.lineWidth=Math.max(2,s*.07);c.lineJoin='round';
 for(const d of[-1,1]){c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+d*s*.5,y-s*.7,x+d*s*1.05,y-s*.5,x+d*s,y);c.bezierCurveTo(x+d*s*1.05,y+s*.5,x+d*s*.5,y+s*.7,x,y);c.fill();c.stroke()}
 c.beginPath();c.ellipse(x,y,s*.2,s*.22,0,0,7);c.fill();c.stroke()}
function cloud(c,x,y,s){c.beginPath();c.arc(x-s*.4,y+s*.1,s*.35,0,7);c.arc(x,y-s*.15,s*.45,0,7);c.arc(x+s*.45,y+s*.1,s*.32,0,7);}
function rr(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r)}

/* ========== procedural frames (transparent PNG) ========== */
const FRAME_STYLES={
 sweet:{bg:'#F9DCE5',edge:'#B77D91',deco:'hearts'},coquette:{bg:'#FFF8F5',edge:'#B77D91',deco:'bows'},love:{bg:'#F4C5D5',edge:'#fff',deco:'bighearts'},
 besties:{bg:'#E8DDF8',edge:'#B77D91',deco:'stars'},couple:{bg:'#F9DCE5',edge:'#fff',deco:'duo'},birthday:{bg:'#FFF8F5',edge:'#B77D91',deco:'confetti'},
 floral:{bg:'#FFF8F5',edge:'#B77D91',deco:'flowers'},minimal:{bg:'#FFFFFF',edge:'#E8DDF8',deco:'none'},special:{bg:'#E8DDF8',edge:'#fff',deco:'sparkles',grad:'#F9DCE5'}};
const procWin=(W,H)=>({x:.07*W,y:.07*W,w:.86*W,h:H-.07*W-.17*W});
function drawProc(style,W,H,caption='NATABOOTH'){
 const st=FRAME_STYLES[style]||FRAME_STYLES.sweet,c=mk(W,H),g=c.getContext('2d'),u=W/600,w=procWin(W,H);
 let fill=st.bg;if(st.grad){fill=g.createLinearGradient(0,0,W,H);fill.addColorStop(0,st.bg);fill.addColorStop(1,st.grad)}
 g.fillStyle=fill;rr(g,0,0,W,H,28*u);g.fill();
 g.globalCompositeOperation='destination-out';rr(g,w.x,w.y,w.w,w.h,20*u);g.fill();g.globalCompositeOperation='source-over';
 g.lineWidth=4*u;g.strokeStyle=st.edge;rr(g,w.x,w.y,w.w,w.h,20*u);g.stroke();
 g.lineWidth=3*u;g.strokeStyle=st.edge;g.setLineDash([2*u,9*u]);g.lineCap='round';rr(g,10*u,10*u,W-20*u,H-20*u,22*u);g.stroke();g.setLineDash([]);
 const R=(a,b)=>a+((Math.sin(a*91.7+b*13.3+W)+1)/2)*b; // deterministic
 const S=u,pal=['#F4C5D5','#E8DDF8','#fff','#B77D91'];g.lineWidth=2.5*u;g.strokeStyle='#B77D91';
 const bottomY=H-.085*W, tops=.035*W;
 const deco=st.deco;
 if(deco==='hearts'||deco==='bighearts'){const n=Math.round(H/(deco==='hearts'?150*u:210*u));const sz=deco==='hearts'?16*u:30*u;for(let i=0;i<n;i++){const y=w.y+30*u+i*(w.h-60*u)/Math.max(1,n-1);[[w.x-w.x/2,y],[w.x+w.w+(W-w.x-w.w)/2,y+ (i%2?10*u:-10*u)]].forEach(([x,yy],k)=>{g.fillStyle=pal[(i+k)%3==2?2:(i+k)%2];heart(g,x,yy,sz);g.fill();g.stroke()})}}
 if(deco==='bows'){bow(g,W/2,w.y/2+2*u,20*u);bow(g,w.x+10*u,w.y+w.h,18*u,'#E8DDF8');bow(g,w.x+w.w-10*u,w.y+w.h,18*u,'#E8DDF8');
  g.fillStyle='#F4C5D5';for(let x=24*u;x<W;x+=34*u){g.beginPath();g.arc(x,H-14*u,5*u,0,7);g.fill()}}
 if(deco==='stars'){for(let i=0;i<9;i++){const x=i%2?W-w.x/2:w.x/2,y=w.y+(i+.5)*w.h/9;g.fillStyle=i%3?'#fff':'#F9DCE5';star(g,x,y,12*u);g.fill();g.stroke()}g.fillStyle='#fff';star(g,W*.82,bottomY-16*u,16*u);g.fill();g.stroke()}
 if(deco==='duo'){g.fillStyle='#B77D91';heart(g,W*.35,bottomY-6*u,24*u);g.fill();g.fillStyle='#fff';heart(g,W*.65,bottomY-6*u,24*u);g.fill();g.strokeStyle='#B77D91';g.stroke();g.fillStyle='#fff';[.2,.5,.8].forEach(f=>{heart(g,W*f,w.y/2+2*u,10*u);g.fill()})}
 if(deco==='confetti'){for(let i=0;i<46;i++){const x=(Math.sin(i*12.9)*.5+.5)*W,y=(Math.sin(i*78.2)*.5+.5)*H;if(x>w.x-4*u&&x<w.x+w.w+4*u&&y>w.y-4*u&&y<w.y+w.h+4*u)continue;g.fillStyle=pal[i%4];g.save();g.translate(x,y);g.rotate(i);g.fillRect(-6*u,-3*u,12*u,6*u);g.restore()}
  g.fillStyle='#F4C5D5';g.strokeStyle='#B77D91';g.beginPath();g.moveTo(W/2-24*u,bottomY-8*u);g.lineTo(W/2+24*u,bottomY-8*u);g.lineTo(W/2,bottomY-56*u);g.closePath();g.fill();g.stroke()}
 if(deco==='flowers'){for(let i=0;i<8;i++){const t=i/7;[[w.x/2,w.y+t*w.h],[W-w.x/2,w.y+(1-t)*w.h]].forEach(([x,y],k)=>{flower(g,x,y,12*u,pal[(i+k)%2],'#F7D774')})}flower(g,W/2,w.y/2+2*u,14*u,'#F4C5D5')}
 if(deco==='sparkles'){for(let i=0;i<14;i++){const x=(Math.sin(i*5.3)*.5+.5)*W,y=(Math.sin(i*9.1+2)*.5+.5)*H;if(x>w.x-8*u&&x<w.x+w.w+8*u&&y>w.y-8*u&&y<w.y+w.h+8*u)continue;g.fillStyle='#fff';sparkle(g,x,y,(8+i%4*4)*u);g.fill();g.strokeStyle='#B77D91';g.lineWidth=1.5*u;g.stroke()}}
 g.fillStyle='#B77D91';g.font=`600 ${Math.round(22*u)}px Fredoka, sans-serif`;g.textAlign='center';g.textBaseline='middle';
 if(deco!=='duo'&&deco!=='confetti'){g.letterSpacing=(4*u)+'px';g.fillText(caption,W/2,H-.075*W)}else{g.letterSpacing=(3*u)+'px';g.font=`600 ${Math.round(16*u)}px Fredoka, sans-serif`;g.fillText(caption,W/2,H-.03*W)}
 return c}
/* ========== procedural stickers ========== */
function drawSticker(kind){const c=mk(256,256),g=c.getContext('2d');g.lineWidth=7;g.strokeStyle='#B77D91';g.lineJoin='round';g.lineCap='round';
 const fills={heart:'#F4C5D5',heart2:'#E8DDF8',star:'#F7E2A0',sparkle:'#fff',cloud:'#fff'};
 if(kind==='heart'||kind==='heart2'){g.fillStyle=fills[kind];heart(g,128,138,100);g.fill();g.stroke()}
 if(kind==='star'){g.fillStyle=fills.star;star(g,128,132,100,5,.5);g.fill();g.stroke()}
 if(kind==='sparkle'){g.fillStyle='#fff';sparkle(g,128,128,100);g.fill();g.stroke();g.fillStyle='#F4C5D5';sparkle(g,200,52,30);g.fill();g.stroke()}
 if(kind==='bow')bow(g,128,128,100);
 if(kind==='flower')flower(g,128,128,110,'#F9DCE5','#F7D774');
 if(kind==='cloud'){g.fillStyle='#fff';cloud(g,128,120,150);g.fill();g.stroke();g.fillRect(70,125,115,40)}
 if(kind==='cherry'){g.strokeStyle='#7a9e6f';g.lineWidth=7;g.beginPath();g.moveTo(90,170);g.quadraticCurveTo(100,70,150,40);g.moveTo(170,180);g.quadraticCurveTo(160,70,150,40);g.stroke();g.strokeStyle='#B77D91';g.fillStyle='#e8768f';[[90,180],[170,190]].forEach(([x,y])=>{g.beginPath();g.arc(x,y,40,0,7);g.fill();g.stroke()})}
 return c}
const STICKER_KINDS=[['heart','Pink Heart'],['heart2','Lavender Heart'],['star','Star'],['sparkle','Sparkles'],['bow','Ribbon Bow'],['flower','Flower'],['cloud','Cloud'],['cherry','Cherries']];
const CATS=[['cute','Cute'],['coquette','Coquette'],['love','Love'],['couple','Couple'],['friends','Friends'],['birthday','Birthday'],['floral','Floral'],['minimalist','Minimalist'],['special','Special Edition']];
const SEED_FRAMES=[['sweet','Sweet Pink','cute','Pink hearts all around for an everyday cute strip.'],['coquette','Coquette Bow','coquette','Milky cream with dainty bows and dotted lace.'],['love','Love Letter','love','Big soft hearts for your sweetest memories.'],
 ['couple','Two Hearts','couple','A matching pair of hearts for you and your person.'],['besties','Besties Stars','friends','Lavender stars for the squad.'],['birthday','Birthday Pop','birthday','Confetti and a party hat.'],
 ['floral','Garden Bloom','floral','Little daisies growing up the sides.'],['minimal','Clean Minimal','minimalist','Soft, quiet and simple.'],['special','Sparkle Dream','special','Limited dreamy gradient with sparkles.']];
async function seed(){
 await DB.open();
 if(localStorage.getItem('nb_seeded')==='1')return;
 try{await document.fonts.load('600 20px Fredoka')}catch(e){}
 for(const [id,name] of CATS)await DB.put('categories',{id,name});
 for(const [style,name,cat,desc] of SEED_FRAMES){const c=drawProc(style,400,600);await DB.put('frames',{id:'fr_'+style,name,category:cat,description:desc,active:true,blob:await canvasToBlob(c),w:400,h:600,win:null,proc:style,builtin:true,created:Date.now()})}
 for(const [k,name] of STICKER_KINDS)await DB.put('stickers',{id:'st_'+k,name,blob:await canvasToBlob(drawSticker(k)),builtin:true});
 localStorage.setItem('nb_seeded','1')}
/* detect transparent window of an uploaded PNG */
async function analyseFrame(img){
 const sc=Math.min(1,260/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(1,Math.round(img.naturalWidth*sc)),h=Math.max(1,Math.round(img.naturalHeight*sc));
 const c=mk(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);const d=g.getImageData(0,0,w,h).data;
 const tr=(x,y)=>d[(y*w+x)*4+3]<128;let any=false;for(let i=3;i<d.length;i+=4)if(d[i]<250){any=true;break}
 let sx=-1,sy=-1,best=1e9;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(tr(x,y)){const dd=(x-w/2)**2+(y-h/2)**2;if(dd<best){best=dd;sx=x;sy=y}}
 if(sx<0)return{hasAlpha:any,win:null};
 const seen=new Uint8Array(w*h),st=[[sx,sy]];let x0=sx,x1=sx,y0=sy,y1=sy;seen[sy*w+sx]=1;
 while(st.length){const[x,y]=st.pop();if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const k=ny*w+nx;if(!seen[k]&&tr(nx,ny)){seen[k]=1;st.push([nx,ny])}}}
 return{hasAlpha:true,win:{x:x0/w,y:y0/h,w:(x1-x0+1)/w,h:(y1-y0+1)/h}}}

/* ========== app state & layouts ========== */
const S={photos:[],layout:'strip3',frameId:null,filter:'natural',bright:100,contrast:100,items:[],count:3,delay:3,facing:'user'};
const LAYOUTS=[
 {id:'single',name:'Single Photo',W:1200,H:1500,rows:1,cols:1,n:1},
 {id:'collage2',name:'2 Photo Collage',W:1700,H:1200,rows:1,cols:2,n:2},
 {id:'strip3',name:'3 Photo Strip',W:600,H:1800,rows:3,cols:1,n:3},
 {id:'strip4',name:'4 Photo Strip',W:600,H:2250,rows:4,cols:1,n:4},
 {id:'classic',name:'Classic Photobooth',W:1200,H:1800,rows:2,cols:2,n:4},
 {id:'square',name:'Square Collage',W:1400,H:1400,rows:2,cols:2,n:4}];
const layoutOf=id=>LAYOUTS.find(l=>l.id===id)||LAYOUTS[2];
const FILTERS={natural:['Natural','none'],vintage:['Vintage','sepia(.45) contrast(1.1) saturate(.8)'],softpink:['Soft Pink','saturate(1.1) brightness(1.06) sepia(.18) hue-rotate(-15deg)'],retro:['Retro','contrast(1.2) saturate(1.45) sepia(.2) hue-rotate(-10deg)'],warm:['Warm','sepia(.28) saturate(1.3) brightness(1.04)'],bw:['Black & White','grayscale(1) contrast(1.05)']};
const FONTS={'Fredoka':'Fredoka, sans-serif','Caveat':'Caveat, cursive','DM Sans':"'DM Sans', sans-serif"};
const assetCache=new Map();
async function frameAsset(fr,W,H){
 if(fr.proc){const k=fr.proc+W+H;if(!assetCache.has(k))assetCache.set(k,drawProc(fr.proc,W,H));return assetCache.get(k)}
 const k='img'+fr.id+(fr.created||'');if(!assetCache.has(k))assetCache.set(k,await loadImg(urlOf(k,fr.blob)));return assetCache.get(k)}
async function stickerImg(id){const k='st'+id;if(!assetCache.has(k)){const s=await DB.get('stickers',id);if(!s)return null;assetCache.set(k,await loadImg(urlOf(k,s.blob)))}return assetCache.get(k)}
function windowOf(fr,W,H){if(!fr)return{x:.04*W,y:.04*W,w:.92*W,h:H-.08*W};if(fr.proc)return procWin(W,H);if(fr.win)return{x:fr.win.x*W,y:fr.win.y*H,w:fr.win.w*W,h:fr.win.h*H};return{x:.05*W,y:.05*H,w:.9*W,h:.9*H}}
function cover(g,src,sw,sh,x,y,w,h){const s=Math.max(w/sw,h/sh),dw=sw*s,dh=sh*s;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.drawImage(src,x+(w-dw)/2,y+(h-dh)/2,dw,dh);g.restore()}
function placeholder(i){const c=mk(400,300),g=c.getContext('2d'),gr=g.createLinearGradient(0,0,400,300);const p=[['#F9DCE5','#E8DDF8'],['#E8DDF8','#F4C5D5'],['#F4C5D5','#FFF8F5'],['#FFF8F5','#E8DDF8']][i%4];gr.addColorStop(0,p[0]);gr.addColorStop(1,p[1]);g.fillStyle=gr;g.fillRect(0,0,400,300);g.fillStyle='rgba(255,255,255,.85)';heart(g,200,160,60);g.fill();return c}
async function render(canvas,st,o={}){
 const L=layoutOf(st.layout),sc=o.scale||1,W=Math.round(L.W*sc),H=Math.round(L.H*sc);
 const fr=st.frame||null,stk=[];
 for(const it of st.items)if(it.t==='s')stk[it.id]=await stickerImg(it.id);
 const fa=fr?await frameAsset(fr,W,H):null;
 if(canvas.width!==W)canvas.width=W;if(canvas.height!==H)canvas.height=H;
 const g=canvas.getContext('2d');g.clearRect(0,0,W,H);g.setTransform(1,0,0,1,0,0);
 const w=windowOf(fr,W,H);g.fillStyle='#fff';g.fillRect(w.x,w.y,w.w,w.h);
 const gap=.022*Math.min(W,H),cw=(w.w-gap*(L.cols-1))/L.cols,ch=(w.h-gap*(L.rows-1))/L.rows;
 const photos=o.sample?Array.from({length:L.n},(_,i)=>placeholder(i)):st.photos;
 const F=FILTERS[st.filter]||FILTERS.natural,fstr=(F[1]==='none'?'':F[1]+' ')+`brightness(${st.bright}%) contrast(${st.contrast}%)`;
 for(let i=0;i<L.n;i++){const p=photos[i%photos.length];if(!p)continue;const r=Math.floor(i/L.cols),c=i%L.cols,x=w.x+c*(cw+gap),y=w.y+r*(ch+gap);
  g.filter=o.sample?'none':fstr;cover(g,p,p.width,p.height,x,y,cw,ch);g.filter='none';
  if(!o.sample&&st.filter==='softpink'){g.fillStyle='rgba(244,197,213,.22)';g.fillRect(x,y,cw,ch)}
  if(!o.sample&&st.filter==='vintage'){const v=g.createRadialGradient(x+cw/2,y+ch/2,Math.min(cw,ch)*.3,x+cw/2,y+ch/2,Math.max(cw,ch)*.7);v.addColorStop(0,'rgba(90,50,30,0)');v.addColorStop(1,'rgba(90,50,30,.28)');g.fillStyle=v;g.fillRect(x,y,cw,ch)}}
 if(fa)g.drawImage(fa,0,0,W,H);
 if(o.sample)return;
 for(const it of st.items){const sel=o.selected===it;g.save();
  if(it.t==='d'){g.strokeStyle=it.color;g.lineWidth=it.w*W;g.lineCap=g.lineJoin='round';g.beginPath();it.pts.forEach(([x,y],k)=>g[k?'lineTo':'moveTo'](x*W,y*H));if(it.pts.length===1)g.lineTo(it.pts[0][0]*W+.1,it.pts[0][1]*H);g.stroke()}
  else{g.translate(it.x*W,it.y*H);g.rotate(it.r*Math.PI/180);
   if(it.t==='s'){const s=it.s*W,im=stk[it.id];if(im)g.drawImage(im,-s/2,-s/2,s,s);if(sel&&o.ui){g.strokeStyle='#B77D91';g.lineWidth=3*sc+2;g.setLineDash([10,8]);g.strokeRect(-s/2,-s/2,s,s)}}
   else{g.font=`600 ${it.s*W}px ${FONTS[it.font]||FONTS.Fredoka}`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=it.s*W*.14;g.strokeStyle=it.stroke||'rgba(255,255,255,.9)';g.strokeText(it.text,0,0);g.fillStyle=it.color;g.fillText(it.text,0,0);
    if(sel&&o.ui){const m=g.measureText(it.text).width,h=it.s*W;g.strokeStyle='#B77D91';g.lineWidth=3*sc+2;g.setLineDash([10,8]);g.strokeRect(-m/2-10,-h*.65,m+20,h*1.3)}}}
  g.restore()}}
const stateForRender=async()=>({...S,frame:S.frameId?await DB.get('frames',S.frameId):null});
async function activeFrames(){return(await DB.all('frames')).filter(f=>f.active).sort((a,b)=>(a.created||0)-(b.created||0))}

/* ========== router ========== */
let cleanup=null;const routes={};
async function route(){
 if(cleanup){try{cleanup()}catch(e){}cleanup=null}closeModal();
 const r=(location.hash.replace(/^#\/?/,'')||'').split('?')[0];
 $$('#menu a').forEach(a=>a.classList.toggle('on',a.dataset.r===r));$('#menu').classList.remove('open');
 const fn=routes[r]||routes[''];const app=$('#app');app.innerHTML='';window.scrollTo(0,0);await fn(app)}
window.addEventListener('hashchange',route);
document.addEventListener('click',e=>{if(e.target.id==='burger')$('#menu').classList.toggle('open')});

/* ========== HOME ========== */
const dHeart=(c='#F4C5D5',s=34)=>`<svg viewBox="0 0 40 40" width="${s}" height="${s}"><path d="M20 35C8 26 4 19 4 13a8 8 0 0 1 16-2 8 8 0 0 1 16 2c0 6-4 13-16 22z" fill="${c}" stroke="#B77D91" stroke-width="2"/></svg>`;
const dStar=(c='#F7E2A0',s=30)=>`<svg viewBox="0 0 40 40" width="${s}" height="${s}"><path d="M20 3l5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1z" fill="${c}" stroke="#B77D91" stroke-width="2" stroke-linejoin="round"/></svg>`;
const dBow=(s=60)=>`<svg viewBox="0 0 60 40" width="${s}" height="${s*2/3}"><path d="M30 20C18 4 4 8 4 20s14 16 26 0zM30 20c12-16 26-12 26 0s-14 16-26 0z" fill="#F4C5D5" stroke="#B77D91" stroke-width="2.5" stroke-linejoin="round"/><circle cx="30" cy="20" r="5" fill="#F9DCE5" stroke="#B77D91" stroke-width="2.5"/></svg>`;
const dSpark=(s=26)=>`<svg viewBox="0 0 40 40" width="${s}" height="${s}"><path d="M20 2Q20 20 38 20Q20 20 20 38Q20 20 2 20Q20 20 20 2z" fill="#fff" stroke="#B77D91" stroke-width="2" stroke-linejoin="round"/></svg>`;
routes['']=async a=>{
 a.innerHTML=`<div class="hero"><div><h1>Capture Your Little Happy Moments!</h1><p>Take cute pictures, choose your favorite frames, and make every moment unforgettable.</p><div class="cta"><a class="btn primary" href="#/studio">Start Taking Photos</a><a class="btn" href="#/frames">Explore Frames</a></div></div>
 <div class="hero-art"><div class="blob"></div><div class="strip"><i></i><i></i><i></i><small>NATABOOTH</small><span class="float" style="top:-18px;left:-22px">${dBow(54)}</span></div><div class="strip b"><i></i><i></i><i></i><small>♥ ♥ ♥</small></div>
 <span class="float" style="top:30px;right:20px">${dHeart('#F4C5D5',44)}</span><span class="float" style="bottom:50px;left:10px">${dStar('#F7E2A0',38)}</span><span class="float" style="top:150px;left:0">${dSpark(30)}</span><span class="float" style="bottom:20px;right:50px">${dHeart('#E8DDF8',32)}</span><span class="float" style="top:0;left:42%">${dSpark(22)}</span></div></div>
 <section id="how"><div class="wrap"><div class="sec-h"><h2>How It Works</h2><p>Four easy steps from smile to keepsake.</p></div><div class="grid">
 ${[['Pick a frame','Browse cute frames — your favorite is one tap away.'],['Strike a pose','Allow your camera, choose a timer and smile!'],['Make it yours','Add filters, stickers, doodles and little notes.'],['Save & share','Download your finished photo strip as a PNG.']].map((s,i)=>`<div class="card step"><div class="n">${i+1}</div><h3>${s[0]}</h3><p>${s[1]}</p></div>`).join('')}</div></div></section>
 <section class="band"><div class="wrap"><div class="sec-h"><h2>Featured Frames</h2><p>A little peek at what's waiting in the collection.</p></div><div class="grid" id="feat"></div><p style="text-align:center;margin-top:30px"><a class="btn primary" href="#/frames">See all frames</a></p></div></section>
 <section id="why"><div class="wrap"><div class="sec-h"><h2>Why Natabooth</h2></div><div class="grid">
 ${[['Private by design','Photos stay on your device. Nothing is uploaded.',dHeart('#F9DCE5',44)],['Frames that truly fit','Your photos flow into the transparent window of every frame.',dBow(56)],['A playful editor','Filters, stickers, doodles and text with live preview.',dStar('#F4C5D5',44)],['Ready to download','One composed PNG: photos, frame, stickers and text.',dSpark(42)]].map(x=>`<div class="card why"><div class="ic">${x[2]}</div><h3>${x[0]}</h3><p>${x[1]}</p></div>`).join('')}</div></div></section>
 <section class="band2"><div class="wrap"><div class="sec-h"><h2>Cute Moments Gallery</h2><p>Little scrapbook ideas to inspire your next strip.</p></div><div class="polaroids">
 ${[['besties day','linear-gradient(135deg,#F9DCE5,#E8DDF8)',-4],['picnic date','linear-gradient(135deg,#E8DDF8,#F4C5D5)',3],['birthday girl','linear-gradient(135deg,#FFF8F5,#F9DCE5)',-2],['sunday vibes','linear-gradient(135deg,#F4C5D5,#FFF8F5)',5]].map((x,i)=>`<div class="pol" style="transform:rotate(${x[2]}deg)"><div class="ph" style="background:${x[1]}">${[dHeart('#fff',70),dStar('#fff',64),dBow(90),dSpark(60)][i]}</div><p>${x[0]}</p></div>`).join('')}</div>
 <p style="text-align:center;margin-top:34px"><a class="btn primary" href="#/studio">Make your own</a></p></div></section>`;
 const fr=(await activeFrames()).slice(0,4);$('#feat').innerHTML=fr.length?fr.map(frameCard).join(''):emptyFrames();bindFrameCards(a)}
routes.about=a=>{a.innerHTML=`<div class="page about"><div class="sec-h"><h2>About Natabooth</h2><p>Your Little Moments, Made Unforgettable.</p></div>${dBow(90)}
<p>Natabooth is a little online photobooth for the days you want to remember: besties' hangouts, birthdays, dates and quiet Sundays.</p>
<p>Everything happens in your browser. Your camera feed is never uploaded and your photos are composed on your own device, so the final PNG is yours alone.</p>
<p>Frames are transparent PNGs with a hole in the middle — your photos slide right in. Creators can add new frames and stickers any time from the <a href="#/admin" style="color:var(--rose);font-weight:700">Admin dashboard</a>.</p>
<p><a class="btn primary" href="#/studio">Start Photobooth</a></p></div>`};

/* ========== FRAMES ========== */
let catNames={};async function refreshCats(){catNames={};(await DB.all('categories')).forEach(c=>catNames[c.id]=c.name)}
function frameCard(f){return `<div class="fcard ${S.frameId===f.id?'sel':''}"><div class="th"><img src="${urlOf('th'+f.id+(f.created||''),f.blob)}" alt="${esc(f.name)}"></div><h3>${esc(f.name)}</h3><span><span class="tag">${esc(catNames[f.category]||'Uncategorised')}</span></span><div class="row"><button class="btn sm" data-prev="${f.id}">Preview</button><button class="btn primary sm" data-use="${f.id}">Use This Frame</button></div></div>`}
function emptyFrames(){return `<div class="empty" style="grid-column:1/-1">${dBow(110)}<h3>No frames here yet</h3><p>Add your first transparent PNG frame in the Admin dashboard and it will appear instantly.</p><p style="margin-top:14px"><a class="btn primary" href="#/admin">Open Admin</a></p></div>`}
function bindFrameCards(root){root.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.use)useFrame(b.dataset.use);
 if(b.dataset.prev){const f=await DB.get('frames',b.dataset.prev);previewFrame(f)}}}
function useFrame(id){S.frameId=id;toast('Frame selected ♥');location.hash=S.photos.length?'#/editor':'#/studio'}
async function previewFrame(f){const lay=S.layout;modal(`<h3>${esc(f.name)}</h3><p style="margin-bottom:12px">${esc(f.description||'')}</p><canvas id="pv"></canvas><div class="actions"><button class="btn" id="x">Close</button><button class="btn primary" id="u">Use This Frame</button></div>`,async b=>{
 $('#x',b).onclick=closeModal;$('#u',b).onclick=()=>{closeModal();useFrame(f.id)};await render($('#pv',b),{...S,layout:lay,frame:f,items:[]},{sample:true,scale:.4})})}
routes.frames=async a=>{await refreshCats();let cat='all';const cats=await DB.all('categories');
 a.innerHTML=`<div class="page"><div class="sec-h"><h2>Frame Collection</h2><p>Pick a frame — your photos will fill its transparent window.</p></div><div class="tabs" id="tabs"></div><div class="grid" id="fg"></div></div>`;
 const draw=async()=>{const all=await activeFrames();const list=cat==='all'?all:all.filter(f=>f.category===cat);
  $('#tabs').innerHTML=[['all','All Frames'],...cats.map(c=>[c.id,c.name])].map(([id,n])=>`<button class="chip ${id===cat?'on':''}" data-c="${id}">${esc(n)}</button>`).join('');
  $('#fg').innerHTML=list.length?list.map(frameCard).join(''):emptyFrames()};
 $('#tabs').onclick=e=>{const b=e.target.closest('[data-c]');if(b){cat=b.dataset.c;draw()}};bindFrameCards($('#fg'));await draw()};

/* ========== PHOTO STUDIO ========== */
routes.studio=async a=>{
 await refreshCats();const frames=await activeFrames();if(!S.frameId||!frames.find(f=>f.id===S.frameId))S.frameId=frames[0]?.id||null;
 let stream=null,busy=false,cancelled=false,pending=null;const total=()=>S.count;
 const defLayout={1:'single',3:'strip3',4:'strip4'};
 a.innerHTML=`<div class="page"><div class="sec-h"><h2>Photo Studio</h2><p>Allow your camera, pick a timer and strike a pose!</p></div><div class="studio"><div>
 <div class="stage" id="stage"><video id="vid" playsinline muted autoplay hidden></video><div class="msg" id="msg"><h3>Ready when you are ♥</h3><p>Your camera stays on your device. Nothing is uploaded.</p><p style="margin-top:14px"><button class="btn primary" id="startcam">Turn on camera</button></p></div><div class="cd" id="cd" hidden></div><div class="flash" id="fl"></div><div class="rev" id="rev" hidden></div></div>
 <div class="ctrl"><button class="btn" id="flip" disabled>Switch camera</button><button class="btn" id="camoff" disabled>Camera off</button><button class="shutter" id="shutter" aria-label="Capture" disabled></button><label class="btn" for="upl">Upload instead</label><input id="upl" type="file" accept="image/*" hidden></div>
 <div class="shots" id="shots"></div></div>
 <div class="panel"><h3>Number of photos</h3><div class="chips" id="cnt">${[1,3,4].map(n=>`<button class="chip ${S.count===n?'on':''}" data-n="${n}">${n}</button>`).join('')}</div>
 <h3>Countdown</h3><div class="chips" id="dly">${[3,5,10].map(n=>`<button class="chip ${S.delay===n?'on':''}" data-d="${n}">${n}s</button>`).join('')}</div>
 <h3>Layout</h3><div class="chips" id="lay">${LAYOUTS.map(l=>`<button class="chip ${S.layout===l.id?'on':''}" data-l="${l.id}">${l.name}</button>`).join('')}</div>
 <h3>Frame</h3><div class="chips"><span class="tag" id="fname">${esc(frames.find(f=>f.id===S.frameId)?.name||'No frame')}</span><a class="btn sm" href="#/frames">Change</a></div>
 <div class="actions" style="margin-top:18px"><button class="btn" id="redo">Clear shots</button><button class="btn primary" id="go" disabled>Continue to editor</button></div></div></div></div>`;
 const vid=$('#vid'),msg=$('#msg');
 const setMsg=(h,p,btn)=>{msg.hidden=false;msg.innerHTML=`<h3>${h}</h3><p>${p}</p>${btn?`<p style="margin-top:14px"><button class="btn primary" id="startcam">Try again</button></p>`:''}`;vid.hidden=true;if(btn)$('#startcam').onclick=()=>startCam()};
 const stop=()=>{stream&&stream.getTracks().forEach(t=>t.stop());stream=null};cleanup=()=>{cancelled=true;stop()};
 function shotsUI(){const need=total();$('#shots').innerHTML=Array.from({length:need},(_,i)=>`<div>${S.photos[i]?`<img src="${S.photos[i].thumb}" alt="shot ${i+1}">`:i+1}</div>`).join('');
  $('#go').disabled=S.photos.length<need;$('#shutter').disabled=!stream||busy||S.photos.length>=need}
 
 async function permHelp(e){let st='unknown';try{st=(await navigator.permissions.query({name:'camera'})).state}catch(x){}
  let pol='n/a';try{pol=document.permissionsPolicy?String(document.permissionsPolicy.allowsFeature('camera')):'n/a'}catch(x){}
  const framed=window.self!==window.top,sys=/system/i.test(e.message||'');
  let h='Camera permission needed',p;
  if(framed&&pol==='false')p='This page is shown inside a frame that blocks the camera. Open Natabooth directly in its own browser tab, or upload a photo instead.';
  else if(sys)p='Your computer is blocking the browser. On Mac: System Settings → Privacy &amp; Security → Camera → turn on your browser, then reload.';
  else if(st==='denied')p='The camera is blocked for this site. Click the camera/lock icon next to the address bar, choose Allow, then press <b>Reload page</b> (Chrome only applies it after a reload).';
  else if(st==='granted')p='Permission is allowed, but the browser still refused. Press <b>Reload page</b>, and close other apps or tabs using the camera.';
  else p='Please choose Allow when the browser asks. If no question appears, click the camera/lock icon next to the address bar, allow it, then press <b>Reload page</b>.';
  setMsg(h,p,1);msg.insertAdjacentHTML('beforeend',`<p style="margin-top:10px"><button class="btn sm" id="rl">Reload page</button></p><p style="font-size:11px;opacity:.6;margin-top:8px">${esc(e.name)}: ${esc(e.message||'')} · permission=${st} · framed=${framed} · policy=${pol}</p>`);$('#rl').onclick=()=>location.reload()}
 let mir=true,devs=[];
 const frameBlocked=()=>{try{return window.self!==window.top&&document.permissionsPolicy&&!document.permissionsPolicy.allowsFeature('camera')}catch(e){return false}};
 async function startCam(deviceId){stop();
  if(!window.isSecureContext){setMsg('HTTPS needed','Browsers only allow the camera on secure (https) pages. Open the published Natabooth link, or upload a photo instead.');return}
  if(!navigator.mediaDevices?.getUserMedia){setMsg('Camera not available','This browser cannot access a camera. You can still upload a photo instead.');return}
  const size={width:{ideal:1280},height:{ideal:960}};
  try{
   try{stream=await navigator.mediaDevices.getUserMedia({video:deviceId?{deviceId:{exact:deviceId},...size}:{facingMode:{ideal:S.facing},...size},audio:false})}
   catch(e){if(e.name==='OverconstrainedError'||e.name==='TypeError')stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});else throw e}
   if(cancelled){stop();return}
   const tr=stream.getVideoTracks()[0],set=tr.getSettings?tr.getSettings():{};
   devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
   const lab=(devs.find(d=>d.deviceId===set.deviceId)||{}).label||tr.label||'';
   S.facing=set.facingMode||(/back|rear|environment|belakang/i.test(lab)?'environment':'user');mir=S.facing==='user';
   tr.addEventListener('ended',()=>{if(stream){stop();setMsg('Camera stopped','The camera was disconnected or turned off.',1);shotsUI()}});
   vid.srcObject=stream;vid.classList.toggle('mirror',mir);vid.hidden=false;msg.hidden=true;
   await new Promise(r=>{if(vid.readyState>=2)r();else vid.onloadedmetadata=()=>r()});await vid.play().catch(()=>{});
   $('#flip').disabled=devs.length<2&&!/Mobi|Android/i.test(navigator.userAgent);$('#camoff').disabled=false;shotsUI()}
  catch(e){stop();shotsUI();const n=e.name;
   if(n==='NotAllowedError'||n==='SecurityError'||n==='PermissionDeniedError'){permHelp(e);return}
   else if(false)setMsg('Camera permission needed',frameBlocked()?'This preview frame blocks camera access. Open the published Natabooth link (https) in your browser to use the camera, or upload a photo instead.':'Please allow camera access (tap the camera or lock icon next to the address bar, then choose Allow) and try again. Or upload a photo instead.',1);
   else if(n==='NotFoundError'||n==='DevicesNotFoundError'||n==='OverconstrainedError')setMsg('No camera found','We could not find a camera on this device. Plug one in, or upload a photo instead.',1);
   else if(n==='NotReadableError'||n==='TrackStartError'||n==='AbortError')setMsg('Camera is busy','Another app or browser tab may be using your camera. Close it and try again.',1);
   else setMsg('Camera error',esc(e.message||n),1)}}
 $('#startcam').onclick=()=>startCam();$('#camoff').onclick=()=>{stop();$('#flip').disabled=true;$('#camoff').disabled=true;setMsg('Camera is off','Turn it on whenever you are ready.',1);$('#startcam').textContent='Turn on camera';shotsUI()};addEventListener('pagehide',stop);
 $('#flip').onclick=async()=>{if(busy)return;const cur=stream&&stream.getVideoTracks()[0].getSettings().deviceId;
  if(devs.length>1){const i=devs.findIndex(d=>d.deviceId===cur);await startCam(devs[(i+1)%devs.length].deviceId)}
  else{const prev=S.facing;S.facing=prev==='user'?'environment':'user';await startCam();if(stream&&stream.getVideoTracks()[0].getSettings().facingMode===prev)toast('Only one camera found')}}
 $('#cnt').onclick=e=>{const b=e.target.closest('[data-n]');if(!b)return;S.count=+b.dataset.n;S.layout=defLayout[S.count];S.photos=S.photos.slice(0,S.count);$$('#cnt .chip').forEach(c=>c.classList.toggle('on',c===b));$$('#lay .chip').forEach(c=>c.classList.toggle('on',c.dataset.l===S.layout));shotsUI()};
 $('#dly').onclick=e=>{const b=e.target.closest('[data-d]');if(!b)return;S.delay=+b.dataset.d;$$('#dly .chip').forEach(c=>c.classList.toggle('on',c===b))};
 $('#lay').onclick=e=>{const b=e.target.closest('[data-l]');if(!b)return;S.layout=b.dataset.l;$$('#lay .chip').forEach(c=>c.classList.toggle('on',c===b))};
 $('#redo').onclick=()=>{S.photos=[];shotsUI();$('#rev').hidden=true};
 $('#go').onclick=()=>{location.hash='#/editor'};
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 function snap(){const c=mk(vid.videoWidth||1280,vid.videoHeight||960),g=c.getContext('2d');if(mir){g.translate(c.width,0);g.scale(-1,1)}g.drawImage(vid,0,0);return c}
 function addThumb(c){const t=mk(180,Math.round(180*c.height/c.width));t.getContext('2d').drawImage(c,0,0,t.width,t.height);c.thumb=t.toDataURL('image/jpeg',.7);return c}
 function review(c,idx){const rev=$('#rev');rev.hidden=false;const last=S.photos.length+1>=total();
  rev.innerHTML=`<img src="${c.thumb.replace(/^/,'')}" id="rimg" alt="Your photo"><div class="actions" style="flex:none"><button class="btn" id="rt">Retake</button><button class="btn primary" id="rc">${last?'Continue':'Next photo'}</button></div>`;
  const full=mk(c.width,c.height);full.getContext('2d').drawImage(c,0,0);const big=full.toDataURL('image/jpeg',.85);$('#rimg').src=big;
  $('#rt').onclick=()=>{rev.hidden=true;busy=false;shotsUI();if(pending==='auto')sequence()};
  $('#rc').onclick=()=>{S.photos.push(c);counter('nb_photos');rev.hidden=true;busy=false;shotsUI();if(S.photos.length>=total()){toast('All shots done! ♥');location.hash='#/editor'}else sequence()}}
 async function sequence(){if(busy||!stream)return;busy=true;shotsUI();const cd=$('#cd');
  for(let i=S.delay;i>0;i--){if(cancelled)return;cd.hidden=false;cd.innerHTML=`<span>${i}</span>`;await sleep(1000)}
  cd.hidden=true;if(cancelled)return;const fl=$('#fl');fl.classList.remove('go');void fl.offsetWidth;fl.classList.add('go');const c=addThumb(snap());await sleep(250);review(c)}
 $('#shutter').onclick=sequence;
 $('#upl').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const im=await loadImg(URL.createObjectURL(f)),c=mk(im.naturalWidth,im.naturalHeight);c.getContext('2d').drawImage(im,0,0);addThumb(c);if(S.photos.length>=total())S.photos=[];busy=true;review(c)}catch(err){toast('Could not read that image')}e.target.value=''};
 shotsUI();
 if(S.photos.length>=total())toast('You already have photos — continue to the editor or clear shots.');
 /* try auto-start when permission already granted */
 try{const p=await navigator.permissions?.query({name:'camera'});if(p&&p.state==='granted')startCam()}catch(e){}};

/* ========== EDITOR ========== */
routes.editor=async a=>{
 if(!S.photos.length){a.innerHTML=`<div class="page"><div class="empty">${dHeart('#F4C5D5',80)}<h3>No photos to edit yet</h3><p>Take a few photos in the studio first.</p><p style="margin-top:14px"><a class="btn primary" href="#/studio">Go to Photo Studio</a></p></div></div>`;return}
 await refreshCats();const frames=await activeFrames();if(!S.frameId||!frames.find(f=>f.id===S.frameId))S.frameId=frames[0]?.id||null;
 const stickers=await DB.all('stickers');let sel=null,mode='move',dcol='#B77D91',dsz=6,drag=null,busy=false,dirty=true,alive=true;cleanup=()=>{alive=false};
 const layIcon=l=>{const c=l.cols,r=l.rows,w=l.W>l.H?44:l.W===l.H?34:(l.W/l.H)*40,h=l.W>l.H?44*l.H/l.W:34*(l.H/l.W>1.4?1.15:1);let s='';const cw=(w-6-(c-1)*3)/c,ch=(h-6-(r-1)*3)/r;for(let i=0;i<l.n;i++)s+=`<rect x="${3+(i%c)*(cw+3)}" y="${3+Math.floor(i/c)*(ch+3)}" width="${cw}" height="${ch}" rx="2" fill="#F4C5D5"/>`;return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="4" fill="#fff" stroke="currentColor" stroke-width="1.5"/>${s}</svg>`};
 a.innerHTML=`<div class="page"><div class="sec-h"><h2>Photo Editor</h2><p>Everything updates live. Drag stickers and text to move them.</p></div><div class="editor"><div class="cwrap"><canvas id="cv"></canvas></div><div class="tools">
 <div class="actions"><button class="btn" id="back">Back</button><button class="btn" id="retake">Retake</button><button class="btn" id="chf">Change Frame</button><button class="btn primary" id="save">Save Photo</button></div>
 <div class="panel"><label class="l">QR link valid for</label><select id="exp">${EXPIRY.map(e=>`<option value="${e[0]}" ${e[0]==cloudCfg().hours?'selected':''}>${e[1]}</option>`).join('')}</select><p style="margin-top:12px"><button class="btn primary" id="fin" style="width:100%">FINISH &amp; GENERATE QR CODE</button></p></div>
 <div class="panel"><h3>Layout</h3><div class="lay" id="lay">${LAYOUTS.map(l=>`<button data-l="${l.id}" class="${S.layout===l.id?'on':''}">${layIcon(l)}${l.name}</button>`).join('')}</div>
 <h3>Filter</h3><div class="chips" id="flt">${Object.entries(FILTERS).map(([k,v])=>`<button class="chip ${S.filter===k?'on':''}" data-f="${k}">${v[0]}</button>`).join('')}</div>
 <label class="l">Brightness <span id="bv">${S.bright}%</span></label><input type="range" id="br" min="60" max="150" value="${S.bright}"><label class="l">Contrast <span id="cv2">${S.contrast}%</span></label><input type="range" id="ct" min="60" max="150" value="${S.contrast}"></div>
 <div class="panel"><h3>Stickers</h3><div class="sgrid" id="sg">${stickers.map(s=>`<button data-s="${s.id}" title="${esc(s.name)}"><img src="${urlOf('stk'+s.id,s.blob)}" alt="${esc(s.name)}"></button>`).join('')||'<small>No stickers yet — add some in Admin.</small>'}</div>
 <h3>Text</h3><input type="text" id="tx" placeholder="Write something cute…" maxlength="40"><div class="two" style="margin-top:8px"><select id="tf">${Object.keys(FONTS).map(f=>`<option>${f}</option>`).join('')}</select><input type="color" id="tc" value="#B77D91"></div><p style="margin-top:8px"><button class="btn sm" id="addtx">Add text</button></p>
 <h3>Doodle</h3><div class="chips"><button class="chip" id="dm">Draw mode: off</button><input type="color" id="dc" value="#B77D91"><button class="chip" id="du">Undo doodle</button></div><label class="l">Brush size</label><input type="range" id="ds" min="2" max="20" value="6"></div>
 <div class="panel" id="selp" hidden><h3>Selected item</h3><label class="l">Size</label><input type="range" id="ss" min="3" max="80"><label class="l">Rotate</label><input type="range" id="sr" min="-180" max="180"><p style="margin-top:10px"><button class="btn danger sm" id="sd">Remove item</button></p></div></div></div></div>`;
 const cv=$('#cv');
 async function loop(){while(alive){if(dirty&&!busy){dirty=false;busy=true;try{await render(cv,await stateForRender(),{selected:sel,ui:true,scale:Math.min(1,1500/Math.max(layoutOf(S.layout).W,layoutOf(S.layout).H))})}catch(e){console.error(e)}busy=false}await new Promise(r=>requestAnimationFrame(r))}}
 const redraw=()=>{dirty=true};loop();
 const selUI=()=>{$('#selp').hidden=!sel||sel.t==='d';if(sel&&sel.t!=='d'){$('#ss').value=sel.t==='s'?sel.s*100:sel.s*1000;$('#sr').value=sel.r}};
 $('#back').onclick=()=>{location.hash='#/studio'};$('#retake').onclick=()=>{S.photos=[];S.items=[];location.hash='#/studio'};
 $('#chf').onclick=async()=>{const fr=await activeFrames();modal(`<h3>Change Frame</h3><div class="grid" style="grid-template-columns:repeat(2,1fr)">${fr.map(f=>`<div class="fcard ${f.id===S.frameId?'sel':''}" data-id="${f.id}" style="cursor:pointer"><div class="th"><img src="${urlOf('th'+f.id+(f.created||''),f.blob)}" alt=""></div><h3>${esc(f.name)}</h3></div>`).join('')||emptyFrames()}</div><div class="actions"><button class="btn" id="x">Close</button></div>`,b=>{$('#x',b).onclick=closeModal;b.onclick=e=>{const c=e.target.closest('[data-id]');if(c){S.frameId=c.dataset.id;closeModal();redraw();toast('Frame changed')}}})};
 $('#lay').onclick=e=>{const b=e.target.closest('[data-l]');if(!b)return;S.layout=b.dataset.l;$$('#lay button').forEach(x=>x.classList.toggle('on',x===b));redraw()};
 $('#flt').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;S.filter=b.dataset.f;$$('#flt .chip').forEach(x=>x.classList.toggle('on',x===b));redraw()};
 $('#br').oninput=e=>{S.bright=+e.target.value;$('#bv').textContent=S.bright+'%';redraw()};$('#ct').oninput=e=>{S.contrast=+e.target.value;$('#cv2').textContent=S.contrast+'%';redraw()};
 $('#sg').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;sel={t:'s',id:b.dataset.s,x:.5,y:.5,s:.22,r:0};S.items.push(sel);selUI();redraw()};
 $('#addtx').onclick=()=>{const v=$('#tx').value.trim();if(!v){toast('Type some text first');return}sel={t:'t',text:v,font:$('#tf').value,color:$('#tc').value,x:.5,y:.5,s:.07,r:0};S.items.push(sel);$('#tx').value='';selUI();redraw()};
 $('#dm').onclick=()=>{mode=mode==='draw'?'move':'draw';$('#dm').textContent='Draw mode: '+(mode==='draw'?'on':'off');$('#dm').classList.toggle('on',mode==='draw');if(mode==='draw'){sel=null;selUI();redraw()}};
 $('#dc').oninput=e=>dcol=e.target.value;$('#ds').oninput=e=>dsz=+e.target.value;
 $('#du').onclick=()=>{for(let i=S.items.length-1;i>=0;i--)if(S.items[i].t==='d'){S.items.splice(i,1);redraw();return}toast('No doodles to undo')};
 $('#ss').oninput=e=>{if(!sel)return;sel.s=sel.t==='s'?e.target.value/100:e.target.value/1000;redraw()};$('#sr').oninput=e=>{if(sel){sel.r=+e.target.value;redraw()}};
 $('#sd').onclick=()=>{S.items=S.items.filter(i=>i!==sel);sel=null;selUI();redraw()};
 $('#tc').oninput=e=>{if(sel&&sel.t==='t'){sel.color=e.target.value;redraw()}};
 const pos=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]};
 const hit=([px,py])=>{const L=layoutOf(S.layout),asp=L.H/L.W;for(let i=S.items.length-1;i>=0;i--){const it=S.items[i];if(it.t==='d')continue;const hw=it.t==='s'?it.s/2:it.text.length*it.s*.3+.02,hh=(it.t==='s'?it.s/2:it.s*.7)/asp;if(Math.abs(px-it.x)<hw&&Math.abs(py-it.y)<hh)return it}return null};
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);const p=pos(e);
  if(mode==='draw'){const d={t:'d',pts:[p],color:dcol,w:dsz/1000};S.items.push(d);drag={d};redraw();return}
  const h=hit(p);sel=h;selUI();if(h)drag={it:h,ox:h.x-p[0],oy:h.y-p[1]};redraw()};
 cv.onpointermove=e=>{if(!drag)return;const p=pos(e);if(drag.d)drag.d.pts.push(p);else{drag.it.x=Math.min(1,Math.max(0,p[0]+drag.ox));drag.it.y=Math.min(1,Math.max(0,p[1]+drag.oy))}redraw()};
 cv.onpointerup=cv.onpointercancel=()=>{drag=null};
 async function finalCanvas(){const c=mk(10,10);await render(c,await stateForRender(),{scale:1});return c}
 $('#save').onclick=async()=>{const c=await finalCanvas(),blob=await canvasToBlob(c),url=URL.createObjectURL(blob),L=layoutOf(S.layout);
  const kind=L.id==='single'?'Photo':L.id.startsWith('strip')?'Photo Strip':'Collage';
  modal(`<h3>Preview — ${esc(L.name)}</h3><img src="${url}" alt="Final photo" style="display:block;margin:auto;max-width:100%;max-height:58vh;border-radius:8px;box-shadow:var(--sh);background:repeating-conic-gradient(#f6eef1 0 25%,#fff 0 50%) 0 0/16px 16px"><p style="text-align:center;font-size:13px;margin-top:8px">${c.width}×${c.height}px PNG</p><div class="actions"><button class="btn" id="x">Keep editing</button><button class="btn" id="nt">Open in new tab</button><button class="btn primary" id="dl">Download ${kind}</button></div><p style="font-size:12px;text-align:center;margin-top:10px;opacity:.7">If a download is blocked here, use “Open in new tab” or press-and-hold / right-click the image to save.</p>`,b=>{
   $('#x',b).onclick=closeModal;$('#nt',b).onclick=()=>{const w=window.open(url,'_blank');if(!w)toast('Pop-up blocked — long-press the image to save')};
   $('#dl',b).onclick=()=>{const an=document.createElement('a');an.href=url;an.download=`natabooth-${L.id}-${Date.now()}.png`;document.body.append(an);an.click();an.remove();counter('nb_downloads');toast('Saved! Check your downloads ♥')}})};
 $('#fin').onclick=async()=>{const hours=+$('#exp').value;saveCfg({hours});await finishAndShare(finalCanvas,hours)};
 selUI()};

/* ========== ADMIN ========== */
routes.admin=async a=>{
 let tab=sessionStorage.getItem('nb_tab')||'dash';sessionStorage.removeItem('nb_tab');let editF=null,editS=null,editC=null,upBlob=null,upWin=null;
 const tabs=[['dash','Overview'],['cloud','Cloud Storage'],['frames','Manage Frames'],['stickers','Manage Stickers'],['cats','Manage Categories']];
 a.innerHTML=`<div class="page"><div class="sec-h"><h2>Admin Dashboard</h2><p>Manage frames, stickers and categories.</p></div><div class="notice">Local admin mode: no login or server security. Data is saved in this browser only (IndexedDB), so anyone using this browser can edit it.</div><div class="adm"><div class="side" id="side"></div><div id="main"></div></div></div>`;
 const catOpts=(cats,v)=>cats.map(c=>`<option value="${c.id}" ${c.id===v?'selected':''}>${esc(c.name)}</option>`).join('');
 const thumb=(k,b)=>`<div class="t"><img src="${urlOf(k,b)}" alt=""></div>`;
 async function draw(){$('#side').innerHTML=tabs.map(([k,n])=>`<button class="btn ${tab===k?'primary':''}" data-t="${k}">${n}</button>`).join('');const m=$('#main');
  const [frames,stickers,cats]=await Promise.all([DB.all('frames'),DB.all('stickers'),DB.all('categories')]);await refreshCats();
  if(tab==='cloud'){cloudAdmin(m);return}
  if(tab==='dash'){m.innerHTML=`<div class="stats">${[['Total frames',frames.length],['Active frames',frames.filter(f=>f.active).length],['Total stickers',stickers.length],['Total categories',cats.length],['Photos this session',+sessionStorage.getItem('nb_photos')||0],['Downloads this session',+sessionStorage.getItem('nb_downloads')||0]].map(x=>`<div class="card stat"><b>${x[1]}</b>${x[0]}</div>`).join('')}</div><p><a class="btn primary" href="#/frames">View Frame Collection</a></p>`}
  if(tab==='frames'){const e=editF;m.innerHTML=`<div class="panel"><h3>${e?'Edit frame':'Upload new frame'}</h3><form class="form" id="ff"><label class="l">Frame PNG (transparent centre)${e?' — leave empty to keep current':''}</label><input type="file" id="fimg" accept="image/png"><div class="prev" id="fprev">${e?`<img src="${urlOf('th'+e.id+(e.created||''),e.blob)}" alt="">`:'<small>Preview appears here</small>'}</div><small id="finfo"></small>
  <div class="two"><div><label class="l">Frame name</label><input type="text" id="fn" required maxlength="40" value="${esc(e?.name)}"></div><div><label class="l">Category</label><select id="fc">${catOpts(cats,e?.category)}</select></div></div><label class="l">Description</label><input type="text" id="fd" maxlength="120" value="${esc(e?.description)}"><label><input type="checkbox" id="fa" ${!e||e.active?'checked':''}> Active (visible to visitors)</label>
  <div class="actions"><button class="btn primary" type="submit">${e?'Update frame':'Save frame'}</button>${e?'<button class="btn" type="button" id="fcancel">Cancel</button>':''}</div></form></div>
  <div class="list">${frames.map(f=>`<div class="item">${thumb('th'+f.id+(f.created||''),f.blob)}<div class="m"><b>${esc(f.name)}</b> <span class="tag">${esc(catNames[f.category]||'—')}</span><small>${esc(f.id)} · ${f.active?'Active':'Inactive'} · ${esc(f.description||'')}</small></div><div class="b"><button class="btn sm" data-fe="${f.id}">Edit</button><button class="btn sm" data-ft="${f.id}">${f.active?'Deactivate':'Activate'}</button><button class="btn sm danger" data-fd="${f.id}">Delete</button></div></div>`).join('')||'<p>No frames yet.</p>'}</div>`;
   $('#fimg').onchange=async ev=>{const f=ev.target.files[0];upBlob=null;upWin=null;if(!f)return;if(f.type!=='image/png'){toast('Please choose a PNG file');ev.target.value='';return}
    const im=await loadImg(URL.createObjectURL(f)),an=await analyseFrame(im);if(!an.win){$('#finfo').textContent='⚠ No transparent area found — this PNG has no window for photos. Choose a frame with a transparent centre.';$('#fprev').innerHTML=`<img src="${URL.createObjectURL(f)}">`;ev.target.value='';return}
    upBlob=f;upWin=an.win;$('#fprev').innerHTML=`<img src="${URL.createObjectURL(f)}" alt="">`;$('#finfo').textContent=`Transparent photo window detected (${Math.round(an.win.w*100)}% × ${Math.round(an.win.h*100)}% of the frame). Ratio ${im.naturalWidth}×${im.naturalHeight}.`;upBlob.dim=[im.naturalWidth,im.naturalHeight];upBlob=f;window._dim=[im.naturalWidth,im.naturalHeight]};
   $('#ff').onsubmit=async ev=>{ev.preventDefault();const name=$('#fn').value.trim();if(!name)return;if(!e&&!upBlob){toast('Upload a transparent PNG first');return}
    const rec=e?{...e}:{id:uid('fr'),created:Date.now(),builtin:false};Object.assign(rec,{name,category:$('#fc').value,description:$('#fd').value.trim(),active:$('#fa').checked});
    if(upBlob){rec.blob=upBlob;rec.win=upWin;rec.w=window._dim[0];rec.h=window._dim[1];rec.proc=null;rec.created=Date.now()}
    await DB.put('frames',rec);assetCache.clear();editF=null;upBlob=null;upWin=null;toast(e?'Frame updated ♥':'Frame saved — it is live in the collection ♥');draw()};
   if(e)$('#fcancel').onclick=()=>{editF=null;upBlob=null;draw()}}
  if(tab==='stickers'){const e=editS;m.innerHTML=`<div class="panel"><h3>${e?'Edit sticker':'Upload sticker'}</h3><form class="form" id="sf"><label class="l">Sticker PNG (transparent)${e?' — leave empty to keep current':''}</label><input type="file" id="simg" accept="image/png"><div class="prev" id="sprev">${e?`<img src="${urlOf('stk'+e.id,e.blob)}" alt="">`:'<small>Preview appears here</small>'}</div><label class="l">Sticker name</label><input type="text" id="sn" maxlength="30" required value="${esc(e?.name)}"><div class="actions"><button class="btn primary" type="submit">${e?'Update sticker':'Save sticker'}</button>${e?'<button class="btn" type="button" id="scancel">Cancel</button>':''}</div></form></div>
   <div class="list">${stickers.map(s=>`<div class="item">${thumb('stk'+s.id,s.blob)}<div class="m"><b>${esc(s.name)}</b></div><div class="b"><button class="btn sm" data-se="${s.id}">Edit</button><button class="btn sm danger" data-sd="${s.id}">Delete</button></div></div>`).join('')||'<p>No stickers yet.</p>'}</div>`;
   $('#simg').onchange=ev=>{const f=ev.target.files[0];upBlob=null;if(!f)return;if(f.type!=='image/png'){toast('Please choose a PNG file');ev.target.value='';return}upBlob=f;$('#sprev').innerHTML=`<img src="${URL.createObjectURL(f)}" alt="">`};
   $('#sf').onsubmit=async ev=>{ev.preventDefault();if(!e&&!upBlob){toast('Upload a PNG first');return}const rec=e?{...e}:{id:uid('st')};rec.name=$('#sn').value.trim();if(upBlob)rec.blob=upBlob;
    await DB.put('stickers',rec);for(const k of[...assetCache.keys()])if(k.startsWith('st'+rec.id))assetCache.delete(k);blobURLs.delete('stk'+rec.id);editS=null;upBlob=null;toast('Sticker saved ♥');draw()};
   if(e)$('#scancel').onclick=()=>{editS=null;upBlob=null;draw()}}
  if(tab==='cats'){m.innerHTML=`<div class="panel"><h3>${editC?'Edit category':'Add category'}</h3><form class="form" id="cf"><input type="text" id="cn" maxlength="30" required placeholder="Category name" value="${esc(editC?.name)}"><div class="actions"><button class="btn primary" type="submit">${editC?'Update':'Add category'}</button>${editC?'<button class="btn" type="button" id="ccancel">Cancel</button>':''}</div></form></div>
   <div class="list">${cats.map(c=>`<div class="item"><div class="m"><b>${esc(c.name)}</b><small>${frames.filter(f=>f.category===c.id).length} frame(s)</small></div><div class="b"><button class="btn sm" data-ce="${c.id}">Edit</button><button class="btn sm danger" data-cd="${c.id}">Delete</button></div></div>`).join('')}</div>`;
   $('#cf').onsubmit=async ev=>{ev.preventDefault();const name=$('#cn').value.trim();if(!name)return;if(cats.some(c=>c.name.toLowerCase()===name.toLowerCase()&&c.id!==editC?.id)){toast('That category already exists');return}
    await DB.put('categories',{id:editC?editC.id:slug(name)+(cats.some(c=>c.id===slug(name))?'-'+uid('x').slice(-3):''),name});toast('Category saved ♥');editC=null;draw()};
   if(editC)$('#ccancel').onclick=()=>{editC=null;draw()}}}
 $('#main').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.fe){editF=await DB.get('frames',d.fe);upBlob=null;draw();window.scrollTo(0,0)}
  if(d.ft){const f=await DB.get('frames',d.ft);f.active=!f.active;await DB.put('frames',f);toast(f.active?'Frame activated':'Frame deactivated');draw()}
  if(d.fd&&await confirmBox('This frame will be permanently deleted from the collection.')){await DB.del('frames',d.fd);if(S.frameId===d.fd)S.frameId=null;toast('Frame deleted');draw()}
  if(d.se){editS=await DB.get('stickers',d.se);upBlob=null;draw()}
  if(d.sd&&await confirmBox('This sticker will be permanently deleted.')){await DB.del('stickers',d.sd);S.items=S.items.filter(i=>i.id!==d.sd);toast('Sticker deleted');draw()}
  if(d.ce){editC=await DB.get('categories',d.ce);draw()}
  if(d.cd){const used=(await DB.all('frames')).filter(f=>f.category===d.cd).length;if(used){toast(`Can't delete: ${used} frame(s) use this category`);return}if(await confirmBox('Delete this category?')){await DB.del('categories',d.cd);toast('Category deleted');draw()}}};
 $('#side').onclick=e=>{const b=e.target.closest('[data-t]');if(b){tab=b.dataset.t;editF=editS=editC=null;upBlob=null;draw()}};
 draw()};

/* ========== QR CODE PHOTO DOWNLOAD ========== */
const EXPIRY=[[24,'24 hours'],[72,'3 days'],[168,'7 days']];
const cloudCfg=()=>({endpoint:'',token:'',appBase:'',hours:24,...JSON.parse(localStorage.getItem('nb_cloud')||'{}')});
const saveCfg=p=>localStorage.setItem('nb_cloud',JSON.stringify({...cloudCfg(),...p}));
const isPublicHttps=u=>{try{const x=new URL(u);return x.protocol==='https:'&&!/^(localhost|127\.|10\.|192\.168\.)/.test(x.hostname)}catch(e){return false}};
function qrCanvas(text,size=360){if(typeof qrcode==='undefined')throw new Error('QR library failed to load (check your internet connection).');
 const q=qrcode(0,'M');q.addData(text);q.make();const n=q.getModuleCount(),quiet=4,cell=Math.floor(size/(n+quiet*2)),px=cell*(n+quiet*2),c=mk(px,px),g=c.getContext('2d');
 g.fillStyle='#fff';g.fillRect(0,0,px,px);g.fillStyle='#4a2f3b';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))g.fillRect((k+quiet)*cell,(r+quiet)*cell,cell,cell);return c}
function loadingModal(t){modal(`<div style="text-align:center;padding:20px"><div class="lh"><span>♥</span><span>♥</span><span>♥</span></div><h3 style="margin-top:14px">${esc(t)}</h3><p>Please keep this page open.</p></div>`)}
function problemModal(title,body){modal(`<h3>${esc(title)}</h3><div>${body}</div><div class="actions"><button class="btn" id="x">Close</button><button class="btn primary" id="cs">Open Cloud Settings</button></div>`,b=>{$('#x',b).onclick=closeModal;$('#cs',b).onclick=()=>{sessionStorage.setItem('nb_tab','cloud');closeModal();location.hash='#/admin'}})}
async function finishAndShare(finalCanvas,hours){
 const cfg=cloudCfg();
 if(!cfg.endpoint){problemModal('Cloud storage is not connected yet','<p>QR codes must point to a photo that is really stored online, so Natabooth needs a storage API first. Nothing was uploaded and no QR code was made.</p><p style="margin-top:8px">Open Cloud Settings to connect an upload endpoint (a ready-to-deploy example is included).</p>');return}
 loadingModal('Making your photo ready…');
 try{
  const canvas=await finalCanvas(),blob=await canvasToBlob(canvas,'image/png');
  const fd=new FormData();fd.append('file',blob,`natabooth-${Date.now()}.png`);fd.append('hours',String(hours));
  const ac=new AbortController(),to=setTimeout(()=>ac.abort(),90000);let res;
  try{res=await fetch(cfg.endpoint,{method:'POST',body:fd,headers:cfg.token?{Authorization:'Bearer '+cfg.token}:{},signal:ac.signal})}finally{clearTimeout(to)}
  if(!res.ok)throw new Error(`The server answered ${res.status}.`);
  const j=await res.json();if(!j.url||!isPublicHttps(j.url))throw new Error('The server did not return a public https image URL, so a phone could not open it.');
  await loadImg(j.url).catch(()=>{throw new Error('The photo was uploaded but could not be loaded back from its URL. Check the storage is public and CORS/hotlinking is allowed.')});
  const exp=j.expiresAt?new Date(j.expiresAt).getTime():Date.now()+hours*3600e3;
  let qrUrl=j.pageUrl&&isPublicHttps(j.pageUrl)?j.pageUrl:(cfg.appBase&&isPublicHttps(cfg.appBase)?cfg.appBase.split('#')[0]+`#/get?img=${encodeURIComponent(j.url)}&exp=${exp}`:j.url);
  S.result={imageUrl:j.url,qrUrl,exp,hours,preview:URL.createObjectURL(blob),id:j.id||''};
  closeModal();counter('nb_downloads',0);location.hash='#/done'}
 catch(e){problemModal('Upload did not finish',`<p>${esc(e.name==='AbortError'?'The upload timed out.':e.message)}</p><p style="margin-top:8px">No QR code was created. Check your storage settings and try again.</p>`)}}
routes.done=a=>{const r=S.result;
 if(!r){a.innerHTML=`<div class="page"><div class="empty">${dHeart('#F4C5D5',80)}<h3>No finished photo yet</h3><p>Edit your photos, then tap “Finish & Generate QR Code”.</p><p style="margin-top:14px"><a class="btn primary" href="#/editor">Go to editor</a></p></div></div>`;return}
 const left=Math.max(0,r.exp-Date.now()),h=Math.round(left/3600e3);
 a.innerHTML=`<div class="page"><div class="sec-h"><h2>Photo Completed ♥</h2><p><b>Your photos are ready!</b></p></div><div class="editor" style="grid-template-columns:1fr 1fr;align-items:center">
 <div class="cwrap" style="position:static"><img src="${r.preview}" alt="Your final photo" style="max-width:100%;max-height:70vh;border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.15)"></div>
 <div class="panel" style="text-align:center"><div id="qrbox" style="display:inline-block;padding:10px;background:#fff;border-radius:22px;border:3px solid var(--sp)"></div><h3 style="margin-top:14px">Scan the QR code to download your photos.</h3>
 <p style="font-size:14px">Link valid for about ${h>=48?Math.round(h/24)+' days':h+' hours'} · each session has its own link</p>
 <input type="text" readonly id="lnk" value="${esc(r.qrUrl)}" style="margin:10px 0;font-size:12px"><div class="actions"><a class="btn primary" id="dl" href="${esc(r.imageUrl)}" target="_blank" rel="noopener" download>Download Here</a><a class="btn" id="rt" href="#/studio">Retake</a><a class="btn" href="#/">Back to Home</a></div></div></div></div>`;
 try{const q=qrCanvas(r.qrUrl,340);q.style.cssText='display:block;width:min(340px,70vw);height:auto;image-rendering:pixelated';q.setAttribute('aria-label','QR code to download your photo');$('#qrbox').append(q)}catch(e){$('#qrbox').textContent=e.message}
 $('#lnk').onclick=e=>e.target.select();
 $('#rt').onclick=()=>{S.photos=[];S.items=[];S.result=null};
 $('#dl').onclick=async e=>{e.preventDefault();await downloadRemote(r.imageUrl)}};
async function downloadRemote(url){try{const b=await (await fetch(url)).blob(),o=URL.createObjectURL(b),an=document.createElement('a');an.href=o;an.download='natabooth-photo.png';document.body.append(an);an.click();an.remove();toast('Downloading ♥')}catch(e){const w=window.open(url,'_blank');if(!w)location.href=url;toast('Opened the photo — press and hold to save')}}
routes.get=a=>{const q=new URLSearchParams((location.hash.split('?')[1]||'')),img=q.get('img'),exp=+q.get('exp')||0;
 if(!img||!isPublicHttps(img)){a.innerHTML=`<div class="page"><div class="empty"><h3>This link is not valid</h3><p>Please scan the QR code again.</p></div></div>`;return}
 if(exp&&exp<Date.now()){a.innerHTML=`<div class="page"><div class="empty">${dHeart('#E8DDF8',80)}<h3>This link has expired</h3><p>Photo links only stay open for a limited time. Ask for a new QR code.</p></div></div>`;return}
 a.innerHTML=`<div class="page about"><div class="sec-h"><h2>Your Natabooth photo ♥</h2><p>Tap the button to save it to your phone.</p></div><div style="text-align:center"><img src="${esc(img)}" alt="Your photo" style="max-width:min(100%,420px);border-radius:16px;box-shadow:var(--sh);background:#fff"><p style="margin-top:20px"><button class="btn primary" id="gd">Download Photo</button></p><p style="font-size:13px;opacity:.7;margin-top:8px">${exp?'Available until '+new Date(exp).toLocaleString():''}<br>If nothing downloads, press and hold the photo and choose “Save image”.</p></div></div>`;
 $('#gd').onclick=()=>downloadRemote(img)};
const WORKER=`// Cloudflare Worker + R2 bucket bound as PHOTOS. Set secret UPLOAD_TOKEN (optional) and var ALLOW_ORIGIN.
const cors=o=>({'Access-Control-Allow-Origin':o,'Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});
export default{async fetch(req,env){const u=new URL(req.url),o=env.ALLOW_ORIGIN||'*';
 if(req.method==='OPTIONS')return new Response(null,{headers:cors(o)});
 if(req.method==='POST'&&u.pathname==='/upload'){
  if(env.UPLOAD_TOKEN&&req.headers.get('Authorization')!=='Bearer '+env.UPLOAD_TOKEN)return new Response('Unauthorized',{status:401,headers:cors(o)});
  const f=await req.formData(),file=f.get('file'),hours=Math.min(168,Math.max(1,+f.get('hours')||24));
  if(!file||file.type!=='image/png'||file.size>15e6)return new Response('Bad file',{status:400,headers:cors(o)});
  const id=crypto.randomUUID().replace(/-/g,''),exp=Date.now()+hours*36e5;
  await env.PHOTOS.put(id+'.png',file.stream(),{httpMetadata:{contentType:'image/png'},customMetadata:{exp:String(exp)}});
  return Response.json({id,url:u.origin+'/p/'+id+'.png',pageUrl:u.origin+'/d/'+id,expiresAt:new Date(exp).toISOString()},{headers:cors(o)})}
 const m=u.pathname.match(/^\\/(p|d)\\/([a-f0-9]{32})(\\.png)?$/);
 if(m){const obj=await env.PHOTOS.get(m[2]+'.png');if(!obj||+obj.customMetadata.exp<Date.now())return new Response('This link has expired.',{status:410});
  if(m[1]==='p')return new Response(obj.body,{headers:{...cors('*'),'Content-Type':'image/png','Cache-Control':'private, max-age=300'}});
  const img='/p/'+m[2]+'.png';return new Response('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Natabooth</title><body style="margin:0;background:#FFF8F5;font-family:sans-serif;color:#5a3a47;text-align:center;padding:24px"><h1 style="color:#B77D91">Your Natabooth photo ♥</h1><img src="'+img+'" style="max-width:100%;width:420px;border-radius:16px;box-shadow:0 10px 30px #b77d9130"><p><a href="'+img+'" download="natabooth.png" style="display:inline-block;background:#B77D91;color:#fff;padding:14px 30px;border-radius:99px;text-decoration:none;font-weight:700">Download Photo</a></p>',{headers:{'Content-Type':'text/html;charset=utf-8'}})}
 return new Response('Natabooth storage',{status:404})}}`;
function cloudAdmin(m){const c=cloudCfg();
 m.innerHTML=`<div class="panel"><h3>Cloud Storage (for QR download)</h3><div class="notice">${c.endpoint?'Endpoint saved. Use “Test connection” to verify it.':'Not connected yet — “Finish & Generate QR Code” will not upload anything until an endpoint is set.'}</div><form class="form" id="cf2">
 <label class="l">Upload endpoint (HTTPS, accepts POST multipart)</label><input type="text" id="ce" placeholder="https://photos.yourdomain.com/upload" value="${esc(c.endpoint)}">
 <label class="l">Access token (optional, sent as Bearer)</label><input type="text" id="ct2" value="${esc(c.token)}"><small>Stored in this browser only. A token in a web app is visible to anyone using it, so treat it as a light spam guard, not a secret.</small>
 <label class="l">Published Natabooth address (optional)</label><input type="text" id="cb" placeholder="https://… (used only if the server returns no download page)" value="${esc(c.appBase)}">
 <label class="l">Default link validity</label><select id="ch">${EXPIRY.map(e=>`<option value="${e[0]}" ${e[0]==c.hours?'selected':''}>${e[1]}</option>`).join('')}</select>
 <div class="actions"><button class="btn primary" type="submit">Save settings</button><button class="btn" type="button" id="tc2">Test connection</button></div></form></div>
 <div class="panel" style="margin-top:16px"><h3>What the server must do</h3><ol style="padding-left:20px;font-size:14px"><li><code>POST</code> the endpoint with form fields <code>file</code> (PNG) and <code>hours</code> (24, 72 or 168).</li><li>Store the PNG in cloud storage under an unguessable id, and delete or refuse it after the hours pass.</li><li>Reply JSON: <code>{ "id", "url" (public https PNG), "pageUrl" (optional https download page), "expiresAt" (ISO date) }</code>.</li><li>Allow CORS from the Natabooth origin and serve the image publicly over https.</li></ol>
 <p style="font-size:14px;margin-top:8px">Below is a ready example for Cloudflare Workers + R2 (also serves the pink download page the QR opens). Select the text to copy it.</p><textarea readonly rows="12" style="font:12px monospace" id="wk"></textarea></div>`;
 $('#wk').value=WORKER;$('#wk').onclick=e=>e.target.select();
 $('#cf2').onsubmit=e=>{e.preventDefault();const v=$('#ce').value.trim();if(v&&!isPublicHttps(v)){toast('Endpoint must be a public https URL');return}saveCfg({endpoint:v,token:$('#ct2').value.trim(),appBase:$('#cb').value.trim(),hours:+$('#ch').value});toast('Cloud settings saved ♥');cloudAdmin(m)};
 $('#tc2').onclick=async()=>{const v=$('#ce').value.trim();if(!isPublicHttps(v)){toast('Enter a public https endpoint first');return}try{const r=await fetch(v,{method:'OPTIONS'});toast(r.ok||r.status===204?'Endpoint reachable ♥':'Server answered '+r.status)}catch(e){toast('Cannot reach it (network or CORS)')}}}

/* ========== boot ========== */
(async()=>{try{await seed();await refreshCats();await route()}catch(e){console.error(e);$('#app').innerHTML=`<div class="page"><div class="empty"><h3>Storage unavailable</h3><p>${esc(e.message||e)}. Natabooth needs browser storage (IndexedDB) to keep frames.</p></div></div>`}
 setTimeout(()=>$('#loader').classList.add('off'),350)})();
