// Curved locks share one dynamic buffer. A mipmapped strand map carries the
// fine detail below a pixel, while separate flyaways break up the silhouette.
import * as T from './vendor/three-0.160.1.mjs';

const tau=2*Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const hash=n=>{const f=Math.sin(n*127.1+311.7)*43758.5453;return f-Math.floor(f)};
const steps=25, ring=10, flyaways=4, stride=ring+3*flyaways;

let fiberData;
function buildMap(w,h){
  const data=new Uint8Array(w*h*4);
  const lerp=(a,b,u)=>a+(b-a)*u;
  function band(x,count,seed){
    const f=x*count,i=Math.floor(f),u=f-i;
    return lerp(hash(seed+(i+count)%count),hash(seed+(i+1+count)%count),u*u*(3-2*u));
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const t=y/h, u=x/w, i=(y*w+x)*4;
    const s=u+.012*Math.sin(t*tau+u*18.84956)+.004*Math.sin(t*12.56637-u*tau);
    const fine=band(s,155,393), medium=band(s,53,147), broad=band(s,14,872);
    data[i]=Math.round(255*(fine*.44+medium*.34+broad*.22));
    data[i+1]=Math.round(255*(.56*band(s,34,83)+.44*fine));
    data[i+2]=Math.round(255*band(s,114,639));
    data[i+3]=255;
  }
  return data;
}
function strandMap(){
  const w=512,h=256;
  fiberData??=buildMap(w,h);
  const map=new T.DataTexture(fiberData,w,h);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}
function silk(){
  // Reuse the portrait lights and their one cached depth map. No additional
  // render pass is needed for locks to shade one another as they swing.
  const mat=new T.ShaderMaterial({
    lights:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),fibers:{value:strandMap()},time:{value:0}},
    vertexShader:`
      #include <shadowmap_pars_vertex>
      attribute vec3 pigment;
      attribute vec3 along;
      attribute vec4 strand;
      attribute vec2 water;
      varying vec3 n, axis, eye, dye;
      varying vec4 detail;
      varying vec2 flowing;
      void main(){
        flowing=water;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        eye=-mv.xyz;
        n=normalMatrix*normal;
        axis=normalMatrix*along;
        dye=pigment;
        detail=strand;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*(modelMatrix*vec4(position,1.));
        #endif
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      #include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      uniform sampler2D fibers;
      uniform float time;
      varying vec3 n, axis, eye, dye;
      varying vec4 detail;
      varying vec2 flowing;
      float gloss(vec3 L,vec3 V,vec3 T,float shift,float sharpness){
        float t=dot(normalize(L+V),T)+shift;
        return exp(-sharpness*t*t);
      }
      float fiberLight(){
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 p=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
          if(any(lessThan(p,vec3(0.))) || any(greaterThan(p,vec3(1.))))return 1.;
          vec2 d=vec2(1.9,.75)/directionalLightShadows[0].shadowMapSize;
          float blocked=0.;
          for(int i=0;i<4;i++){
            float z=unpackRGBAToDepth(texture2D(directionalShadowMap[0],p.xy+d));
            blocked+=smoothstep(.001,.016,p.z-z);
            d=vec2(-d.y,d.x);
          }
          return 1.-.18*blocked;
        #else
          return 1.;
        #endif
      }
      void main(){
        vec3 N=normalize(n), T=normalize(axis), V=normalize(eye);
        vec3 key=directionalLights[0].direction;
        vec3 fill=directionalLights[1].direction;
        vec3 rim=directionalLights[3].direction;
        float wet=detail.z;
        vec3 tex=texture2D(fibers,detail.xy).rgb;
        float streak=(tex.x-.5)*1.50;
        float tilt=(tex.y-.5)*.28;
        float incidence=clamp(dot(N,V),0.,1.);
        float edge=pow(1.-incidence,2.);
        float visible=fiberLight();
        float keyLight=max(0.,.16+.84*dot(N,key));
        float right=max(0.,dot(N,fill));
        float back=max(0.,dot(N,rim));
        // Broad reflection off the fiber core and a narrower reflection
        // off the cuticle. The two bands slide across each other on turns.
        float wide=gloss(key,V,T,-.15+tilt,10.);
        float sharp=gloss(key,V,T,.075+tilt,mix(39.,98.,wet));
        float second=gloss(fill,V,T,.08-tilt,24.);
        vec3 light=vec3(.24,.22,.23)+vec3(.93,.86,.79)*keyLight*visible
                  +vec3(.27,.30,.37)*right+vec3(.42,.31,.20)*back;
        vec3 base=dye*light*max(.18,1.+streak);
        vec3 tint=mix(sqrt(dye),vec3(1.,.92,.84),.29+.35*wet);
        vec3 glint=tint*(sharp*(.23+.32*wet)+wide*.099)*(.24+1.66*tex.z)*keyLight*visible;
        glint+=vec3(.062,.066,.087)*second*right*tex.z*(1.+wet);
        // Water running through the hair (Claude): sheets of it slide down each strand,
        // and a film of water is a mirror, so they catch a sharp white reflection on top
        // of the hair's own. flowing.x is how much water, flowing.y how far along.
        float flow=flowing.x;
        if(flow>.01){
          float band=.5+.5*sin(flowing.y*15.-time*7.+detail.x*9.);
          float film=flow*smoothstep(.45,1.,band);
          float mirror=gloss(key,V,T,tilt*.4,170.)*keyLight*visible;
          glint+=vec3(1.,.98,.95)*film*(mirror*1.5+.07)+vec3(.55,.62,.72)*film*edge*.55;
          base*=1.-.1*flow;
        }
        float halo=gloss(rim,V,T,tilt,9.);
        vec3 gold=vec3(1.,.65,.34)*(.33+.52*sqrt(dye.r));
        vec3 reflected=gold*back*(.15+.85*halo)*(.12+edge*1.6)*(.47+tex.z);
        gl_FragColor=vec4((base+glint+reflected)*detail.w,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  mat.addEventListener('dispose',()=>mat.uniforms.fibers.value.dispose());
  return mat;
}

function sample(out,points,q){
  const u=q*(points.length-1),i=Math.min(points.length-2,Math.floor(u)),t=u-i;
  const a=points[Math.max(i-1,0)],b=points[i],c=points[i+1],d=points[Math.min(i+2,points.length-1)];
  const l=-.5*t*(1-t)*(1-t),r=-.5*t*t*(1-t),s=t*t*(3-2*t);
  return out.set(a.x*l+b.x*(1-s-r)+c.x*(s-l)+d.x*r,
    -(a.y*l+b.y*(1-s-r)+c.y*(s-l)+d.y*r),
    a.z*l+b.z*(1-s-r)+c.z*(s-l)+d.z*r);
}

export function createStrands(actor,count){
  const size=count*steps*stride, geo=new T.BufferGeometry();
  function buffer(name,components=3){
    const attr=new T.BufferAttribute(new Float32Array(size*components),components);
    geo.setAttribute(name,attr.setUsage(T.DynamicDrawUsage));
    return attr;
  }
  const pos=buffer('position'),normal=buffer('normal'),pigment=buffer('pigment'),along=buffer('along'),strand=buffer('strand',4),water=buffer('water',2);
  const indices=[];
  for(let i=0;i<count;i++){
    const start=i*steps*stride;
    for(let j=1;j<steps;j++){
      const offset=start+j*stride;
      for(let k=0;k<stride;k++){
        const a=offset+k,b=k<ring?offset+(k+1)%ring:((k-ring)%3===2?a-2:a+1);
        indices.push(a-stride,a,b-stride,b-stride,a,b);
      }
    }
    const end=start+(steps-1)*stride;
    for(let k=1;k<ring-1;k++)indices.push(end,end+k+1,end+k);
  }
  const indexCount=indices.length/count;
  geo.setIndex(indices);
  const hair=new T.Mesh(geo,silk());
  hair.frustumCulled=false;
  hair.castShadow=true;
  actor.add(hair);

  const centers=Array.from({length:steps},()=>new T.Vector3());
  const tangent=new T.Vector3(),out=new T.Vector3(),side=new T.Vector3(),desired=new T.Vector3();
  const radial=new T.Vector3(),offset=new T.Vector3(),surface=new T.Vector3();
  const circle=Array.from({length:stride},(_,k)=>{
    const phi=k<ring?k*tau/ring:(k-ring)*tau/3;
    return [Math.cos(phi),Math.sin(phi)];
  });
  const scatter=Array.from({length:count},(_,i)=>Array.from({length:flyaways},(_,k)=>{
    const h=83*i+11*k;
    return {spread:(k%2===0?-1:1)*(.52+.7*hash(h+1)),height:.54+hash(h+3)*.8,
      phase:hash(h+5)*tau,width:.15+.23*hash(h+7),light:.68+.67*hash(h+8)};
  }));
  return (locks,paths,pig)=>{
    hair.material.uniforms.time.value=performance.now()/1000%1000;
    let visible=0;
    for(let i=0;i<count;i++){
      const l=locks[i];
      const blunt=l.scissorGuide>l.length+.1;
      // Hair cut very short shows as the scalp coat's short crop, as after the clippers.
      if(l.length<=(blunt?40:24) && !(l.scissorGuide && !blunt)) continue;
      // Short cut pieces tucked behind her ear would poke through it: shown as the crop.
      if(blunt && l.tucked && l.length<=44) continue;
      const points=paths[i],seed=hash(l.seed+22);
      const wet=l.damp??l.wet, flow=l.flow??0;
      // Running water pulls the strands together into clumps.
      // Short scissor-cut pieces (Claude): a thin, overlapping layer instead of a row of
      // pills. Neighbors overlap, the root fans out of the scalp coat, the middle doesn't
      // bulge, and the cut end thins a little so the blade line reads as hair.
      const crop=blunt && !l.up ? clamp((62-l.length)/34,0,1) : 0;
      const width=(11.4+1.8*l.variation)*(1-.31*wet)*(1-.2*flow)*mix(clamp((l.length-11)/43,.28,1),.6*clamp((l.length-22)/16,.3,1),crop);
      const base=pig(l.color),intensity=(.88+seed*.28)*(1-.43*wet);
      // Grown-out color: her natural roots for the first rootLength, blending into the
      // faded dyed ends (a temporary dye painted over them covers the roots).
      const roots=l.roots && !l.dyed ? pig(l.roots) : null;
      const start=visible++*steps*stride;
      // Concentrate samples where the shaft bends most, without raising
      // the vertex count or moving the cuttable end.
      const bias=l.crown && points.length>13 ? .37:0;
      for(let j=0;j<steps;j++){
        const u=j/(steps-1);
        sample(centers[j],points,u*(1-bias*(1-u)));
      }
      for(let j=0;j<steps;j++){
        const s=j/(steps-1),t=s*(1-bias*(1-s)),p=centers[j],idx=start+j*stride;
        tangent.subVectors(centers[Math.min(j+1,steps-1)],centers[Math.max(0,j-1)]);
        if(tangent.lengthSq()<.00001)tangent.set(0,-1,0);
        tangent.normalize();
        radial.set(p.x,(p.y-23)*.68,p.z).normalize();
        desired.crossVectors(tangent,radial);
        if(!j){
          if(desired.lengthSq()<1e-5)desired.set(Math.cos(l.a),0,-Math.sin(l.a));
          side.copy(desired).normalize();
        }else{
          // Transport the frame along the strand to avoid flips on curls.
          side.addScaledVector(tangent,-side.dot(tangent));
          if(side.lengthSq()<.00001)side.copy(desired);
          if(desired.dot(side)<0)desired.negate();
          side.normalize().lerp(desired,.32).normalize();
        }
        out.crossVectors(side,tangent).normalize();
        // Long hair left down under a pinned section starts at half width instead of a
        // point, so its top edge reads as a line. Short stubs keep the usual taper.
        const root=.09+.91*Math.min(1,t*14);
        const settle=Math.max(l.under?clamp((l.length-48)/50,0,1):0,.85*crop);
        const swell=mix(.58+.48*Math.sin(Math.PI*(.04+.88*t)),.9+.08*t,crop)*(root+(.55+.45*Math.min(1,t*10)-root)*settle);
        const tip=clamp((t-.45)/.55,0,1);
        const taper=blunt && !l.up ? mix(1-.16*t**4,1-(.68+.12*seed)*tip*tip*(3-2*tip),crop) : Math.max(.018,1-t**(3.2+seed*2));
        const collar=l.ponied && !(l.length<l.toTie+7) ? (l.up??0)*Math.exp(-((j-14)**2)*.45) : 0;
        // Wet ends narrow into clumps. Keep more overlap where the guide
        // curves away from the scalp, especially under the crown.
        const overlap=l.crown && !l.up ? (1-t*t)*(.07+.22*wet) : 0;
        const w=width*swell*taper*(1+overlap)*(1-.65*collar);
        const d=w*mix(.42+.09*Math.sin(t*7+seed*tau),.17,crop)+.035;
        const tone=(.55+.45*Math.sin(t*2.45+.09))*(1-.06*Math.cos(t*13+seed*tau));
        let sx=0,sy=0,light=tone,rx=w,ry=d;
        for(let k=0;k<stride;k++){
          const [u,v]=circle[k],n=idx+k;
          if(k>=ring && (k-ring)%3===0){
            const f=scatter[i][(k-ring)/3];
            const wave=Math.sin(t*8+f.phase);
            const loose=(1-.82*wet)*Math.sin(t*2.4)*(1-.85*collar)*(1-.58*(l.up??0));
            sx=w*f.spread+width*loose*(.32*wave+.39*f.spread*t);
            sy=d*f.height+width*loose*(.12*wave+.16);
            light=tone*f.light;
            rx=ry=f.width*(blunt?1:1-t**7);
          }
          offset.copy(p).addScaledVector(side,sx+rx*u).addScaledVector(out,sy+ry*v);
          surface.copy(side).multiplyScalar(u*ry).addScaledVector(out,v*rx).normalize();
          pos.setXYZ(n,offset.x,offset.y,offset.z);
          normal.setXYZ(n,surface.x,surface.y,surface.z);
          along.setXYZ(n,tangent.x,tangent.y,tangent.z);
          if(roots){
            const k=clamp((t*l.length-l.rootLength)/9+.5,0,1);
            pigment.setXYZ(n,mix(roots.r,base.r,k)*intensity,mix(roots.g,base.g,k)*intensity,mix(roots.b,base.b,k)*intensity);
          } else pigment.setXYZ(n,base.r*intensity,base.g*intensity,base.b*intensity);
          strand.setXYZW(n,seed+u*.194,t*.81+seed,wet,light);
          water.setXY(n,flow,t);
        }
      }
    }
    geo.setDrawRange(0,visible*indexCount);
    for(const attr of Object.values(geo.attributes)) attr.needsUpdate=true;
  };
}
