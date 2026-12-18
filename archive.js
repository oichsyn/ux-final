history.scrollRestoration = "manual";
const archive = document.querySelector("#archive");
const grid = document.querySelector("#archive-grid");
const intro = document.querySelector("#intro");
const menu = document.querySelector("#menu");
const modal = document.querySelector("#modal");
const large = document.querySelector("#large");
const detailNumber = document.querySelector("#archive-detail-number");
const detailHeading = document.querySelector("#archive-detail-heading");
const detailTitle = document.querySelector("#archive-detail-title");
const detailEnglish = document.querySelector("#archive-detail-english");
const detailMeta = document.querySelector("#archive-detail-meta");
const detailBody = document.querySelector("#archive-detail-body");
const detailText = document.querySelector("#archive-detail-scroll");
const track = document.querySelector("#archive-track");
const META_FIELDS = [["period","추정 시기"],["location","사용 지역"],["category","사용처"]];
function detailFor(index){
  const catalog = typeof descriptions === "object" && descriptions ? descriptions : {};
  const padded = String(index + 1).padStart(2, "0");
  const entry = catalog[padded] ?? catalog[String(index + 1)] ?? catalog[index + 1];
  const source = entry && typeof entry === "object" ? entry : {};
  let title = String(source.title || "").trim();
  let english = String(source.english || "").trim();
  const titleMark = " | ";
  const titleCut = title.indexOf(titleMark);
  if(titleCut !== -1){
    const original = title.slice(titleCut + titleMark.length).trim();
    title = title.slice(0, titleCut).trim();
    if(!english) english = original;
  }
  const body = String(source.body || "").trim();
  const meta = META_FIELDS.flatMap(([key,label])=>{
    const value = String(source[key] || "").trim();
    return value ? [[label,value]] : [];
  });
  return {padded, title, english, body, meta};
}
function openDetail(src, index){
  const info = detailFor(index);
  const names = [info.title, info.english].filter(Boolean).join(", ");
  large.src = src;
  large.alt = names ? `성냥갑 ${index + 1}, ${names}` : `성냥갑 ${index + 1}`;
  detailNumber.textContent = info.padded;
  detailTitle.textContent = info.title;
  detailTitle.hidden = !info.title;
  detailEnglish.textContent = info.english;
  detailEnglish.hidden = !info.english;
  detailHeading.hidden = !info.title && !info.english;
  detailMeta.replaceChildren(...info.meta.flatMap(([label,value])=>{
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    return [dt,dd];
  }));
  detailMeta.hidden = info.meta.length === 0;
  detailBody.textContent = info.body;
  detailBody.hidden = !info.body;
  detailText.scrollTop = 0;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}
const MAX_ZOOM = 1.75;
const DRIFT_SPEED = 0.65;
const DRIFT_RANGE = 0.38;
let hovered = null;
let paused = false;
const playback = document.createElement("button");
playback.type = "button";
playback.id = "archive-playback";
function updatePlayback(){
  playback.dataset.paused = String(paused);
  playback.setAttribute("aria-label", paused ? "유영 재생" : "유영 일시정지");
  playback.title = paused ? "재생" : "일시정지";
}
playback.addEventListener("click",()=>{
  paused = !paused;
  updatePlayback();
});
updatePlayback();
archive.append(playback);
const cells = files.map((src,i)=>{
  const button=document.createElement("button");
  button.className="archive-cell";
  button.type="button";
  button.setAttribute("aria-label",`성냥갑 ${i+1} 확대`);
  const img=document.createElement("img");
  img.src=src; img.alt=`성냥갑 ${i+1}`;
  button.append(img); grid.append(button);
  button.onclick=()=>{if(!img.naturalWidth)return; openDetail(src, i);};
  button.addEventListener("pointerenter",()=>{hovered=button;});
  button.addEventListener("pointerleave",()=>{if(hovered===button)hovered=null;});
  return button;
});
const motion=cells.map((b,i)=>({b,t:i*2.399,rate:.55+(i%9)*.055,speed:1}));
let last=0;
function drift(now){
  const dt=last?Math.min((now-last)/1000,.05):0;
  last=now;
  const cw=grid.clientWidth/7, ch=grid.clientHeight/Math.ceil(files.length/7);
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  motion.forEach((m,i)=>{
    const active=m.b===hovered||m.b.matches(":focus-visible");
    const target=active||paused||!modal.hidden||archive.inert||reduced?0:1;
    m.speed=active?0:m.speed+(target-m.speed)*Math.min(1,dt*4);
    if(target===0&&!active)m.speed=0;
    m.t+=dt*DRIFT_SPEED*m.rate*m.speed;
    const x=Math.sin(m.t)*cw*DRIFT_RANGE;
    const y=Math.sin(m.t*.83+i*1.7)*ch*DRIFT_RANGE;
    m.b.style.transform=`translate3d(${x}px,${y}px,0)`;
    m.b.style.setProperty("--zoom",active?MAX_ZOOM:1);
    m.b.style.zIndex=active?100:1+i%5;
  });
  requestAnimationFrame(drift);
}
grid.addEventListener("pointerleave",()=>{hovered=null;});
requestAnimationFrame(drift);
function close(){modal.hidden=true;document.body.style.overflow="";}
modal.addEventListener("click",e=>{if(e.target===modal)close();});
document.querySelector("#archive-detail-close").addEventListener("click",close);
addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.hidden)close();});
let L=innerHeight*3.5,scroll=0;
function resize(){L=innerHeight*3.5;track.style.height=(innerHeight+L)+"px";grid.style.gridTemplateRows=`repeat(${Math.ceil(files.length/7)},minmax(0,1fr))`;}
resize();addEventListener("resize",resize);
function jump(y){window.scrollTo({top:y,behavior:"instant"});scroll=y;}
const reload=performance.getEntriesByType("navigation")[0]?.type==="reload";
if(reload){history.replaceState(null,"",location.pathname+location.search);jump(0);}
else if(location.hash==="#archive")jump(L);
else jump(0);
menu.querySelector("nav a").addEventListener("click",e=>{e.preventDefault();window.scrollTo({top:L,behavior:"smooth"});});
menu.querySelector(".brand").addEventListener("click",e=>{e.preventDefault();history.replaceState(null,"",location.pathname+location.search);window.scrollTo({top:0,behavior:"smooth"});});
function frame(){
 if(modal.hidden)scroll+=(window.scrollY-scroll)*.04;
 const f=Math.max(0,Math.min(1,scroll/L));
 intro.style.transform=`translateX(${-f*innerWidth}px)`;
 intro.style.opacity=1-f;
 archive.style.opacity=f;
 const ready=f>.9;
 archive.inert=!ready;archive.style.pointerEvents=ready?"auto":"none";
 menu.classList.toggle("visible",ready);
 requestAnimationFrame(frame);
}
frame();
