// The sample closets' clothes as 3D models on dress forms. Every piece is built from its "look" in closet.json.
import {THREE,M,R,srand,pick,box,cyl,ball,mesh,group,tex,shoot,persp} from './scene.js';
const TAU=Math.PI*2,V=(...a)=>new THREE.Vector3(...a);
const mix=(a,b,t)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),t).getHexString();
const std=(o)=>new THREE.MeshStandardMaterial({side:2,roughness:.7,...o}),phys=(o)=>new THREE.MeshPhysicalMaterial({side:2,...o});
const gold=()=>M('#d9a63a',{roughness:.3,metalness:.45});

/** Cloth for each weave, in the item's own colours. rx and ry repeat the pattern around and down. */
const WEAVES={
 plain:(k)=>std({color:k.cloth,roughness:.85}),
 velvet:(k)=>phys({color:mix(k.cloth,'#000',.18),roughness:.9,sheen:1,sheenColor:new THREE.Color(mix(k.cloth,'#fff',.5)),sheenRoughness:.35}),
 satin:(k)=>phys({color:k.cloth,roughness:.3,sheen:.5,sheenColor:new THREE.Color('#fff'),clearcoat:.25,clearcoatRoughness:.4}),
 silk:(k)=>phys({color:k.cloth,roughness:.38,sheen:.7,sheenColor:new THREE.Color(mix(k.cloth,'#fff',.6)),clearcoat:.12,clearcoatRoughness:.5}),
 metallic:(k)=>std({color:k.cloth,roughness:.3,metalness:.45}),
 lace:(k)=>std({roughness:.8,map:tex(512,512,(c,w,h)=>{const dk=mix(k.cloth,'#1a0830',.28),lt=k.trim;c.fillStyle=k.cloth;c.fillRect(0,0,w,h);for(let i=0;i<w;i+=16)for(let j=0;j<h;j+=16){c.fillStyle=dk;c.globalAlpha=.35;c.fillRect(i,j,7,7)}c.globalAlpha=1;for(const[x,y]of[[128,128],[384,384],[384,128],[128,384]]){c.fillStyle=lt;for(let i=0;i<8;i++){const a=i/8*TAU;c.beginPath();c.ellipse(x+52*Math.cos(a),y+52*Math.sin(a),30,16,a,0,7);c.fill()}c.fillStyle=dk;c.beginPath();c.arc(x,y,17,0,7);c.fill();c.strokeStyle=lt;c.lineWidth=5;c.beginPath();c.arc(x,y,100,0,7);c.stroke()}},9,7)}),
 adire:(k)=>std({roughness:.85,map:tex(768,768,(c,w,h)=>{c.fillStyle=mix(k.cloth,'#000',.2);c.fillRect(0,0,w,h);const n=3,s=w/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=(i+.5)*s,y=(j+.5)*s;c.strokeStyle=k.trim;c.lineWidth=5;c.strokeRect(i*s+8,j*s+8,s-16,s-16);if((i+j)%2)for(let r=18;r<110;r+=17){c.globalAlpha=R(.6,1);c.beginPath();c.arc(x,y,r,0,7);c.setLineDash([R(8,16),6]);c.stroke()}else for(let a=0;a<16;a++){const t=a/16*TAU;c.globalAlpha=R(.6,1);c.setLineDash([]);c.beginPath();c.moveTo(x+18*Math.cos(t),y+18*Math.sin(t));c.lineTo(x+98*Math.cos(t),y+98*Math.sin(t));c.stroke();c.beginPath();c.arc(x+104*Math.cos(t),y+104*Math.sin(t),6,0,7);c.stroke()}c.setLineDash([]);c.globalAlpha=1}},4,3)}),
 ankara:(k)=>std({map:tex(512,512,(c,w,h)=>{const dk=mix(k.cloth,'#0a0a3a',.82),hot=mix(k.trim,'#ff4a1a',.55);c.fillStyle=k.cloth;c.fillRect(0,0,w,h);for(const[x,y]of[[256,256],[0,0],[512,0],[0,512],[512,512]]){for(const[r,q]of[[190,k.trim],[165,dk],[135,hot],[98,'#ffe9b8'],[66,k.cloth],[34,dk]]){c.fillStyle=q;c.beginPath();c.arc(x,y,r,0,7);c.fill()}for(let i=0;i<14;i++){const a=i/14*TAU;c.fillStyle='#fff';c.beginPath();c.arc(x+150*Math.cos(a),y+150*Math.sin(a),8,0,7);c.fill()}}},5,4)}),
 sequin:(k)=>std({roughness:.35,metalness:.3,map:tex(1024,1024,(c,w,h)=>{const dk=mix(k.cloth,'#000',.45);c.fillStyle=mix(k.cloth,'#000',.65);c.fillRect(0,0,w,h);for(let j=0;j<h;j+=12)for(let i=(j/12%2)*6;i<w;i+=12){const r=R();c.fillStyle=r>.965?'#ffffff':r>.85?mix(k.cloth,k.trim,.55):r>.5?k.cloth:dk;c.beginPath();c.arc(i,j,5.4,0,7);c.fill()}},3,3)}),
 beaded:(k)=>std({roughness:.5,map:tex(768,768,(c,w,h)=>{c.fillStyle=k.cloth;c.fillRect(0,0,w,h);for(let i=0;i<6;i++)for(let y=0;y<h;y+=10){const x=(i+.5)*w/6+36*Math.sin(y/h*TAU*2+i);c.fillStyle='#b99b63';c.beginPath();c.arc(x+2,y+2,4.4,0,7);c.fill();c.fillStyle='#fffdf4';c.beginPath();c.arc(x,y,4.2,0,7);c.fill();if(y%90===0)for(let p=0;p<6;p++){const a=p/6*TAU;c.fillStyle=p%2?'#fff':'#d9c08a';c.beginPath();c.ellipse(x+17*Math.cos(a),y+17*Math.sin(a),9,5,a,0,7);c.fill()}}},3,3)}),
 brocade:(k)=>std({roughness:.5,map:tex(512,512,(c,w,h)=>{c.fillStyle=k.cloth;c.fillRect(0,0,w,h);const s=mix(k.cloth,k.cloth==='#f7f4ea'?'#b9a77e':'#ffffff',.3);c.strokeStyle=s;c.fillStyle=s;c.lineWidth=7;for(const[x,y]of[[128,128],[384,384]]){for(const r of[104,78])c.strokeRect(x-r*.72,y-r*.72,r*1.44,r*1.44);c.save();c.translate(x,y);c.rotate(Math.PI/4);c.strokeRect(-74,-74,148,148);c.fillRect(-20,-20,40,40);c.restore()}for(const[x,y]of[[384,128],[128,384]])for(let i=0;i<8;i++){const a=i/8*TAU;c.beginPath();c.ellipse(x+38*Math.cos(a),y+38*Math.sin(a),24,9,a,0,7);c.fill()}},8,6)}),
 asooke:(k)=>std({roughness:.5,map:tex(1024,512,(c,w,h)=>{c.fillStyle=k.cloth;c.fillRect(0,0,w,h);const dk=mix(k.cloth,'#200010',.38);for(let i=0;i<8;i++){const x=i*w/8;c.fillStyle=k.trim;c.fillRect(x+20,0,18,h);c.fillStyle=dk;c.fillRect(x+46,0,12,h);c.fillStyle=k.trim;c.fillRect(x+66,0,6,h);if(i%2)for(let y=0;y<h;y+=64){c.fillStyle=k.trim;c.beginPath();c.moveTo(x+98,y+14);c.lineTo(x+112,y+32);c.lineTo(x+98,y+50);c.lineTo(x+84,y+32);c.fill()}}c.globalAlpha=.1;for(let j=0;j<h;j+=5){c.fillStyle=j%10?'#fff':'#000';c.fillRect(0,j,w,2)}},5,1)}),
};
/** Aso oke stripes run around the body when worn as a wrap. */
const turned=(m)=>{const n=m.clone();if(m.map){n.map=m.map.clone();n.map.rotation=Math.PI/2;n.map.needsUpdate=true}return n};

// A body of cloth: rows of [height, half width, half depth, how deep the folds are].
const at=(P,y)=>{for(let i=0;i<P.length-1;i++){const[a,...A]=P[i],[b,...B]=P[i+1];if(y<=a&&y>=b){const t=(a-y)/(a-b),e=t*t*(3-2*t);return A.map((v,k)=>v+((B[k]??0)-(v??0))*e)}}return P[P.length-1].slice(1)};
const point=(P,n,o,a,y)=>{const[rx,rz,am=0]=at(P,y),f=1+am*(.75*Math.sin(a*n+1.1*Math.sin(a*3)+(o.tw??0)*(P[0][0]-y))+.35*Math.sin(a*(n*.5|0)+2));return[rx*f*Math.cos(a),rz*f*Math.sin(a)]};
const dress=(p,m,P,n=9,o={})=>{const top=P[0][0],bot=P[P.length-1][0],U=260,N=170,g=new THREE.PlaneGeometry(1,1,U,N),q=g.attributes.position;
 for(let j=0;j<=N;j++)for(let i=0;i<=U;i++){const a=i/U*TAU;let y=top+(bot-top)*j/N;const[x,z]=point(P,n,o,a,y);if(o.neck&&y>top-.9){const k=(y-top+.9)/.9;y-=o.neck*k*k*Math.max(0,Math.sin(a))**4}q.setXYZ(j*(U+1)+i,x,y,z)}
 g.computeVertexNormals();return mesh(p,m,g)};
const along=(p,m,pts,r,n=60)=>mesh(p,m,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a=>V(...a))),n,r,10));
/** A line of braid lying on the cloth: a list of [angle from the front, height]. */
const braid=(g,m,P,n,o,line,r=.03)=>along(g,m,line.map(([a,y])=>{const[x,z]=point(P,n,o,Math.PI/2+a,y);return[x*1.012,y,z*1.012+.015]}),r,120);
/** A sleeve. It starts inside the shoulder with a rounded cap, so it reads as sewn in. */
const sleeve=(g,m,k,pts,r0,r1,flat=.78,folds=.04)=>{const c=new THREE.CatmullRomCurve3(pts.map(a=>V(k*a[0],a[1],a[2]))),I=44,J=40,geo=new THREE.PlaneGeometry(1,1,J,I),q=geo.attributes.position,F=c.computeFrenetFrames(I);
 for(let i=0;i<=I;i++){const t=i/I,o=c.getPointAt(t),tan=c.getTangentAt(t),side=V(0,0,1),up=V().crossVectors(side,tan).normalize(),cap=Math.sqrt(Math.min(1,t/.1)),r=(r0+(r1-r0)*t**1.2)*Math.max(.02,cap);for(let j=0;j<=J;j++){const a=j/J*TAU,w=r*(1+folds*Math.sin(a*6)*t);const v=V().copy(up).multiplyScalar(w*Math.cos(a)).addScaledVector(side,w*flat*Math.sin(a)).add(o);q.setXYZ(i*(J+1)+j,v.x,v.y,v.z)}}
 geo.computeVertexNormals();return mesh(g,m,geo)};
const band=(g,m,y,rx,rz,r)=>{const b=mesh(g,m,new THREE.TorusGeometry(1,r,12,80),0,y,0);b.rotation.x=Math.PI/2;b.scale.set(rx,rz,1);return b};

const BUST=[[6.15,.17,.17],[5.85,.18,.18],[5.62,.25,.23],[5.45,.5,.31],[5.2,.7,.4],[4.7,.66,.47],[3.9,.47,.36],[3.4,.6,.46],[3,.68,.52]];
/** The dress form: linen bust, wooden cap and stand. */
const form=(s,x,z,ry)=>{const g=group(s,x,0,z,ry);dress(g,M('#ecd9bd',{roughness:.95,side:2}),BUST,8);ball(g,M('#8a4f2a',{roughness:.4}),.2,0,6.17,0).scale.set(1,.55,1);cyl(g,M('#8a4f2a',{roughness:.4}),.07,.16,0,6.22,0,.03);cyl(g,M('#2a1a16'),.055,3,0,0,0);cyl(g,M('#2a1a16'),.55,.07,0,0,0);return g};
const CHEST=[[5.68,.3,.27],[5.52,.5,.34],[5.28,.74,.44],[4.7,.73,.54],[3.9,.51,.39]];

const WEAR={
 gown(g,k,m){const c=k.cut??{};
  if(c.cut==='mermaid'){const strap=c.sleeves!=='long';const top=strap?[[5.02,.745,.47],[4.7,.71,.52]]:CHEST.slice(0,4);dress(g,m,[...top,[3.9,.51,.39],[3.1,.79,.61],[1.6,.57,.47],[1.1,.68,.58,.04],[.05,1.55,1.3,.12]],12,{neck:strap?-.12:.5});
   if(strap)for(const s of[-1,1])along(g,m,[[.5*s,4.95,.4],[.47*s,5.4,.2],[.45*s,5.5,0],[.48*s,5.2,-.34]],.045);}
  else dress(g,m,[...CHEST.slice(0,4),[3.9,.51,.39],[3.5,.7,.54,.02],[2.2,1.08,.92,.07],[.05,1.75,1.5,.1]],13,{neck:c.sleeves==='cap'?.35:.55});
  if(c.sleeves==='long')for(const s of[-1,1])sleeve(g,m,s,[[.45,5.3,0],[.82,4.95,.02],[1.05,4.1,.14],[1.02,3.1,.34]],.27,.15,.95,.02);
  if(c.sleeves==='cap')for(const s of[-1,1])sleeve(g,m,s,[[.45,5.3,0],[.85,5.08,0],[1.08,4.7,.03]],.28,.36);
  if(c.belt){band(g,M(c.belt,{roughness:.3,metalness:.4}),3.9,.53,.42,.075);ball(g,M(c.belt,{roughness:.3,metalness:.4}),.13,0,3.9,.5).scale.z=.5}},
 'iro and buba'(g,k,m){dress(g,turned(m),[[3.5,.62,.5],[2.4,.78,.62,.02],[.05,.88,.68,.03]],7);dress(g,m,[...CHEST.slice(0,3),[4.4,.86,.6,.01],[3.2,.94,.7,.02]],9,{neck:.4});for(const s of[-1,1])sleeve(g,m,s,[[.42,5.28,0],[.95,4.95,.03],[1.45,4.3,.1],[1.72,3.5,.18]],.34,.64);
  const sash=k.weave==='asooke'?WEAVES.plain({cloth:k.trim}):WEAVES.asooke({cloth:k.ground==='#5a2a6b'?'#ff9c5a':'#ff6a4d',trim:'#ffd9a0'});dress(g,k.weave==='asooke'?WEAVES.satin({cloth:k.trim}):turned(sash),[[3.72,.97,.74,.02],[3.2,1.06,.84,.03],[2.55,1.08,.86,.04]],8)},
 bubu(g,k,m){const P=[[5.7,.3,.27],[5.56,.62,.36],[5.3,1.1,.47],[4.6,1.5,.6,.03],[3.2,1.76,.74,.07],[.06,1.95,.95,.1]],o={neck:.55};dress(g,m,P,9,o);for(const s of[-1,1])sleeve(g,m,s,[[.75,5.2,0],[1.45,4.7,0],[1.95,3.95,.04],[2.2,3.1,.1]],.44,.86,.66);
  if(k.cut?.gold){const b=M(k.cut.gold,{roughness:.35,metalness:.4});for(const[w,d]of[[.42,1.5],[.6,1.95]])braid(g,b,P,9,o,[[-w,5.25],[-w*.9,4.7],[-w*.5,5.2-d+.35],[0,5.2-d],[w*.5,5.2-d+.35],[w*.9,4.7],[w,5.25]],.035);for(let i=0;i<5;i++){const y=4.75-i*.2,[x,z]=point(P,9,o,Math.PI/2,y);ball(g,b,.05,x,y,z+.03)}}},
 'skirt and blouse'(g,k,m){dress(g,m,[[3.7,.52,.42],[3.1,.8,.64,.01],[1.5,.72,.58,.01],[.95,.8,.66,.06],[.06,1.35,1.15,.14]],11);dress(g,m,[[5.16,.76,.45],[4.7,.72,.53],[3.9,.51,.4],[3.4,.82,.64,.07],[3.2,.94,.76,.1]],12);for(const s of[-1,1]){const b=ball(g,m,.5,s*.98,4.85,0);b.scale.set(.95,.95,.8);band(g,m,4.45,.01,.01,.01)}},
 'wrap gown'(g,k,m){dress(g,m,[...CHEST.slice(0,3),[4.5,.74,.54,.03],[3.9,.53,.41,.03],[3.3,.74,.58,.05],[1.8,.88,.72,.07],[.05,1.3,1.1,.1]],9,{neck:.85,tw:.9});for(const s of[-1,1])sleeve(g,m,s,[[.45,5.3,0],[.85,5.02,.02],[1.15,4.45,.08]],.28,.46);band(g,m,3.9,.55,.44,.11);ball(g,m,.17,.28,3.9,.42);for(const[x,l,t]of[[.3,1.5,.1],[.16,1.15,-.12]]){const b=box(g,m,.19,l,.05,x,3.85-l,.57,.02);b.rotation.z=t}},
 kaftan(g,k,m){const P=[...CHEST.slice(0,3),[4.5,.84,.58,.01],[2.9,.92,.7,.02],[1.5,1.0,.76,.03]];for(const s of[-1,1])dress(group(g,s*.4,0,0),m,[[1.9,.4,.44],[.9,.36,.38,.01],[.14,.3,.34,.02]],7);dress(g,m,P,8);for(const s of[-1,1])sleeve(g,m,s,[[.45,5.3,0],[.9,4.9,.02],[1.15,4,.1],[1.18,3,.24]],.3,.24);const b=WEAVES.silk({cloth:k.trim});braid(g,b,P,8,{},[[-.24,5.35],[-.2,4.6],[-.16,3.9],[0,3.72],[.16,3.9],[.2,4.6],[.24,5.35]],.034);band(g,b,5.64,.33,.3,.05);for(let i=0;i<5;i++){const y=5.05-i*.24,[x,z]=point(P,8,{},Math.PI/2,y);ball(g,b,.045,x,y,z+.03)}},
 agbada(g,k,m){for(const s of[-1,1])dress(group(g,s*.42,0,0),m,[[1.9,.44,.44],[.9,.4,.4,.02],[.14,.34,.36,.03]],7);const P=[[5.72,.32,.29],[5.58,.7,.38],[5.34,1.25,.48],[4.5,1.72,.62,.03],[3,1.98,.78,.07],[1.0,2.08,.92,.1]],o={neck:.45};dress(g,m,P,10,o);for(const s of[-1,1])sleeve(g,m,s,[[.9,5.2,0],[1.65,4.75,0],[2.2,3.9,.02],[2.45,2.7,.06]],.46,1.05,.55,.05);
  const b=M(k.trim,{roughness:.4,metalness:.25});for(const[w,d]of[[.5,2.1],[.38,1.8],[.26,1.5]])braid(g,b,P,10,o,[[-w*.7,5.3],[-w,4.9],[-w*.95,5.2-d+.3],[0,5.15-d],[w*.95,5.2-d+.3],[w,4.9],[w*.7,5.3]],.03);for(let r=0;r<3;r++){const pts=[];for(let i=0;i<=40;i++){const a=i/40*TAU;pts.push([.16*Math.cos(a)*(1-r*.3),3.95+.28*Math.sin(a)*(1-r*.3)])}braid(g,b,P,10,o,pts,.02)}},
};
/** A wooden head block for head-ties and caps. */
const head=(g)=>{const w=M('#a9683c',{roughness:.45});const h=ball(g,w,1,0,2.15,0);h.scale.set(.82,1.05,.9);cyl(g,w,.36,1.1,0,.35,0,.33);cyl(g,M('#8a4f2a',{roughness:.45}),.85,.36,0,0,0,.72)};
const SMALL={
 gele(g,k,m){head(g);const wrap=(y,rx,rz,h,t,fold)=>{const P=[];for(let i=0;i<=8;i++){const u=i/8;P.push([y+h*(.5-u),rx*(1+.12*Math.sin(u*Math.PI)),rz*(1+.12*Math.sin(u*Math.PI)),fold])}const d=dress(g,turned(m),P,4);d.rotation.set(t[0],0,t[1]);return d};
  wrap(2.5,.9,.97,.52,[-.1,.06],.03);wrap(2.74,.94,1.0,.5,[-.16,-.1],.03);
  // The stiff pleats that fan out at the top.
  for(const[ry,sc,z,lean]of[[.1,1.12,-.32,-.18],[-.12,1,.0,-.02],[.14,.82,.3,.16]]){const U=150,N=40,q=new THREE.PlaneGeometry(1,1,U,N),p=q.attributes.position;for(let j=0;j<=N;j++)for(let i=0;i<=U;i++){const a=(i/U)*Math.PI*1.16-.08*Math.PI,r=(.25+1.5*(j/N))*(1+.07*Math.sin(a*5+ry*8)),f=j/N;p.setXYZ(j*(U+1)+i,r*Math.cos(a)*1.02,r*Math.sin(a)*.82,.16*f*Math.sin(a*17)+.3*f*f*Math.sin(a*3+ry*9))}q.computeVertexNormals();const b=mesh(g,m,q,0,2.72,z);b.rotation.set(lean,ry,0);b.scale.setScalar(sc)}
  const kn=ball(g,m,.3,.05,2.78,.98);kn.scale.set(1.2,.85,.6);},
 fila(g,k,m){head(g);const P=[[4.1,.3,.34],[4.02,.62,.68,.01],[3.6,.82,.9,.02],[2.95,.9,.98,.01],[2.55,.92,1.0]];const c=group(g,0,0,0);const d=dress(c,m,P,5);const lid=ball(c,m,.34,0,4.08,0);lid.scale.set(1,.16,1.1);c.position.set(-.46,-.3,0);c.rotation.z=-.15;
  // The soft top falls to one side.
  const f=ball(c,m,.8,.42,3.72,.05);f.scale.set(.86,.62,1.02);f.rotation.z=-.5;const b=M(k.trim,{roughness:.35,metalness:.35});for(const y of[2.66,2.82])band(c,b,y,.935,1.015,.026);for(let i=0;i<26;i++){const a=i/26*TAU;ball(c,b,.035,.94*Math.cos(a),2.74,1.02*Math.sin(a))}},
 bag(g,k,m){const b=group(g,0,.02,0,-.38);const body=box(b,m,3.3,1.9,.72,0,0,0,.16);const gd=gold();box(b,gd,3.36,.13,.78,0,1.84,0,.05);for(const s of[-1,1]){ball(b,gd,.17,s*.12,2.06,0)}
  for(const s of[-1,1])box(b,gd,.1,1.86,.78,s*1.63,.04,0,.04);
  // The chain lies on the floor in front.
  const c=new THREE.CatmullRomCurve3([V(1.6,1.9,.1),V(2.25,1.5,.35),V(2.5,.3,.9),V(1.7,.06,1.5),V(.3,.06,1.75),V(-1.2,.06,1.55),V(-2.2,.06,.9),V(-2.15,.7,.35),V(-1.6,1.9,.1)]);for(let i=0;i<110;i++){const o=c.getPointAt(i/109),l=mesh(b,gd,new THREE.TorusGeometry(.062,.019,8,16),o.x,o.y,o.z);l.lookAt(c.getPointAt(Math.min(1,i/109+.01)).applyMatrix4(b.matrixWorld));l.rotateY(Math.PI/2);if(i%2)l.rotateX(Math.PI/2)}},
 beads(g,k){const f=form(g,0,0,0);const a=M(k.cloth,{roughness:.25}),b=M(k.trim,{roughness:.28,metalness:.35});
  for(const[w,drop,r,z0]of[[.36,.42,.085,.3],[.45,.82,.095,.36],[.54,1.25,.105,.4]]){const c=new THREE.CatmullRomCurve3([V(-w*.55,5.66,-.16),V(-w,5.5,.06),V(-w*.95,5.45-drop*.5,z0+.1),V(-w*.5,5.45-drop*.92,z0+.19),V(0,5.45-drop,z0+.22),V(w*.5,5.45-drop*.92,z0+.19),V(w*.95,5.45-drop*.5,z0+.1),V(w,5.5,.06),V(w*.55,5.66,-.16)]);const n=Math.round(c.getLength()/(r*1.9));for(let i=0;i<=n;i++){const o=c.getPointAt(i/n);ball(f,i%6===3?b:a,i%6===3?r*1.12:r,o.x,o.y,o.z)}}
  const d=ball(f,b,.17,0,3.98,.66);d.scale.set(1,1.25,.7)},
 shoes(g,k,m){const inn=M('#f3dfc4',{roughness:.7});const one=(x,z,ry)=>{const s=group(g,x,0,z,ry);const hy=u=>u<.3?1.5-.2*(u/.3)**2:u<.72?1.3-1.18*(t=>t*t*(3-2*t))((u-.3)/.42):.12-.02*(u-.72);const U=60,wd=u=>(.36+.16*Math.sin(Math.min(1,u*1.06)*Math.PI*.92)+(u>.6?.1*Math.sin((u-.6)/.4*Math.PI):0))*(u>.93?Math.sqrt(Math.max(.02,1-((u-.93)/.07)**2)):u<.04?Math.sqrt(Math.max(.1,1-((.04-u)/.05)**2)):1);
   const slab=(h,mt,up,gr)=>{const q=new THREE.BoxGeometry(1,1,1,10,1,U),p=q.attributes.position;for(let i=0;i<p.count;i++){const u=p.getZ(i)+.5,x=p.getX(i)*2,y=p.getY(i)>0?h:0;p.setXYZ(i,x*wd(u)*gr,hy(u)+y+up,(u-.5)*3.5)}q.computeVertexNormals();return mesh(s,mt,q)};slab(.1,m,0,1.04);slab(.04,inn,.1,.95);
   const heel=mesh(s,m,new THREE.CylinderGeometry(.4,.34,1.5,4,1),0,.75,-1.36);heel.rotation.y=Math.PI/4;
   const strap=(zc,hh,w,n=0)=>{const q=new THREE.PlaneGeometry(1,1,40,8),p=q.attributes.position,u=zc/3.5+.5,W=wd(u)*1.05;for(let j=0;j<=8;j++)for(let i=0;i<=40;i++){const a=i/40*Math.PI,zz=zc+(j/8-.5)*w+n*Math.sin(a);p.setXYZ(j*41+i,W*Math.cos(a)*1.02,hy(zz/3.5+.5)+.06+hh*Math.sin(a),zz)}q.computeVertexNormals();const t=m.clone();t.side=2;return mesh(s,t,q)};
   strap(1.12,.42,.62);
   // The ankle strap and the piece that holds it behind.
   const an=mesh(s,m,new THREE.TorusGeometry(.46,.06,10,50),0,2.3,-1.05);an.rotation.x=Math.PI/2+.1;an.scale.set(1,1.25,1.6);along(s,m,[[-.36,1.5,-1.3],[-.43,1.9,-1.2],[-.46,2.32,-1.1]],.06);along(s,m,[[.36,1.5,-1.3],[.43,1.9,-1.2],[.46,2.32,-1.1]],.06);ball(s,gold(),.085,.5,2.3,-.95)};
  one(-.82,-.15,.42);one(.95,.25,.62)},
};

const cloth=(k)=>(WEAVES[k.weave]??WEAVES.plain)(k);
/** The wall, a little brighter than asked, because the light takes some away. */
const lit=(c,f)=>std({color:new THREE.Color(c).multiplyScalar(f),roughness:.9});
/** One picture: a whole closet's line of clothes ({ wall, looks }) or a single piece (its look). */
export async function picture(k,q=1){srand(6);const s=new THREE.Scene(),sh={n:q<1?20:40,sun:[-.9,1.2,1.25],sunC:'#fff1de',sunI:2.7,skyC:'#fff',skyI:1.7,amb:.28,soft:.1};
const room=(c,back)=>{box(s,c,90,.2,60,0,-.2,10);box(s,c,90,40,.2,0,-1,back)};
if(k.looks){const W=1500,H=720;room(lit(k.wall,1.36),-3.2);const wide=k.looks.map(l=>({bubu:4.2,agbada:4.2,'iro and buba':3.5,kaftan:2.9})[l.shape]??3.3),all=wide.reduce((a,b)=>a+b,0);let x=-all/2;k.looks.forEach((l,i)=>{x+=wide[i]/2;const g=form(s,x,i%2?.5:-.5,-.03*x);WEAR[l.shape](g,l,cloth(l));x+=wide[i]/2});
 const half=all/2+1,d=half/(Math.tan(Math.PI/180*11)*W/H);const cam=persp(22,W/H,[0,4.4,d+.5],[0,0,0]);const vis=half*2*H/W;cam.lookAt(0,vis/2-.75,0);
 return shoot({scene:s,cam,w:W*q,h:H*q,area:15,at:[0,3,0],...sh})}
const W=720,H=900;room(lit(k.ground,1.14),-3);let cam;
if(WEAR[k.shape]){const g=form(s,0,0,['bubu','agbada'].includes(k.shape)?-.1:.28);WEAR[k.shape](g,k,cloth(k));const big=k.shape==='agbada'?23.5:k.shape==='bubu'?21.5:19.6;cam=persp(22,W/H,[0,3.9,big],[0,3.1,0])}
else{const g=group(s,0,0,0,0);SMALL[k.shape](g,k,cloth(k));const set={gele:[[.3,3.2,14.5],[0,2.35,0]],fila:[[.3,3.4,14],[.1,2.2,0]],bag:[[0,4.1,15],[.1,1.15,.4]],beads:[[0,5.2,9.6],[0,4.75,0]],shoes:[[0,7.2,15.5],[.05,1.15,.1]]}[k.shape];cam=persp(22,W/H,...set)}
return shoot({scene:s,cam,w:W*q,h:H*q,area:8,at:[0,3,0],...sh})}
