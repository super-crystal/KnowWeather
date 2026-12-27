import {PrecipitationTransition} from './precipitation-transition.mjs';

const blend=(a,b,t)=>a+(b-a)*t;
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const mixColor=(a,b,t)=>a.map((x,i)=>blend(x,b[i],t));
// Leave a short interval of diffuse twilight between the two discs.
export function discLight(amount){
 const x=Math.max(0,Math.min(1,(amount-.52)/.44));
 return x*x*(3-2*x);
}
// Match the fixed shade on the top and bottom edges of the sky canvas.
export function barColors(colors){
 const hex=channels=>channels.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
 return hex(mixColor(colors[0],[6,24,55],.4))+','+hex(mixColor(colors[2],[7,32,69],.48));
}
const scalars=['sun','sunX','sunY','warmth','moon','stars','fog','storm','clouds','cloudAlpha',
 'dayCloud','warmCloud','wetCloud','nightCloud','night','drift','crosswind'];

function lighting(p){
 const dark=p.night?1:0;
 const wet=!dark&&(p.rain||p.scene==='overcast')?1:0;
 const colors=p.palette.map((color,i)=>mixColor(rgb(p.basePalette[i]),rgb(color),p.warmth));
 return {
  sun:p.sun,sunX:p.sunX,sunY:p.sunY,warmth:p.warmth,moon:p.moon,stars:p.stars,
  fog:p.fog,storm:p.storm,clouds:p.clouds,cloudAlpha:p.cloudAlpha,
  dayCloud:1-dark-wet-p.warmth,warmCloud:p.warmth,wetCloud:wet,nightCloud:dark,
  night:dark,drift:p.drift,crosswind:p.crosswind,colors
 };
}

// The source of a new change is the currently visible mixture, even if a
// previous transition hasn't finished. No screenshots or frozen sky layers.
export class SkyTransition{
 constructor(profile,duration=1.2){
  this.duration=duration;
  this.from=this.to=lighting(profile);
  this.started=-duration;
  this.rain=new PrecipitationTransition(profile.rain?profile:{});
  this.snow=new PrecipitationTransition(profile.snow?profile:{});
 }
 setTarget(profile,time,instant=false){
  const target=lighting(profile);
  // Keep an outgoing shower in motion as its particles disappear.
  this.rain.setTarget(profile.rain?profile:{...this.rain.target,particles:0},time,instant);
  this.snow.setTarget(profile.snow?profile:{...this.snow.target,particles:0},time,instant);
  if(!target.sun){target.sunX=this.to.sunX;target.sunY=this.to.sunY;}
  const changed=scalars.some(k=>target[k]!==this.to[k])||
   target.colors.some((color,i)=>color.some((v,j)=>v!==this.to.colors[i][j]));
  if(changed){
   const current={...this.sample(time)};
   // A sunrise should fade in where it belongs, never sweep across the
   // whole sky from a hidden sun's last position.
   if(!current.sun){current.sunX=target.sunX;current.sunY=target.sunY;}
   if(!target.sun){target.sunX=current.sunX;target.sunY=current.sunY;}
   this.from=current;
   this.to=target;
   this.started=time;
  }
  if(instant)this.finish(time);
 }
 finish(time){
  this.from=this.to;
  this.started=time-this.duration;
  this.rain.sample(time,true);
  this.snow.sample(time,true);
 }
 // Slow cloud drift and starlight need fewer paints. Keep the higher
 // cadence until the last raindrop or snowflake has faded out.
 frameRate(time,quality=1){
  if(quality<1)return 30;
  const changing=this.from!==this.to&&time-this.started<this.duration;
  return changing||this.rain.visible(time)||this.snow.visible(time)?60:30;
 }
 sample(time){
  if(this.from===this.to||time-this.started>=this.duration)return this.to;
  const x=Math.max(0,(time-this.started)/this.duration),t=x*x*(3-2*x);
  const frame={};
  for(const key of scalars)frame[key]=blend(this.from[key],this.to[key],t);
  frame.colors=this.from.colors.map((color,i)=>mixColor(color,this.to.colors[i],t));
  return frame;
 }
}
