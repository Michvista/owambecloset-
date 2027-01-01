// Small helpers for building and lighting a scene with three.js. `shoot` averages many passes for soft shadows.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export {THREE};
let seed=7; export const srand=s=>{seed=s}; export const R=(a=1,b)=>{seed=(seed*16807)%2147483647;const u=(seed-1)/2147483646;return b===undefined?u*a:a+u*(b-a)};
export const pick=a=>a[Math.floor(R(a.length))];
const mc={};export const M=(c,o={})=>{const k=c+JSON.stringify(o);return mc[k]??=new THREE.MeshStandardMaterial({color:c,roughness:.85,...o})};
const add=(g,m,x,y,z,p)=>{const s=new THREE.Mesh(g,typeof m==='object'?m:M(m));s.position.set(x,y,z);s.castShadow=s.receiveShadow=true;p?.add(s);return s};
export const box=(p,c,w,h,d,x=0,y=0,z=0,r=0)=>add(r?new RoundedBoxGeometry(w,h,d,4,r):new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z,p);
export const cyl=(p,c,r,h,x=0,y=0,z=0,r2=r,n=40)=>add(new THREE.CylinderGeometry(r2,r,h,n),c,x,y+h/2,z,p);
export const ball=(p,c,r,x=0,y=0,z=0)=>add(new THREE.SphereGeometry(r,32,20),c,x,y,z,p);
export const mesh=(p,c,g,x=0,y=0,z=0)=>add(g,c,x,y,z,p);
export const group=(p,x=0,y=0,z=0,ry=0)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;p.add(g);return g};
export const tex=(w,h,f,rx=1,ry=1)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;return t};
export async function shoot({scene,cam,w,h,n=90,sun=[1,1.5,.6],sunC='#fff1d6',sunI=2.4,soft=.06,skyC='#dfeaff',skyI=1.7,area=12,at=[0,0,0],amb=.12,lamps=[],exp=1,points={},map=4096}){
 const r=new THREE.WebGLRenderer({antialias:false,alpha:true});r.setSize(w,h,false);r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;
 const rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.FloatType,colorSpace:THREE.LinearSRGBColorSpace});
 const mk=(c,i,s)=>{const l=new THREE.DirectionalLight(c,i);l.castShadow=true;l.shadow.mapSize.set(s,s);Object.assign(l.shadow.camera,{left:-area,right:area,top:area,bottom:-area,near:.1,far:area*6});l.shadow.bias=-.0006;l.shadow.normalBias=.012*area/12;scene.add(l,l.target);l.target.position.set(...at);return l};
 const S=mk(sunC,sunI,map),K=mk(skyC,skyI,1024);scene.add(new THREE.AmbientLight(skyC,amb));
 const P=lamps.map(a=>{const l=new THREE.SpotLight(a.c,a.i,a.d??0,a.a??1.1,.7,2);l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.001;l.shadow.normalBias=.02;l.position.set(...a.p);l.target.position.set(...a.t);scene.add(l,l.target);return [l,a]});
 const A=new Float32Array(w*h*4),b=new Float32Array(w*h*4),dist=area*2.6,base=new THREE.Vector3(...sun).normalize();
 const hal=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
 for(let i=0;i<n;i++){const k=i+1,u=hal(k,2),v=hal(k,3),p=hal(k,5),q=hal(k,7);
  cam.setViewOffset?.(w,h,p-.5,q-.5,w,h);cam.updateProjectionMatrix();
  const th=2*Math.PI*u,rr=Math.sqrt(v*.96);K.position.set(rr*Math.cos(th),Math.sqrt(1-rr*rr),rr*Math.sin(th)).multiplyScalar(dist).add(new THREE.Vector3(...at));
  const d=base.clone().add(new THREE.Vector3(p-.5,q-.5,hal(k,11)-.5).multiplyScalar(soft*2)).normalize().multiplyScalar(dist);S.position.copy(d).add(new THREE.Vector3(...at));
  for(const [l,a] of P)l.position.set(a.p[0]+(p-.5)*(a.s??.4),a.p[1],a.p[2]+(q-.5)*(a.s??.4));
  r.setRenderTarget(rt);r.render(scene,cam);r.readRenderTargetPixels(rt,0,0,w,h,b);for(let j=0;j<A.length;j++)A[j]+=b[j];
 }
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),im=x.createImageData(w,h);
 const tm=v=>{v=Math.max(0,v)*exp;v=v<.6?v:.6+.4*(1-Math.exp(-(v-.6)/.4));return 255*(v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055)};
 for(let y=0;y<h;y++)for(let X=0;X<w;X++){const s=((h-1-y)*w+X)*4,t=(y*w+X)*4;const al=A[s+3]/n;for(let j=0;j<3;j++)im.data[t+j]=tm(A[s+j]/n/Math.max(al,.001));im.data[t+3]=255*al}
 x.putImageData(im,0,0);cam.clearViewOffset?.();cam.updateProjectionMatrix();const pr={};for(const k in points){const v=new THREE.Vector3(...points[k]).project(cam);pr[k]=[Math.round((v.x+1)/2*1000)/10,Math.round((1-v.y)/2*1000)/10]}
 return {png:c.toDataURL('image/webp',.86),pr};
}
export const persp=(fov,asp,p,t)=>{const c=new THREE.PerspectiveCamera(fov,asp,.1,400);c.position.set(...p);c.lookAt(...t);return c};
export const ortho=(hw,asp,p,t)=>{const c=new THREE.OrthographicCamera(-hw,hw,hw/asp,-hw/asp,.1,400);c.position.set(...p);c.lookAt(...t);return c};
