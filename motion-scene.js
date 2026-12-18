const stage=document.querySelector('#motion-stage');
const host=document.querySelector('#motion-scene');
const empty=document.querySelector('#motion-empty');
const count=document.querySelector('#motion-count');
const note=document.querySelector('#motion-instruction');
const status=document.querySelector('#motion-status');
const charge=document.querySelector('#motion-charge');
const chargeFill=document.querySelector('#motion-charge-fill');
const buttons=[...document.querySelectorAll('#motion-menu button')];
const quantity=document.querySelector('#motion-quantity');
const add=document.querySelector('#motion-add');
const subtract=document.querySelector('#motion-subtract');
const amount=document.querySelector('#motion-amount');
const amountLabel=document.querySelector('#motion-amount-label');
const store=window.MatchboxCollection;
const assets=window.MatchboxMotionAssets;
const engine=new window.MatchboxMotionEngine(store.get(),Math.max(.25,stage.clientWidth/Math.max(1,stage.clientHeight)));
const instructions={
  float:'',
  follow:'',
  burst:'길게 누르기',
  kaleidoscope:''
};
const rgb=c=>'rgb('+c.join(',')+')';
const textureUrl=id=>'motion-assets/'+id+'.webp';
const fov=42;
const cameraZ=1/Math.tan(fov*Math.PI/360);
let selectedCount=engine.ids.length;
let lastHud='';
function updateHud(force=false){
  const message=engine.mode==='burst'&&engine.phase==='scattered'?'클릭하여 다시 모으기':engine.mode==='burst'&&engine.phase==='charging'?'마우스를 놓아 폭발시키기':instructions[engine.mode];  const state=engine.mode==='burst'?(engine.phase==='charging'?'CHARGING':engine.phase==='scattered'?'SCATTERED':'ASSEMBLED'):'';
  const hud=[engine.mode,engine.phase,message,state,selectedCount,engine.amount].join('|');
  if(force||hud!==lastHud){
    note.textContent=selectedCount?message:'';
    status.textContent=selectedCount?(engine.mode==='kaleidoscope'?engine.objects.length+' OBJECTS':state):'';
    count.textContent=String(selectedCount).padStart(2,'0')+' COLLECTED';
    stage.dataset.mode=engine.mode;stage.dataset.phase=engine.phase;
    empty.hidden=selectedCount!==0;
    quantity.hidden=selectedCount===0;
    amount.textContent=String(engine.amount).padStart(2,'0');
    amountLabel.textContent=engine.mode==='kaleidoscope'?'PER SECTOR':'OBJECTS';
    add.disabled=!selectedCount||engine.amount>=engine.maxAmount;
    subtract.disabled=!selectedCount||engine.amount<=1;
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.mode===engine.mode));
    lastHud=hud;
  }
  charge.hidden=!selectedCount||engine.mode!=='burst'||engine.phase!=='charging';
  if(!charge.hidden)chargeFill.style.width=(engine.charge*100).toFixed(1)+'%';
}
buttons.forEach(button=>button.addEventListener('click',()=>{
  engine.setMode(button.dataset.mode);updateHud(true);
}));
add.addEventListener('click',()=>{engine.changeAmount(1);updateHud(true);});
subtract.addEventListener('click',()=>{engine.changeAmount(-1);updateHud(true);});
function syncCollection(ids){
  engine.setCollection(ids);selectedCount=engine.ids.length;updateHud(true);
}
store.subscribe(syncCollection);
window.addEventListener('pageshow',()=>syncCollection(store.get()));
window.addEventListener('focus',()=>syncCollection(store.get()));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncCollection(store.get());});
updateHud(true);
let activePointer=null;
function locate(e){
  const rect=stage.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  engine.move(((e.clientX-rect.left)/rect.width*2-1)*engine.aspect,1-(e.clientY-rect.top)/rect.height*2,true);
}
stage.addEventListener('pointermove',locate);
stage.addEventListener('pointerleave',()=>{if(activePointer===null)engine.leave();});
stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||!selectedCount||e.target.closest('a'))return;
  locate(e);
  if(engine.mode==='burst'){
    activePointer=e.pointerId;stage.setPointerCapture(e.pointerId);engine.down();updateHud(true);
  }
});
function release(e,cancel=false){
  if(activePointer!==e.pointerId)return;
  activePointer=null;engine.up(cancel);
  if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
  if(e.pointerType!=='mouse')engine.leave();
  updateHud(true);
}
stage.addEventListener('pointerup',e=>release(e));
stage.addEventListener('pointercancel',e=>release(e,true));
stage.addEventListener('lostpointercapture',e=>release(e,true));
stage.addEventListener('keydown',e=>{
  if(engine.mode==='burst'&&(e.code==='Space'||e.key==='Enter')&&!e.repeat){e.preventDefault();engine.down();}
});
stage.addEventListener('keyup',e=>{
  if(e.code==='Space'||e.key==='Enter'){if(engine.held){e.preventDefault();engine.up();}}
});
stage.addEventListener('blur',()=>{if(engine.held){engine.up(true);updateHud(true);}});
window.addEventListener('blur',()=>{engine.up(true);engine.leave();});

/* CSS 3D rendering is available immediately and remains a fallback on devices
   without WebGL or access to the existing Three.js CDN. */
function makeCSSRenderer(){
  const world=document.createElement('div');world.className='motion-css-world';
  host.append(world);
  const nodes=new Map();
  let half=1;
  function make(o){
    const spec=assets[o.id];if(!spec)return null;
    const w=100*Math.min(1,spec.ratio),h=100*Math.min(1,1/spec.ratio),d=Math.min(w,h)*.19;
    const box=document.createElement('div');box.className='motion-css-box';box.style.width=w+'px';box.style.height=h+'px';
    function face(fw,fh,transform,color,kind){
      const el=document.createElement('div');el.className='motion-css-face';
      Object.assign(el.style,{width:fw+'px',height:fh+'px',transform:'translate(-50%,-50%) '+transform,backgroundColor:rgb(color)});
      if(kind==='front')el.style.backgroundImage='url("'+textureUrl(o.id)+'")';
      if(kind==='striker')el.style.backgroundImage='radial-gradient(circle at 30% 30%,#b89881 0px,#9c755e .5px,transparent .9px),linear-gradient(#73513e,#52392f)',el.style.backgroundSize='3px 3px,100% 100%';
      if(kind==='paper')el.style.backgroundImage='linear-gradient(120deg,rgba(255,255,255,.08),rgba(0,0,0,.11))';
      box.append(el);
    }
    const strike=[99,68,48];
    face(w,h,'translateZ('+d/2+'px)',spec.base,'front');
    face(w,h,'rotateY(180deg) translateZ('+d/2+'px)',spec.base,'paper');
    face(d,h,'rotateY(90deg) translateZ('+w/2+'px)',spec.right,'paper');
    face(d,h,'rotateY(-90deg) translateZ('+w/2+'px)',spec.ratio<1?strike:spec.left,spec.ratio<1?'striker':'paper');
    face(w,d,'rotateX(90deg) translateZ('+h/2+'px)',spec.ratio>=1?strike:spec.top,spec.ratio>=1?'striker':'paper');
    face(w,d,'rotateX(-90deg) translateZ('+h/2+'px)',spec.bottom,'paper');
    world.append(box);nodes.set(o.key,box);return box;
  }
  return {
    kind:'css',
    resize(w,h){half=Math.max(1,h/2);world.style.perspective=(half*cameraZ)+'px';},
    render(objects){
      const live=new Set();
      for(const o of objects){
        if(o.size<.002)continue;
        const el=nodes.get(o.key)||make(o);if(!el)continue;live.add(o.key);
        const scale=o.size*half/100;
        el.style.transform='translate(-50%,-50%) translate3d('+(o.x*half)+'px,'+(-o.y*half)+'px,'+(o.z*half)+'px) rotateZ('+(-o.rz)+'rad) rotateY('+(-o.ry)+'rad) rotateX('+o.rx+'rad) scale('+scale+')';
      }
      for(const [key,node] of nodes)if(!live.has(key)){node.remove();nodes.delete(key);}
    },
    dispose(){world.remove();nodes.clear();}
  };
}

/* Rounded, independently rotating matchbox models. One instanced mesh per
   source image keeps the many repetitions in BURST and KALEIDOSCOPE efficient. */
function makeWebGLRenderer(T){
  const scene=new T.Scene();
  scene.background=new T.Color(0x000000);
  const camera=new T.PerspectiveCamera(fov,1,.03,20);camera.position.z=cameraZ;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
  scene.add(new T.HemisphereLight(0xfff4e8,0x9e9487,1.3));
  const light=(color,intensity,x,y,z)=>{const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);};
  light(0xfff7ed,2.2,-3,4,5);light(0xffffff,.95,5,-1,3);light(0xffffff,.7,0,2,-4);
  const models=new Map(),loader=new T.TextureLoader();
  const dummy=new T.Object3D(),color=arr=>new T.Color().setRGB(arr[0]/255,arr[1]/255,arr[2]/255,T.SRGBColorSpace);
  function noiseTexture(striker){
    const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),data=g.createImageData(96,96);
    for(let i=0;i<96*96;i++){
      const n=Math.sin(i*15.179+4.871)*43758.5453,r=n-Math.floor(n),v=striker?Math.round(98+r*65):Math.round(205+r*50);
      data.data[i*4]=v;data.data[i*4+1]=striker?Math.round(v*.73):v;data.data[i*4+2]=striker?Math.round(v*.51):v;data.data[i*4+3]=255;
    }
    g.putImageData(data,0,0);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
  }
  const grain=noiseTexture(false),strike=noiseTexture(true);
  const strikeMat=new T.MeshStandardMaterial({map:strike,roughness:.98,bumpMap:strike,bumpScale:.003});
  function template(id){
    if(models.has(id))return models.get(id);
    const spec=assets[id];if(!spec)return null;
    const w=Math.min(1,spec.ratio),h=Math.min(1,1/spec.ratio),d=Math.min(w,h)*.19;
    const geometry=new T.BoxGeometry(w,h,d,12,12,6);
    const radius=Math.min(d*.12,w*.025,h*.025),half=[w/2,h/2,d/2];
    const pos=geometry.attributes.position,normals=geometry.attributes.normal,v=new T.Vector3(),q=new T.Vector3();
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i);
      q.set(Math.max(-half[0]+radius,Math.min(half[0]-radius,v.x)),Math.max(-half[1]+radius,Math.min(half[1]-radius,v.y)),Math.max(-half[2]+radius,Math.min(half[2]-radius,v.z)));
      v.sub(q).normalize();normals.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(radius).add(q);pos.setXYZ(i,v.x,v.y,v.z);
    }
    pos.needsUpdate=true;normals.needsUpdate=true;
    const frontMap=loader.load(textureUrl(id));frontMap.colorSpace=T.SRGBColorSpace;frontMap.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const front=new T.MeshStandardMaterial({map:frontMap,roughness:.9,emissive:0xffffff,emissiveMap:frontMap,emissiveIntensity:.12});
    const paper=arr=>new T.MeshStandardMaterial({color:color(arr),map:grain,roughness:.94,bumpMap:grain,bumpScale:.0017});
    const left=paper(spec.left),right=paper(spec.right),top=paper(spec.top),bottom=paper(spec.bottom),back=paper(spec.base);
    const materials=w>=h?[right,left,strikeMat,bottom,front,back]:[strikeMat,left,top,bottom,front,back];
    const mesh=new T.InstancedMesh(geometry,materials,384);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);
    const model={mesh,geometry,frontMap,materials:[left,right,top,bottom,back,front]};
    models.set(id,model);return model;
  }
  function render(objects){
    const sets=new Map();
    for(const o of objects){if(o.size<.002)continue;if(!sets.has(o.id))sets.set(o.id,[]);sets.get(o.id).push(o);}
    for(const id of sets.keys())template(id);
    for(const [id,model] of models){
      const group=sets.get(id)||[],mesh=model.mesh;
      mesh.count=Math.min(group.length,384);
      for(let i=0;i<mesh.count;i++){
        const o=group[i];
        dummy.position.set(o.x,o.y,o.z);dummy.rotation.set(o.rx,o.ry,o.rz,'ZYX');dummy.scale.setScalar(o.size);
        dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
    renderer.render(scene,camera);
  }
  return {
    kind:'webgl',canvas:renderer.domElement,
    mount(){host.append(renderer.domElement);},
    render,
    resize(w,h){renderer.setSize(Math.max(1,w),Math.max(1,h),false);camera.aspect=Math.max(.1,w/Math.max(1,h));camera.updateProjectionMatrix();},
    dispose(){
      for(const model of models.values()){model.geometry.dispose();model.frontMap.dispose();model.materials.forEach(m=>m.dispose());model.mesh.dispose?.();}
      strikeMat.dispose();grain.dispose();strike.dispose();renderer.dispose();renderer.domElement.remove();
    }
  };
}
let view=makeCSSRenderer();
function resize(){
  const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
  engine.setAspect(w/h);view.resize(w,h);
}
new ResizeObserver(resize).observe(stage);resize();
function fallback(){
  if(view.kind==='css')return;
  view.dispose();view=makeCSSRenderer();resize();view.render(engine.visible());
}
// Same pinned Three.js version as the existing exhibition 1 viewer; no additional
// server is needed. The CSS renderer keeps every mode usable if the CDN fails.
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then(T=>{
  let next;
  try{
    next=makeWebGLRenderer(T);
    next.resize(stage.clientWidth,stage.clientHeight);
    next.render(engine.visible());
    next.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();});
    next.mount();view.dispose();view=next;
  }catch(err){next?.dispose();console.warn('Motion WebGL unavailable; using CSS 3D.',err);}
}).catch(err=>console.warn('Motion CDN unavailable; using CSS 3D.',err));

let last=0,visible=true;
if(typeof IntersectionObserver!=='undefined'){
  const observer=new IntersectionObserver(entries=>{
    visible=entries[0]?.isIntersecting??true;
    if(!visible){engine.up(true);engine.leave();}
    else {syncCollection(store.get());last=0;}
  });
  observer.observe(stage);
}
function animation(now){
  requestAnimationFrame(animation);
  const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;
  if(!visible||document.hidden)return;
  engine.step(dt);updateHud();
  try{view.render(engine.visible());}
  catch(err){console.warn('Motion rendering error',err);fallback();}
}
requestAnimationFrame(animation);
