import {FIELD,fieldSurface,deckAt} from './departures.js?v=1.10.0';
export const RUNWAY={id:'0,0',name:'Falcon Airbase',x:0,z:0,w:FIELD.w,l:FIELD.l,y:FIELD.y};
export const SIZE=2200;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const mix=(a,b,t)=>a+(b-a)*t;
const airports=new Map([['0,0',RUNWAY]]);const names=['Eagle','Raven','Viper','Phoenix','Merlin','Osprey','Hawk','Condor','Kestrel','Harrier','Peregrine','Albatross'];
export function airportAt(ix,iz){const id=`${ix},${iz}`;if(airports.has(id))return airports.get(id);const a={id,name:names[((ix*17+iz*31)%names.length+names.length)%names.length]+` ${ix>=0?'E':'W'}${Math.abs(ix)}-${iz>=0?'S':'N'}${Math.abs(iz)} Airbase`,x:ix*15000+Math.sin(ix*4.3+iz)*1700,z:iz*15000+Math.cos(iz*3.1-ix)*1300,w:FIELD.w,l:FIELD.l,y:FIELD.y};if(airports.size>256)for(const k of airports.keys()){if(k!=='0,0'){airports.delete(k);break}}airports.set(id,a);return a}
export function nearbyAirports(x,z,r=1){const out=[],ix=Math.round(x/15000),iz=Math.round(z/15000);for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)out.push(airportAt(ix+i,iz+j));return out}
function nearestAirport(x,z){return airportAt(Math.round(x/15000),Math.round(z/15000))}
export const CARRIERS=[{name:'CV-01 Resolute',x:8500,z:5400},{name:'CV-02 Horizon',x:-8500,z:6900},{name:'CV-03 Vanguard',x:7200,z:-7600},{name:'CV-04 Sentinel',x:-8500,z:-7400},{name:'CV-05 Pacific',x:22500,z:6500},{name:'CV-06 Atlas',x:-23000,z:-6500}].map((c,i)=>({...c,id:i,y:21,w:84,l:328}));
export const CARRIER=CARRIERS[0];
export function carrierPosition(t,i=0){const c=CARRIERS[i];return {...c,x:c.x+Math.sin(t*.012+i*.73)*250,z:c.z-Math.sin(t*.008+i*.51)*650}}
export function fleetPositions(t){return CARRIERS.map((_,i)=>carrierPosition(t,i))}
export function terrainHeight(x,z){const r=Math.hypot(x*.78,z),island=1-clamp((r-3900)/2800,0,1);const wave=Math.sin(x*.0014+Math.cos(z*.001))*Math.cos(z*.00115)+.43*Math.sin(x*.0031-z*.0027)+.21*Math.cos(x*.008+z*.004);const ridge=Math.max(0,Math.sin(x*.00055+z*.00035)*Math.cos(z*.00051-x*.00023));const mountains=Math.max(0,Math.sin(x*.00074-z*.00042)+.45)*Math.max(0,Math.sin(z*.00057+x*.00031)+.35)*480;let h=(30+wave*45+ridge*160+mountains)*island-32*(1-island);const a=nearestAirport(x,z);if(a.id!=='0,0'&&r>6900){const rr=Math.hypot((x-a.x)*.85,z-a.z);const mask=1-clamp((rr-2100)/2200,0,1);h=Math.max(h,(25+wave*55+ridge*250+mountains*1.6)*mask-38*(1-mask));}const dx=Math.abs(x-a.x),dz=Math.abs(z-a.z),flat=clamp((Math.max(dx-670,dz-a.l*.5-210)-80)/580,0,1);return mix(a.y,h,flat*flat*(3-2*flat))}
export function groundAt(x,z,carrier){
 const fleet=Array.isArray(carrier)?carrier:carrier?[carrier]:[];
 for(const c of fleet){
  const dx=x-c.x,dz=z-c.z;
  if(deckAt(dx,dz)){
   const island=dx>22&&dx<42&&dz>0&&dz<33;
   return {y:c.y,deck:true,deckX:dx,runway:!island,carrierId:c.id,island};
  }
 }
 const field=fieldSurface(nearestAirport(x,z),x,z);
 return field||{y:Math.max(0,terrainHeight(x,z)),runway:false,deck:false,airportId:null};
}
export function createWorld(T,scene,quality,scenery){const g=new T.Group();scene.add(g);const chunks=new Map(),tmp=new T.Object3D(),color=new T.Color(),landMat=new T.MeshStandardMaterial({vertexColors:true,roughness:1});// A single world-space water surface, with analytic antialiasing and the same depth/fog as land.
const seaMat=new T.ShaderMaterial({fog:true,extensions:{derivatives:true},uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{time:{value:0},sun:{value:new T.Vector3(.4,.7,-.3)},day:{value:1}}]),vertexShader:`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
varying vec3 vWorld;
void main(){
 vWorld=(modelMatrix*vec4(position,1.)).xyz;
 vec4 mvPosition=viewMatrix*vec4(vWorld,1.);
 gl_Position=projectionMatrix*mvPosition;
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`,fragmentShader:`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
varying vec3 vWorld;uniform float time;uniform vec3 sun;uniform float day;
// Fade waves before their screen-space frequency exceeds the pixel sampling rate.
float waveWeight(float phase){return 1.-smoothstep(.65,2.4,fwidth(phase));}
void main(){
 #include <logdepthbuf_fragment>
 vec2 p=vWorld.xz;
 float a=p.x*.095+p.y*.052+time*1.2;
 float b=p.x*.041-p.y*.065-time*.9;
 float wa=waveWeight(a),wb=waveWeight(b);
 float detail=1.-smoothstep(600.,4500.,distance(cameraPosition,vWorld));
 wa*=detail;wb*=detail;
 float w=sin(a)*wa+sin(b)*wb;
 vec3 n=normalize(vec3(.065*cos(a)*wa,1.,.065*cos(b)*wb));
 vec3 v=normalize(cameraPosition-vWorld);
 float f=pow(1.-clamp(dot(n,v),0.,1.),4.);
 float spec=pow(max(dot(reflect(-sun,n),v),0.),mix(16.,38.,detail));
 vec3 c=mix(vec3(.012,.065,.09),vec3(.16,.27,.34),f)*(.18+.82*day)+vec3(1.,.8,.51)*spec*.18*day+w*.003;
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`});const sea=new T.Mesh(new T.PlaneGeometry(200000,200000),seaMat);sea.rotation.x=-Math.PI/2;sea.position.y=0;sea.frustumCulled=false;g.add(sea);
const bark=new T.MeshStandardMaterial({color:0x64513c}),pine=new T.MeshStandardMaterial({color:0x234c36,roughness:1}),treeGeo=new T.ConeGeometry(1,1,7),trunkGeo=new T.CylinderGeometry(.13,.25,1,5);const buildingMat=new T.MeshStandardMaterial({color:0x657077,roughness:.7,metalness:.2});const boxGeo=new T.BoxGeometry(1,1,1);
const hangMat=new T.MeshStandardMaterial({color:0x66767d,metalness:.25,roughness:.65}),roof=new T.MeshStandardMaterial({color:0x404c53,metalness:.35,roughness:.7}),glass=new T.MeshStandardMaterial({color:0x203e4c,metalness:.6,roughness:.21});
function batch(parent){const lists=new Map();return {box(x,y,z,w,h,d,m,rot=0){if(!lists.has(m))lists.set(m,[]);lists.get(m).push([x,y,z,w,h,d,rot])},finish(){for(const [m,items] of lists){const mesh=new T.InstancedMesh(boxGeo,m,items.length);items.forEach(([x,y,z,w,h,d,r],i)=>{tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,r,0);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix)});mesh.receiveShadow=true;mesh.castShadow=m===hangMat||m===roof;parent.add(mesh)}}}}
// Keep a fixed pool so crossing a cell boundary never disposes shared GPU data.
const airportGroups=Array.from({length:9},()=>scenery.airport.clone());
const carriers=CARRIERS.map(()=>scenery.carrier.clone()),carrier=carriers[0];
g.add(...airportGroups,...carriers,scenery.guide);
scenery.guide.position.set(RUNWAY.x,RUNWAY.y,RUNWAY.z);
let airportKey='';
function updateAirports(x,z,range){
 const key=Math.round(x/15000)+','+Math.round(z/15000);
 if(key!==airportKey){
  airportKey=key;
  nearbyAirports(x,z).forEach((a,i)=>{
   const p=airportGroups[i];p.position.set(a.x,a.y+FIELD.base,a.z);p.name=a.name;
  });
 }
 for(const p of airportGroups)p.visible=Math.hypot(p.position.x-x,p.position.z-z)<range+1500;
}
function rand(x,z,n){const q=Math.sin(x*127.1+z*311.7+n*74.7)*43758.5453;return q-Math.floor(q)}
// Keep the same grid at every render distance: adjacent tiles share exact heights and normals.
const sandColor=new T.Color(0xb7aa83),grassColor=new T.Color(0x52734c),rockColor=new T.Color(0x747c6c),snowColor=new T.Color(0xc3c9c7);
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function chunk(ix,iz){
 const group=new T.Group();
 const cx=ix*SIZE,cz=iz*SIZE,half=SIZE/2;
 const minRadius=Math.hypot(Math.max(0,Math.abs(cx)-half)*.78,Math.max(0,Math.abs(cz)-half));
 let possible=minRadius<=6700;
 if(!possible){for(let i=Math.round(cx/15000)-1;i<=Math.round(cx/15000)+1&&!possible;i++)for(let j=Math.round(cz/15000)-1;j<=Math.round(cz/15000)+1;j++){
  if(!i&&!j)continue;const ox=i*15000+Math.sin(i*4.3+j)*1700,oz=j*15000+Math.cos(j*3.1-i)*1300;
  if(Math.hypot(Math.max(0,Math.abs(cx-ox)-half)*.85,Math.max(0,Math.abs(cz-oz)-half))<=4300){possible=true;break}
 }}
 if(!possible)return group;
 const N=40,geo=new T.PlaneGeometry(SIZE,SIZE,N,N);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position,cols=new Float32Array(p.count*3),norms=new Float32Array(p.count*3);let land=0;
 for(let i=0;i<p.count;i++){
  const x=ix*SIZE-SIZE/2+(i%(N+1))*SIZE/N,z=iz*SIZE-SIZE/2+Math.floor(i/(N+1))*SIZE/N,h=terrainHeight(x,z);
  p.setXYZ(i,x-ix*SIZE,h,z-iz*SIZE);if(h>=0)land++;
  color.copy(sandColor).lerp(grassColor,smooth(1,23,h)).lerp(rockColor,smooth(350,480,h)).lerp(snowColor,smooth(680,800,h));
  // Broad continuous ground coloration, rather than random high-frequency vertex noise.
  color.multiplyScalar(.94+.035*Math.sin(x*.006+z*.003)+.025*Math.cos(z*.009-x*.004));
  color.toArray(cols,i*3);
  const d=12,nx=terrainHeight(x-d,z)-terrainHeight(x+d,z),nz=terrainHeight(x,z-d)-terrainHeight(x,z+d),len=Math.hypot(nx,2*d,nz);
  norms.set([nx/len,2*d/len,nz/len],i*3);
 }
 if(!land){geo.dispose();return group}
 geo.setAttribute('color',new T.BufferAttribute(cols,3));geo.setAttribute('normal',new T.BufferAttribute(norms,3));
 geo.computeBoundingBox();geo.computeBoundingSphere();const mesh=new T.Mesh(geo,landMat);mesh.position.set(ix*SIZE,0,iz*SIZE);mesh.receiveShadow=true;group.add(mesh);
const count=quality().graphics==='Low'?65:170,trees=[],city=[];for(let i=0;i<count;i++){const x=(ix+(rand(ix,iz,i*4)-.5))*SIZE,z=(iz+(rand(ix,iz,i*4+1)-.5))*SIZE,h=terrainHeight(x,z);if(h<25||h>550||(()=>{const a=nearestAirport(x,z);return Math.abs(x-a.x)<715&&Math.abs(z-a.z)<a.l/2+200})())continue;if(x>1150&&x<2950&&z<-1200&&z>-3100&&h<220){city.push([x,h,z,15+rand(ix,iz,i*4+2)*70]);continue}trees.push([x,h,z,8+rand(ix,iz,i*4+2)*13])}for(const [geom,mat,top] of [[treeGeo,pine,true],[trunkGeo,bark,false]]){if(!trees.length)continue;const m=new T.InstancedMesh(geom,mat,trees.length);trees.forEach(([x,y,z,h],i)=>{tmp.position.set(x,y+h*(top?.63:.22),z);tmp.scale.set(top?h*.30:h*.18,top?h*.80:h*.47,top?h*.30:h*.18);tmp.rotation.set(0,0,0);tmp.updateMatrix();m.setMatrixAt(i,tmp.matrix)});group.add(m)}if(city.length){const b=batch(group),box=b.box;for(const [x,y,z,h] of city){const w=12+rand(x,z,1)*18,d=15+rand(x,z,2)*15;box(x,y+h/2,z,w,h,d,buildingMat);box(x,y+h+.6,z,w+1,1.2,d+1,roof);box(x,y+h+2,z,w*.32,3,d*.37,hangMat);for(let floor=4;floor<h-2;floor+=4.5){for(const side of [-1,1]){box(x+side*(w/2+.05),y+floor,z,.13,1.65,d*.81,glass);box(x,y+floor,z+side*(d/2+.05),w*.81,1.65,.13,glass)}}}b.finish()}return group}
// Stream the outer horizon ahead of the aircraft; retain an extra ring to avoid rebuilding
// tiles repeatedly at boundaries. Limit new work per frame instead of blocking flight.
let last='',queue=[],previousGraphics='';
function removeChunk(k,c){g.remove(c);c.traverse(o=>{if(o.isMesh&&o.geometry!==treeGeo&&o.geometry!==trunkGeo&&o.geometry!==boxGeo)o.geometry.dispose();if(o.isInstancedMesh)o.dispose()});chunks.delete(k)}
function build(ix,iz){const k=`${ix},${iz}`;if(chunks.has(k))return;const c=chunk(ix,iz);chunks.set(k,c);g.add(c)}
function update(x,z,t){
 sea.position.x=Math.round(x/SIZE)*SIZE;sea.position.z=Math.round(z/SIZE)*SIZE;seaMat.uniforms.time.value=t;
 const range=(Math.max(1,quality().render)+2)*SIZE*1.1;const cp=fleetPositions(t);cp.forEach((c,i)=>{carriers[i].position.set(c.x,c.y,c.z);carriers[i].visible=Math.hypot(c.x-x,c.z-z)<range+200});updateAirports(x,z,range);
 const ix=Math.round(x/SIZE),iz=Math.round(z/SIZE),settings=quality(),r=Math.max(1,settings.render)+2,key=`${ix},${iz},${r},${settings.graphics}`;
 if(key!==last){
  const first=!last,changed=previousGraphics!==settings.graphics;last=key;previousGraphics=settings.graphics;
  for(const [k,c] of chunks){const [cx,cz]=k.split(',').map(Number);if(changed||Math.max(Math.abs(cx-ix),Math.abs(cz-iz))>r+1)removeChunk(k,c)}
  queue=[];for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){const cx=ix+i,cz=iz+j;if(!chunks.has(`${cx},${cz}`))queue.push([cx,cz,i*i+j*j])}
  queue.sort((a,b)=>a[2]-b[2]);
  // Nearby collision/visual terrain is ready immediately at the beginning of a sortie.
  if(first||changed||!chunks.has(`${ix},${iz}`)){while(queue.length&&queue[0][2]<=8){const [cx,cz]=queue.shift();build(cx,cz)}}
 }
 for(let n=0;n<2&&queue.length;n++){const [cx,cz]=queue.shift();build(cx,cz)}
 return cp
}
return {group:g,update,seaMat,carrier,carriers,airports:airportGroups,guide:scenery.guide};}
export function createHangar(T,scene){const g=new T.Group(),floor=new T.MeshStandardMaterial({color:0x333e43,metalness:.6,roughness:.34}),wall=new T.MeshStandardMaterial({color:0x29343b,metalness:.35,roughness:.7}),beam=new T.MeshStandardMaterial({color:0x58656a,metalness:.6,roughness:.55}),light=new T.MeshBasicMaterial({color:0xe6f4ff});const box=(x,y,z,w,h,d,m)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=true;g.add(o);return o};box(0,-.1,0,100,.2,110,floor);box(-49,13,0,1,26,110,wall);box(49,13,0,1,26,110,wall);box(0,13,-54,100,26,1,wall);box(0,26,0,100,1,110,wall);for(let z=-50;z<55;z+=10){box(-46,12,z,2,24,1,beam);box(46,12,z,2,24,1,beam);box(0,23,z,95,1,1,beam);for(const x of [-24,0,24])box(x,22.3,z,7,.2,.6,light)}for(const s of [-1,1])box(s*13,.02,0,.12,.03,75,new T.MeshBasicMaterial({color:0xd9b94e}));const rubber=new T.MeshStandardMaterial({color:0x1e272c,roughness:.8}), safety=new T.MeshStandardMaterial({color:0xbda344,roughness:.7}),glazing=new T.MeshStandardMaterial({color:0x4e6f80,metalness:.4,roughness:.26});for(let i=0;i<8;i++){const z=-38+i*8;box(-40,1.5,z,3,3,3,beam);box(-39.9,3.1,z,3.2,.3,3.2,rubber);for(let j=0;j<3;j++)box(-38.46,.65+j*.85,z,.10,.08,1.7,safety);box(42,16,z,1.1,5,5.5,glazing)}for(let z=-45;z<48;z+=10){box(0,23,z,1,.6,9,beam);for(const x of [-32,32]){const diag=box(x,21,z,25,.5,.65,beam);diag.rotation.z=x<0?-.22:.22}}for(const x of [-17,17])for(let z=-40;z<=40;z+=5)box(x,.03,z,.20,.035,2.4,safety);box(0,12,-53,28,21,.8,beam);for(let i=0;i<10;i++)box(0,2+i*2,-52.5,27,.08,.2,rubber);scene.add(g);return g}
