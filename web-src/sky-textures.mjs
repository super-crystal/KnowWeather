import {randomSequence} from './sky-model.mjs';

const tau=Math.PI*2;
function texture(width,height,paint){
 const canvas=document.createElement('canvas');
 canvas.width=width;
 canvas.height=height;
 paint(canvas.getContext('2d'),width,height);
 return canvas;
}

function glow(size,stops){
 return texture(size,size,(c,w,h)=>{
  const r=w/2,light=c.createRadialGradient(r,r,0,r,r,r);
  for(const [position,color] of stops)light.addColorStop(position,color);
  c.fillStyle=light;
  c.fillRect(0,0,w,h);
 });
}

function moon(){
 return texture(112,112,(c,w,h)=>{
  const random=randomSequence(719),r=w/2;
  c.beginPath();c.arc(r,r,r-1,0,tau);c.clip();
  const face=c.createRadialGradient(r*.45,r*.38,0,r,r,r);
  face.addColorStop(0,'#fffdf0');face.addColorStop(.7,'#fffbe9');face.addColorStop(1,'#d7e7fb');
  c.fillStyle=face;c.fillRect(0,0,w,h);
  for(let i=0;i<37;i++){
   const x=w*random(),y=h*random(),size=1+random()*14;
   const patch=c.createRadialGradient(x,y,0,x,y,size);
   patch.addColorStop(0,'#6f84a530');patch.addColorStop(1,'#6f84a500');
   c.fillStyle=patch;c.fillRect(x-size,y-size,size*2,size*2);
  }
 });
}

function sunlightRays(){
 // Paint the soft edges once. At run time the entire fan moves as one.
 return texture(480,320,(c,w,h)=>{
  const random=randomSequence(27);
  c.translate(w/2,0);
  for(let i=0;i<13;i++){
   c.save();
   c.rotate((random()-.5)*1.14);
   c.scale(.04+random()*.095,.65+random()*.36);
   const ray=c.createRadialGradient(0,0,0,0,0,h);
   ray.addColorStop(0,'#ffefd029');ray.addColorStop(.6,'#fff6dc08');ray.addColorStop(1,'#fff6dc00');
   c.fillStyle=ray;c.fillRect(-h,0,h*2,h);
   c.restore();
  }
 });
}

function rainTrail(){
 return texture(16,96,(c,w,h)=>{
  const edge=c.createLinearGradient(0,0,w,0);
  edge.addColorStop(0,'#dbecff00');edge.addColorStop(.5,'#e7f5ff');edge.addColorStop(1,'#dbecff00');
  c.fillStyle=edge;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='destination-in';
  const tail=c.createLinearGradient(0,0,0,h);
  tail.addColorStop(0,'transparent');tail.addColorStop(.8,'#fff');tail.addColorStop(.96,'#fff');
  tail.addColorStop(1,'transparent');
  c.fillStyle=tail;c.fillRect(0,0,w,h);
 });
}

// A soft, transparent band is also the offline fallback during WebP decode.
function mist(){
 return texture(480,180,(c,w,h)=>{
  const random=randomSequence(91);
  c.scale(1,.36);
  for(let i=0;i<22;i++){
   const x=70+random()*(w-140),y=h*(.94+random()*.7),r=55+random()*90;
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,'#f9fcff60');g.addColorStop(1,'#e4f2ff00');
   c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  c.globalCompositeOperation='destination-in';
  const mask=c.createLinearGradient(0,0,w,0);
  mask.addColorStop(0,'transparent');mask.addColorStop(.2,'#fff');
  mask.addColorStop(.8,'#fff');mask.addColorStop(1,'transparent');
  c.fillStyle=mask;c.fillRect(0,0,w,h/.36);
 });
}

// A cached low-frequency shade is enough for the text contrast gradients.
// Blend it into the bounded weather surface instead of a second full-screen
// translucent layer at the device's native resolution.
export function skyShade(width,height){
 const scale=Math.min(.5,512/Math.max(width,height));
 return texture(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)),(c,w,h)=>{
  const veil=c.createLinearGradient(0,0,0,h);
  veil.addColorStop(0,'rgba(6,24,55,.4)');
  veil.addColorStop(.17,'rgba(10,36,70,.12)');
  veil.addColorStop(.32,'rgba(9,34,64,.06)');
  veil.addColorStop(.57,'rgba(12,39,75,.26)');
  veil.addColorStop(1,'rgba(7,32,69,.48)');
  c.fillStyle=veil;c.fillRect(0,0,w,h);
  const rx=Math.min(w*.64,320*scale),ry=200*scale;
  c.translate(w/2,250*scale);c.scale(rx,ry);
  const shade=c.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#08285236');shade.addColorStop(1,'#08285200');
  c.fillStyle=shade;c.fillRect(-1,-1,2,2);
 });
}

export function skyTextures(){
 return {
  sun:glow(384,[[0,'#ffffff'],[.085,'#fffde9'],[.1,'#fff8dcb0'],[.19,'#fff4d361'],[.46,'#fff5db29'],[1,'#fff8d600']]),
  warm:glow(384,[[0,'#fff9dd'],[.085,'#fff6c8'],[.1,'#ffdd90cf'],[.24,'#ffbc6e86'],[.55,'#ff92673b'],[1,'#ff685700']]),
  scatter:glow(256,[[0,'#fff6cbdb'],[.18,'#ffdc8c75'],[.45,'#ffbf8033'],[1,'#ff986500']]),
  moonGlow:glow(256,[[0,'#ffd99990'],[.14,'#e1edff64'],[.45,'#bcdcff24'],[1,'#90baff00']]),
  flake:glow(48,[[0,'#ffffff'],[.3,'#ffffffed'],[.54,'#e6f6ffc9'],[.69,'#e2f6ff46'],[1,'#cbeaff00']]),
  moon:moon(),mist:mist(),rays:sunlightRays(),streak:rainTrail()
 };
}

export async function loadClouds(){
 const images=await Promise.all([1,2,3,4].map(i=>new Promise((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>resolve(image);
  image.onerror=reject;
  image.src=new URL('./assets/weather/cloud-'+i+'.webp',import.meta.url).href;
 })));
 // Keep tinting off the per-frame path. Preserve the source alpha at the
 // fine cloud edges after multiplying the light into the texture.
 function tinted(color){
  return images.map(image=>texture(480,288,(c,w,h)=>{
   c.drawImage(image,0,0,w,h);
   c.globalCompositeOperation='multiply';c.fillStyle=color;c.fillRect(0,0,w,h);
   c.globalCompositeOperation='destination-in';c.drawImage(image,0,0,w,h);
  }));
 }
 return {dayCloud:images,warmCloud:tinted('#ffc3a8'),wetCloud:tinted('#879eb9'),nightCloud:tinted('#424e78')};
}
