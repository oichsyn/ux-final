/* Motion simulation in camera-plane units (half viewport height = 1). */
(() => {
  const TAU=Math.PI*2;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=(rate,dt)=>1-Math.exp(-rate*dt);
  const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const validId=id=>typeof id==='string'&&/^(0[1-9]|[1-4][0-9])$/.test(id);
  const seed=n=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a)};
  const modes=['float','follow','burst','kaleidoscope'];
  const MAX_AMOUNT=64, SECTORS=6;
  class MotionEngine {
    constructor(ids=[],aspect=1.5) {
      this.aspect=clamp(aspect,.23,5);
      this.mode='float';this.phase='idle';this.charge=0;this.age=0;this.time=0;
      this.pointer={x:0,y:0,active:false,speed:0};this.held=false;this.objects=[];this.retiring=[];this.ids=[];this.amount=0;this.maxAmount=MAX_AMOUNT;
      this.setCollection(ids);
    }
    setAspect(aspect){if(Number.isFinite(aspect)&&aspect>0)this.aspect=clamp(aspect,.23,5);}
    setCollection(ids){
      const clean=[...new Set(ids.filter(validId))];
      if(clean.join(',')===this.ids.join(','))return;
      const wasDefault=this.amount===this.ids.length||!this.ids.length;
      this.ids=clean;
      this.amount=clean.length?clamp(wasDefault?clean.length:this.amount,1,MAX_AMOUNT):0;
      this.held=false;this.phase=this.mode==='burst'?'assembled':'idle';this.charge=0;this.rebuild();
    }
    setAmount(value){
      if(!this.ids.length||!Number.isFinite(value))return this.amount;
      const next=clamp(Math.round(value),1,MAX_AMOUNT);
      if(next===this.amount)return this.amount;
      this.amount=next;
      this.rebuild(true);
      return this.amount;
    }
    changeAmount(delta){return this.setAmount(this.amount+delta);
    }
    setMode(mode){
      if(!modes.includes(mode)||mode===this.mode)return;
      this.mode=mode;this.phase=mode==='burst'?'assembled':'idle';this.held=false;this.charge=0;this.rebuild();
    }
    spread(i,n){
      const columns=Math.max(1,Math.ceil(Math.sqrt(n*this.aspect)));
      const rows=Math.ceil(n/columns);
      const row=Math.floor(i/columns);
      const rowCount=Math.min(columns,n-row*columns);
      return {
        x:((i%columns+.5)/rowCount*2-1)*this.aspect*.78+(seed(i+1)-.5)*this.aspect*.12/Math.max(1,columns),
        y:(1-(row+.5)/rows*2)*.75+(seed(i+21)-.5)*.15/Math.max(1,rows),
        z:(seed(i+101)-.5)*.65
      };
    }
    specs(){
      const n=this.ids.length,amount=this.amount;
      if(!n||!amount)return [];
      const base=Array.from({length:amount},(_,i)=>({id:this.ids[i%n],slot:i,copy:Math.floor(i/n),sector:0}));
      if(this.mode==='burst'){
        const side=Math.ceil(Math.cbrt(amount));
        // Fill the most central cells of a cube first, then centre the occupied form.
        const cells=Array.from({length:side**3},(_,i)=>{
          const x=i%side-(side-1)/2,y=Math.floor(i/side)%side-(side-1)/2,z=Math.floor(i/(side*side))-(side-1)/2;
          return {x,y,z,rank:x*x+y*y+z*z};
        }).sort((a,b)=>a.rank-b.rank||a.z-b.z||a.y-b.y||a.x-b.x).slice(0,amount);
        const center=cells.reduce((a,c)=>({x:a.x+c.x/amount,y:a.y+c.y/amount,z:a.z+c.z/amount}),{x:0,y:0,z:0});
        return base.map((b,i)=>({...b,side,cell:{x:cells[i].x-center.x,y:cells[i].y-center.y,z:cells[i].z-center.z}}));
      }
      if(this.mode==='kaleidoscope'){
        return Array.from({length:amount*SECTORS},(_,i)=>{
          const b=base[i%amount];
          return {...b,slot:i,sector:Math.floor(i/amount),seedIdx:i%amount,sectors:SECTORS};
        });
      }
      return base;
    }
    rebuild(preserveMotion=false){
      const previous=new Map(this.objects.map(o=>[o.key,o]));
      const specs=this.specs(),next=[];
      for(const spec of specs){
        const key=spec.id+':'+spec.copy+':'+spec.sector;
        const old=previous.get(key);
        const origin=old||previous.get(spec.id+':0:0')||this.spread(spec.slot,specs.length);
        const o={...spec,key,x:origin.x,y:origin.y,z:origin.z,rx:origin.rx??(seed(spec.slot+12)-.5)*.8,
          ry:origin.ry??(seed(spec.slot+18)-.5)*1.1,rz:origin.rz??(seed(spec.slot+27)-.5)*.6,
          size:old?old.size:0,vx:preserveMotion&&old?old.vx:(seed(spec.slot+42)-.5)*.09,
          vy:preserveMotion&&old?old.vy:(seed(spec.slot+63)-.5)*.09,
          vz:preserveMotion&&old?old.vz:(seed(spec.slot+72)-.5)*.06,
          spin:preserveMotion&&old?old.spin:(seed(spec.slot+94)-.5)*.6};
        next.push(o);previous.delete(key);
      }
      this.retiring.push(...previous.values());
      const live=new Set(next.map(o=>o.key));
      this.retiring=this.retiring.filter(o=>!live.has(o.key));
      this.retiring=[...new Map(this.retiring.map(o=>[o.key,o])).values()];
      // Avoid retaining more than a bounded number of transient objects during rapid tab changes.
      this.retiring=this.retiring.slice(-MAX_AMOUNT*SECTORS);
      this.objects=next;if(!preserveMotion)this.age=0;
    }
    move(x,y,active=true){
      if(!Number.isFinite(x)||!Number.isFinite(y))return;
      x=clamp(x,-this.aspect,this.aspect);y=clamp(y,-1,1);
      const dist=Math.hypot(x-this.pointer.x,y-this.pointer.y);
      this.pointer.speed=clamp(this.pointer.speed*.45+dist*12,0,3);
      this.pointer.x=x;this.pointer.y=y;this.pointer.active=active;
    }
    leave(){this.pointer.active=false;this.pointer.speed=0;}
    down(){
      if(this.mode!=='burst'||!this.objects.length||this.held)return;
      if(this.phase==='scattered'){this.phase='assembled';this.age=0;this.charge=0;return;}
      if(this.phase!=='assembled')return;
      this.phase='charging';this.held=true;this.charge=0;
    }
    up(cancel=false){
      if(this.mode!=='burst'||!this.held)return;
      this.held=false;
      if(cancel){this.phase='assembled';this.charge=0;return;}
      const strength=1.2+4.8*this.charge;
      this.objects.forEach((o,i)=>{
        let x=o.x,y=o.y,z=o.z,len=Math.hypot(x,y,z);
        if(len<.025){x=Math.cos(i*2.399);y=Math.sin(i*2.399);z=seed(i+40)-.5;len=Math.hypot(x,y,z);}
        const impulse=strength*(.7+seed(i+19)*.6);
        o.vx=x/len*impulse;o.vy=y/len*impulse;o.vz=z/len*impulse*.65;
        o.spin=(seed(i+104)-.5)*5*strength;
      });
      this.phase='scattered';this.age=0;this.charge=0;
    }
    sizeForNormal(){
      const n=this.amount;
      return clamp(.43/Math.sqrt(Math.max(1,n/4)),.12,.43)*Math.min(1,this.aspect/.7);
    }
    orient(o,rx,ry,rz,dt,rate=6){
      const t=ease(rate,dt);
      o.rx+=wrapAngle(rx-o.rx)*t;o.ry+=wrapAngle(ry-o.ry)*t;o.rz+=wrapAngle(rz-o.rz)*t;
    }
    position(o,x,y,z,dt,rate=5){
      const t=ease(rate,dt);o.x=mix(o.x,x,t);o.y=mix(o.y,y,t);o.z=mix(o.z,z,t);
    }
    confine(o,dt,size,restitution=.63){
      // Correct bounds for near-camera perspective; keep the full object visible.
      const factor=clamp((2.605-o.z)/2.605,.78,1.18);
      const bx=Math.max(.06,this.aspect*factor-size*.65-.035),by=Math.max(.06,factor-size*.65-.045);
      if(Math.abs(o.x)>bx){o.x=clamp(o.x,-bx,bx);o.vx=(o.x>0?-1:1)*Math.abs(o.vx)*restitution;}
      if(Math.abs(o.y)>by){o.y=clamp(o.y,-by,by);o.vy=(o.y>0?-1:1)*Math.abs(o.vy)*restitution;}
      if(Math.abs(o.z)>.56){o.z=clamp(o.z,-.56,.56);o.vz=(o.z>0?-1:1)*Math.abs(o.vz)*restitution;}
    }
    float(dt){
      const n=this.objects.length,p=this.pointer,s=clamp(.43/Math.sqrt(Math.max(1,this.ids.length/4)),.12,.43)*Math.min(1,this.aspect/.7);
      const intro=Math.max(0,1-this.age/1.2);
      for(const o of this.objects){
        const i=o.slot;
        if(intro){const home=this.spread(i,n);this.position(o,home.x,home.y,home.z,dt,3*intro);}
        // Repel in screen-space, with a little depth impulse.
        const project=2.605/(2.605-o.z);
        let dx=o.x*project-p.x,dy=o.y*project-p.y;
        let dist=Math.hypot(dx,dy);
        if(p.active&&dist<.72+s*.45){
          if(dist<.01){dx=Math.cos(i*2.399)*.01;dy=Math.sin(i*2.399)*.01;dist=.01;}
          const radius=.72+s*.45,force=(1-dist/radius)**1.15*(8.5+p.speed*6);
          o.vx+=dx/dist*force*dt;o.vy+=dy/dist*force*dt;o.vz-=force*dt*.18;
          o.spin+=Math.sin(i*3.1+this.time)*force*dt*.8;
        }
        o.vx+=Math.sin(this.time*.46+i*2.399)*dt*.035;
        o.vy+=Math.cos(this.time*.55+i*1.91)*dt*.035;
        o.vz+=Math.sin(this.time*.39+i)*dt*.018;
        const damping=Math.exp(-.45*dt);o.vx=clamp(o.vx*damping,-3.0,3.0);o.vy=clamp(o.vy*damping,-3.0,3.0);o.vz=clamp(o.vz*damping,-.36,.36);
        o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;this.confine(o,dt,s);
        o.rx+=Math.sin(i+this.time*.43)*dt*.22;o.ry+=dt*(.12+.15*seed(i+82));o.rz+=o.spin*dt;
        o.spin*=Math.exp(-.45*dt);o.size=mix(o.size,s,ease(7,dt));
      }
      // Gentle mutual separation avoids stationary visual overlap while drifting.
      for(let i=0;i<n;i++){
        for(let j=i+1;j<n;j++){
          const a=this.objects[i],b=this.objects[j];
          let dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z;
          let d=Math.hypot(dx,dy,dz);
          const limit=(a.size+b.size)*.5;

          if(d<limit){
            if(d<.0001){
              dx=.001;dy=0;dz=0;d=.001;
            }

            const nx=dx/d,ny=dy/d,nz=dz/d;
            const push=(limit-d)*.5;

            a.x+=nx*push;
            a.y+=ny*push;
            a.z+=nz*push;
            b.x-=nx*push;
            b.y-=ny*push;
            b.z-=nz*push;

            const v=(a.vx-b.vx)*nx+
                    (a.vy-b.vy)*ny+
                    (a.vz-b.vz)*nz;

            if(v<0){
              const impulse=-v*.85;
              a.vx+=nx*impulse;
              a.vy+=ny*impulse;
              a.vz+=nz*impulse;
              b.vx-=nx*impulse;
              b.vy-=ny*impulse;
              b.vz-=nz*impulse;
            }
          }
        }
      }
    }
    follow(dt){
      const n=this.objects.length,p=this.pointer,s=this.sizeForNormal()*.88;
      if(!n){this.followTrail=null;return;}
      const gap=Math.max(.085,s*1.22);
      const bx=Math.max(.05,this.aspect-s*.62);
      const by=Math.max(.05,.93-s*.55);
      const mx=p.active?clamp(p.x,-bx,bx):.45*this.aspect*Math.sin(this.time*.48);
      const my=p.active?clamp(p.y,-by,by):.31*Math.cos(this.time*.55);

      if(!this.followHead||this.age<=dt*1.5){
        this.followHead={x:mx,y:my};
      }

      this.followHead.x=mix(this.followHead.x,mx,ease(7,dt));
      this.followHead.y=mix(this.followHead.y,my,ease(7,dt));

      const x=this.followHead.x,y=this.followHead.y;

      if(!this.followTrail||this.age<=dt*1.5){
        const end=x>=0?-bx:bx;
        const row=y>=0?-by*.7:by*.7;
        this.followTrail=[{x,y},{x:end,y},{x:end,y:row},
          {x:-end,y:row},{x:-end,y:-row},{x:end,y:-row}];
      }

      const trail=this.followTrail;
      const dx=x-trail[0].x,dy=y-trail[0].y;

      if(Math.hypot(dx,dy)>.002){
        for(const pt of trail){
          pt.x=clamp(pt.x+dx*.3,-bx,bx);
          pt.y=clamp(pt.y+dy*.3,-by,by);
        }
        trail.unshift({x,y});
        if(trail.length>1800)trail.length=1800;
      }

      let j=0,traveled=0;
      for(let i=0;i<n;i++){
        const target=i*gap;
        while(j<trail.length-1){
          const a=trail[j],b=trail[j+1];
          const len=Math.hypot(b.x-a.x,b.y-a.y);
          if(len>.0001&&traveled+len>=target)break;
          traveled+=len;
          j++;
        }

        const a=trail[j],b=trail[Math.min(j+1,trail.length-1)];
        const len=Math.hypot(b.x-a.x,b.y-a.y);
        const t=len>.0001?clamp((target-traveled)/len,0,1):0;
        const o=this.objects[i];

        const heading=len>.0001?Math.atan2(a.y-b.y,a.x-b.x):o.rz;
        const wave=.065*Math.sin(i*.65-this.time*1.8);

        const tx=mix(a.x,b.x,t)-Math.sin(heading)*wave;
        const ty=mix(a.y,b.y,t)+Math.cos(heading)*wave;
        const z=.33*Math.sin(i*.48-this.time*1.3);

        this.position(o,tx,ty,z,dt,8);
        this.confine(o,dt,s);

        this.orient(
          o,
          .28+.65*Math.sin(i*.57+this.time*.9),
          .85*Math.cos(i*.49-this.time*.8),
          heading+.23*Math.sin(i*.4-this.time*1.8),
          dt,5
        );
        o.size=mix(o.size,s,ease(7,dt));
      }
    }

    burst(dt){
      const n=this.objects.length;
      if(!n)return;
      const side=this.objects[0].side;
      const s=Math.min(.30,.92/side)*Math.min(1,this.aspect/.65);
      if(this.phase==='charging')this.charge=clamp(this.charge+dt/1.5,0,1);
      if(this.phase==='scattered'){
        for(const o of this.objects){
          o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;
          this.confine(o,dt,s,.78);
          const damping=Math.exp(-.6*dt);
          o.vx*=damping;o.vy*=damping;o.vz*=damping;
          o.vx+=Math.sin(o.slot+this.time)*dt*.018;o.vy+=Math.cos(o.slot*.83+this.time)*dt*.018;
          o.rx+=o.spin*dt*.67;o.ry+=o.spin*dt*.88;o.rz+=o.spin*dt*.35;o.spin*=Math.exp(-.48*dt);
          o.size=mix(o.size,s,ease(6,dt));
        }
        return;
      }
      const angle=this.time*.35,tilt=.26,cz=Math.cos(angle),sz=Math.sin(angle),cx=Math.cos(tilt),sx=Math.sin(tilt);
      const shake=this.phase==='charging'?.006+.023*this.charge:0;
      const spacing=s*.96*(1-.13*this.charge);
      for(const o of this.objects){
        const i=o.slot;
        let x=o.cell.x*spacing,y=o.cell.y*spacing,z=o.cell.z*spacing;
        const px=x*cz+z*sz,pz=-x*sz+z*cz,py=y*cx-pz*sx;
        const zz=y*sx+pz*cx;
        this.position(o,px+shake*Math.sin(this.time*72+i),py+shake*Math.cos(this.time*71+i*2),zz,dt,this.phase==='charging'?16:6);
        this.orient(o,tilt,angle,0,dt,8);
        o.size=mix(o.size,s,ease(8,dt));
      }
    }
    kaleidoscope(dt){
      const n=this.amount;if(!n)return;
      // Equal angular sectors contain exactly the same designs, with alternate mirrored positions.
      const sectors=this.objects[0].sectors;
      const perRing=Math.max(1,Math.ceil(Math.sqrt(n/1.8)));
      const rings=Math.ceil(n/perRing);
      const reach=Math.min(.83,this.aspect*.84);
      const p=this.pointer;
      const cursorX=p.active?p.x/this.aspect:.22*Math.sin(this.time*.35);
      const cursorY=p.active?p.y:.18*Math.cos(this.time*.4);
      const phase=cursorX*1.5+this.time*.13;
      const expansion=.84+cursorY*.13;
      const twist=cursorY*.48;
      const s=clamp(reach*1.27/Math.sqrt(n*sectors),.045,.25);
      for(const o of this.objects){
        const i=o.seedIdx,sector=o.sector,ring=Math.floor(i/perRing),local=i%perRing;
        const entries=Math.min(perRing,n-ring*perRing);
        const mirror=sector%2===0?1:-1;
        const sectorAngle=sector*TAU/sectors;
        const localAngle=((local+.5)/entries-.5)*(TAU/sectors)*.84;
        const rr=(.25+(ring+.55)/rings*.75)*reach*expansion;
        const a=phase+sectorAngle+mirror*(localAngle+twist*(ring+1)/rings);
        const depth=.11*Math.cos((ring+1)*.82+this.time*.4+cursorY);
        this.position(o,Math.cos(a)*rr,Math.sin(a)*rr,depth,dt,7);
        this.orient(o,.27*Math.sin(cursorY*1.4+ring*.73),mirror*(.35+.31*cursorX),a+Math.PI/2+mirror*.12,dt,7);
        o.size=mix(o.size,s,ease(7,dt));
      }
    }
    step(dt){
      dt=clamp(Number.isFinite(dt)?dt:0,0,.05);
      this.time+=dt;this.age+=dt;
      this.pointer.speed*=Math.exp(-5*dt);
      if(this.mode==='float')this.float(dt);
      else if(this.mode==='follow')this.follow(dt);
      else if(this.mode==='burst')this.burst(dt);
      else this.kaleidoscope(dt);
      for(const o of this.retiring){o.size*=Math.exp(-12*dt);}
      const live=new Set(this.objects.map(o=>o.key));
      this.retiring=this.retiring.filter(o=>o.size>.008&&!live.has(o.key));
    }
    visible(){return [...this.objects,...this.retiring];}
  }
  globalThis.MatchboxMotionEngine=MotionEngine;
  if(typeof module!=='undefined')module.exports=MotionEngine;
})();
