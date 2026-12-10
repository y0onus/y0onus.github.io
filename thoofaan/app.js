'use strict';
const $=s=>document.querySelector(s);
const PLACES={male:{n:'Malé',c:[73.5093,4.1755]},hulhumale:{n:'Hulhumalé',c:[73.5406,4.2133]},laamu:{n:'Laamu',c:[73.4983,1.8286]},kulhudhuffushi:{n:'Kulhudhuffushi',c:[73.07,6.62]}};
const STOPS=[[0,[59,111,216]],[12,[47,181,201]],[22,[90,200,90]],[32,[242,209,59]],[42,[240,121,43]],[52,[229,23,63]],[65,[176,18,154]]],LAB=['Calm','Medium','Strong','Dangerous'];
const DIRS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const mkRamp=ST=>Array.from({length:101},(_,v)=>{let a=ST[ST.length-2],b=ST[ST.length-1];for(let i=1;i<ST.length;i++)if(v<=ST[i][0]){a=ST[i-1];b=ST[i];break}const t=Math.max(0,Math.min(1,(v-a[0])/(b[0]-a[0])));return a[1].map((c,k)=>Math.round(c+(b[1][k]-c)*t))}),RAMP=mkRamp(STOPS);
const col=s=>`rgb(${RAMP[Math.min(100,Math.max(0,Math.round(s)))]})`,lvl=s=>s<20?0:s<35?1:s<50?2:3;
const MPH=0.621371; // km/h -> mph

/* indicators: each one has its own colour scale */
const MODES={wind:{n:'Wind Speed',st:STOPS,k:1,lab:LAB}};
for(const m of Object.values(MODES))m.ramp=mkRamp(m.st);
function arrowRot(){const b=map?map.getBearing():0,a=$('#arrow'),c=$('#cmp .ms');   // arrows follow the map when it is rotated
  if(a)a.style.transform=`rotate(${W.d+180-b}deg)`;if(c)c.style.transform=`rotate(${-b}deg)`}
const UNITS={kmh:{l:'km/h',f:1},mph:{l:'mph',f:MPH},kt:{l:'kt',f:0.539957}};
let unit='mph',STP,PK=null,CU={},shown=false;
const cv=s=>Math.round(s*UNITS[unit].f);
function num(id,v,suf,anim){const el=$('#'+id);if(CU[id])CU[id].kill();
  if(anim&&window.gsap){const o={v:0};el.textContent='0'+suf;
    CU[id]=gsap.to(o,{v,duration:1.2,delay:.3,ease:'power2.out',onUpdate:()=>{el.textContent=Math.round(o.v)+suf},onComplete:()=>{el.textContent=v+suf}})}
  else el.textContent=v+suf}
function showUnits(anim=false){const u=UNITS[unit].l;
  $('#unit').textContent=u;num('spd',cv(W.s),'',anim);num('gust',cv(W.g),' '+u,anim);
  if(STP!==undefined){if(STP===null)$('#stpk').textContent='Open';else num('stpk',cv(STP),' '+u,anim)}
}
const MOB=innerWidth<640,N=MOB?600:900,HN=MOB?512:1024,GW=N/3,GH=GW,G=3,NS=7,NC=24,RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const mx=l=>(l+180)/360,my=a=>.5-Math.log(Math.tan(Math.PI/4+a*Math.PI/360))/(2*Math.PI),lg=x=>x*360-180,lt=y=>360/Math.PI*Math.atan(Math.exp((.5-y)*2*Math.PI))-90;
let ROADW,RC,RS,ROADS=[],map,R=null,SB=null,SMP=null,H=null,BSRC,CO,blk,B1,B2,VX,VY,SP,SU,SV,SG,P=[],PS=1,idx=0,nowIdx=0,hr0=0,inited=false,probeLL=null,probe,timer=0,on=false,raf,last=0,frames=0,busy=false,encBusy=false,encDirty=false,W={s:18,d:240,g:28};
const mk=()=>document.createElement('canvas'),fxc=mk(),fx=fxc.getContext('2d'),hcv=mk(),hx=hcv.getContext('2d'),hoff=mk(),off=mk(),octx=off.getContext('2d',{willReadFrequently:true});
fxc.width=fxc.height=N;
const cc=mk().getContext('2d');
function gray(v){
  if(typeof v==='string'&&/^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i.test(v)){cc.fillStyle='#000';cc.fillStyle=v;const s=cc.fillStyle;let r,g,b,a=1;
    if(s[0]==='#'){r=parseInt(s.slice(1,3),16);g=parseInt(s.slice(3,5),16);b=parseInt(s.slice(5,7),16)}else{[r,g,b,a=1]=s.match(/[\d.]+/g).map(Number)}
    const y=Math.round((.3*r+.59*g+.11*b)*.92);return `rgba(${y},${y},${y},${a})`}
  return Array.isArray(v)?v.map(gray):v}

/* simple wave pattern for the sea: staggered wavy dashes, tiled */
function seaTex(layers){
  const ws=layers.filter(l=>l['source-layer']==='water'&&l.type==='fill');if(!ws.length)return;
  const S=96,c=mk();c.width=c.height=S;const x=c.getContext('2d');
  x.lineCap='round';x.lineJoin='round';x.strokeStyle='rgba(255,255,255,.24)';x.lineWidth=1.8;
  const seg=(x0,y0)=>{x.beginPath();for(let t=0;t<=48;t+=2){const px=x0+t,py=y0+3.2*Math.sin(t/48*2*Math.PI);t?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()};
  for(const dx of[-S,0,S])for(const dy of[-S,0,S]){x.save();x.translate(dx,dy);seg(24,24);seg(72,72);x.restore()}   // second row is offset half a tile
  map.addImage('sea-tex',x.getImageData(0,0,S,S),{pixelRatio:2});
  const w=ws[ws.length-1];
  map.addLayer({id:'sea-tex',type:'fill',source:w.source,'source-layer':'water',...(w.filter?{filter:w.filter}:{}),paint:{'fill-pattern':'sea-tex','fill-opacity':['interpolate',['linear'],['zoom'],5,.35,8,.9]}},'flow');   // above the heat map, under the wind streaks
}

async function initMap(){
  const c=PLACES.male;
  map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:c.c,zoom:16,pitch:40,minPitch:0,maxPitch:40,bearing:0,dragRotate:true,touchPitch:true,minZoom:5.4,maxBounds:[[68.5,-3.5],[77,9.5]],fadeDuration:0,pixelRatio:Math.min(devicePixelRatio||1,MOB?1.75:2),attributionControl:false});
  await new Promise(r=>map.on('load',r));
  const layers=map.getStyle().layers;
  for(const l of layers)for(const k in(l.paint||{}))if(k.endsWith('-color'))map.setPaintProperty(l.id,k,gray(l.paint[k]));   // black and white map
  const bl=layers.find(l=>l['source-layer']==='building');BSRC=bl.source;
  for(const l of layers){const sl=l['source-layer'];
    if(sl==='water'&&l.type==='fill')map.setPaintProperty(l.id,'fill-color','#1f2429');   // darker sea
    if(sl==='building'){if(l.type==='fill-extrusion'){map.setPaintProperty(l.id,'fill-extrusion-color','#ffffff');map.setPaintProperty(l.id,'fill-extrusion-opacity',.97)}else if(l.type==='fill')map.setPaintProperty(l.id,'fill-color','#ffffff')}}
  map.setLight({anchor:'viewport',color:'#ffffff',intensity:.4,position:[1.3,200,55]});
  CO=[[73,5],[74,5],[74,4],[73,4]];
  map.addSource('heat',{type:'image',url:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',coordinates:CO});
  map.addSource('flow',{type:'canvas',canvas:fxc,coordinates:CO,animate:true});
  map.addLayer({id:'heat',type:'raster',source:'heat',paint:{'raster-opacity':.8,'raster-fade-duration':0}},bl.id);   // both sit under the buildings
  map.addLayer({id:'flow',type:'raster',source:'flow',paint:{'raster-opacity':1,'raster-fade-duration':0}},bl.id);
  seaTex(layers);
  const T=k=>[['interpolate',['linear'],['zoom'],14.5,['literal',[2*k,3*k]],19,['literal',[10*k,14*k]]],[4*k,7*k]];
  [.6,1.4].forEach((k,n)=>{const L={id:'bshadow'+n,type:'fill',source:BSRC,'source-layer':'building',minzoom:14.5,filter:['>=',['coalesce',['get','render_height'],8],2],paint:{'fill-color':'#000','fill-opacity':.12,'fill-translate-anchor':'map','fill-translate':T(k)[0]}};
    map.addLayer(L,bl.id);if(!map.getLayer(L.id)){L.paint['fill-translate']=T(k)[1];map.addLayer(L,bl.id)}});   // stacked offsets give a soft falloff
  const nr=['!',['in',['get','class'],['literal',['rail','transit','ferry','aerialway','path','track']]]];
  map.addLayer({id:'roads-top',type:'line',source:BSRC,'source-layer':'transportation',minzoom:11,filter:['all',['==',['geometry-type'],'LineString'],nr,['!=',['get','brunnel'],'tunnel']],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-opacity':.6,'line-width':['interpolate',['linear'],['zoom'],11,.4,16,2.4,19,8]}},bl.id);
  map.addLayer({id:'bridges-top',type:'line',source:BSRC,'source-layer':'transportation',minzoom:11,filter:['all',['==',['get','brunnel'],'bridge'],nr],paint:{'line-color':'#fff','line-opacity':.95,'line-width':['interpolate',['linear'],['zoom'],11,1,16,5,19,14]}},bl.id);
  map.on('moveend',()=>{clearTimeout(map._t);map._t=setTimeout(tryBuild,300)});
  map.on('click',e=>probeAt(e.lngLat));
  map.on('rotate',arrowRot);
  tryBuild();
}
const tier=z=>z>=14.5?2:z>=13?1:0;
function view(){const c=map.getContainer(),w=c.clientWidth,h=c.clientHeight,p=[[0,0],[w,0],[0,h],[w,h]].map(q=>map.unproject(q)),xs=p.map(q=>mx(q.lng)),ys=p.map(q=>my(q.lat)),cx=xs.reduce((s,v)=>s+v)/4,cy=ys.reduce((s,v)=>s+v)/4;
  let d=Math.max(...xs.map((x,i)=>Math.hypot(x-cx,ys[i]-cy)));d=Math.min(d,Math.hypot(w,h)*.9/(512*2**map.getZoom()));   // radius around the view: same coverage at any bearing, tilt capped
  return{x0:cx-d,x1:cx+d,y0:cy-d,y1:cy+d}}
function needs(){if(!R)return true;const v=view(),z=map.getZoom();
  return Math.abs(z-R.z)>.8||tier(z)!==tier(R.z)||v.x0<R.x0||v.x1>R.x0+R.L||v.y0<R.y0||v.y1>R.y0+R.L}
function tryBuild(){if(busy)return;if(!map.areTilesLoaded()){setTimeout(tryBuild,300);return}if(needs())rebuild()}

async function rebuild(){
  busy=true;
  const {x0,x1,y0,y1}=view(),L=Math.max(x1-x0,y1-y0)*(map.getZoom()<13?1.5:1.3),cx=(x0+x1)/2,cy=(y0+y1)/2;   // zoomed out, the heat map grows to cover everything in view
  R={x0:cx-L/2,y0:cy-L/2,L,z:map.getZoom()};PS=N/(L*512*2**R.z);
  CO=[[lg(R.x0),lt(R.y0)],[lg(R.x0+L),lt(R.y0)],[lg(R.x0+L),lt(R.y0+L)],[lg(R.x0),lt(R.y0+L)]];
  buildBlock();
  if(!SB||R.x0<SB.x0||R.y0<SB.y0||R.x0+L>SB.x0+SB.L||R.y0+L>SB.y0+SB.L)await fetchSamples();
  map.getSource('flow').setCoordinates(CO);fx.clearRect(0,0,N,N);
  initParticles();apply();busy=false;
}
async function fetchSamples(){
  const S={x0:R.x0-.15*R.L,y0:R.y0-.15*R.L,L:R.L*1.3},la=[],lo=[];
  for(let j=0;j<NS;j++)for(let i=0;i<NS;i++){la.push(lt(Math.min(.99,Math.max(.01,S.y0+S.L*j/(NS-1)))).toFixed(3));lo.push(lg(S.x0+S.L*i/(NS-1)).toFixed(3))}
  SB=S;
  try{
    const j=await(await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&current=wind_speed_10m&forecast_days=4&timezone=Indian%2FMaldives&wind_speed_unit=kmh`)).json();
    const a=Array.isArray(j)?j:[j];SMP=a.map(o=>o.hourly);H=SMP[0];
    if(!inited){inited=true;idx=nowIdx=Math.max(0,H.time.indexOf((a[0].current.time||'').slice(0,13)+':00'));hr0=new Date(H.time[nowIdx]).getHours();
      const end=Math.min(H.time.length-1,nowIdx+72),s=$('#time');s.min=nowIdx;s.max=end;s.value=idx;
      {const tk=$('#tticks');tk.textContent='';const add=(t,p)=>{const e=document.createElement('span');e.textContent=t;e.style.left=p+'%';tk.append(e)};add('Now',0);
        for(let i=nowIdx+1;i<=end;i++){const d=new Date(H.time[i]),p=(i-nowIdx)/(end-nowIdx)*100;if(d.getHours()===0&&p>14&&p<94)add(d.toLocaleDateString([],{weekday:'short'}),p)}}
      const m=SMP[NC].wind_gusts_10m;let pk=nowIdx;for(let i=nowIdx;i<=end;i++)if(m[i]>m[pk])pk=i;
      PK={t:new Date(H.time[pk]).toLocaleString([],{weekday:'short',hour:'2-digit',minute:'2-digit'}),g:m[pk]};showUnits()}
    strip();
  }catch(e){SMP=null;}
}
function strip(){   // timeline track shows the selected indicator for every hour
  const s=$('#time'),m=SMP&&SMP[NC];if(!m)return;const a=+s.min,b=+s.max,st=[];
  for(let i=a;i<=b;i++)st.push(`${col(m.wind_speed_10m[i])} ${((i-a)/((b-a)||1)*100).toFixed(1)}%`);
  s.style.setProperty('--strip',`linear-gradient(90deg,${st.join(',')})`)}
function apply(){
  SU=[];SV=[];SG=[];
  for(let k=0;k<NS*NS;k++){const h=SMP&&SMP[k],s=h?h.wind_speed_10m[idx]:18,t=((h?h.wind_direction_10m[idx]:240)+180)*Math.PI/180;SU.push(Math.sin(t)*s);SV.push(-Math.cos(t)*s);SG.push(h?h.wind_gusts_10m[idx]:28)}
  W={s:Math.hypot(SU[NC],SV[NC]),d:(Math.atan2(SU[NC],-SV[NC])*180/Math.PI+540)%360,g:SG[NC]};
  if(H)$('#tlabel').textContent=new Date(H.time[idx]).toLocaleString([],{weekday:'long',hour:'2-digit',minute:'2-digit'});
  {const t=$('#time');t.style.setProperty('--p',((idx-t.min)/((t.max-t.min)||1)*100)+'%')}
  $('#dirtxt').textContent=`${DIRS[Math.round(W.d/22.5)%16]} ${Math.round(W.d)}°`;
  arrowRot();$('#cond').textContent=`${LAB[lvl(W.s)]} in open air${SMP?'':' · live data unavailable'}`;
  if(!R){showUnits();return}buildVel();{const an=!shown&&isOpen;shown=true;showUnits(an)}drawHeat();probeAt(probeLL||map.getCenter());frames=0;if(!on){on=true;last=performance.now();raf=requestAnimationFrame(tick)}
}

/* buildings -> blockage grid (in the same georeferenced space as the overlay) */
function blur(a,r){const t=new Float32Array(a.length),o=new Float32Array(a.length),n=2*r+1;
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){let s=0;for(let k=-r;k<=r;k++){const xx=x+k;if(xx>=0&&xx<GW)s+=a[y*GW+xx]}t[y*GW+x]=s/n}
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){let s=0;for(let k=-r;k<=r;k++){const yy=y+k;if(yy>=0&&yy<GH)s+=t[yy*GW+x]}o[y*GW+x]=s/n}
  return o}
function buildBlock(){
  off.width=off.height=GW;octx.clearRect(0,0,GW,GH);blk=new Uint8Array(GW*GH);ROADW=new Uint8Array(GW*GH);RC=new Float32Array(GW*GH);RS=new Float32Array(GW*GH);ROADS=[];
  if(map.getZoom()>=14.5){
    octx.fillStyle='#000';const c=GW/R.L;
    for(const f of map.querySourceFeatures(BSRC,{sourceLayer:'building'})){
      if((f.properties.render_height??8)<2)continue;
      const g=f.geometry,ps=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
      for(const po of ps){octx.beginPath();for(const ring of po)ring.forEach((p,i)=>{const X=(mx(p[0])-R.x0)*c,Y=(my(p[1])-R.y0)*c;i?octx.lineTo(X,Y):octx.moveTo(X,Y)});octx.fill('evenodd')}
    }
    const d=octx.getImageData(0,0,GW,GH).data;for(let i=0;i<blk.length;i++)blk[i]=d[i*4+3]>110?1:0;
  }
  if(map.getZoom()>=13){
    const cs=GW/R.L;
    for(const f of map.querySourceFeatures(BSRC,{sourceLayer:'transportation'})){
      const p=f.properties,cl=p.class||'';if(/rail|transit|ferry|aerialway|path|track/.test(cl)||p.brunnel==='tunnel')continue;
      const g=f.geometry,ls=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[],br=p.brunnel==='bridge',rad=br||/motorway|trunk|primary/.test(cl)?1:0;
      for(const l of ls)for(let k=1;k<l.length;k++){
        const ax=(mx(l[k-1][0])-R.x0)*cs,ay=(my(l[k-1][1])-R.y0)*cs,dx=(mx(l[k][0])-R.x0)*cs-ax,dy=(my(l[k][1])-R.y0)*cs-ay,th=Math.atan2(dy,dx),c2=Math.cos(2*th),s2=Math.sin(2*th),n=Math.ceil(Math.hypot(dx,dy)*2)+1;
        for(let t=0;t<=n;t++){const X=Math.floor(ax+dx*t/n),Y=Math.floor(ay+dy*t/n);
          for(let oy=-rad;oy<=rad;oy++)for(let ox=-rad;ox<=rad;ox++){const xx=X+ox,yy=Y+oy;if(xx<0||yy<0||xx>=GW||yy>=GH)continue;const i=yy*GW+xx;if(blk[i])continue;
            if(!ROADW[i])ROADS.push(i);if(br||ROADW[i]<2){ROADW[i]=br?2:1;RC[i]=c2;RS[i]=s2}}}
      }
    }
  }
  B1=blur(Float32Array.from(blk),2);B2=blur(Float32Array.from(blk),5);
}

/* wind field: real forecast samples, walls divert, gaps accelerate, lee sides shelter */
function buildVel(){
  const n=GW*GH;VX=new Float32Array(n);VY=new Float32Array(n);SP=new Float32Array(n);
  const hs=new Uint32Array(200);let tot=0;
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){
    const i=y*GW+x;if(blk[i])continue;
    const fi=Math.min(NS-1.001,Math.max(0,(R.x0+(x+.5)/GW*R.L-SB.x0)/SB.L*(NS-1))),fj=Math.min(NS-1.001,Math.max(0,(R.y0+(y+.5)/GH*R.L-SB.y0)/SB.L*(NS-1)));
    const i0=fi|0,j0=fj|0,ax=fi-i0,ay=fj-j0,q=j0*NS+i0,w0=(1-ax)*(1-ay),w1=ax*(1-ay),w2=(1-ax)*ay,w3=ax*ay;
    const wx=SU[q]*w0+SU[q+1]*w1+SU[q+NS]*w2+SU[q+NS+1]*w3,wy=SV[q]*w0+SV[q+1]*w1+SV[q+NS]*w2+SV[q+NS+1]*w3,s=Math.hypot(wx,wy)||1e-6,ux=wx/s,uy=wy/s;
    const xl=Math.max(0,x-1),xr=Math.min(GW-1,x+1),yu=Math.max(0,y-1),yd=Math.min(GH-1,y+1);
    const gx=(B1[y*GW+xr]-B1[y*GW+xl])/2,gy=(B1[yd*GW+x]-B1[yu*GW+x])/2,gm=Math.hypot(gx,gy);
    const rw=ROADW[i];let vx=ux,vy=uy;
    if(gm>1e-4){const nx=gx/gm,ny=gy/gm,d=vx*nx+vy*ny;if(d>0){const k=Math.min(1,gm*5);vx-=nx*d*k;vy-=ny*d*k}vx-=gx*1.2;vy-=gy*1.2}
    if(rw){const th=Math.atan2(RS[i],RC[i])/2,rx=Math.cos(th),ry=Math.sin(th),sg=(vx*rx+vy*ry)>=0?1:-1,kk=rw===2?.35:Math.min(.6,B2[i]*1.2),sp=Math.hypot(vx,vy);vx=vx*(1-kk)+sg*rx*sp*kk;vy=vy*(1-kk)+sg*ry*sp*kk}   // roads steer the air along them
    const a2=rw?(1+RC[i]*(ux*ux-uy*uy)+RS[i]*2*ux*uy)/2:0;   // 1 = wind runs along the road, 0 = across it
    let sh=0;for(let k=1;k<=8;k++){const sx=Math.round(x-ux*k*1.5),sy=Math.round(y-uy*k*1.5);if(sx>=0&&sy>=0&&sx<GW&&sy<GH&&blk[sy*GW+sx])sh+=1-k/10}
    if(rw===2)sh=0;   // bridges have no shelter
    let m=(1+0.9*Math.min(1,B2[i]*2.2))*(1-0.5*Math.min(1,sh/3));
    if(rw===1)m*=1+0.3*a2*Math.min(1,B2[i]*2.5);else if(rw===2)m*=1.18+0.3*(1-a2);   // road channelling, bridge exposure plus crosswind
    m*=s;
    VX[i]=vx*m;VY[i]=vy*m;SP[i]=Math.hypot(VX[i],VY[i]);
    if(B2[i]>.12||rw){hs[Math.min(199,SP[i]|0)]++;tot++}
  }
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x;if(!blk[i])continue;let m=0;
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=GW||yy>=GH)continue;const j=yy*GW+xx;if(!blk[j]&&SP[j]>m)m=SP[j]}
    SP[i]=m||W.s}
  let a=0,p=W.s;if(tot>40){for(let v=0;v<200;v++){a+=hs[v];if(a>=tot*.95){p=v;break}}}
  STP=tot>40?p:null;
}
function drawHeat(){
  hoff.width=hoff.height=GW;const c=hoff.getContext('2d'),im=c.createImageData(GW,GH),d=im.data,ef=GW*.07,M=MODES.wind,F=SP;
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x,r=M.ramp[Math.min(100,(F[i]*M.k)|0)];d[i*4]=r[0];d[i*4+1]=r[1];d[i*4+2]=r[2];d[i*4+3]=255*Math.min(1,Math.min(x,y,GW-1-x,GH-1-y)/ef)}
  c.putImageData(im,0,0);hcv.width=hcv.height=HN;hx.imageSmoothingQuality='high';hx.drawImage(hoff,0,0,HN,HN);pushHeat(CO);
}
function pushHeat(co){
  if(encBusy){encDirty=true;return}encBusy=true;
  hcv.toBlob(b=>{const u=URL.createObjectURL(b);map.getSource('heat').updateImage({url:u,coordinates:co});setTimeout(()=>URL.revokeObjectURL(u),4000);encBusy=false;if(encDirty){encDirty=false;pushHeat(CO)}},'image/png');
}

/* particles drawn in overlay space, under the buildings */
function spawn(p){if(ROADS.length&&Math.random()<.3){const i=ROADS[Math.random()*ROADS.length|0];p.x=((i%GW)+Math.random())*G;p.y=(((i/GW)|0)+Math.random())*G}else for(let t=0;t<8;t++){p.x=Math.random()*N;p.y=Math.random()*N;if(!blk[((p.y/G)|0)*GW+((p.x/G)|0)])break}p.age=0;p.life=70+Math.random()*110}
function initParticles(){P=Array.from({length:Math.min(4500,(N*N/650)|0)},()=>{const p={};spawn(p);p.age=Math.random()*p.life;return p})}
function tick(now){
  if(!R){on=false;return}if(MOB&&now-last<30){raf=requestAnimationFrame(tick);return}const dt=Math.min(3,(now-last)/16.7);last=now;frames++;
  if(!RM){fx.globalCompositeOperation='destination-out';fx.fillStyle='rgba(0,0,0,.07)';fx.fillRect(0,0,N,N);fx.globalCompositeOperation='source-over'}
  const q=new Path2D(),k=.05*dt*PS;
  for(const p of P){
    const cx=(p.x/G)|0,cy=(p.y/G)|0,i=cy*GW+cx;
    if(cx<0||cy<0||cx>=GW||cy>=GH||blk[i]||p.age>p.life){spawn(p);continue}
    const nx=p.x+VX[i]*k,ny=p.y+VY[i]*k;q.moveTo(p.x,p.y);q.lineTo(nx,ny);p.x=nx;p.y=ny;p.age+=dt;
  }
  fx.lineWidth=Math.max(1.2,1.8*PS);fx.lineCap='round';fx.strokeStyle='rgba(255,255,255,.95)';fx.stroke(q);
  if(RM&&frames>120){on=false;return}
  raf=requestAnimationFrame(tick);
}

/* interaction */
function probeAt(ll){
  if(!SP||!R)return;probeLL=ll;const X=(mx(ll.lng)-R.x0)/R.L*GW,Y=(my(ll.lat)-R.y0)/R.L*GH;
  if(X<0||Y<0||X>=GW||Y>=GH)return;const i=(Y|0)*GW+(X|0);
  if(!probe){const el=document.createElement('div');el.className='pin';el.innerHTML='<span class="ms">near_me</span><b id="pinlbl"></b>';probe=new maplibregl.Marker({element:el})}
  probe.setLngLat(ll).addTo(map);
  if(blk[i]){$('#pinlbl').textContent='Building';$('#sum').textContent='That spot is inside a building.';return}
  const s=SP[i],pc=Math.round((s/W.s-1)*100);
  $('#pinlbl').textContent=`${cv(s)} ${UNITS[unit].l}`;$('#dot').style.background=col(s);
  $('#sum').textContent=`Here: ${cv(s)} ${UNITS[unit].l}, ${LAB[lvl(s)]}. ${pc>5?pc+'% faster than open air.':pc<-5?Math.abs(pc)+'% slower than open air.':'About the same as open air.'}${ROADW[i]===2?' This is a bridge, fully exposed.':ROADW[i]===1?' On a road: air channels along it.':''}`;
}
const ul=$('#units');
Object.entries(UNITS).forEach(([k,v])=>{const b=document.createElement('button');b.type='button';b.textContent=v.l;b.setAttribute('aria-pressed',k===unit);
  b.onclick=()=>{unit=k;ul.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));showUnits();if(probeLL)probeAt(probeLL)};ul.append(b)});
const pl=$('#places');
const PALM='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22Q12 16 14 10"/><path d="M14 10Q10 4.500 5 6.500"/><path d="M14 10Q13 5 17.500 3"/><path d="M14 10Q18 6.500 21.500 8.500"/><path d="M14 10Q9.500 9 7 13.500"/><path d="M14 10Q18 10.500 19 15"/></svg>';
Object.entries(PLACES).filter(([k])=>k!=='kulhudhuffushi').forEach(([k,v])=>{const b=document.createElement('button');b.type='button';{const ic=document.createElement('span');if(k==='laamu'){ic.className='ico';ic.innerHTML=PALM}else{ic.className='ms';ic.textContent=({male:'location_on',hulhumale:'apartment'})[k]||'place'}b.append(ic,v.n)}b.setAttribute('aria-pressed',k==='male');
  b.onclick=()=>{pl.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));probeLL=null;map.flyTo({center:v.c,zoom:16,essential:true})};pl.append(b)});
/* search: atolls + islands, with live suggestions */
const nz=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const ATOLLS=[['Haa Alif Atoll','ihavandhippolhu north thiladhunmathi',73,6.95],['Haa Dhaalu Atoll','south thiladhunmathi',73.07,6.6],['Shaviyani Atoll','north miladhunmadulu',73.35,6.2],['Noonu Atoll','south miladhunmadulu',73.4,5.85],['Raa Atoll','north maalhosmadulu',72.95,5.55],['Baa Atoll','south maalhosmadulu',73,5.1],['Lhaviyani Atoll','faadhippolhu',73.45,5.45],['Kaafu Atoll','male north south',73.5,4.2],['Alif Alif Atoll','north ari',72.85,4.15],['Alif Dhaal Atoll','south ari',72.8,3.7],['Vaavu Atoll','felidhoo',73.45,3.5],['Meemu Atoll','mulaku',73.5,3],['Faafu Atoll','north nilandhe',72.95,3.15],['Dhaalu Atoll','south nilandhe',72.95,2.8],['Thaa Atoll','kolhumadulu',73.1,2.3],['Laamu Atoll','hadhdhunmathi',73.4983,1.8286],['Gaafu Alif Atoll','north huvadhu',73.4,.65],['Gaafu Dhaalu Atoll','south huvadhu',73.15,.5],['Gnaviyani Atoll','fuvahmulah',73.4235,-.2985],['Addu Atoll','addu city seenu',73.1,-.65]];
const ISLES=[['Malé','Kaafu Atoll',...PLACES.male.c],['Hulhumalé','Kaafu Atoll',...PLACES.hulhumale.c],['Maafushi','Kaafu Atoll',73.4907,3.9421],['Kulhudhuffushi','Haa Dhaalu Atoll',...PLACES.kulhudhuffushi.c],['Naifaru','Lhaviyani Atoll',73.3667,5.4442],['Eydhafushi','Baa Atoll',73.0711,5.1017],['Mahibadhoo','Alif Dhaal Atoll',72.9703,3.7739],['Thinadhoo','Gaafu Dhaalu Atoll',72.9964,.5328],['Hithadhoo','Addu Atoll',73.0867,-.6],['Fuvahmulah','Gnaviyani Atoll',73.4235,-.2985]];
const LOCAL=[...ATOLLS.map(([n,al,x,y])=>({n,sub:'Atoll',k:nz(n+' '+al),c:[x,y],z:10,ic:'workspaces'})),...ISLES.map(([n,s,x,y])=>({n,sub:s,k:nz(n+' '+s),c:[x,y],z:16,ic:'location_on'}))];
function lsearch(q){const tk=q.split(/\s+/),out=[];
  for(const it of LOCAL){const nm=nz(it.n),w=it.k.split(' ');
    const s=nm.startsWith(q)?0:tk.every(t=>w.some(x=>x.startsWith(t)))?1:it.k.includes(q)?2:-1;if(s>=0)out.push([s,it])}
  return out.sort((a,b)=>a[0]-b[0]).slice(0,5).map(a=>a[1])}
const qi=$('#q'),sg=$('#sugg');let items=[],act=-1,tmr=0,ctl=null,tok=0;
function closeS(){sg.hidden=true;act=-1;qi.setAttribute('aria-expanded','false');qi.removeAttribute('aria-activedescendant')}
function render(msg){sg.textContent='';act=-1;qi.removeAttribute('aria-activedescendant');
  items.forEach((it,i)=>{const li=document.createElement('li'),ic=document.createElement('span'),tx=document.createElement('span'),b=document.createElement('b'),s=document.createElement('small');
    li.id='s'+i;li.setAttribute('role','option');ic.className='ms';ic.textContent=it.ic;b.textContent=it.n;s.textContent=it.sub;tx.append(b,s);li.append(ic,tx);
    li.onmousedown=e=>e.preventDefault();li.onclick=()=>go(it);sg.append(li)});
  if(!items.length&&msg){const li=document.createElement('li');li.className='empty';li.setAttribute('role','presentation');li.textContent=msg;sg.append(li)}
  const show=Boolean(items.length||msg);sg.hidden=!show;qi.setAttribute('aria-expanded',String(show))}
function go(it){closeS();qi.value=it.n;qi.blur();tok++;clearTimeout(tmr);
  pl.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',false));probeLL=null;
  map.flyTo({center:it.c,zoom:it.z,essential:true});openS(false);if(MOB)setMenu(false)}
async function remote(q){ctl?.abort();ctl=new AbortController();
  try{const j=await(await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=15&language=en&format=json&countryCode=MV`,{signal:ctl.signal})).json();
    return(j.results||[]).filter(r=>r.country_code==='MV').map(r=>({n:r.name,sub:r.admin1||'Maldives',c:[r.longitude,r.latitude],z:16,ic:'location_on'}))}catch(e){return[]}}
qi.addEventListener('input',()=>{const raw=qi.value.trim(),q=nz(raw);tok++;clearTimeout(tmr);
  if(!q){items=[];render();return}
  items=lsearch(q);render();if(q.length<2)return;
  const my=tok;tmr=setTimeout(async()=>{const r=await remote(raw);if(my!==tok)return;const seen=new Set(items.map(i=>nz(i.n)+'|'+nz(i.sub)));
    const extra=r.filter(i=>{const k=nz(i.n)+'|'+nz(i.sub);if(seen.has(k))return false;seen.add(k);
      return!items.some(l=>nz(l.n)===nz(i.n)&&Math.abs(l.c[0]-i.c[0])<.1&&Math.abs(l.c[1]-i.c[1])<.1)});
    items=items.concat(extra).slice(0,7);render('No islands or atolls found')},250)});
qi.addEventListener('focus',()=>{if(items.length)render()});
qi.addEventListener('keydown',e=>{const n=items.length;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!n)return;e.preventDefault();act=(act+(e.key==='ArrowDown'?1:-1)+n)%n;
    [...sg.children].forEach((li,i)=>li.classList.toggle('on',i===act));const li=sg.children[act];qi.setAttribute('aria-activedescendant',li.id);li.scrollIntoView({block:'nearest'})}
  else if(e.key==='Enter'){if(n){e.preventDefault();go(items[Math.max(0,act)])}}
  else if(e.key==='Escape'){if(sg.hidden)openS(false);else closeS()}});
document.addEventListener('click',e=>{if(!$('#search').contains(e.target))closeS()});
/* indicators, map controls, full screen, bottom sheet */
const how=$('#how');
function openS(on){document.body.classList.toggle('searching',on);$('#sbtn').setAttribute('aria-expanded',on);
  if(on)qi.focus({preventScroll:true});else{qi.blur();qi.value='';items=[];tok++;clearTimeout(tmr);render()}}
$('#sbtn').onclick=()=>openS(!document.body.classList.contains('searching'));$('#sclose').onclick=()=>openS(false);
$('#zin').onclick=()=>map.zoomIn();$('#zout').onclick=()=>map.zoomOut();
$('#cmp').onclick=()=>map.easeTo({bearing:0,pitch:40});
function imm(on){document.body.classList.toggle('imm',on);
  if(on){const d=document.documentElement;if(d.requestFullscreen)d.requestFullscreen().catch(()=>{})}else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  setTimeout(()=>map.resize(),200)}
$('#fs').onclick=()=>imm(true);$('#exit').onclick=()=>imm(false);
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)document.body.classList.remove('imm')});
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('imm'))imm(false)});
$('#grab').onclick=()=>{const m=how.classList.toggle('min');$('#grab').setAttribute('aria-expanded',!m)};
const setSh=()=>document.documentElement.style.setProperty('--sh',(innerHeight-how.getBoundingClientRect().top)+'px');   // menu sits just above the sheet
new ResizeObserver(setSh).observe(how);addEventListener('resize',setSh);setSh();
let pend=0;$('#time').addEventListener('input',e=>{idx=+e.target.value;cancelAnimationFrame(pend);pend=requestAnimationFrame(apply)});
const pn=$('#panel'),mb=$('#menu');let isOpen=true;
function setMenu(open,anim=true){
  isOpen=open;mb.setAttribute('aria-expanded',open);document.body.classList.toggle('menu-open',open);
  const ic=mb.firstElementChild,g=window.gsap&&anim&&!RM;ic.textContent=open?'close':'menu';
  if(g){gsap.killTweensOf(pn);gsap.fromTo(ic,{rotate:open?-90:90,scale:.6},{rotate:0,scale:1,duration:.4,ease:'back.out(2.5)'})}
  if(open){pn.classList.remove('closed');if(R)showUnits(true);   // numbers count up on open
    if(g){gsap.fromTo(pn,{y:28,autoAlpha:0,scale:.95,transformOrigin:'50% 100%'},{y:0,autoAlpha:1,scale:1,duration:.55,ease:'back.out(1.5)',clearProps:'transform'});
      gsap.from(pn.children,{y:16,autoAlpha:0,duration:.4,stagger:.06,delay:.12,ease:'power2.out',clearProps:'opacity,visibility,transform'});
      gsap.from('#panel .stat',{scale:.7,duration:.45,stagger:.08,delay:.25,ease:'back.out(2)',clearProps:'transform'})}
    else{pn.style.opacity='';pn.style.visibility=''}
  }else if(g)gsap.to(pn,{y:20,autoAlpha:0,scale:.96,duration:.28,ease:'power2.in',onComplete:()=>{pn.classList.add('closed');gsap.set(pn,{clearProps:'transform'})}});
  else pn.classList.add('closed');
}
mb.onclick=()=>setMenu(!isOpen);
/* swipe down on the menu to close it (follows the finger, snaps back if the swipe is short) */
{let y0=0,dy=0,live=false;
  const snap=()=>{pn.style.transition='transform .2s';pn.style.transform='';setTimeout(()=>{pn.style.transition=''},220)};
  pn.addEventListener('touchstart',e=>{if(e.touches.length!==1||pn.scrollTop>0)return;y0=e.touches[0].clientY;dy=0;live=true;pn.style.transition='none'},{passive:true});
  pn.addEventListener('touchmove',e=>{if(!live)return;dy=Math.max(0,e.touches[0].clientY-y0);pn.style.transform=dy?`translateY(${dy*.9}px)`:''},{passive:true});
  pn.addEventListener('touchend',()=>{if(!live)return;live=false;
    if(dy>70){pn.style.transition='transform .2s ease-in,opacity .2s';pn.style.transform='translateY(140px)';pn.style.opacity='0';
      setTimeout(()=>{pn.style.transition=pn.style.transform=pn.style.opacity='';setMenu(false,false)},200)}else snap()});
  pn.addEventListener('touchcancel',()=>{if(live){live=false;snap()}})}
MOB?setMenu(false,false):setMenu(true);
initMap();
