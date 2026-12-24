// Both Omega variants use the same two shard tracks in the game UI.
(() => {
 const root='/images/riven-ui/';
 const motion=globalThis.TennoMotion||matchMedia('(prefers-reduced-motion: reduce)');
 const period=1000/30;
 const lightSpeed=.00086*1.2;
 let shared;
 const resources=new Map();
 async function image(name){
  const img=new Image();
  img.src=root+name+'.png';
  await img.decode();
  return img;
 }
 async function shards(){
  const paths=await fetch(root+'ice/shards.json').then(r=>r.json());
  return Promise.all([
   ['Top',631,[159,160,161,162],125,53],
   ['Bottom',525,[119,120,121,122,123,124],115,114]
  ].map(async ([side,id,ids,dx,dy])=>({
   side,track:paths[id],dx,dy,bits:await Promise.all(ids.map(i=>image('ice/shard-'+i)))
  })));
 }
 async function load(ice){
  const tracks=await (shared??=shards().catch(error=>{shared=null;throw error;}));
  return Promise.all(tracks.map(async track=>{
   const {side}=track;
   const [base,normal]=await Promise.all(ice?
    [image('ice/IceOmega'+side),image('ice/IceOmegaFrame'+side+'_n')]:
    [image('OmegaFrame'+side),null]);
   return {...track,base,normal};
  }));
 }

 // The regular frame stores color and transparency only. Estimate the metal
 // facets once from adjacent luminance samples, leaving its alpha intact.
 function relief(source,w,h){
  const luma=new Float32Array(w*h),result=new Uint8ClampedArray(source.length);
  for(let j=0;j<luma.length;j++){
   const i=j*4;
   luma[j]=(source[i]+2*source[i+1]+source[i+2])*source[i+3]/1020;
  }
  for(let j=w;j<luma.length-w;j++){
   result[j*4]=128+(luma[j-1]-luma[j+1])*.65;
   result[j*4+1]=128+(luma[j-w]-luma[j+w])*.65;
  }
  return result;
 }

 function layer(el,{base,normal,bits,track,dx,dy,side}){
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  // Register the cropped regular artwork in the same coordinate space as
  // the full ice textures. The transparent margins allow shards to drift.
  // The upper shard reaches y=-10 in the original 128px coordinate space.
  // Expand only the paint area, keeping both the texture and its normals registered.
  const pad=side==='Top'?14:0;
  const w=canvas.width=512,h=canvas.height=(side==='Top'?128:256)+pad;
  const [x0,y0]=normal?[0,0]:side==='Top'?[118,0]:[112,81];
  Object.assign(canvas.style,{position:'absolute',width:w/base.width*100+'%',height:h/base.height*100+'%',
   left:-x0/base.width*100+'%',top:-(y0+pad)/base.height*100+'%'});
  // Share the frame's calibrated geometry, but paint above the footer and lamps.
  const front=el.cloneNode(false),particles=canvas.cloneNode(false);
  front.classList.add('riven-shards');
  front.append(particles);
  const paint=particles.getContext('2d');
  ctx.drawImage(base,x0,y0+pad);
  const frame=ctx.getImageData(0,0,w,h),pixels=frame.data;
  const source=pixels.slice(),offsets=[],vectors=[];
  let normals;
  if(normal){
   ctx.drawImage(normal,0,pad);
   normals=ctx.getImageData(0,0,w,h).data;
  }else normals=relief(source,w,h);
  const strength=normal?1:.65;
  for(let i=0;i<pixels.length;i+=4){
   const x=normals[i]-128,y=normals[i+1]-128;
   if(!pixels[i+3]||Math.abs(x)+Math.abs(y)<=12)continue;
   offsets.push(i);
   vectors.push(x*.72/128,y*.72/128,Math.sqrt(Math.max(0,1-(x*x+y*y)/16384))*.694);
  }
  const positions=new Uint32Array(offsets),n=new Float32Array(vectors);
  return {el,canvas,front,draw(time,u,v){
   for(let j=0,k=0;j<positions.length;j++,k+=3){
    const i=positions[j],dot=n[k]*u+n[k+1]*v+n[k+2];
    const spec=Math.max(0,dot),square=spec*spec,fourth=square*square,eighth=fourth*fourth;
    const shine=115*strength*eighth*eighth,light=1+strength*(.53*dot-.39);
    pixels[i]=source[i]*light+shine*.88;
    pixels[i+1]=source[i+1]*light+shine+(normal?9:0);
    pixels[i+2]=source[i+2]*(light*.78+.28)+shine+(normal?10:0);
   }
   ctx.putImageData(frame,0,0);
   paint.clearRect(0,0,w,h);
   const points=track[Math.floor(time/period)%track.length];
   for(let i=0;i<bits.length;i++){
    const img=bits[i],[x,y]=points[i];
    paint.drawImage(img,x+dx-img.width/2,y+dy+pad-img.height/2);
   }
  }};
 }

 customElements.define('riven-card-frame',class extends HTMLElement {
  connectedCallback(){
   let visible=false,loading=false,failed=false,layers,raf=0,last,elapsed=0,next=0;
   const active=()=>this.isConnected&&visible&&!document.hidden&&!motion.matches;
   function tick(now){
    if(now+1>=next){
     if(last!==undefined)elapsed+=now-last;
     last=now;
     // Keep fractional frame time on 60/90/120/144 Hz displays, skip missed frames.
     next=next && now-next<period ? next+period : now+period;
     const angle=elapsed*lightSpeed-Math.PI/4,u=Math.cos(angle),v=Math.sin(angle);
     for(const item of layers)item.draw(elapsed,u,v);
    }
    raf=requestAnimationFrame(tick);
   }
   const sync=async()=>{
    if(!active()){
     cancelAnimationFrame(raf);
     raf=0;last=undefined;next=0;
     this.classList.remove('playing');
     return;
    }
    if(raf||loading||failed)return;
    if(!layers){
     loading=true;
     try{
      const ice=this.parentElement.hasAttribute('data-ice');
      if(!resources.has(ice))resources.set(ice,load(ice).catch(error=>{resources.delete(ice);throw error;}));
      const assets=await resources.get(ice);
      if(!active())return;
      layers=assets.map((asset,i)=>layer(this.children[i],asset));
      for(const {el,canvas,front} of layers){el.append(canvas);this.append(front);}
     }catch(error){
      failed=true;
      console.warn('Using static Riven frame',error);
      return;
     }finally{loading=false;}
    }
    tick(performance.now());
    this.classList.add('playing');
   };
   const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
   observer.observe(this);
   motion.addEventListener('change',sync);
   document.addEventListener('visibilitychange',sync);
   this.cleanup=()=>{
    visible=false;sync();
    observer.disconnect();
    motion.removeEventListener('change',sync);
    document.removeEventListener('visibilitychange',sync);
    this.querySelectorAll('.riven-shards,canvas').forEach(node=>node.remove());
   };
  }
  disconnectedCallback(){this.cleanup?.();}
 });
})();
