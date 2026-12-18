(() => {
if(window.parent===window)return;
document.documentElement.classList.add('embedded');
const page=document.body.dataset.exhibit;
function send(type,extra={}){parent.postMessage({matchbox:true,type,page,...extra},location.origin);}
window.addEventListener('wheel',e=>{
 const modal=document.querySelector('#modal');
 if(modal&&!modal.hidden)return;
 if(e.shiftKey&&page==='3')return;
 if(page==='1'&&e.target.closest?.('[data-local-scroll]')&&(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)))return;
 e.preventDefault();e.stopImmediatePropagation();
 send('wheel',{delta:(e.deltaY||e.deltaX)*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)});
},{capture:true,passive:false});
window.addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==location.origin||!e.data?.matchbox)return;
 if(page==='0'&&e.data.type==='intro')window.scrollTo({top:e.data.progress*innerHeight*3.5,behavior:'instant'});
});
let touchY=null;
window.addEventListener('touchstart',e=>{touchY=e.touches[0]?.clientY??null;},{passive:true});
window.addEventListener('touchmove',e=>{if(page==='1'&&e.target.closest?.('[data-local-scroll]'))return;if(page==='2'&&e.target.closest?.('[data-motion-interaction]'))return;if(page==='3'||!document.querySelector('#modal')?.hidden&&document.querySelector('#modal'))return;if(touchY===null)return;const y=e.touches[0].clientY;send('wheel',{delta:touchY-y});touchY=y;e.preventDefault();},{passive:false});
window.addEventListener('keydown',e=>{if(!document.querySelector('#modal')?.hidden&&document.querySelector('#modal'))return;if(e.target.matches('input,button,textarea')||e.target.closest?.('[data-local-scroll]'))return;const d={PageDown:innerHeight,PageUp:-innerHeight,ArrowDown:80,ArrowUp:-80}[e.key];if(d){e.preventDefault();send('wheel',{delta:d});}});
send('ready');
})();