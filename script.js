const items=files.map((src,i)=>{const img=new Image();img.src=src;return {img,src,i,z:1}});
const c=document.querySelector("canvas"),g=c.getContext("2d"),intro=document.querySelector("#intro"),track=document.querySelector("#track"),modal=document.querySelector("#modal"),large=document.querySelector("#viewer3d");
const HOLD = 0.50; // 중앙 정지 비율 (0~0.8)
let STEP,CYCLE,looped=false;
let dragShift=0, shownShift=0, gesture=null, suppressClick=false;
let W,H,D,S,G,T,L,scroll=window.scrollY,mouse=null,hover=null,hits=[],saved=0;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function resize(){W=c.clientWidth;H=c.clientHeight;D=Math.min(devicePixelRatio,2);c.width=W*D;c.height=H*D;S=Math.min(H*.36,W*.23);G=S*2.5;L=0;STEP=G/(1-HOLD);CYCLE=items.length*STEP;T=3*CYCLE;track.style.height=window.innerHeight+L+T+"px"}
history.scrollRestoration="manual";window.scrollTo(0,0);scroll=0;
resize();addEventListener("resize",resize);
// 정면과 측면의 경계에서 연속되는 원근 투영
function project(u){let l=W*.25,r=W*.75;if(u>=l&&u<=r)return [u,1];let e=u<l?l:r,sign=u<l?-1:1,d=Math.abs(u-e),s=1/(1-Math.min(d/(W*.6),.9));return [e+sign*d*.5*s,s]}
function room(){g.strokeStyle="white";g.lineWidth=1;g.beginPath();g.rect(W*.25,H*.23,W*.5,H*.54);for(const [a,b,x,y] of [[0,0,.25,.23],[W,0,.75,.23],[0,H,.25,.77],[W,H,.75,.77]]){g.moveTo(a,b);g.lineTo(W*x,H*y)}g.stroke()}
function draw(it,u){let ok=it.img.naturalWidth>0,r=ok?it.img.naturalWidth/it.img.naturalHeight:.8,w=S*Math.min(1,r)*it.z,h=S*Math.min(1,1/r)*it.z,a=u-w/2,b=u+w/2;if(project(b)[0]<0||project(a)[0]>W)return;
let cuts=[a,b];for(let x=a+1.5;x<b;x+=1.5)cuts.push(x);for(let x of [W*.25,W*.75])if(x>a&&x<b)cuts.push(x);cuts.sort((a,b)=>a-b);
for(let j=0;j<cuts.length-1;j++){let x=cuts[j],y=cuts[j+1],[px,s]=project(x),[qx,t]=project(y),hh=h*(s+t)/2;if(qx<0||px>W)continue;if(ok)g.drawImage(it.img,(x-a)/w*it.img.naturalWidth,0,(y-x)/w*it.img.naturalWidth,it.img.naturalHeight,px,H/2-hh/2,qx-px+.4,hh);else{g.fillStyle=["#b64a38","#cbb378","#487765","#b6a28a"][it.i%4];g.fillRect(px,H/2-hh/2,qx-px+.4,hh)}}
if(!ok){g.fillStyle="white";g.font="14px Arial";g.textAlign="center";g.fillText(String(it.i+1).padStart(2,"0"),project(u)[0],H/2)}hits.push({it,a,b,h})}
function hit(x,y){for(let k=hits.length-1;k>=0;k--){let {it,a,b,h}=hits[k];if(x<project(a)[0]||x>project(b)[0])continue;for(let j=0;j<20;j++){let m=(a+b)/2;if(project(m)[0]<x)a=m;else b=m}if(Math.abs(y-H/2)<h*project((a+b)/2)[1]/2)return it}return null}
// 스크롤 위치를 한 바퀴 단위로 재배치해 화면의 연속성을 유지
function wrapScroll(){
  if(!modal.hidden)return;
  const y=window.scrollY;
  let target=y;
  if(y>=L+2.8*CYCLE){target=y-CYCLE;looped=true;}
  else if(looped&&y<=L+0.2*CYCLE){target=y+CYCLE;}
  if(target!==y){
    window.scrollTo({top:target,behavior:"instant"});
    scroll+=window.scrollY-y;
  }
}
function galleryShift(raw){
  const n=Math.floor(raw/STEP),t=raw/STEP-n;
  const v=clamp((t-HOLD)/(1-HOLD),0,1);
  // 중앙에서 부드럽게 출발하고 도착
  return (n+v*v*(3-2*v))*G;
}
function frame(){if(modal.hidden)shownShift+=(dragShift-shownShift)*(gesture?.moved?0.35:0.095);let f=1,shift=shownShift;document.querySelector("#menu").classList.toggle("visible",f>.9);g.setTransform(D,0,0,D,0,0);g.fillStyle="black";g.fillRect(0,0,W,H);g.globalAlpha=f;room();hits=[];items.forEach(it=>{it.z+=((it===hover?1.5:1)-it.z)*.12;let period=items.length*G;let offset=((it.i*G-shift+period/2)%period+period)%period-period/2;draw(it,W/2+offset)});g.globalAlpha=1;hover=mouse&&f>.9&&modal.hidden&&!gesture?.moved?hit(mouse.x,mouse.y):null;c.style.cursor=gesture?.moved?"grabbing":hover?"pointer":"grab";requestAnimationFrame(frame)}
c.style.touchAction="pan-y";
c.onpointerdown=e=>{
 if(e.pointerType!=="mouse"||e.button!==0||!modal.hidden)return;
 suppressClick=false;
 gesture={id:e.pointerId,x:e.clientX,y:e.clientY,start:dragShift,moved:false};
 c.setPointerCapture(e.pointerId);
};
c.onpointermove=e=>{
 mouse={x:e.offsetX,y:e.offsetY};
 if(!gesture||gesture.id!==e.pointerId)return;
 const dx=e.clientX-gesture.x;
 if(Math.abs(dx)>5)gesture.moved=true;
 if(gesture.moved){dragShift=gesture.start-dx*3.0;hover=null;}
};
c.onpointerleave=()=>mouse=null;
function endGesture(e){
 if(!gesture||gesture.id!==e.pointerId)return;
 suppressClick=gesture.moved||e.type!=="pointerup";
 gesture=null;
 if(c.hasPointerCapture(e.pointerId))c.releasePointerCapture(e.pointerId);
}
c.onpointerup=endGesture;
c.onpointercancel=endGesture;
c.onlostpointercapture=endGesture;
c.onclick=e=>{if(suppressClick){suppressClick=false;return;}let it=hit(e.offsetX,e.offsetY);if(!it||!it.img.naturalWidth)return;saved=window.scrollY;mouse=null;hover=null;modal.hidden=false;document.body.style.overflow="hidden";MatchboxCollectionUI.select(it.src);Matchbox3D.open(it.img)};
function close(){if(modal.hidden)return;Matchbox3D.close();MatchboxCollectionUI.clearSelection();modal.hidden=true;document.body.style.overflow="";window.scrollTo(0,saved);mouse=null;hover=null}modal.addEventListener("click",e=>{if(e.target===modal||e.target.id==="viewer-close")close()});addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.hidden)close()});frame();

