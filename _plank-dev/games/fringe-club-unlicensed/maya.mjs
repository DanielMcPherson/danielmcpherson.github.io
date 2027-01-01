import {createStrands} from './strands.mjs?style=moments1';
import * as T from './vendor/three-0.160.1.mjs';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.mjs';

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const mix = (a, b, t) => a + (b - a) * t;
const tau = Math.PI * 2;
const world = (x,y,z) => new T.Vector3(x,-y,z);
const noise = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
let profile;
function scalp(a,p) {
  const angle=((a%tau)+tau)%tau;
  const u=angle/tau*(profile.cols-1);
  const v=clamp(p/profile.maxPolar,0,1)*(profile.rows-1);
  const i=Math.min(Math.floor(u),profile.cols-2), j=Math.min(Math.floor(v),profile.rows-2);
  const sample=(x,y)=>profile.radii[y*profile.cols+x];
  const distance=mix(mix(sample(i,j),sample(i+1,j),u-i),mix(sample(i,j+1),sample(i+1,j+1),u-i),v-j);
  return {x:distance*Math.sin(a),y:-23-101*Math.cos(p),z:distance*Math.cos(a)};
}
// How much painted buzz cut the head texture has at angle a around the head and polar
// angle p from the crown: 0 bare skin (or ear), 1 full. From painted_hair.py.
function painted(a,p) {
  const grid=profile?.painted;
  if(!grid) return 1;
  const u=(Math.atan2(Math.sin(a),Math.cos(a))/tau+.5)*(grid.cols-1);
  const v=clamp(p/grid.maxPolar,0,1)*(grid.rows-1);
  const i=Math.min(Math.floor(u),grid.cols-2), j=Math.min(Math.floor(v),grid.rows-2);
  const sample=(x,y)=>grid.cells[y*grid.cols+x]/255;
  return mix(mix(sample(i,j),sample(i+1,j),u-i),mix(sample(i,j+1),sample(i+1,j+1),u-i),v-j);
}
// Where hair grows at all: the outline of the painted buzz cut, soft over a short band.
const grows=(a,p)=>clamp((painted(a,p)-.06)/.16,0,1);
function color(value) { return new T.Color(value); }

function geometry(positions,indices,colors) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  if(colors) g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function quilt(columns,rows,point,shade) {
  const positions=[], triangles=[], colors=shade?[]:null;
  for(let j=0;j<=rows;j++) {
    for(let i=0;i<=columns;i++) {
      const p=point(i/columns,j/rows);
      positions.push(p.x,-p.y,p.z);
      if(shade) shade(p,i/columns,j/rows).toArray(colors,colors.length);
      if(!i || !j) continue;
      const d=j*(columns+1)+i,b=d-columns-1;
      triangles.push(b-1,d-1,b,b,d-1,d);
    }
  }
  return geometry(positions,triangles,colors);
}
const standard=(colorValue,roughness=.62,other={})=>new T.MeshStandardMaterial({color:colorValue,roughness,...other});
function mesh(g,m,group) {
  const object=new T.Mesh(g,m);
  group.add(object);
  return object;
}
// Clippings use the same local frame as the hair (positive y points down).
// Loose pieces keep their world momentum as the chair turns underneath.
const clippingLimit=160;
function createClippings(actor,cape){
  const steps=12, stride=(steps+1)*2;
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(clippingLimit*stride*3),3);
  const colors=new T.BufferAttribute(new Float32Array(positions.array.length),3);
  geometry.setAttribute('position',positions.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color',colors.setUsage(T.DynamicDrawUsage));
  const indices=[];
  for(let i=0;i<clippingLimit;i++){
    for(let j=0;j<steps;j++){
      const n=i*stride+j*2;
      indices.push(n,n+1,n+2,n+2,n+1,n+3);
    }
  }
  geometry.setIndex(indices);
  const object=mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),actor);
  object.frustumCulled=false;
  const tint=new T.Color();
  let lastTime,previousYaw,dirty=true;
  function update(bits,time,yaw,reduce){
    const elapsed=clamp((time-(lastTime??time))/1000,0,.064);
    const turn=Math.atan2(Math.sin(yaw-(previousYaw??yaw)),Math.cos(yaw-(previousYaw??yaw)));
    lastTime=time;
    previousYaw=yaw;
    const speed=Math.abs(turn)/Math.max(.016,elapsed);
    let moving=false;
    const c=Math.cos(turn),s=Math.sin(turn);
    for(let i=bits.length-1;i>=0;i--){
      const b=bits[i];
      if(b.landed){
        if(reduce || speed<b.grip || Math.abs(turn)<.012) continue;
        // The chance of coming loose grows with distance turned, not frame count.
        if(Math.random()>1-Math.exp(-Math.abs(turn)*.34)) continue;
        b.landed=false;
        b.shed=true;
        const spin=Math.sign(turn)*Math.min(speed,6)*.62;
        b.vx=spin*b.z+b.x*.85;
        b.vz=-spin*b.x+b.z*.85;
        b.vy=-60-55*b.seed;
        b.angle=b.slant;
        b.age=0;
      }
      dirty=true;
      const x=b.x,vx=b.vx;
      b.x=x*c-b.z*s;
      b.z=x*s+b.z*c;
      b.vx=vx*c-b.vz*s;
      b.vz=vx*s+b.vz*c;
      b.age+=elapsed;
      b.angle+=b.twist*elapsed;
      b.vy=Math.min(350+120*b.seed,b.vy+850*elapsed);
      b.x+=b.vx*elapsed;
      b.z+=b.vz*elapsed;
      b.y+=b.vy*elapsed;
      if(!b.shed && (b.y>=84 || reduce)){
        const contact=cape.contact(b.x,b.z,reduce?Math.max(140,b.y):b.y);
        if(contact.hit || reduce){
          b.landed=true;
          b.a=contact.a;
          b.s=cape.land(contact.s,b.seed);
          const p=cape.surface(b.a,b.s);
          b.x=p.x;b.y=p.y;b.z=p.z;
        }
      }
      if(b.y>420 || (b.age>2.4 && !b.landed)) bits.splice(i,1);
      else if(!b.landed) moving=true;
    }
    if(!dirty && !moving && bits===previousList) return false;
    previousList=bits;
    dirty=false;
    for(let i=0;i<bits.length;i++){
      const b=bits[i];
      tint.set(b.color).multiplyScalar(b.shade);
      const angle=b.landed?b.slant:b.angle;
      const sin=Math.sin(angle),cos=Math.cos(angle);
      for(let j=0;j<=steps;j++){
        const t=j/steps,u=t-.5;
        const length=u*b.size;
        const width=b.width*(.06+.94*Math.sin(Math.PI*t)**.68);
        const curve=b.bend*b.size*(u*u-.12)+.04*b.size*Math.sin(t*6+b.seed*4);
        for(let k=0;k<2;k++){
          const across=curve+(k?width:-width);
          const dx=length*sin+across*cos,dy=length*cos-across*sin;
          const index=i*stride+j*2+k;
          if(b.landed){
            const a=b.a+dx/Math.max(60,Math.hypot(b.x,b.z));
            const p=cape.surface(a,b.s+dy);
            positions.setXYZ(index,p.x,-p.y,p.z);
          }else{
            positions.setXYZ(index,b.x+dx*Math.cos(yaw),-b.y-dy,b.z+dx*Math.sin(yaw));
          }
          const light=(k ? .53 : 1.06)*(.93+.14*Math.sin(t*Math.PI));
          colors.setXYZ(index,tint.r*light,tint.g*light,tint.b*light);
        }
      }
    }
    geometry.setDrawRange(0,bits.length*steps*6);
    positions.needsUpdate=colors.needsUpdate=true;
    return moving;
  }
  let previousList;
  return update;
}

// The cape fitted to the client's own shoulders (artwork/<name>-cape.json, made by
// bodies/fit_capes.mjs). Each of K profiles runs from the collar out over the shoulder
// and down to the hem at one angle around the neck: x=r*cos(a), z=centerZ+r*sin(a).
// Game units with y down. Hair and clippings rest on this same shape.
let capeShape=null;
function fittedCape(fit){
  const {K,M,centerZ,profile:P}=fit;
  // Arc length down each profile, for laying clippings along the fabric.
  const length=new Float32Array(K*M);
  for(let k=0;k<K;k++) for(let i=1;i<M;i++){
    const o=(k*M+i)*2;
    length[k*M+i]=length[k*M+i-1]+Math.hypot(P[o]-P[o-2],P[o+1]-P[o-1]);
  }
  const R=new Float32Array(M),Y=new Float32Array(M),S=new Float32Array(M);
  let top=Infinity;
  for(let k=0;k<K;k++) top=Math.min(top,P[k*M*2+1]);
  function at(a){
    let f=a/tau*K;
    f=((f%K)+K)%K;
    const k0=Math.floor(f)%K,k1=(k0+1)%K,t=f-Math.floor(f);
    for(let i=0;i<M;i++){
      const o0=(k0*M+i)*2,o1=(k1*M+i)*2;
      R[i]=P[o0]+(P[o1]-P[o0])*t;
      Y[i]=P[o0+1]+(P[o1+1]-P[o0+1])*t;
      S[i]=length[k0*M+i]+(length[k1*M+i]-length[k0*M+i])*t;
    }
  }
  const hit={a:0,s:0,distance:0,nr:0,ny:-1,r:0,y:0};
  // Closest point on the fabric. distance is signed: positive outside the cape.
  // Each profile runs out and down from the collar, so the nearest segment lies near
  // where it reaches the point's height or its distance from the neck. Interpolate
  // and test only those few segments.
  function span(a,y,d){
    let f=a/tau*K;
    f=((f%K)+K)%K;
    const k0=Math.floor(f)%K,k1=(k0+1)%K,t=f-Math.floor(f),o0=k0*M*2,o1=k1*M*2;
    let iy=M-1,ir=M-1;
    for(let i=0;i<M;i++) if(P[o0+i*2+1]>=y){iy=i;break;}
    for(let i=0;i<M;i++) if(P[o0+i*2]>=d){ir=i;break;}
    const lo=Math.max(0,Math.min(iy,ir)-3),hi=Math.min(M-1,Math.max(iy,ir)+3);
    for(let i=lo;i<=hi;i++){
      const a0=o0+i*2,a1=o1+i*2;
      R[i]=P[a0]+(P[a1]-P[a0])*t;
      Y[i]=P[a0+1]+(P[a1+1]-P[a0+1])*t;
      S[i]=length[k0*M+i]+(length[k1*M+i]-length[k0*M+i])*t;
    }
    spanLo=lo;spanHi=hi;
  }
  let spanLo=0,spanHi=M-1;
  function closest(x,y,z){
    const a=Math.atan2(z-centerZ,x),d=Math.hypot(x,z-centerZ);
    span(a,y,d);
    let best=Infinity,prevR=0,prevY=-1;
    for(let i=spanLo+1;i<=spanHi;i++){
      const er=R[i]-R[i-1],ey=Y[i]-Y[i-1],l=Math.hypot(er,ey)||1e-9;
      // Outward normal: away from her body, so up and out (y runs down).
      const n0=ey/l,n1=-er/l;
      const t=clamp(((d-R[i-1])*er+(y-Y[i-1])*ey)/(l*l),0,1);
      const qr=R[i-1]+er*t,qy=Y[i-1]+ey*t,dd=(d-qr)**2+(y-qy)**2;
      if(dd<best){
        best=dd;
        let a0=n0,a1=n1;
        // At a corner, blend with the neighbour so the push direction stays continuous.
        if(t<=0 && i>spanLo+1){a0+=prevR;a1+=prevY;}
        else if(t>=1 && i<spanHi){
          const er2=R[i+1]-R[i],ey2=Y[i+1]-Y[i],l2=Math.hypot(er2,ey2)||1e-9;
          a0+=ey2/l2;a1+=-er2/l2;
        }
        const ln=Math.hypot(a0,a1)||1;
        hit.nr=a0/ln;hit.ny=a1/ln;hit.r=qr;hit.y=qy;hit.s=S[i-1]+(S[i]-S[i-1])*t;
      }
      prevR=n0;prevY=n1;
    }
    hit.a=a;
    hit.distance=(d-hit.r)*hit.nr+(y-hit.y)*hit.ny;
    return hit;
  }
  // Move a point (game units) out onto the fabric, margin above it. True if it moved.
  function push(p,margin){
    if(p.y<top-margin) return false;
    const c=closest(p.x,p.y,p.z);
    if(c.distance>=margin) return false;
    const amount=margin-c.distance,d=Math.hypot(p.x,p.z-centerZ),nd=Math.max(1e-3,d+amount*c.nr);
    p.y+=amount*c.ny;
    if(d<1e-3){p.z=centerZ+nd;return true;}
    p.x=p.x/d*nd;
    p.z=centerZ+(p.z-centerZ)/d*nd;
    return true;
  }
  // The point on the fabric at angle a and distance s from the collar, lifted off it.
  function surface(a,s,lift=1.3){
    at(a);
    let i=1;
    while(i<M-1 && S[i]<s) i++;
    const t=clamp((s-S[i-1])/((S[i]-S[i-1])||1),0,1);
    const er=R[i]-R[i-1],ey=Y[i]-Y[i-1],l=Math.hypot(er,ey)||1;
    const r=R[i-1]+er*t+lift*ey/l,y=Y[i-1]+ey*t-lift*er/l;
    return {x:r*Math.cos(a),y,z:centerZ+r*Math.sin(a)};
  }
  const end=Math.min(...Array.from({length:K},(_,k)=>length[k*M+M-1]));
  return {K,M,centerZ,top,closest,push,surface,at,R,Y,S,end};
}

function makeFittedCape(actor,fit){
  const shape=fittedCape(fit),{K}=shape;
  // Rows by distance from the collar: a dark collar band, a thin gold piping
  // with hard edges, then the teal fabric down to the hem.
  const collar=11,piping=13.5,rows=[0,5.5,collar-.05,collar,piping,piping+.05];
  for(let s=piping+7;s<shape.end;s+=7) rows.push(s);
  rows.push(shape.end);
  const geometry=quilt(K,rows.length-1,(u,v)=>shape.surface(u*tau,rows[Math.round(v*(rows.length-1))],0),
    (p,u,v)=>{
      const s=rows[Math.round(v*(rows.length-1))];
      return s<collar?color('#193337'):s<piping?color('#b69564'):
        color('#234445').lerp(color('#487371'),.32+.22*Math.cos(u*tau*12));
    });
  geometry.computeVertexNormals();
  const drape=mesh(geometry,new T.MeshStandardMaterial({
    vertexColors:true,roughness:.69,side:T.DoubleSide,
  }),actor);
  drape.receiveShadow=true;
  drape.material.onBeforeCompile=soften;
  return {
    fitted:shape,
    contact(x,z,y){
      const c=shape.closest(x,y,z);
      return {a:c.a,s:c.s,hit:c.distance<=1.5};
    },
    surface:(a,s)=>shape.surface(a,clamp(s,collar+4,shape.end-60)),
    land:(s,seed)=>clamp(s+4+seed*12,collar+6,shape.end*.72),
  };
}

function makeCape(actor,name) {
  // Neck centers sit behind the scalp origin in the cropped portraits.
  const depth={hana:55,sara:42,jols:39,sona:40}[name]??45;
  const rows=[[74,19,16,-21],[74,44,depth,-21],[78,48,depth+3,-21],
    [86,56,depth+9,-21],[96,68,depth+15,-21],[109,82,depth+17,-19],
    [125,104,depth+19,-16],[151,126,depth+20,-13],[206,138,88,-10],
    [270,151,99,-6],[460,180,132,0]];
  function section(a,index){
    const v=index/(rows.length-1),i=Math.min(rows.length-2,Math.floor(index));
    const [y,w,d,center]=rows[i].map((value,j)=>mix(value,rows[i+1][j],index-i));
    const fold=(3.6*Math.cos(a*12+v*.8)+1.45*Math.sin(a*26-v*2))*clamp((v-.28)*3,0,1);
    return {y:y+4*Math.cos(a),w:w+fold,d:d+fold,center};
  }
  function atHeight(a,y){
    const level=clamp(y-4*Math.cos(a),74,460);
    let i=1;
    while(i<rows.length-2 && rows[i+1][0]<level) i++;
    return section(a,i+(level-rows[i][0])/(rows[i+1][0]-rows[i][0]));
  }
  const geometry=quilt(96,70,(u,v)=>{
    const a=u*tau,{y,w,d,center}=section(a,v*(rows.length-1));
    return {x:w*Math.sin(a),y,z:d*Math.cos(a)+center};
  },(p,u,v)=>v<.29?color('#193337'):v<.32?color('#b69564'):
    color('#234445').lerp(color('#487371'),.32+.22*Math.cos(u*tau*12)));
  const drape=mesh(geometry,new T.MeshStandardMaterial({
    vertexColors:true,roughness:.69,side:T.DoubleSide,
  }),actor);
  drape.receiveShadow=true;
  drape.material.onBeforeCompile=soften;
  return {
    contact(x,z,y){
      let a=Math.atan2(x,z+16);
      const {w,d,center}=atHeight(a,y);
      a=Math.atan2(x/w,(z-center)/d);
      return {a,s:y,hit:Math.hypot(x/w,(z-center)/d)<=1.015};
    },
    land:(y,seed)=>clamp(y+4+seed*12,99,350),
    surface(a,y){
      const r=atHeight(a,y);
      return {x:(r.w+1.3)*Math.sin(a),y:r.y-.55,z:(r.d+1.3)*Math.cos(a)+r.center};
    }
  };
}

// Sample the cheeks in the portrait's rest pose. Vertex tints follow
// the same skinning and expressions as the underlying face.
function cheekTint(actor,name){
  let skin;
  actor.traverse(node=>{if(node.material?.name==='Std_Skin_Head') skin=node;});
  if(!skin) return ()=>{};
  const geometry=skin.geometry,vertices=geometry.attributes.position;
  const color=new T.BufferAttribute(new Float32Array(vertices.count*3).fill(1),3);
  const mask=[];
  for(let i=0;i<vertices.count;i++){
    const x=Math.abs(vertices.getX(i)*profile.size);
    const y=vertices.getY(i)*profile.size+profile.upShift;
    const z=vertices.getZ(i)*profile.size+profile.depthShift;
    if(z<27) continue;
    const d=((x-(name==='sara'?32:38))/23)**2+((y-3)/13)**2;
    if(d<4) mask.push([i,Math.exp(-d)*clamp((z-27)/18,0,1)]);
  }
  geometry.setAttribute('color',color);
  skin.material.vertexColors=true;
  let previous=0;
  return value=>{
    if(previous===value) return;
    previous=value;
    for(const [index,weight] of mask){
      const amount=value*weight;
      color.setXYZ(index,1+.27*amount,1-.82*amount,1-.49*amount);
    }
    color.needsUpdate=true;
  };
}

// A small volume of hair density blocks stray fill light near locks, including
// on the side away from the key. Pack z slices side by side for WebGL 1.
function hairDensity(){
  const size=32,spacing=10;
  const volume=new Float32Array(size**3);
  const pixels=new Uint8Array(volume.length);
  const map=new T.DataTexture(pixels,size*size,size,T.RedFormat);
  map.magFilter=map.minFilter=T.LinearFilter;
  const wx=new Float32Array(4),wy=new Float32Array(4),wz=new Float32Array(4);
  function weights(x,w){
    const f=x-Math.floor(x);
    w[0]=(1-f)**3/6;
    w[1]=(4-6*f*f+3*f**3)/6;
    w[2]=(1+3*f+3*f*f-3*f**3)/6;
    w[3]=f**3/6;
    return Math.floor(x)-1;
  }
  function update(locks,paths){
    volume.fill(0);
    for(let i=0;i<paths.length;i++){
      const l=locks[i],points=paths[i];
      const blunt=l.scissorGuide>l.length+.1;
      if(l.length<=(blunt?40:24) && !(l.scissorGuide && !blunt)) continue;
      const width=clamp((l.length-11)/43,.28,1)*(1-.31*(l.damp??l.wet));
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j];
        const x=weights(15.5+(a.x+b.x)/2/spacing,wx);
        const y=weights(15.5-(a.y+b.y)/2/spacing,wy);
        const z=weights(15.5+(a.z+b.z)/2/spacing,wz);
        if(Math.min(x,y,z)<0 || Math.max(x,y,z)>size-4) continue;
        const mass=width*Math.min(2.5,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/spacing);
        for(let v=0;v<4;v++)for(let d=0;d<4;d++){
          const index=((y+v)*size+z+d)*size+x;
          const m=mass*wy[v]*wz[d];
          for(let u=0;u<4;u++)volume[index+u]+=m*wx[u];
        }
      }
    }
    for(let i=0;i<volume.length;i++) pixels[i]=255*volume[i]/(.50+volume[i]);
    map.needsUpdate=true;
  }
  function shade(shader,strength){
    shader.uniforms.hairVolume={value:map};
    shader.vertexShader='varying vec3 cell;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      cell=(modelMatrix*vec4(transformed,1.)).xyz/${spacing.toFixed(1)}+15.5;
    `);
    shader.fragmentShader=`
      uniform sampler2D hairVolume;
      varying vec3 cell;
      float densityAt(vec3 pos){
        vec3 c=clamp(pos,vec3(0.),vec3(30.999));
        vec2 uv=(c.xy+.5)/32.;
        uv.x=(floor(c.z)+uv.x)/32.;
        return mix(texture2D(hairVolume,uv).r,
          texture2D(hairVolume,uv+vec2(1./32.,0.)).r,fract(c.z));
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight*=1.-densityAt(cell)*${strength.toFixed(2)};
        #include <opaque_fragment>
      `);

  }
  return {map,update,shade};
}

// A broad source casts a wider penumbra as a lock lifts off the face.
// Only the hair writes to this map. A blink never leaves a stale shadow.
const softShadow=`
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    float portraitShadow(sampler2D depths,vec2 size,float bias,float radius,vec4 coord) {
      vec3 p=coord.xyz/coord.w;
      if(any(lessThan(p,vec3(0.))) || any(greaterThan(p,vec3(1.)))) return 1.;
      p.z+=bias;
      vec2 stepUV=vec2(radius)/size;
      float total=0.;
      // Rotate a point on a disk by the golden angle per tap.
      vec2 dir=vec2(1.,0.);
      for(int k=0;k<20;k++){
        float f=(float(k)+.5)/20.;
        float z=unpackRGBAToDepth(texture2D(depths,p.xy+stepUV*dir*f));
        float gap=(p.z-z)*610.;
        total+=smoothstep(-.1,1.6,gap)*(.25+.75*smoothstep(0.,18.*f,gap));
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      }
      return 1.-.043*total;
    }
  #endif
`;
function soften(shader){
  const direct=T.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap','portraitShadow( directionalShadowMap');
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+softShadow)
    .replace('#include <lights_fragment_begin>',direct);
}

// Rest-space masks survive blinks, jaw motion and the existing blush rig.
function complexion(mat,name,density,bald) {
  mat.roughness=.53;
  mat.specularIntensity=.54;
  mat.normalScale?.multiplyScalar(.72);
  if(bald) mat.baldMap=bald; // so disposeModel() frees it with the head
  mat.onBeforeCompile=shader=>{
    soften(shader);
    if(bald) {
      // Where clippers took the hair down to skin, swap the painted buzz cut for
      // bare scalp. Each point finds its scalp-coat sample from its rest position
      // with the same angle and polar mapping as scalp() and scalpCoat().
      shader.uniforms.baldMap={value:bald};
      shader.uniforms.stubbleMap={value:scalpStubble};
      shader.uniforms.coatReach={value:coatReachMap};
      shader.fragmentShader='uniform sampler2D baldMap;\nuniform sampler2D stubbleMap;\nuniform sampler2D coatReach;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          #ifdef USE_MAP
            vec4 sampledDiffuseColor=texture2D(map,vMapUv);
            float scalpAround=atan(rest.x,rest.z);
            float scalpPolar=acos(clamp((rest.y-23.)/101.,-1.,1.));
            float scalpU=scalpAround/6.2831853+.5;
            float scalpReach=2.5*texture2D(coatReach,vec2((scalpU*${coatCols}.+.5)/${coatCols+1}.,.5)).r;
            vec2 scalpCell=vec2(scalpU,min(scalpPolar/scalpReach,1.));
            float scalpBare=1.-texture2D(stubbleMap,(scalpCell*vec2(${coatCols}.,${coatRows}.)+.5)/vec2(${coatCols+1}.,${coatRows+1}.)).r;
            sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,texture2D(baldMap,vMapUv).rgb,scalpBare);
            diffuseColor*=sampledDiffuseColor;
          #endif
        `);
    }
    shader.uniforms.fit={value:new T.Vector3(profile.size,profile.upShift,profile.depthShift)};
    shader.uniforms.landmarks={value:new T.Vector4(...{
      hana:[38,1,-22,1], sara:[32,-4,-23,.58], jols:[35,-4,-24,.38], sona:[35,-5,-24,.65], got:[35,-4,-24,0]
    }[name]??[35,-4,-24,.55])};
    // How strongly the cheeks, nose and neck are tinted (1 for the original four). The rosy
    // tint was tuned on light skin; on Nia's (got) dark skin it turned purple and blotchy.
    shader.uniforms.tint={value:{got:.35}[name]??1};
    shader.vertexShader='uniform vec3 fit; varying vec3 rest;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rest=position*fit.x+vec3(0.,fit.yz);
    `);
    shader.fragmentShader=`
      varying vec3 rest;
      uniform vec4 landmarks;
      uniform float tint;
      float falloff(vec2 p){return exp(-dot(p,p));}
      float flecks(vec2 p) {
        vec2 cell=floor(p),loc=fract(p);
        vec3 h=fract(cell.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        h=fract((h.xxy+h.yzz)*h.zyx);
        float d=length(loc-(.18+.64*h.xy));
        return (1.-smoothstep(.025,.167,d))*smoothstep(.51,.90,h.z);
      }
    `+shader.fragmentShader;
    // A little red light wraps around the terminator of the cheeks and ears.
    const physical=T.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',`
        float nl=dot(geometryNormal,directLight.direction);
        vec3 wrap=vec3(.32,.18,.125);
        vec3 soft=max(vec3(0.),nl+wrap)/(1.+wrap);
        reflectedLight.directDiffuse+=directLight.color*mix(vec3(dotNL),soft,.58)*BRDF_Lambert(material.diffuseColor);
      `);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>',physical)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 f=vec2(abs(rest.x),rest.y);
        float front=smoothstep(24.,61.,rest.z);
        float apples=falloff((f-vec2(landmarks.x,2.))/vec2(21.,13.))*front;
        float nose=falloff((f-vec2(0.,landmarks.y))/vec2(12.,9.))*front;
        float mouth=falloff((f-vec2(0.,landmarks.z))/vec2(19.,7.))*front;
        float lips=mouth*smoothstep(.16,.39,diffuseColor.r-diffuseColor.g);
        float neck=(1.-smoothstep(-68.,-32.,rest.y))*(1.-smoothstep(14.,62.,rest.z));
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.,.976,.962)+vec3(.035,-.27,-.17)*(apples+.66*nose),tint);
        diffuseColor.rgb*=1.-.37*tint*neck;
        float mask=apples+.67*falloff((f-vec2(7.,7.))/vec2(21.,8.))*front;
        if(mask>.015) {
          vec2 dots=(rest.xy+vec2(.06,.16)*rest.z);
          float freckles=flecks(dots*.23)+.5*flecks(dots*.38+31.9);
          diffuseColor.rgb*=1.-vec3(.36,.40,.43)*mask*landmarks.w*freckles;
        }
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor-=.095*nose+.18*lips+.04*apples;
      `).replace('#include <opaque_fragment>',`
        vec3 v=normalize(vViewPosition);
        float edge=1.-max(0.,dot(v,normal));
        // Seen from inside (through an open mouth), the head is dark.
        if(!gl_FrontFacing) outgoingLight=vec3(.045,.012,.012);
        // Trace toward the backlight to keep it from shining through long sides.
        vec3 back=directionalLights[3].direction;
        vec3 ray=inverseTransformDirection(back,viewMatrix);
        float blocked=max(densityAt(cell+ray*2.2),densityAt(cell+ray*4.4));
        outgoingLight-=blocked*(totalSpecular*.97+totalDiffuse*.43*max(0.,dot(normal,back)));
        vec3 windowLight=normalize(v+vec3(-.32,.61,.76));
        float shine=pow(max(0.,dot(windowLight,normal)),38.);
        outgoingLight+=vec3(1.,.89,.82)*shine*(.13*lips+.058*nose+.021*apples);
        outgoingLight+=vec3(.14,.045,.019)*tint*edge*edge*(1.-neck);
        #include <opaque_fragment>
      `);
    density.shade(shader,.66);
  };
}

// Both surfaces in the FBX use the same UVs and opaque diffuse image.
// Shade the outer shell once. Its skinned normals keep the window
// reflection on the globe as the iris moves and the lids pass over it.
function cornea(mat) {
  mat.transparent=false;
  mat.depthWrite=true;
  mat.side=T.FrontSide;
  mat.specularIntensity=0;
  mat.onBeforeCompile=shader=>{
    soften(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 uv=vMapUv-vec2(.5,.482);
      float r=length(uv)/.137;
      vec2 ray=uv/max(.0001,length(uv));
      // Open up the colored annulus without losing the original iris texture.
      float radius=mix(.070,.116,clamp((r-.51)/.49,0.,1.));
      vec3 iris=texture2D(map,vec2(.5)+ray*radius).rgb;
      float luma=dot(iris,vec3(.28,.56,.16));
      iris=mix(iris,vec3(luma),.28)+vec3(.022,.013,.006);
      float angle=atan(ray.y,ray.x+.00001);
      float fibers=sin(angle*46.+r*4.)*.10+sin(angle*73.-r*3.)*.14+sin(angle*121.+r*12.)*.09;
      iris*=1.+fibers*(1.-smoothstep(.62,1.,r));
      iris*=.57+.81*smoothstep(-.35,.75,uv.y/.137);
      iris+=vec3(.084,.045,.012)*exp(-65.*(r-.64)*(r-.64))*max(0.,ray.y+.24);
      iris=mix(vec3(.008,.004,.008),iris,smoothstep(.48,.57,r));
      iris=mix(iris,vec3(.020,.011,.012),smoothstep(.82,.99,r)*.72);
      vec3 white=texture2D(map,vec2(.73,.50)).rgb;
      white=mix(white,vec3(.82,.81,.77),.40);
      float edge=smoothstep(.956,1.025,r);
      diffuseColor.rgb=mix(iris,white,edge);
    `).replace('#include <opaque_fragment>',`
      vec3 toEye=normalize(vViewPosition);
      vec3 refl=reflect(-toEye,normal);
      float lid=1.-smoothstep(-.046,.125,.5-vMapUv.y);
      float roundness=max(0.,dot(normal,toEye));
      outgoingLight=(outgoingLight*.82+diffuseColor.rgb*.18)*(.31+.69*lid)*(.46+.54*roundness);
      // Cool skylight on top and the reflected softbox and fill card.
      float sky=smoothstep(.04,.50,refl.y)*(1.-smoothstep(.48,1.,refl.y));
      outgoingLight+=vec3(.029,.040,.059)*sky*(1.-.75*edge);
      float keyDist=length((refl.xy-vec2(-.37,.40))*vec2(.93,1.09));
      float cardDist=length(refl.xy-vec2(.40,.21));
      float keyGlint=2.9*(1.-smoothstep(.074,.171,keyDist))+.20*exp(-16.*keyDist*keyDist);
      float fillGlint=1.16*(1.-smoothstep(.019,.097,cardDist));
      outgoingLight+=(vec3(1.,.94,.82)*keyGlint+vec3(.80,.89,1.)*fillGlint)*smoothstep(.13,.55,refl.z);
      #include <opaque_fragment>
    `);
  };
}

// The inside of the mouth is in shadow: teeth and tongue darken toward the back, so an
// open mouth shows a clean row of front teeth and not the molars (player, 2026-12-25).
// Depth is measured in the rest pose, from the front teeth back.
function mouthShade(object,name){
  const mat=object.material, box=object.geometry.boundingBox??(object.geometry.computeBoundingBox(),object.geometry.boundingBox);
  const tongue=mat.name.endsWith('_Tongue');
  // The files mark them see-through, which drew the back teeth over the front ones.
  mat.transparent=false;
  mat.depthWrite=true;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.mouthFront={value:box.max.z};
    shader.uniforms.mouthDepth={value:box.max.z-box.min.z};
    shader.vertexShader='uniform float mouthFront,mouthDepth; varying float inMouth;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n inMouth=(mouthFront-position.z)/mouthDepth;');
    // Nia's model comes with a green and black tongue.
    if(tongue && name==='got') shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb=vec3(.40,.12,.10);');
    shader.fragmentShader='varying float inMouth;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight*=${tongue?'.62*(1.-.8*smoothstep(.05,.5,inMouth))':'mix(1.,.06,smoothstep(.12,.55,inMouth))'};
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>tongue?'tongue'+(name==='got'):'teeth';
}

// Face lab (lab.js) offsets, added on top of the shapes the face controls drive.
let labShapes=null;
const labTouched=new Set();

function rigFace(actor,name) {
  const flush=cheekTint(actor,name);
  const targets=[];
  actor.traverse(node=>{
    if(node.morphTargetDictionary) {
      node.frustumCulled=false;
      targets.push(node);
    }
  });
  const setPose=(weights)=>targets.forEach(node=>{
    // Shapes the controls never drive must return to zero when the lab lets go.
    for(const name of labTouched) weights[name]??=0;
    if(labShapes) for(const [name,amount] of Object.entries(labShapes)) {labTouched.add(name);weights[name]=(weights[name]??0)+amount;}
    for(const [name,amount] of Object.entries(weights)) {
      const i=node.morphTargetDictionary[name];
      if(i!==undefined) node.morphTargetInfluences[i]=amount;
    }
  });
  // Both eyes turn in head space, even though the two bone axes differ.
  actor.updateMatrixWorld(true);
  const eyes=['L','R'].map(side=>actor.getObjectByName('CC_Base_'+side+'_Eye')).filter(Boolean).map(bone=>{
    const parent=bone.parent.getWorldQuaternion(new T.Quaternion());
    return {bone,scale:bone.scale.clone(),inverse:parent.clone().invert(),rest:parent.multiply(bone.quaternion)};
  });
  // Correct the bite for the different proportions of the four portraits.
  const bite={hana:[-4,-3],sara:[-1,-4],jols:[-3,0],sona:[-3,0]}[name]??[-3,-1];
  for(const [i,boneName] of ['CC_Base_Teeth01','CC_Base_Teeth02'].entries()){
    const tooth=actor.getObjectByName(boneName);
    const point=tooth.getWorldPosition(new T.Vector3());
    point.y+=bite[i];
    point.z+=i===0 ? 1 : -2;
    tooth.position.copy(tooth.parent.worldToLocal(point));
  }
  // Keep the tongue behind the teeth as the jaw opens.
  const tongue=actor.getObjectByName('CC_Base_Tongue01');
  const tip=tongue.getWorldPosition(new T.Vector3());
  tip.z-=12;
  tip.y-=3;
  tongue.position.copy(tongue.parent.worldToLocal(tip));
  const jaw=actor.getObjectByName('CC_Base_JawRoot');
  const jawParent=jaw.parent.getWorldQuaternion(new T.Quaternion());
  const jawInverse=jawParent.clone().invert(), jawRest=jawParent.multiply(jaw.quaternion);
  const rotation=new T.Quaternion(),angles=new T.Euler();
  const lidTravel={hana:1.69,jols:1.94,sona:1.77,sara:1.46}[name]??1.72;
  return face=>{
    const {smile,cheek,wide,raise,tilt,nervous,smirk,drop,frown,close}=face;
    const open=face.open*(1-smile*(name==="sara" || name==="hana" ? .55 : .22));
    flush(face.blush);
    const blink=Math.max(close,face.blink);
    rotation.setFromEuler(angles.set(face.up*.038,face.look*.039,0,'YXZ'));
    for(const {bone,scale,inverse,rest} of eyes) {
      bone.quaternion.copy(inverse).multiply(rotation).multiply(rest);
      bone.scale.copy(scale).multiplyScalar(1-(name==='jols' ? .16 : .05)*blink**3);
    }
    rotation.setFromEuler(angles.set(open*.25,0,0));
    jaw.quaternion.copy(jawInverse).multiply(rotation).multiply(jawRest);
    setPose({
      Mouth_Smile_L:smile*.95+smirk*.55, Mouth_Smile_R:smile*.93-smirk*.42,
      Mouth_Open:open, Mouth_Lips_Part:.24*smile+.22*open,
      Mouth_Frown_L:.24*nervous+.72*frown,Mouth_Frown_R:.16*nervous+.81*frown,
      Mouth_Dimple_L:cheek*.35+smirk*.43,Mouth_Dimple_R:cheek*.28,
      Mouth_Bottom_Lip_Bite:face.bite, Mouth_Pucker_Open:face.pout,
      Mouth_Lips_Tight:face.tight, Mouth_Widen:.17*smile,
      Eye_Blink:blink*lidTravel,Eye_Wide_L:wide*(1-blink),Eye_Wide_R:wide*(1-blink),
      Eye_Squint_L:cheek*.38*(1-blink),Eye_Squint_R:(cheek*.35+tilt*.22)*(1-blink),
      Brow_Raise_Inner_L:.84*nervous+.56*raise+.12*tilt,
      Brow_Raise_Inner_R:.77*nervous+.54*raise,
      Brow_Raise_Outer_L:.79*raise+.92*tilt,Brow_Raise_Outer_R:.64*raise,
      Brow_Drop_L:drop*.48,Brow_Drop_R:drop+.17*tilt,
      Cheek_Raise_L:cheek*.38,Cheek_Raise_R:cheek*.35,Nose_Nostrils_Flare:.17*open,
    });
  };
}

function polarAt(lock,t) {
  return lock.polar+lock.length/110*t*(.93-Math.max(0,lock.front)*.12);
}
function groomPoint(lock,t) {
  const {a,polar,length,sweep,comb=0,sweepDepth=0,sway=0,lift=0}=lock;
  const wet=lock.damp??lock.wet;
  const front=Math.max(0,lock.front);
  const part=lock.cut==='undercut'?-.46:(lock.cut==='long'||lock.cut==='flow')?.025:.22;
  const side=Math.sin(a-part)<0?-1:1;
  const dry=1-.87*wet;
  const loose=dry*(1-comb*.72);
  const wave=Math.sin((10.8+2*lock.variation)*t+lock.variation*1.35+lock.row*.91+1.2*Math.sin(a*3));
  const broad=Math.sin(5.9*t+lock.variation*.68+lock.row*.43);
  const partDistance=Math.abs(Math.atan2(Math.sin(a-.22),Math.cos(a-.22)));
  const partSpread=mix(clamp(partDistance/.48,.08,1),1,clamp((t-.38)/.5,0,1));
  const turn=partSpread*side*front*t*(.63+length*.0036)*(1-comb*.55);
  const polarTravel=polarAt(lock,t);
  // Curve out of the whorl, with the strongest bend close to the roots.
  const run=polarTravel-polar;
  const inner=clamp((.12-polar)/.095,0,1);
  const whorl=lock.crown ? (.67+.45*inner-.12*front)*(1-Math.exp(-run*7))*Math.exp(-run*1.76):0;
  // Part long front sections before they fall past the eyes.
  let bend=turn*(1-wet*.44);
  if(lock.cut && lock.cut!=='original' && front>0) {
    const start=Math.max(.52+.27*front**4,polar);
    const progress=clamp((polarTravel-start)/(1.61-start),0,1);
    const arc=progress*progress*(3-2*progress);
    const signed=Math.atan2(Math.sin(a),Math.cos(a));
    const destination=side*(1.24+.252*Math.abs(signed)+.09*lock.variation);
    bend=lock.fringe ? .06*arc : (destination-signed)*arc;
  }
  // Part at the temple, then send the free ends to either side of the
  // shoulders. Long curtain pieces fall in front of the cape.
  const down=clamp((polarTravel-1.82)/1.16,0,1);
  const shoulder=down*down*(3-2*down);
  const curtain=front>0 && !lock.fringe?shoulder*front:0;
  const split=front>0 && !lock.fringe ? side*(.16-.59*front-.095*lock.variation)*shoulder : 0;
  const phi=a+whorl+bend+split+(wave*.108+broad*.104)*loose*t;
  // As it sways across a shoulder a lock must not suddenly gain length.
  const restingPhi=a+whorl+bend;
  const hairlineDepth=1.55+.61*(1-Math.max(0,Math.cos(restingPhi)));
  const cap=Math.min(hairlineDepth,polarTravel);
  const root=scalp(phi,cap);
  // Avoid following the hard outline of the outer ear with the whole lock.
  if(cap>1.32 && Math.abs(Math.cos(phi))<.44) {
    const r=Math.hypot(root.x,root.z);
    const scale=Math.min(1,78/Math.max(1,r));
    root.x*=scale;root.z*=scale;
  }
  if(cap>1.75){
    // Once past the jaw, stop tracking recesses under the ears and chin.
    const blend=clamp((cap-1.75)/.33,0,1);
    const radius=66+4*lock.variation;
    root.x=mix(root.x,Math.sin(phi)*radius,blend);
    root.z=mix(root.z,Math.cos(phi)*radius,blend);
  }
  const tail=Math.max(0,polarTravel-cap);
  const crownLift=lock.crown ? (3+6*dry+1.8*inner)*(1-Math.exp(-run*9))*(1-t)**2:0;
  const volume=6.5+Math.min(length,156)*.108;
  const fullness=crownLift+volume*(1+.21*lock.variation)*Math.sin(t*Math.PI*.87)*loose;
  const tailWave=tail>0?(wave*6.6+broad*5.5)*loose*Math.min(1,tail*2.6):0;
  const flare=(5*tail+tailWave)*(1-wet*.5);
  const spread=(fullness+1.04)*Math.sin(cap)+flare;
  const drop=tail*(87+wet*12)+3.6*wave*loose*tail;
  const terminal=t*t;
  return {
    x:root.x+Math.sin(phi)*spread+side*curtain*15+length*.43*sweep*terminal*(1-wet*.77)+sway*terminal,
    y:root.y-fullness*Math.cos(cap)+drop+lift*terminal,
    z:root.z+Math.cos(phi)*spread+curtain*18+length*.43*sweepDepth*terminal*(1-wet*.77),
  };
}
function ease(x) {
  x=clamp(x,0,1);
  return x*x*(3-2*x);
}
function slideOffBody(p,t,lock,tuck) {
  // Use the individual FBX head profile through the ears. The shortened
  // radius at the nape allows a bob to tuck under instead of sticking out.
  if(t>0 && p.y<50 && p.y>-124){
    const phi=Math.atan2(p.x,p.z);
    const surface=scalp(phi,Math.acos(clamp(-(p.y+23)/101,-1,1)));
    const distance=Math.hypot(p.x,p.z);
    const minimum=Math.min(83,Math.hypot(surface.x,surface.z))+Math.min(1,5*t)*2.8;
    // Ease the tips of a short crop toward the local head surface. Keep
    // the height of the scissor stroke and leave some air under the lock.
    // Fade out at the apex, where the surface turns almost horizontal.
    if(distance<minimum || tuck>0){
      const contact=tuck*ease((p.y+124)/38);
      const radius=minimum+Math.max(0,distance-minimum)*(1-.85*contact);
      p.x=Math.sin(phi)*radius;
      p.z=Math.cos(phi)*radius;
    }
  }
  if(p.y>42 && capeShape) {
    // A lock glides over the fitted cape: pushed out onto the fabric, layered
    // a little differently for each lock so they don't all lie in one sheet.
    const extra=.042*lock.variation+.028*Math.sin(lock.a*4+t*9);
    capeShape.push(p,(3+40*extra)*clamp((p.y-42)/32,0,1));
  } else if(p.y>42) {
    // A lock glides along the cape and hangs down once past the shoulder.
    const shoulder=clamp((p.y-74)/82,0,1);
    const w=53+83*shoulder+Math.max(0,p.y-156)*.20;
    const d=65+29*shoulder+Math.max(0,p.y-156)*.17;
    const center=-21+9*shoulder;
    const z=p.z-center;
    const r=Math.hypot(p.x/w,z/d);
    const extra=(1+.042*lock.variation+.028*Math.sin(lock.a*4+t*9));
    const push=1+Math.max(0,extra/Math.max(.1,r)-1)*clamp((p.y-42)/32,0,1);
    p.x*=push;
    p.z=z*push+center;
  }
  return p;
}
// The first seven spans run over the skull to the elastic. For a ponytail
// the other five describe the free, cuttable part beyond it.
const knot=7;
function gather(lock,pony,swayX=0,swayZ=0){
  const {a,polar,variation:v,seed}=lock;
  const wet=lock.damp??lock.wet;
  const x=Math.sin(a)*Math.sin(polar),y=Math.cos(polar),z=Math.cos(a)*Math.sin(polar);
  const anchor=pony?.96:.21;
  const by=Math.cos(anchor),bz=-Math.sin(anchor);
  const arc=Math.acos(clamp(y*by+z*bz,-1,1));
  const phase=seed*2.399;
  const jitter=.25+.75*noise(seed+7);
  const fanX=Math.cos(phase)*jitter,fanY=Math.sin(phase)*jitter;
  const points=[];
  // Too short to reach the elastic (game.js combedBack): lie back along the same path,
  // the whole lock on the scalp, ending short of the tie.
  const short=pony && lock.toTie!=null && lock.length<lock.toTie+7;
  const reach=short?clamp(lock.length/(lock.toTie+7),.3,.97):pony?1:clamp(lock.length/(arc*67+18),.24,1);
  const spans=short?12:knot;
  const knotX=fanX*(pony?8:11),knotZ=pony?-96:-21+fanY*13,knotY=pony?-89+fanY*8:-132;
  for(let i=0;i<=spans;i++){
    const u=i/spans*reach;
    // Interpolate directions on the scalp. Lifting off the head only near
    // the tie keeps the nape and hairline attached even at three quarters.
    const f=Math.sin(arc*(1-u)),g=Math.sin(arc*u);
    const ax=x*f,ay=y*f+by*g,az=z*f+bz*g;
    const phi=Math.atan2(ax,az)+Math.sin(u*Math.PI)*(.085+.036*v);
    const p=Math.atan2(Math.hypot(ax,az),ay);
    const pos=scalp(phi,p);
    // A short lock's end settles back onto the scalp instead of standing off it.
    const lift=(short?.55*Math.sin(Math.PI*u/reach):Math.sin(u*Math.PI))*(10+3.5*v+3*Math.cos(a*3))*(1-.55*wet);
    const tuck=u**4;
    points.push({
      x:mix(pos.x+Math.sin(phi)*Math.sin(p)*lift,knotX,tuck),
      y:mix(pos.y-Math.cos(p)*lift,knotY,tuck),
      z:mix(pos.z+Math.cos(phi)*Math.sin(p)*lift,knotZ,tuck)
    });
  }
  if(short) return points;
  const last=points[knot];
  for(let j=knot+1;j<=12;j++){
    const t=(j-knot)/(12-knot);
    if(pony){
      const free=Math.max(2,lock.length-lock.toTie);
      const s=free*t;
      const spread=1-Math.exp(-s/47),wave=Math.sin(s*.053+v*1.43);
      const turn=(lock.swing??0)*t*clamp(free/155,0,1);
      const air=lock.air??0;
      points.push({
        x:knotX+spread*((27*fanX+6*wave)*(1-.33*wet)+5*Math.sin(s*.029))+turn*89+t*(swayX+(lock.sway??0))+lock.sweep*t*free*.38,
        y:knotY+s*.91-spread*(37+6*v)-turn*turn*27+t*(lock.lift??0)-Math.abs(air)*t*15,
        z:knotZ-spread*(37+19*fanY+4*wave+Math.sin(s*.027)*9)+turn*turn*16+swayZ*t+(lock.sweepDepth??0)*t*free*.38,
      });
    }else{
      const twist=a+.7+2.65*t;
      const loop=Math.sin(t*Math.PI);
      const r=(14+loop*15+v*4)*Math.min(1,lock.length/125)*clamp(((lock.up??1)-.47)/.53,0,1);
      const amt=clamp(t*3,0,1)*reach;
      points.push({
        x:mix(last.x,Math.sin(twist)*r,amt),
        y:last.y-(t*17+loop*(14+5*fanX))*reach,
        z:mix(last.z,-21+Math.cos(twist)*r,amt)
      });
    }
  }
  return points;
}
function releaseOverScalp(p,q,t,up,lock){
  // Uncoil in the direction of the loose guide. Interpolating the angle
  // around the knot would wrap neighboring points in opposite directions.
  const amount=clamp(up+(t*.26-.14+lock.variation*.14)*up*(1-up),0,1);
  const u=amount*amount*(3-2*amount);
  const arc=Math.sin(u*Math.PI)*t**.83;
  const lift=arc*clamp(lock.length*.22,25,69);
  const radial=1-u+lift/Math.max(1,Math.hypot(p.x,p.z));
  p.x=p.x*radial+q.x*u;
  p.z=p.z*radial+q.z*u;
  p.y=mix(p.y,q.y,u)-arc*12;
}
function groomPath(lock,swayX,swayZ,pinned) {
  const up=lock.up??(pinned?1:0);
  const collected=up>0 && lock.length>24 ? gather(lock,lock.ponied,swayX,swayZ) : null;
  if(collected && up>=1) return collected;
  const points=[];
  const air=lock.air??0;
  const guideLength=Math.max(lock.length,lock.scissorGuide??0);
  const guide=guideLength===lock.length?lock:{...lock,length:guideLength};
  const remaining=guideLength?lock.length/guideLength:1;
  // The scissor guide preserves the wave at the blade. Use the travel of
  // the hair that remains to decide whether its end rests against the head.
  const crop=remaining<1 ? ease((2-polarAt(lock,1))/.60)*ease((1-remaining)/.23)
    *(1-up)*(1-Math.abs(air)) : 0;
  const spans=lock.crown && !collected ? 24:12;
  for(let i=0;i<=spans;i++) {
    const u=i/spans,t=u*remaining,p=groomPoint(guide,t),weight=t*t*Math.min(1,guideLength/60);
    const flutter=(lock.flutter??0)*Math.abs(air);
    const turn=2*t*(1-t)*(lock.bend??0)+t*t*(lock.swing??0);
    const c=Math.cos(turn),s=Math.sin(turn), x=p.x;
    p.x=x*c+p.z*s+weight*swayX;
    p.z=p.z*c-x*s+weight*swayZ;
    p.y-=weight*(Math.abs(air)*11+flutter*6+turn*turn*28);
    if(collected) releaseOverScalp(p,collected[i],t,up,lock);
    slideOffBody(p,t,lock,crop*(.18+.55*ease(u)+.27*u*u));
    // The wash's stream presses the lock in toward the head where it hits (Claude).
    const dent=lock.dent??0;
    if(dent>.01 && i){
      const press=dent*Math.exp(-(((u-(lock.dentAt??.3))/.16)**2));
      if(press>.01){
        const r=Math.hypot(p.x,p.z)||1;
        p.x-=p.x/r*press*13;p.z-=p.z/r*press*13;p.y+=press*6;
        pushOffHead(p,2.8);
      }
    }
    points.push(p);
  }
  return points;
}

// Hair physics (Claude, from salon-sim). Each free lock is a chain of points with
// momentum. Every step its root rides the head, the other points carry on moving, get
// pulled back toward the groomed shape (firmly near the root, loosely at the tip),
// keep their lengths, and are pushed off the head and cape. Turning the chair or the
// head leaves the ends behind, so the hair swings and settles back into its style.
// Simulated in a frame that turns with the chair. Game units, y down.
const hairStep=1/60;
const restScratch=[];
// The client's own head and face, measured from her model when she is seated: how far the
// skin reaches from the head's vertical axis, by direction and height (head-local game
// units, y down). Codex's scalp rule stops at 83 units out, so hair brushed or blown
// forward went through her cheeks and nose; with this it lies on her face.
let headShell=null;
const SHELL_PHI=96,SHELL_TOP=-130,SHELL_STEP=3,SHELL_ROWS=64;
function measureShell(head,model){
  // Skinned meshes: their raw vertices are already in the model's frame (meters, posed
  // by bones in bind pose), so place them with the model's own scale and offset only,
  // as the cape fitter does.
  model.updateMatrix();
  const m=model.matrix,v=new T.Vector3();
  const reach=new Float32Array(SHELL_PHI*SHELL_ROWS);
  model.traverse(o=>{
    if(!o.isMesh || !/^Std_(Skin_Head|Skin_Body|Cornea)/.test(o.material?.name??'')) return;
    const pos=o.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(m);
      const row=Math.round((-v.y-SHELL_TOP)/SHELL_STEP);
      if(row<0 || row>=SHELL_ROWS) continue;
      const k=((Math.round(Math.atan2(v.x,v.z)/(Math.PI*2)*SHELL_PHI)%SHELL_PHI)+SHELL_PHI)%SHELL_PHI;
      reach[row*SHELL_PHI+k]=Math.max(reach[row*SHELL_PHI+k],Math.hypot(v.x,v.z));
    }
  });
  // Close the gaps between vertices.
  const out=new Float32Array(reach.length);
  for(let row=0;row<SHELL_ROWS;row++) for(let k=0;k<SHELL_PHI;k++){
    let r=0;
    for(let dr=-1;dr<=1;dr++) for(let dk=-1;dk<=1;dk++){
      const rr=row+dr; if(rr<0||rr>=SHELL_ROWS) continue;
      r=Math.max(r,reach[rr*SHELL_PHI+((k+dk+SHELL_PHI)%SHELL_PHI)]);
    }
    out[row*SHELL_PHI+k]=r;
  }
  return out;
}
function shellReach(phi,y){
  const f=(y-SHELL_TOP)/SHELL_STEP,row=Math.floor(f);
  if(!headShell || row<0 || row>=SHELL_ROWS-1) return 0;
  const g=((phi/(Math.PI*2))*SHELL_PHI%SHELL_PHI+SHELL_PHI)%SHELL_PHI,k=Math.floor(g),u=g-k,w=f-row,k2=(k+1)%SHELL_PHI;
  const at=(r,c)=>headShell[r*SHELL_PHI+c];
  return (at(row,k)*(1-u)+at(row,k2)*u)*(1-w)+(at(row+1,k)*(1-u)+at(row+1,k2)*u)*w;
}
// Only the measured face and head: groomed hair rests on her face instead of in it.
function pushOffShell(p,margin){
  const reach=shellReach(Math.atan2(p.x,p.z),p.y);
  if(!reach) return false;
  const distance=Math.hypot(p.x,p.z),minimum=reach+margin;
  if(distance>=minimum) return false;
  const phi=Math.atan2(p.x,p.z);
  p.x=Math.sin(phi)*minimum;
  p.z=Math.cos(phi)*minimum;
  return true;
}
// How far from the head's axis hair must stay at this direction and height.
function headClearance(phi,y,margin,tucked=false){
  const surface=scalp(phi,Math.acos(clamp(-(y+23)/101,-1,1)));
  // Hair tucked behind her ear lies on her head under its rim: no measured head there.
  if(tucked && Math.abs(Math.cos(phi))<.5) return Math.min(83,Math.hypot(surface.x,surface.z))+margin;
  // Over her face (where it stands out past the scalp rule), keep a strand's thickness
  // clear too: the strands are ribbons about ten units deep. Only over the face: behind
  // the cheeks the hair lies on the scalp coat as Codex grooms it, and the extra lifted
  // short cut pieces off the head into pills.
  const rule=Math.min(83,Math.hypot(surface.x,surface.z)),face=shellReach(phi,y);
  const onFace=clamp((Math.cos(phi)-.15)/.25,0,1);
  return Math.max(rule+margin,face+margin+6*onFace*clamp((face-rule+2)/4,0,1));
}
function pushOffHead(p,margin,tucked=false){
  if(p.y>=50 || p.y<=-124) return false;
  const phi=Math.atan2(p.x,p.z);
  const minimum=headClearance(phi,p.y,margin,tucked);
  const distance=Math.hypot(p.x,p.z);
  if(distance>=minimum) return false;
  p.x=Math.sin(phi)*minimum;
  p.z=Math.cos(phi)*minimum;
  return true;
}
function lockStiffness(lock,i,n){
  // Short hair is nearly rigid; long ends swing. Wet hair is heavy and clings: it
  // swings less (see hairDrag), not more.
  const along=(i/(n-1))**.8;
  const loose=clamp((Math.max(lock.length,1)-30)/140,0,1);
  return mix(.32,.045,along*loose)*(1+1.2*wetness(lock));
}
const wetness=lock=>clamp(lock.damp??lock.wet??0,0,1);
// How much speed a point keeps each step. Each point is a spring (pull k per step) with
// drag d per step; choose d so every point has the same damping ratio, whatever its
// stiffness. About .6: one small overshoot, then rest, like Codex's chair springs (.44
// a frame, but they also lose speed each frame). Wet hair is heavier: nearly no overshoot.
const dragCache=new Map();
function dampingRatio(k,d){
  const a=(1-k)*(1+d),b=(1-k)*d,disc=a*a-4*b;
  if(disc>=0) return 1;
  const r=Math.sqrt(b),angle=Math.acos(a/(2*r)),decay=-Math.log(r);
  return decay/Math.hypot(decay,angle);
}
function hairDrag(k,lock){
  const zeta=Math.round((.6+.3*wetness(lock))*20)/20,key=Math.round(k*4000)*64+zeta*20;
  let d=dragCache.get(key);
  if(d===undefined){
    let low=0,high=.999;
    for(let step=0;step<30;step++){
      const mid=(low+high)/2;
      if(dampingRatio(k,mid)>zeta) low=mid; else high=mid;
    }
    d=(low+high)/2;
    dragCache.set(key,d);
  }
  return d;
}
// A cut shortens a lock at once. Keep the part of the chain above the blade: the
// groomed points are evenly spaced along the lock, so the first fraction of them.
function trimChain(arr,n,f){
  // Read from a copy: the points written early are read again later.
  const old=arr.slice(0,n*3);
  for(let i=1;i<n;i++){
    const t=i*f,j=Math.min(n-2,Math.floor(t)),u=t-j;
    for(let k=0;k<3;k++) arr[i*3+k]=old[j*3+k]+(old[(j+1)*3+k]-old[j*3+k])*u;
  }
}
export function trimmedPoints(points,f){
  const n=points.length,out=[points[0]];
  for(let i=1;i<n;i++){
    const t=i*f,j=Math.min(n-2,Math.floor(t)),u=t-j,a=points[j],b=points[j+1];
    out.push({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:a.z+(b.z-a.z)*u});
  }
  return out;
}

// Fine tapered roots bridge the small gaps between editable guides.
// The grain follows the scalp even when seen from above or the side.
function rootMap(){
  const w=1024,h=256, texels=new Uint8Array(w*h*4);
  const strand=(x,n)=>{
    const i=Math.floor(x*n);
    return mix(noise(i%n+161),noise((i+1)%n+161),x*n-i);
  };
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const v=y/h,u=x/w+.01*Math.sin((x/w*4+v)*tau)+.004*Math.cos((x/w*8-v*2)*tau)+1;
    const n=strand(u,440)*.49+strand(u,176)*.31+strand(u,52)*.20;
    const c=clamp(Math.round(255*(.27+.88*n)),0,255);
    const i=(y*w+x)*4;
    texels[i]=texels[i+1]=texels[i+2]=c;
    texels[i+3]=Math.round(255*clamp((1-v)*25-.71*n,0,1));
  }
  const map=new T.DataTexture(texels,w,h);
  map.wrapS=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}
// How much of the head texture's painted buzz cut is left at each scalp-coat sample:
// 255 the painted stubble, 0 bare skin (the client's -face-bald.jpg). Laid out like the
// coat: angle around the head across, crown to hairline down. The Skin guard (length 0)
// shaves to bare skin; any guard from #0 (length 5) up leaves the painted stubble.
const coatCols=96,coatRows=43,stubbleLength=5;
const scalpStubble=new T.DataTexture(new Uint8Array((coatCols+1)*(coatRows+1)).fill(255),coatCols+1,coatRows+1,T.RedFormat);
scalpStubble.magFilter=scalpStubble.minFilter=T.LinearFilter;
scalpStubble.needsUpdate=true;
// How far down the scalp the coat reaches in each column (polar angle / 2.5), so the
// head shader can find a point's coat row. Set from game.js's coatReach.
const coatReachMap=new T.DataTexture(new Uint8Array(coatCols+1).fill(255),coatCols+1,1,T.RedFormat);
coatReachMap.magFilter=coatReachMap.minFilter=T.LinearFilter;
coatReachMap.needsUpdate=true;
const sectionLine=1.32; // the pin-up line, as in game.js
function scalpCoat(actor,density,reach,ear) {
  const cols=coatCols,rows=coatRows,samples=[];
  const reachAt=u=>reach?.[Math.round(u*cols)] ?? (Math.cos((u-.5)*tau)>=0?1.28-.28*Math.cos((u-.5)*tau):1.28-.85*Math.cos((u-.5)*tau));
  scalpStubble.image.data.fill(255);
  scalpStubble.needsUpdate=true;
  for(let i=0;i<=cols;i++) coatReachMap.image.data[i]=Math.round(255*clamp(reachAt(i/cols)/2.5,0,1));
  coatReachMap.needsUpdate=true;
  const g=quilt(cols,rows,(u,v)=>{
    const a=(u-.5)*tau;
    const p=reachAt(u)*v; // down to where the client's hair grows
    samples.push({a,p,v,dir:[Math.sin(a)*Math.sin(p),Math.cos(p),Math.cos(a)*Math.sin(p)]});
    const surface=scalp(a,p);
    const scale=1.009;
    return {x:surface.x*scale,y:(surface.y+23)*scale-23,z:surface.z*scale};
  });
  const colors=new T.BufferAttribute(new Float32Array(samples.length*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('color',colors);
  const uv=new T.BufferAttribute(new Float32Array(samples.length*2),2);
  for(let i=0;i<samples.length;i++) uv.setXY(i,samples[i].a/tau+.5,samples[i].v);
  g.setAttribute('uv',uv);
  const material=standard('#ffffff',.81,{vertexColors:true,map:rootMap(),alphaTest:.25,side:T.FrontSide});
  // Buzzed patches carry much finer grain than long roots.
  const cropped=new T.BufferAttribute(new Float32Array(samples.length),1);
  g.setAttribute('cropped',cropped);
  // How long a crop is, 0 at #0 (5) to 1 at #4 (24) and longer, so the guards differ.
  const stubLength=new T.BufferAttribute(new Float32Array(samples.length),1);
  g.setAttribute('stubLength',stubLength);
  // With the top pinned up, nothing hangs over the scalp just above and below the line.
  const exposed=new T.BufferAttribute(new Float32Array(samples.length),1);
  g.setAttribute('exposed',exposed);
  material.onBeforeCompile=shader=>{
    soften(shader);
    shader.vertexShader='attribute float cropped; attribute float stubLength; attribute float exposed; varying float buzz; varying float stub; varying float bare;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbuzz=cropped; stub=stubLength; bare=exposed;');
    shader.fragmentShader='varying float buzz; varying float stub; varying float bare;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 roots=texture2D(map,vMapUv);
      float grain=fract(sin(dot(floor(vMapUv*vec2(520.,236.)),vec2(15.34,55.73)))*671.29);
      // A short crop is a fine even grain; a longer one keeps some of the strands' texture.
      roots.rgb=mix(roots.rgb,vec3(.61+.25*grain),buzz*max(0.,1.-.6*stub));
      diffuseColor*=roots;`).replace('#include <alphatest_fragment>',`
      // Toward the hairline the coat breaks up into specks, like the painted buzz cut.
      float speck=fract(sin(dot(floor(vMapUv*vec2(900.,420.)),vec2(12.989,78.233)))*43758.545);
      diffuseColor.a=diffuseColor.a/max(vColor.a,.001)*step(speck*.94+.03,vColor.a);
      #include <alphatest_fragment>`).replace('#include <opaque_fragment>',`
      // The roots and stubble sit in the shadow of the overhanging locks.
      // Keep a little diffuse bounce where the light cannot reach the scalp.
      vec3 undercoat=totalDiffuse*.86+diffuseColor.rgb*.115+totalSpecular*.34;
      outgoingLight=mix(undercoat,outgoingLight,max(buzz,bare));
      #include <opaque_fragment>`);
    density.shade(shader,.46);
  };
  // This patch is sampled from crown toward the ends, like the head shell.
  mesh(g,material,actor).receiveShadow=true;
  let owners;
  return (locks,pig)=>{
    if(!owners) {
      const roots=locks.map(l=>[Math.sin(l.a)*Math.sin(l.polar),Math.cos(l.polar),Math.cos(l.a)*Math.sin(l.polar)]);
      owners=samples.map(({dir,p})=>{
        let best=-Infinity,index=0;
        roots.forEach((root,i)=>{
          // Prefer a root on the same side of the pin-up line, so that line stays neat.
          const across=(p>=sectionLine)!==(locks[i].polar>=sectionLine);
          const score=dir[0]*root[0]+dir[1]*root[1]+dir[2]*root[2]-(across?.06:0);
          if(score>best){best=score;index=i;}
        });
        return index;
      });
    }
    for(let i=0;i<samples.length;i++) {
      const {a,v,p}=samples[i], lock=locks[owners[i]];
      // Next to the scalp: grown-out hair shows its natural roots.
      const color=pig(lock.roots && !lock.dyed ? lock.roots : lock.color);
      const variation=(1.08+.12*Math.sin(a*61+v*7)+.085*noise(i))*mix(.74,1,clamp((lock.length-10)/18,0,1))*(1-.42*(lock.damp??lock.wet));
      // Short scissor-cut hair has nothing hanging over its roots either: lit like a crop.
      const crop=1-clamp((lock.length-(lock.scissorGuide>lock.length+.1?42:24))/13,0,1);
      cropped.setX(i,crop);
      stubLength.setX(i,clamp((lock.length-5)/19,0,1)+.6*clamp((lock.length-24)/16,0,1)); // past 1: short scissor cuts
      // Pinned up, the roots above the line are combed up and lit, and so is the strip
      // just below it between the tops of the loose locks.
      const pinnedUp=lock.up??0, under=lock.under?1:0;
      const nearLine=Math.max(pinnedUp*clamp(1-(sectionLine-p)/.5,0,1),under*clamp(1-(p-sectionLine)/.16,0,1));
      exposed.setX(i,.85*nearLine);
      scalpStubble.image.data[i]=Math.round(255*clamp(lock.length/stubbleLength,0,1));
      const partCenter=.05+.13*v;
      const part=Math.exp(-((Math.abs(a-partCenter)/(.037+.012*v))**2))*clamp(v*3,0,1);
      // Coverage grows with length: skin shows through #1 and a little through #2.
      const presence=clamp((lock.length-6)/14,0,1)**.8;
      let outline;
      if(profile.painted) {
        // Follow the painted buzz cut's outline, which already leaves the ears bare. A
        // short crop also thins where the painted hair does, toward the nape and edges.
        // Scissor-cut hair covers the scalp right to the hairline: no thinning there.
        const scissored=lock.scissorGuide>lock.length+.1;
        outline=scissored?grows(a,p):mix(grows(a,p),clamp(painted(a,p)*2.4-.05,0,1),crop);
      } else {
        // keep the roots out of the ear (game.js earsOnScalp), fading at its rim
        const earDistance=ear?Math.hypot((Math.abs(a)-ear[0])/ear[1],(p-ear[2])/ear[3]):Infinity;
        outline=clamp((1-v)*25-.4-.3*Math.sin(47*a)-.3*Math.cos(a*37),0,1)*clamp((earDistance-1.0)/.3,0,1);
      }
      const alpha=outline*presence*(1-part*.84);
      colors.setXYZW(i,color.r*variation,color.g*variation,color.b*variation,alpha);
    }
    colors.needsUpdate=cropped.needsUpdate=stubLength.needsUpdate=exposed.needsUpdate=scalpStubble.needsUpdate=true;
  };
}

const sampleV=new T.Vector3(),radialV=new T.Vector3();
function hairTie(actor){
  const band=new T.Group();
  actor.add(band);
  // Satin elastic with fine gold piping.
  const elastic=new T.MeshStandardMaterial({color:0xb83865,roughness:.49});
  const piping=new T.MeshStandardMaterial({color:0xffca79,metalness:.42,roughness:.35});
  for(const dz of [-4,0,4]){
    const loop=mesh(new T.TorusGeometry(dz?16:15.5,dz?1.38:4.4,9,36),dz?piping:elastic,band);
    loop.position.z=dz;
  }
  return band;
}
// A ponytail cut at the band stays together and tumbles past the cape.
// Cache its shape once. Only a rigid transform changes during free fall.
function detachedHair(actor){
  let prev,group,clock;
  return (tail,time,reduced)=>{
    if(tail!==prev){
      if(group){
        actor.remove(group);
        disposeModel(group);
        group=null;
      }
      prev=tail;
      if(!tail) return false;
      group=new T.Group();
      actor.add(group);
      const paths=tail.pieces.map(lock=>gather(lock,true).slice(knot).map(p=>({
        x:p.x,y:p.y+89,z:p.z+96
      })));
      const locks=tail.pieces.map(l=>({...l,ponied:false,up:0}));
      createStrands(group,locks.length)(locks,paths,color);
      hairTie(group);
      clock=time;
    }
    if(!tail) return false;
    tail.age+=clamp((time-clock)/1000,0,.065);
    clock=time;
    const t=tail.age;
    // Clear the collar first, then accelerate down past the shoulders.
    group.position.set(44*t,89+29*t-505*t*t,-96-96*t);
    group.rotation.set(.24*t,.52*t,-.77*t);
    if(reduced || t>1.12){
      tail.done=true;
      group.visible=false;
      return false;
    }
    return true;
  };
}
function createHair(actor,lockCount,density,coatReach,ear){
  const updateStrands=createStrands(actor,lockCount);
  const band=hairTie(actor);
  const renderCoat=scalpCoat(actor,density,coatReach,ear);
  const fuzz=new T.BufferGeometry();
  for(const name of ['position','color']) fuzz.setAttribute(name,new T.BufferAttribute(new Float32Array(2700*3),3).setUsage(T.DynamicDrawUsage));
  const spot=document.createElement('canvas');
  spot.width=spot.height=16;
  const painter=spot.getContext('2d');
  painter.fillStyle='#fff';
  painter.beginPath();
  painter.arc(8,8,6.8,0,tau);
  painter.fill();
  const fuzzMaterial=new T.PointsMaterial({
    vertexColors:true,size:3.6,sizeAttenuation:true,map:new T.CanvasTexture(spot),alphaTest:.45,
  });
  const stubble=new T.Points(fuzz,fuzzMaterial);
  stubble.frustumCulled=false;
  actor.add(stubble);
  const swatches=new Map();
  const pig=(label)=>{
    if(!swatches.has(label)) swatches.set(label,color(label));
    return swatches.get(label);
  };
  return function styleHair(locks,follicles,paths) {
    const tied=locks.find(l=>l.ponied && l.up>.94 && l.length>24);
    band.visible=!!tied;
    if(tied) band.position.set(0,89,-96);
    renderCoat(locks,pig);
    updateStrands(locks,paths,pig);
    let fuzzCount=0;
    for(const sample of follicles) {
      const lock=locks[sample.owner];
      // Scissor-cut hair is too long for stubble: no fuzz.
      if(!lock || lock.scissorGuide || lock.length<=.4 || lock.length>29) continue;
      const p=scalp(sample.a,sample.polar);
      // Near her ear the fuzz stays flat and thins out: lifted, it showed in front of the
      // ear where it meets her head.
      const wrapped=Math.atan2(Math.sin(sample.a),Math.cos(sample.a));
      const earDistance=ear?Math.hypot((Math.abs(wrapped)-ear[0])/ear[1],(sample.polar-ear[2])/ear[3]):Infinity;
      if(profile.painted) {
        // Only where the painted buzz cut is, thinning where it does.
        if(painted(sample.a,sample.polar)<.06+.3*noise(sample.a*53+sample.polar*17)) continue;
      } else if(earDistance<1.15 || (earDistance<1.6 && sample.weight>(earDistance-1.15)/.45)) continue;
      const lift=clamp((earDistance-1.15)/.6,0,1);
      const depth=(.46+sample.weight*.78)*mix(.48,mix(.48,1.9,lift),clamp((lock.length-4)/20,0,1));
      sampleV.copy(world(p.x,p.y,p.z));
      radialV.set(p.x,-(p.y+23)*.68,p.z).normalize();
      sampleV.addScaledVector(radialV,depth);
      const shade=pig(lock.roots && !lock.dyed ? lock.roots : lock.color);
      const amount=.50+sample.weight*.4;
      fuzz.attributes.position.setXYZ(fuzzCount,sampleV.x,sampleV.y,sampleV.z);
      fuzz.attributes.color.setXYZ(fuzzCount,mix(.40,shade.r,amount),mix(.19,shade.g,amount),mix(.12,shade.b,amount));
      fuzzCount++;
    }
    fuzz.setDrawRange(0,fuzzCount);
    for(const attr of Object.values(fuzz.attributes)) attr.needsUpdate=true;
  };
}

function disposeModel(actor) {
  const geometry=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
  actor.traverse(node=>{
    if(node.geometry) geometry.add(node.geometry);
    if(node.material) {
      for(const material of Array.isArray(node.material)?node.material:[node.material]) {
        materials.add(material);
        for(const value of Object.values(material)) if(value?.isTexture) textures.add(value);
      }
    }
    if(node.skeleton) skeletons.add(node.skeleton);
  });
  for(const resource of [...geometry,...materials,...textures,...skeletons]) resource.dispose();
}

// Plank version: models travel as base64 in a JSON file (the page host serves no .glb). Fetched ahead of time.
const packs=new Map();
export function fetchModel(name){
  if(!packs.has(name)) packs.set(name,fetch(new URL('./artwork/'+name+'.json',import.meta.url)).then(r=>{if(!r.ok) throw new Error(name);return r.json();}).then(({glb})=>{
    const data=atob(glb),bytes=new Uint8Array(data.length);
    for(let i=0;i<data.length;i++) bytes[i]=data.charCodeAt(i);
    return bytes.buffer;
  }).catch(error=>{packs.delete(name);throw error;}));
  return packs.get(name);
}
export const dropModel=name=>packs.delete(name);
const loadModel=async(loader,name)=>loader.parseAsync(await fetchModel(name),'');
export function buildMaya(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.0;
  renderer.shadowMap.enabled=true;
  // Keep hair shadows, but avoid baking the previous expression onto the face.
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();
  const density=hairDensity();
  if(!renderer.capabilities.isWebGL2) density.map.format=scalpStubble.format=coatReachMap.format=T.LuminanceFormat;
  // World-space lighting follows the chair's yaw, independent of the
  // camera's elevation. The key is first so its map can also shade hair.
  const studio=new T.Group();
  scene.add(studio);
  scene.add(new T.HemisphereLight('#fff1e6','#8e7179',1.09));
  const light=(hex,intensity,x,y,z)=>{
    const lamp=new T.DirectionalLight(hex,intensity);
    lamp.position.set(x,y,z);
    studio.add(lamp);
    return lamp;
  };
  const key=light('#fff1dc',2.60,-191,201,265);
  key.castShadow=true;
  key.shadow.mapSize.set(512,512);
  key.shadow.radius=12;
  Object.assign(key.shadow.camera,{left:-175,right:175,top:163,bottom:-200,near:10,far:620});
  key.shadow.normalBias=.6;
  key.shadow.bias=-.00028;
  light('#d0e1ff',.78,203,61,183);
  light('#ffcfb3',.30,39,-123,187);
  light('#ffdcaf',3.20,131,116,-197);
  const camera=new T.PerspectiveCamera(32,1,10,2200);
  const loader=new GLTFLoader();
  let layout, fingerprints=[], previousPaths=[];
  let renderClippings,renderTail,reach,water=null;
  const projected=new T.Vector3();
  let head,actor,asset,animateFace,styleHair,request=0;
  let simClock=null,simYaw=0,simLeft=0;
  const headInverse=new T.Matrix4(),pushed={x:0,y:0,z:0},local={x:0,y:0,z:0};
  return {
    scalp,
    clippingLimit,
    groomPath,
    trimmedPoints,
    // How far from the head's axis hair must stay at this direction and height.
    clearance:headClearance,
    // Lay a head-local point on her head, this far above it (brushed hair lies flat).
    wrapOnHead(p,margin){
      // Not at the crown: there the distance from the head's axis is nearly zero and the
      // direction to push flips with every small move (a flicker).
      if(p.y>=50 || p.y<=-105) return p;
      const phi=Math.atan2(p.x,p.z),r=headClearance(phi,p.y,margin);
      p.x=Math.sin(phi)*r;p.z=Math.cos(phi)*r;
      return p;
    },
    // Keep a lock's points outside her head and face, as physics does.
    clearOfHead(points,tucked=false){ const n=points.length; for(let i=1;i<n;i++) pushOffHead(points[i],Math.min(1,5*i/(n-1))*2.8,tucked); return points; },
    // Rotate head-local geometry around the base of the neck. Hit testing
    // uses this same matrix while the chair and cape stay in world space.
    poseHead(face){
      const rad=Math.PI/180;
      const {pitch,yaw,roll}=face;
      if(head.rotation.x===pitch*rad && head.rotation.y===yaw*rad && head.rotation.z===roll*rad) return;
      head.rotation.set(pitch*rad,yaw*rad,roll*rad,'YXZ');
      head.position.set(0,68,12).applyQuaternion(head.quaternion);
      head.position.y-=68;
      head.position.z-=12;
      head.updateMatrix();
      renderer.shadowMap.needsUpdate=true;
    },
    headPoint(p){return projected.set(p.x,-p.y,p.z).applyMatrix4(head.matrix);},
    // Advance hair physics to `time` (ms). restOf(lock) gives the groomed shape, head-local;
    // the simulated shape is left in lock.sim.points for drawing and hit testing. Locks that
    // restOf returns null for (pinned or tied up) aren't simulated. True while hair moves.
    stepHair(locks,restOf,angle,time,enabled){
      if(!enabled || !head){
        for(const lock of locks) lock.sim=null;
        simClock=null;
        return false;
      }
      const yaw=-angle*Math.PI/180;
      const gap=simClock==null?0:Math.min(.05,(time-simClock)/1000);
      if(simClock==null || time-simClock>400) simYaw=yaw;
      simClock=time;
      simLeft+=gap;
      const steps=Math.min(3,Math.floor(simLeft/hairStep));
      simLeft-=steps*hairStep;
      const e=head.matrix.elements, inv=headInverse.copy(head.matrix).invert().elements;
      // head-local (y down) -> actor -> world (turned with the chair), and back
      const toWorld=(x,y,z,c,s,out,o)=>{
        const ax=e[0]*x-e[4]*y+e[8]*z+e[12], ay=-(e[1]*x-e[5]*y+e[9]*z+e[13]), az=e[2]*x-e[6]*y+e[10]*z+e[14];
        out[o]=c*ax+s*az; out[o+1]=ay; out[o+2]=-s*ax+c*az;
      };
      let moving=false;
      const startYaw=simYaw;
      for(const lock of locks){
        const rest=restOf(lock);
        if(!rest){lock.sim=null;continue;}
        const n=rest.length;
        let sim=lock.sim;
        const fresh=!sim || sim.n!==n;
        if(fresh){
          sim=lock.sim={n,pos:new Float32Array(n*3),prev:new Float32Array(n*3),target:new Float32Array(n*3),length:new Float32Array(n),points:rest,lockLength:lock.length};
        }
        const {pos,prev,target,length}=sim;
        if(lock.length<sim.lockLength){
          // Applying the cut forward in time trims prev the same way, so no speed is added.
          const f=lock.length/sim.lockLength;
          trimChain(pos,n,f);trimChain(prev,n,f);
          sim.points=trimmedPoints(sim.points,f);
        }
        sim.lockLength=lock.length;
        for(let i=1;i<n;i++) length[i]=Math.hypot(rest[i].x-rest[i-1].x,rest[i].y-rest[i-1].y,rest[i].z-rest[i-1].z);
        if(fresh){
          const c=Math.cos(yaw),s=Math.sin(yaw);
          for(let i=0;i<n;i++) toWorld(rest[i].x,rest[i].y,rest[i].z,c,s,pos,i*3);
          prev.set(pos);
        }
        const shower=lock.flow??0;
        for(let step=1;step<=steps;step++){
          const w=startYaw+(yaw-startYaw)*step/steps, c=Math.cos(w), s=Math.sin(w);
          for(let i=0;i<n;i++) toWorld(rest[i].x,rest[i].y,rest[i].z,c,s,target,i*3);
          pos[0]=prev[0]=target[0];pos[1]=prev[1]=target[1];pos[2]=prev[2]=target[2];
          for(let i=1;i<n;i++){
            const o=i*3;
            const vx=pos[o]-prev[o],vy=pos[o+1]-prev[o+1],vz=pos[o+2]-prev[o+2];
            // Creeping motion gets extra damping, so hair at rest settles instead of shimmering.
            // Stiffness was tuned at 120 steps a second; two of those make one of these.
            const k120=i===1?.75:lockStiffness(lock,i,n),k=1-(1-k120)**2,drag=hairDrag(k,lock);
            const v2=vx*vx+vy*vy+vz*vz, damp=v2<.16?drag*(.5+3.125*v2):drag;
            prev[o]=pos[o];prev[o+1]=pos[o+1];prev[o+2]=pos[o+2];
            if(shower && i>1){
              // Water pouring through the hair carries it: a wave runs down the lock with the
              // water, more toward the ends, and a steady pull down.
              const push=shower*2*i/(n-1), wave=Math.sin(time*.012-i*.8+lock.seed*5.3);
              prev[o]-=push*wave*Math.cos(lock.seed*2.1);prev[o+1]-=push*.25;prev[o+2]-=push*wave*Math.sin(lock.seed*2.1);
            }
            pos[o]+=vx*damp+(target[o]-pos[o]-vx*damp)*k;
            pos[o+1]+=vy*damp+(target[o+1]-pos[o+1]-vy*damp)*k;
            pos[o+2]+=vz*damp+(target[o+2]-pos[o+2]-vz*damp)*k;
          }
          for(let i=1;i<n;i++){
            const o=i*3,q=o-3;
            const dx=pos[o]-pos[q],dy=pos[o+1]-pos[q+1],dz=pos[o+2]-pos[q+2];
            const f=length[i]/(Math.hypot(dx,dy,dz)||1e-6);
            let x=pos[q]+dx*f,y=pos[q+1]+dy*f,z=pos[q+2]+dz*f;
            // the cape, in the client's frame
            const p=pushed;
            p.x=c*x-s*z;p.y=y;p.z=s*x+c*z;
            let touch=false;
            if(capeShape && p.y>60 && capeShape.push(p,2.2)) touch=true;
            // the head, in its own frame
            const lx=inv[0]*p.x+inv[4]*(-p.y)+inv[8]*p.z+inv[12];
            const ly=-(inv[1]*p.x+inv[5]*(-p.y)+inv[9]*p.z+inv[13]);
            const lz=inv[2]*p.x+inv[6]*(-p.y)+inv[10]*p.z+inv[14];
            local.x=lx;local.y=ly;local.z=lz;
            // Codex's groomed shape keeps this clearance, thin at the root.
            if(pushOffHead(local,Math.min(1,5*i/(n-1))*2.8,lock.tucked)){
              touch=true;
              p.x=e[0]*local.x-e[4]*local.y+e[8]*local.z+e[12];
              p.y=-(e[1]*local.x-e[5]*local.y+e[9]*local.z+e[13]);
              p.z=e[2]*local.x-e[6]*local.y+e[10]*local.z+e[14];
            }
            x=c*p.x+s*p.z;y=p.y;z=-s*p.x+c*p.z;
            // A correction shouldn't add speed; hair resting on the cape also stays put (friction).
            if(touch){prev[o]=x;prev[o+1]=y;prev[o+2]=z;}
            else{prev[o]+=(x-pos[o])*.95;prev[o+1]+=(y-pos[o+1])*.95;prev[o+2]+=(z-pos[o+2])*.95;}
            pos[o]=x;pos[o+1]=y;pos[o+2]=z;
          }
        }
        // Back to head-local points for the strands and hit testing.
        const c=Math.cos(yaw),s=Math.sin(yaw),points=[];
        let speed=0;
        const before=sim.points;
        for(let i=0;i<n;i++){
          const o=i*3,wx=pos[o],wy=pos[o+1],wz=pos[o+2];
          const ax=c*wx-s*wz,ay=wy,az=s*wx+c*wz;
          const x=inv[0]*ax-inv[4]*ay+inv[8]*az+inv[12];
          const y=-(inv[1]*ax-inv[5]*ay+inv[9]*az+inv[13]);
          const z=inv[2]*ax-inv[6]*ay+inv[10]*az+inv[14];
          points.push({x,y,z});
          // How far the drawn hair moved since last frame. A point held against the head or
          // cape while the pull tugs at it doesn't count: it isn't going anywhere.
          const was=before[i]??rest[i];
          speed=Math.max(speed,Math.abs(x-was.x)+Math.abs(y-was.y)+Math.abs(z-was.z));
        }
        sim.points=points;
        if(speed>.05 || fresh) moving=true;
      }
      simYaw=yaw;
      return moving || steps===0;
    },
    get asset() { return asset; },
    // Every facial shape on the seated head, for the face lab.
    shapeNames(){
      const names=new Set();
      actor?.traverse(node=>Object.keys(node.morphTargetDictionary??{}).forEach(n=>names.add(n)));
      return [...names].sort();
    },
    setLabShapes(shapes){labShapes=shapes&&Object.keys(shapes).length?shapes:null;},
    async seat(name) {
      const ticket=++request;
      const [{scene:model},scalpResponse,arm,otherArm,bald,capeFit]=await Promise.all([
        loadModel(loader,name+'-face'),
        // no-cache: a stale copy would lack the painted hairline and quietly fall back
        fetch(new URL('./artwork/'+name+'-face-scalp.json',import.meta.url),{cache:'no-cache'}),
        loadModel(loader,name+'-arm').catch(console.warn),
        // A second copy, mirrored, rests on the other armrest.
        loadModel(loader,name+'-arm').catch(console.warn),
        // Without it, the Skin guard just leaves the painted stubble, as before.
        new T.TextureLoader().loadAsync(new URL('./artwork/'+name+'-face-bald.jpg',import.meta.url).href).then(texture=>{
          texture.flipY=false; // glTF texture convention, like the head's own map
          texture.colorSpace=T.SRGBColorSpace;
          return texture;
        }).catch(console.warn),
        // Without it, the old one-size cape.
        fetch(new URL('./artwork/'+name+'-cape.json',import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null),
      ]);
      if(!scalpResponse.ok) {
        if(arm) disposeModel(arm.scene);
        if(otherArm) disposeModel(otherArm.scene);
        bald?.dispose();
        disposeModel(model);
        throw new Error('Missing scalp profile');
      }
      const nextProfile=await scalpResponse.json();
      if(ticket!==request) {
        if(arm) disposeModel(arm.scene);
        if(otherArm) disposeModel(otherArm.scene);
        bald?.dispose();
        disposeModel(model);
        return;
      }
      if(actor) {
        scene.remove(actor);
        disposeModel(actor);
      }
      profile=nextProfile;
      if(profile.painted) profile.painted.cells=Uint8Array.from(atob(profile.painted.data),c=>c.charCodeAt(0));
      actor=new T.Group();
      model.scale.setScalar(profile.size);
      model.position.set(0,profile.upShift,profile.depthShift);
      head=new T.Group();
      actor.add(head);
      head.add(model);
      headShell=measureShell(head,model);
      const cape=capeFit?makeFittedCape(actor,capeFit):makeCape(actor,name);
      capeShape=cape.fitted??null;
      renderClippings=createClippings(actor,cape);
      renderTail=detachedHair(actor);
      water=createWater(actor,head);
      scene.add(actor);
      model.traverse(object=>{
        if(!object.isMesh) return;
        const mat=object.material;
        if(mat.name.startsWith('Std_Eye_')) object.visible=false;
        if(mat.name.startsWith('Std_Cornea_')){
          cornea(mat);
          object.receiveShadow=true;
        }
        if(mat.name==='Std_Eyelash'){
          mat.depthWrite=false;
          mat.color.set('#583e3a');
          mat.alphaTest=.04;
          mat.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
              '#include <map_fragment>\n diffuseColor.a=smoothstep(.025,.68,diffuseColor.a);');
          };
        }
        if(/_Teeth$|_Tongue$/.test(mat.name)) mouthShade(object,name);
        const skin=mat.name.startsWith('Std_Skin');
        if(skin) {
          complexion(mat,name,density,mat.name==='Std_Skin_Head'?bald:null);
          object.receiveShadow=true;
          object.castShadow=false;
        }
      });
      animateFace=rigFace(actor,name);
      makeChair(actor);
      // One arm for each side. Each rests on its armrest and the one on the side
      // being touched does the reach.
      const arms=arm&&otherArm?[rigReach(actor,arm.scene,1),rigReach(actor,otherArm.scene,-1)]:null;
      reach=arms?(gesture,...rest)=>{
        arms[0](gesture?.side===1?gesture:null,...rest);
        arms[1](gesture?.side===-1?gesture:null,...rest);
      }:null;
      styleHair=null;
      fingerprints=[];
      previousPaths=[];
      renderer.shadowMap.needsUpdate=true;
      asset=name;
    },
    set visible(value) { canvas.hidden=!value; },
    // A drip forms at a hair tip (head-local point).
    drip(tip){ if(water) water.drip(tip); },
    draw({gesture,width,height,scale,originX,originY,ratio,angle,elevation,time,face,reducedMotion,locks,follicles,coatReach,ear,paths,clippings,detachedTail,spray}) {
      const key=[width,height,scale,ratio,originX,originY].join(',');
      if(key!==layout) {
        layout=key;
        renderer.setPixelRatio(Math.min(ratio,1.5));
        renderer.setSize(width,height,false);
      }
      const distance=952;
      camera.fov=2*Math.atan(height/(2*scale*distance))*180/Math.PI;
      camera.setViewOffset(width,height,width*.5-originX,height*.5-(originY-23*scale),width,height);
      const a=angle*Math.PI/180,p=elevation*Math.PI/180;
      camera.position.set(-distance*Math.sin(a)*Math.cos(p),23+distance*Math.sin(p),distance*Math.cos(a)*Math.cos(p));
      camera.lookAt(0,23,0);
      if(studio.rotation.y!==-a){
        studio.rotation.y=-a;
        renderer.shadowMap.needsUpdate=true;
      }
      animateFace(face,time,reducedMotion);
      reach?.(gesture,paths,locks,head.matrix);
      const edits=locks.map(l=>l.color+','+(l.roots&&!l.dyed?l.roots+l.rootLength.toFixed(1):'')+','+l.length.toFixed(3)+','+(l.damp??l.wet).toFixed(2)+','+(l.scissorGuide??0));
      const changed=edits.some((edit,i)=>edit!==fingerprints[i]
        || paths[i].some((p,j)=>{
          const previous=previousPaths[i]?.[j];
          return !previous||Math.abs(p.x-previous.x)+Math.abs(p.y-previous.y)+Math.abs(p.z-previous.z)>.13;
        }));
      if(changed) {
        styleHair??=createHair(head,locks.length,density,coatReach,ear);
        density.update(locks,paths);
        styleHair(locks,follicles,paths);
        renderer.shadowMap.needsUpdate=true;
        fingerprints=edits;
        previousPaths=paths;
      }
      const falling=renderClippings(clippings,time,a,reducedMotion);
      const dropping=renderTail(detachedTail,time,reducedMotion);
      if(dropping || detachedTail?.done) renderer.shadowMap.needsUpdate=true;
      // The spout's sight line: from the camera through its spot on screen, in the actor's frame.
      let stream=null;
      if(spray && !reducedMotion){
        camera.updateMatrixWorld();
        const px=originX+spray.x*scale, py=originY+spray.y*scale;
        const far=new T.Vector3(px/width*2-1,1-py/height*2,.5).unproject(camera);
        const origin=actor.worldToLocal(camera.position.clone()), toward=actor.worldToLocal(far);
        stream={origin,dir:toward.sub(origin).normalize(),hit:spray.hit};
      }
      const wetting=water?water.update(time,stream):false;
      renderer.render(scene,camera);
      return falling || dropping || wetting;
    },
  };
}

// Water (Claude): real drops in the scene instead of flat shapes painted over it. Drips
// swell at a hair tip, let go and fall, and burst into a few droplets on the cape. While
// washing, a stream of droplets leaves the nozzle's spout, lands where the water meets
// the hair and splashes off it. Clear and glossy: they pick up the portrait's lights.
// Kept in game units in the actor's frame, y down, like the cape; drawn with y up.
function createWater(actor,head){
  const most=700;
  const drop=new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshPhongMaterial({
    color:0xcbeaff,specular:0xffffff,shininess:220,transparent:true,opacity:.55,depthWrite:false,
  }),most);
  drop.frustumCulled=false;
  drop.count=0;
  drop.renderOrder=2;
  actor.add(drop);
  const drops=[], matrix=new T.Matrix4(), place=new T.Vector3(), turn=new T.Quaternion(), grow=new T.Vector3();
  const up=new T.Vector3(0,1,0), heading=new T.Vector3(), local=new T.Vector3();
  let clock=null, owed=0;
  const add=(d)=>{ if(drops.length<most) drops.push(d); };
  // Head-local hair point (y down) to the actor's frame (y down).
  const fromHead=p=>{ local.set(p.x,-p.y,p.z).applyMatrix4(head.matrix); return {x:local.x,y:-local.y,z:local.z}; };
  function splash(p,n,speed,size){
    for(let i=0;i<n;i++){
      const a=Math.random()*Math.PI*2, lift=.35+Math.random()*.65;
      add({x:p.x,y:p.y-1,z:p.z,vx:Math.cos(a)*speed*(1-lift*.5),vy:-lift*speed,vz:Math.sin(a)*speed*(1-lift*.5),
        r:size*(.5+Math.random()*.6),life:.5,hang:0,kind:'spray'});
    }
  }
  return {
    // A drip forms at this hair tip (head-local).
    drip(tip,size=1){ const p=fromHead(tip); add({...p,vx:0,vy:0,vz:0,r:(1.5+Math.random()*.7)*size,life:3,hang:.35+Math.random()*.3,grown:0,kind:'drip'}); },
    // The stream, while the nozzle runs. ray: the spout's sight line in the actor's frame
    // (y up, from three), hit: where the water meets the hair (head-local) or null.
    update(time,stream){
      const dt=clock==null?0:Math.min(.05,(time-clock)/1000);
      clock=time;
      if(stream){
        // Put the spout on its sight line, a little in front of the spot it waters (or of
        // her head) as seen from the camera, wherever the chair is turned.
        const {origin,dir}=stream, target=stream.hit?fromHead(stream.hit):null;
        const cx=target?target.x:0, cy=target?-target.y:0, cz=target?target.z:0;
        let nx=origin.x-cx, nz=origin.z-cz; const nl=Math.hypot(nx,nz)||1; nx/=nl; nz/=nl;
        const ahead=target?60:90, px0=cx+nx*ahead, pz0=cz+nz*ahead;
        const facing=dir.x*nx+dir.z*nz;
        const t=Math.abs(facing)>1e-4?((px0-origin.x)*nx+(pz0-origin.z)*nz)/facing:0;
        const spout={x:origin.x+dir.x*t,y:-(origin.y+dir.y*t),z:origin.z+dir.z*t};
        // Five jets, one from each slot of the spray head, side by side as the player sees them.
        owed+=dt*520;
        for(;owed>=1;owed--){
          const slot=(Math.floor(Math.random()*5)-2)*3.6, sx=spout.x-nz*slot, sz=spout.z+nx*slot;
          const aim=target??{x:spout.x,y:spout.y+60,z:spout.z};
          const ax=aim.x-nz*slot*1.6, az=aim.z+nx*slot*1.6;
          const dx=ax-sx,dy=aim.y-spout.y,dz=az-sz,len=Math.hypot(dx,dy,dz)||1,speed=560;
          const j=()=>(Math.random()-.5)*22;
          // Released at some moment during this frame: spread along the first stretch of
          // the jet, so it reads as continuous at any frame rate.
          const vx=dx/len*speed+j(),vy=dy/len*speed,vz=dz/len*speed+j(),early=Math.random()*dt;
          add({x:sx+vx*early,y:spout.y+vy*early,z:sz+vz*early,vx,vy,vz,
            r:1.5+Math.random()*.7,life:1.2,hang:0,kind:'stream',fresh:true,stop:target?target.y+(Math.random()-.5)*10:null});
        }
      } else owed=0;
      let n=0;
      for(let i=drops.length-1;i>=0;i--){
        const d=drops[i];
        if(d.fresh) d.fresh=false;
        else if(d.hang>0){
          // A drip swells at the tip before it lets go.
          d.hang-=dt; d.grown=Math.min(1,(d.grown??0)+dt*2.4);
        } else {
          d.vy+=9000*dt; d.x+=d.vx*dt; d.y+=d.vy*dt; d.z+=d.vz*dt; d.life-=dt;
          if(d.kind==='stream' && d.stop!=null && d.y>=d.stop){ if(Math.random()<.35) splash(d,1+(Math.random()<.4),170,.7); d.life=0; }
          else if(d.y>60 && capeShape?.push(d,0)){
            if(d.kind!=='spray') splash(d,d.kind==='drip'?3:1,d.kind==='drip'?140:90,d.r*.45);
            d.life=0;
          }
        }
        if(d.life<=0 || d.y>520){ drops.splice(i,1); continue; }
        const r=d.r*(d.kind==='drip'&&d.hang>0?.45+.55*d.grown:1);
        const speed=Math.hypot(d.vx,d.vy,d.vz);
        // Falling water stretches along its path.
        const stretch=Math.min(d.kind==='stream'?5:3.2,1+speed*.0035);
        if(speed>1) turn.setFromUnitVectors(up,heading.set(d.vx,-d.vy,d.vz).normalize()); else turn.identity();
        matrix.compose(place.set(d.x,-d.y,d.z),turn,grow.set(r/Math.sqrt(stretch),r*stretch,r/Math.sqrt(stretch)));
        drop.setMatrixAt(n++,matrix);
      }
      drop.count=n;
      drop.instanceMatrix.needsUpdate=true;
      return drops.length>0;
    },
  };
}

// Each isolated left arm uses the portrait's FBX coordinates. Pose in
// actor space, then mirror the whole assembly for the opposite temple.
// The salon chair, in the actor's frame (y up, turns with her). Her forearms rest along
// the armrests; chairRest.wrist is where the left wrist sits (the right is mirrored).
const chairRest={wrist:new T.Vector3(206,-334,96)};
function roundedSlab(width,depth,thickness,radius){
  const shape=new T.Shape(),w=width/2-radius,d=depth/2-radius;
  shape.moveTo(-w,-d-radius);
  shape.lineTo(w,-d-radius); shape.quadraticCurveTo(w+radius,-d-radius,w+radius,-d);
  shape.lineTo(w+radius,d); shape.quadraticCurveTo(w+radius,d+radius,w,d+radius);
  shape.lineTo(-w,d+radius); shape.quadraticCurveTo(-w-radius,d+radius,-w-radius,d);
  shape.lineTo(-w-radius,-d); shape.quadraticCurveTo(-w-radius,-d-radius,-w,-d-radius);
  const bevel=Math.min(radius*.8,thickness*.45);
  const g=new T.ExtrudeGeometry(shape,{depth:thickness-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel*.9,bevelSegments:5,curveSegments:8});
  g.translate(0,0,-(thickness-2*bevel)/2);
  g.computeVertexNormals();
  return g;
}
function makeChair(actor){
  const chair=new T.Group();
  actor.add(chair);
  const leather=new T.MeshStandardMaterial({color:'#7a3a55',roughness:.52});
  const wood=new T.MeshStandardMaterial({color:'#c98a4e',roughness:.6});
  const chrome=new T.MeshStandardMaterial({color:'#e9dccf',roughness:.22,metalness:.85});
  const part=(geometry,material,x,y,z,rx=0)=>{
    const m=new T.Mesh(geometry,material);
    m.position.set(x,y,z);
    m.rotation.x=rx;
    m.receiveShadow=true;
    chair.add(m);
    return m;
  };
  // Back: a padded panel behind her shoulders, a little reclined.
  part(roundedSlab(430,380,58,80),leather,0,-326,-180,-.1);
  // Seat, mostly under the cape.
  part(roundedSlab(460,330,56,60),leather,0,-492,-12,-Math.PI/2);
  // Armrests: padded tops on wooden rails, posts down to the seat.
  for(const x of [-1,1]){
    const rx=x*(chairRest.wrist.x+12);
    part(roundedSlab(60,290,30,24),leather,rx,-370,26,-Math.PI/2);
    part(roundedSlab(70,300,16,18),wood,rx,-392,26,-Math.PI/2);
    for(const z of [-90,130]) part(new T.CylinderGeometry(10,10,90,16),chrome,rx,-445,z);
  }
  // Pedestal and footplate.
  part(new T.CylinderGeometry(34,40,230,32),chrome,0,-640,0);
  part(new T.CylinderGeometry(170,182,16,48),chrome,0,-760,0);
  return chair;
}

function rigReach(actor,model,restSide){
  const vec=(...v)=>new T.Vector3(...v);
  const mount=new T.Group();
  actor.add(mount);
  mount.add(model);
  model.scale.setScalar(profile.size);
  model.position.set(0,profile.upShift,profile.depthShift);
  model.traverse(o=>{
    if(!o.isMesh) return;
    o.frustumCulled=false;
    o.material.roughness=.58;
    o.material.normalScale?.multiplyScalar(.6);
  });
  model.updateMatrixWorld(true);
  const bone=name=>model.getObjectByName('CC_Base_L_'+name);
  const point=name=>bone(name).getWorldPosition(vec());
  const shoulder=point('Upperarm'),elbow=point('Forearm'),wrist=point('Hand');
  const handLength=wrist.distanceTo(point('Mid3'))+point('Mid2').distanceTo(point('Mid3'))*.83;
  const upper=shoulder.distanceTo(elbow),lower=elbow.distanceTo(wrist);
  // Shade the sleeve on the skinned mesh itself so the edge follows the elbow.
  const seam=elbow.clone().sub(shoulder).normalize();
  model.traverse(o=>{
    if(!o.isMesh || o.material.name!=='Std_Skin_Arm') return;
    const pos=o.geometry.attributes.position,distances=[];
    for(let i=0;i<pos.count;i++){
      const p=vec().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
      distances.push(p.sub(shoulder).dot(seam));
    }
    o.geometry.setAttribute('armDistance',new T.Float32BufferAttribute(distances,1));
    o.material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float armDistance; varying float sleeve;\n'+
        shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sleeve=armDistance;');
      shader.fragmentShader='varying float sleeve;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 cloth=mix(vec3(.032,.094,.086),vec3(.49,.33,.15),smoothstep(103.,105.,sleeve));
        diffuseColor.rgb=mix(cloth,diffuseColor.rgb,smoothstep(108.,110.,sleeve));`);
    };
  });
  // Seat the shoulder beneath the cape so the cut edge stays concealed.
  const shift=vec(32,-166,-14).sub(shoulder);
  model.position.add(shift);
  shoulder.add(shift);
  elbow.add(shift);
  wrist.add(shift);
  function frame(axis,across){
    const x=axis.clone().normalize(),y=vec().crossVectors(across,x).normalize();
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,vec().crossVectors(x,y)));
  }
  function driver(name,axis,across){
    const joint=bone(name);
    const bind=frame(axis,across).invert().multiply(joint.getWorldQuaternion(new T.Quaternion()));
    return (direction,side)=>{
      const parent=joint.parent.getWorldQuaternion(new T.Quaternion());
      joint.quaternion.copy(parent.invert().multiply(frame(direction,side)).multiply(bind));
    };
  }
  const lateral=point('Index1').sub(point('Pinky1'));
  const arm=driver('Upperarm',elbow.clone().sub(shoulder),vec(0,0,1));
  const fore=driver('Forearm',wrist.clone().sub(elbow),lateral);
  const hand=driver('Hand',point('Mid3').sub(wrist),lateral);
  const fingers=['Index','Mid','Ring','Pinky'].map((name,i)=>{
    const direction=point(name+'3').sub(point(name+'1'));
    return driver(name+'1',direction,lateral);
  });
  // Sample the actual skinned fingertips, including the pads, instead of
  // assuming the same distance from wrist to skin for every client.
  const pads=[];
  model.traverse(o=>{
    if(!o.isSkinnedMesh||o.material.name!=='Std_Skin_Arm') return;
    const joints=o.geometry.attributes.skinIndex;
    for(let i=0;i<joints.count;i++){
      if(/_(Index|Mid|Ring)3$/.test(o.skeleton.bones[joints.getX(i)].name)) pads.push([o,i]);
    }
  });
  const pad=vec();
  // Resting: forearm along the armrest, hand over its front end.
  const resting={side:restSide,lift:0,rub:0,a:Math.PI/2,polar:1.3,cover:0,resting:true};
  return (pose,paths,locks,headMatrix)=>{
    pose??=resting;
    const {side,lift,rub,a,polar,hesitation=0,recoil=0}=pose;
    mount.position.set(0,0,0);
    mount.scale.x=1;
    mount.updateMatrixWorld(true);
    const {crown,depth=0}=pose;
    const p=scalp(a,polar);
    const radial=crown?vec(1,0,0):vec(Math.sin(a),0,Math.cos(a));
    const along=crown?vec(0,0,-1):vec(Math.cos(a),0,-Math.sin(a));
    const tip=crown?vec(12,124,depth):world(p.x,p.y,p.z);
    // Long locks can still drape over a fresh undercut. Sample the outer
    // surface once per reach so the fingers rest on it without jitter.
    if(pose.cover==null){
      let cover=0;
      for(let i=0;i<paths.length;i++){
        // Stubble follows the head. Its guide can sit well above the
        // visible crop, especially near the ear.
        if(locks[i].length<=24) continue;
        for(const q of paths[i]){
          if(crown){
            if(Math.abs(q.x-side*tip.x)<28 && Math.abs(q.z-depth)<28)
              cover=Math.max(cover,-q.y-tip.y);
            continue;
          }
          if(q.y<p.y-14 || q.y>p.y+24) continue;
          const dx=side*q.x-p.x,dz=q.z-p.z;
          if(Math.abs(dx*along.x+dz*along.z)<21)
            cover=Math.max(cover,dx*radial.x+dz*radial.z);
        }
      }
      pose.cover=clamp(cover-3+(crown?9:5)*ease((cover-6)/12),0,36);
    }
    const normal=crown?vec(0,1,0):radial;
    tip.addScaledVector(normal,7+pose.cover).addScaledVector(along,rub);
    const direction=crown?vec(-.91,.42,.08).normalize():vec(0,1,0).addScaledVector(radial,-.21).addScaledVector(along,.22).normalize();
    const end=tip.addScaledVector(direction,-handLength);
    // Raise the shoulder just enough to leave some bend at the elbow.
    const shrug=crown?Math.max(0,end.distanceTo(shoulder)-upper-lower+24)*ease(lift):0;
    end.y-=shrug;
    const w=chairRest.wrist.clone().lerp(end,lift);
    const arc=Math.sin(lift*Math.PI);
    w.x+=((crown?94:40)+18*hesitation+27*recoil)*arc;
    w.z+=((crown?58:96)-20*hesitation+14*recoil)*arc;
    // Move up before crossing the rim, then settle onto the crown.
    if(crown) w.y=mix(w.y,end.y,ease((lift-.74)/.26));
    // Two-link IK with an outward elbow pole.
    const line=w.clone().sub(shoulder),d=line.length();
    line.normalize();
    const pole=vec(1,-.94-.26*hesitation,.05+.22*recoil);
    pole.addScaledVector(line,-line.dot(pole)).normalize();
    const offset=(upper*upper-lower*lower+d*d)/(2*d);
    const e=shoulder.clone().addScaledVector(line,offset)
      .addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-offset*offset)));
    const axis=w.clone().sub(e).normalize();
    const upperAxis=e.clone().sub(shoulder).normalize();
    arm(upperAxis,vec(0,1,.4));
    // Carry the palm through the arc. A fixed sideways axis flips when
    // the forearm points toward the camera midway through the lift.
    const across=dir=>vec().crossVectors(dir,radial).normalize()
      .lerp(along,ease((lift-.58)/.34))
      .lerp(vec().crossVectors(dir,vec(0,1,0)).normalize(),1-ease(lift/.3)).normalize();
    fore(axis,across(axis));
    // Pass outside the ear before rolling the palm over the crown.
    const reach=crown?axis.clone().lerp(vec(0,1,0),ease(lift/.68))
      .lerp(direction,ease((lift-.65)/.35)).normalize():axis.clone().lerp(direction,lift)
      .addScaledVector(along,-.21*hesitation+.18*recoil).normalize();
    const palm=across(reach);
    hand(reach,palm);
    fingers.forEach((drive,i)=>{
      const curl=.14*lift+(.12+.09*i)*hesitation+.15*recoil+.42*(1-ease(lift/.25));
      const bend=(crown?vec(1,0,0).lerp(normal,ease((lift-.7)/.3)):radial.clone()).lerp(vec(0,1,0),1-ease(lift/.25)).normalize();
      drive(reach.clone().addScaledVector(bend,-curl-(crown?.25*ease((lift-.67)/.33):0))
        .addScaledVector(palm,(1.5-i)*(.075+.035*recoil)),palm);
    });
    const contactStart=crown?.93:.8;
    if(lift>contactStart && pads.length){
      // Blend in a small correction through the last part of the approach.
      // The scalp profile is sampled at each pad's actual angle and height.
      mount.updateMatrixWorld(true);
      let gap=Infinity;
      for(let i=0;i<pads.length;i+=crown?4:1){
        const [skin,index]=pads[i];
        pad.fromBufferAttribute(skin.geometry.attributes.position,index);
        skin.applyBoneTransform(index,pad).applyMatrix4(skin.matrixWorld);
        if(crown){
          // Invert the profile near the pole to measure vertical clearance.
          const theta=Math.atan2(pad.x,pad.z),r=Math.hypot(pad.x,pad.z);
          let lo=0,hi=1;
          for(let j=0;j<8;j++){
            const mid=(lo+hi)/2,q=scalp(theta,mid);
            if(Math.hypot(q.x,q.z)<r) lo=mid;
            else hi=mid;
          }
          gap=Math.min(gap,pad.y+shrug-23-101*Math.cos(hi));
          continue;
        }
        const surface=scalp(Math.atan2(pad.x,pad.z),Math.acos(clamp((pad.y-23)/101,-1,1)));
        gap=Math.min(gap,Math.hypot(pad.x,pad.z)-Math.hypot(surface.x,surface.z));
      }
      const delta=clamp(pose.cover-gap-1.5,-16,16)*ease((lift-contactStart)/(1-contactStart));
      mount.position.set(side*normal.x*delta,normal.y*delta,normal.z*delta);
    }
    mount.position.y+=shrug;
    // Follow the contact point without moving the cape or rotating
    // the arm skeleton out of its own coordinate system.
    if(headMatrix && lift>.4){
      const rest=world(side*p.x,p.y,p.z);
      if(crown) rest.set(side*12,124,depth);
      const offset=rest.clone().applyMatrix4(headMatrix).sub(rest);
      mount.position.addScaledVector(offset,ease((lift-.4)/.6));
    }
    mount.scale.x=side;
  };
}
