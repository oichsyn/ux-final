/* MATCHBOX CROP V3 — Exhibition 1 only. Three.js is loaded from a pinned CDN version. */
window.Matchbox3D=(()=>{
const host=document.querySelector('#viewer3d');
console.info('MATCHBOX CROP V3 loaded');
let generation=0,cleanup=()=>{};
const library=()=>import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
function close(){generation++;cleanup();cleanup=()=>{};host.replaceChildren();}
async function open(img){
 close();const token=generation;host.textContent='Loading 3D…';
 let dispose=()=>{};
 try{
 const T=await library();if(token!==generation)return;
 host.replaceChildren();
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,100);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=0.8;
 host.append(renderer.domElement);
 let raf=0,observer;const resources=[];
 dispose=()=>{cancelAnimationFrame(raf);observer?.disconnect();resources.forEach(r=>r.dispose());renderer.dispose();renderer.domElement.remove();};
 cleanup=dispose;
 const keep=r=>(resources.push(r),r);
 // Detect the opaque object, ignoring translucent halos and isolated pixels.
 const source=document.createElement('canvas');
 source.width=img.naturalWidth;source.height=img.naturalHeight;
 const sc=source.getContext('2d',{willReadFrequently:true});sc.drawImage(img,0,0);
 const sw=source.width,sh=source.height, pixels=sc.getImageData(0,0,sw,sh).data;
 const rows=new Uint32Array(sh),cols=new Uint32Array(sw);
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(pixels[(y*sw+x)*4+3]>=180){rows[y]++;cols[x]++;}
 function bounds(a,threshold){let l=0,r=a.length-1;while(l<r&&a[l]<threshold)l++;while(r>l&&a[r]<threshold)r--;return [l,r+1];}
 let [x0,x1]=bounds(cols,sh*.12),[y0,y1]=bounds(rows,sw*.12);
 if(x1-x0<sw*.08||y1-y0<sh*.08){x0=0;y0=0;x1=sw;y1=sh;}
 console.info('MATCHBOX CROP V3 bounds',img.src,[x0,y0,x1,y1]);
 const cw=x1-x0,ch=y1-y0,ratio=cw/ch,w=2.6*Math.min(1,ratio),h=2.6*Math.min(1,1/ratio),d=Math.min(w,h)*.19;
 // Most frequent quantized color, excluding the worn outer border.
 function palette(ax,ay,bx,by){
 const bins=new Map();
 for(let y=Math.floor(ay);y<by;y+=3)for(let x=Math.floor(ax);x<bx;x+=3){
 const i=(y*sw+x)*4;if(pixels[i+3]<180)continue;
 const r=pixels[i],g=pixels[i+1],b=pixels[i+2],k=(r>>5)*64+(g>>5)*8+(b>>5);
 let v=bins.get(k);if(!v){v=[0,0,0,0];bins.set(k,v);}v[0]++;v[1]+=r;v[2]+=g;v[3]+=b;
 }
 let best=[1,190,174,143];for(const v of bins.values())if(v[0]>best[0])best=v;
 return best.slice(1).map(v=>v/best[0]);
 }
 const base=palette(x0+cw*.08,y0+ch*.08,x1-cw*.08,y1-ch*.08);
 const front=document.createElement('canvas');front.width=cw;front.height=ch;
 const ctx=front.getContext('2d');ctx.fillStyle=`rgb(${base.join(',')})`;ctx.fillRect(0,0,cw,ch);ctx.drawImage(source,x0,y0,cw,ch,0,0,cw,ch);
 const tex=keep(new T.CanvasTexture(front));tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 function grain(base,amount,edge=false){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),data=g.createImageData(256,256);
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
 const i=(y*256+x)*4,n=(Math.random()-.5)*amount;
 const wear=edge?Math.max(0,1-Math.min(x,y,255-x,255-y)/7)*.45:0;
 for(let j=0;j<3;j++)data.data[i+j]=base[j]*(1-wear)+[198,177,139][j]*wear+n;
 data.data[i+3]=255;
 }g.putImageData(data,0,0);
 const t=keep(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;return t;
 }
 const bump=grain([128,128,128],55);bump.colorSpace=T.NoColorSpace;
 const mat=(map,bumpScale)=>keep(new T.MeshStandardMaterial({map,roughness:.94,metalness:0,bumpMap:bump,bumpScale}));
 const back=mat(grain(base,25,true),.009),strike=mat(grain([100,68,48],75,true),.025);
 const edgeColor=(a,b,c,e)=>palette(x0+cw*a,y0+ch*b,x0+cw*c,y0+ch*e);
 function side(color){return mat(grain(color.map((v,i)=>v*.7+base[i]*.3),30,true),.012);}
 const left=side(edgeColor(.035,.08,.12,.92)),right=side(edgeColor(.88,.08,.965,.92));
 const top=side(edgeColor(.08,.035,.92,.12)),bottom=side(edgeColor(.08,.88,.92,.965));
 const fm=mat(tex,.003);fm.emissive.set(0xffffff);fm.emissiveMap=tex;fm.emissiveIntensity=.12;
 // Long sides are assumed to carry the striker; actual construction may differ.
 const materials=w>=h?[right,left,strike,bottom,fm,back]:[strike,left,top,bottom,fm,back];
 // Rounded box with original per-face UVs: no inset image plane or beige frame.
 const radius=Math.min(d*.12,w*.025,h*.025);
 const geometry=keep(new T.BoxGeometry(w,h,d,24,24,12));
 const pos=geometry.attributes.position, normals=geometry.attributes.normal;
 const half=[w/2,h/2,d/2],v=new T.Vector3(),q=new T.Vector3();
 for(let i=0;i<pos.count;i++){
 v.fromBufferAttribute(pos,i);
 q.set(...[v.x,v.y,v.z].map((a,j)=>Math.max(-half[j]+radius,Math.min(half[j]-radius,a))));
 v.sub(q).normalize();normals.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(radius).add(q);pos.setXYZ(i,v.x,v.y,v.z);
 }
 pos.needsUpdate=true;normals.needsUpdate=true;
 const box=new T.Mesh(geometry,materials);box.castShadow=true;box.receiveShadow=false;scene.add(box);
 scene.add(new T.HemisphereLight(0xfff5e6,0xb7a99a,1.5));
 const key=new T.DirectionalLight(0xfff7ed,2.4);key.position.set(-2,3,6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=4;key.shadow.camera.bottom=-4;key.shadow.normalBias=.025;key.shadow.bias=-.0002;key.shadow.radius=4;scene.add(key);
 const fill=new T.DirectionalLight(0xffffff,1.15);fill.position.set(4,1,5);scene.add(fill);
 const rim=new T.DirectionalLight(0xffffff,.65);rim.position.set(1,3,-4);scene.add(rim);
 const floor=new T.Mesh(keep(new T.PlaneGeometry(30,30)),keep(new T.ShadowMaterial({opacity:.48})));floor.rotation.x=-Math.PI/2;floor.position.y=-1.85;floor.receiveShadow=true;scene.add(floor);
 let rx=-.22,ry=-.45,vx=0,vy=0,drag=false,lastX=0,lastY=0,lastMove=0,zoom=1;
 const canvas=renderer.domElement;
const raycaster = new T.Raycaster();
const pointer = new T.Vector2();

canvas.onpointerdown = e => {
    if (e.button !== 0) return;

    const rect = canvas.getBoundingClientRect();

    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);

    if (raycaster.intersectObject(box).length === 0) {
        document.querySelector('#modal').click();
        return;
    }

    drag = true;
    lastX = e.clientX;
    lastY = e.clientY;
    vx = vy = 0;
    canvas.setPointerCapture(e.pointerId);
}; canvas.onpointermove=e=>{if(!drag)return;vy=(e.clientX-lastX)*.008;vx=(e.clientY-lastY)*.008;rx+=vx;ry+=vy;lastX=e.clientX;lastY=e.clientY;lastMove=performance.now();};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=false;if(performance.now()-lastMove>90)vx=vy=0;};
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.65,Math.min(2.1,zoom*Math.exp(-e.deltaY*.001)));},{passive:false});
 function resize(){const a=Math.max(1,host.clientWidth),b=Math.max(1,host.clientHeight);renderer.setSize(a,b,false);camera.aspect=a/b;camera.updateProjectionMatrix();}
 observer=new ResizeObserver(resize);observer.observe(host);resize();
 let last=0;
 function frame(now){const dt=last?Math.min(3,(now-last)/16.67):1;last=now;if(!drag){rx+=vx*dt;ry+=vy*dt;vx*=Math.pow(.90,dt);vy*=Math.pow(.90,dt);}box.rotation.set(rx,ry,0);camera.position.set(0,.25,Math.max(5.8,5.8/camera.aspect)/zoom);camera.lookAt(0,0,0);renderer.render(scene,camera);raf=requestAnimationFrame(frame);}
 raf=requestAnimationFrame(frame);
 }catch(e){if(token!==generation)return;dispose();cleanup=()=>{};host.replaceChildren();const wrap=document.createElement('div');wrap.className='fallback';const copy=img.cloneNode();const msg=document.createElement('span');msg.textContent=location.protocol==='file:'?'3D 텍스처 오류 — localhost에서 웹사이트를 열어 주세요.':'3D 로딩 실패 — 인터넷 연결 또는 WebGL 설정을 확인해 주세요.';wrap.append(copy,msg);host.append(wrap);console.error(e);}
}
return {open,close};
})();
