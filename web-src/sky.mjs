import {weatherScene,skySize,skyRunning,particleAt,randomSequence,cloudBand,SkyBudget} from './sky-model.mjs';
import {barColors,discLight,SkyTransition} from './sky-transition.mjs';
import {skyTextures,skyShade,loadClouds} from './sky-textures.mjs';

let installed;
const tau=Math.PI*2;
const styles=['dayCloud','warmCloud','wetCloud','nightCloud'];
const rgba=(color,a=1)=>'rgba('+color.map(Math.round).join(',')+','+a+')';

export class WeatherSky{
 constructor(box){
  this.box=box;
  this.canvas=document.createElement('canvas');
  this.canvas.className='weather-canvas';
  this.canvas.setAttribute('aria-hidden','true');
  this.ctx=this.canvas.getContext('2d',{alpha:false});
  this.time=0;
  this.budget=new SkyBudget();
  this.fps=60;
  this.frames=this.totalCost=0;
  this.active=this.disposed=false;
  this.raf=this.last=0;
  this.cloudTravel=this.rainTravel=this.rainSide=this.snowSide=0;
  this.depth=0;
  this.profile=weatherScene();
  this.transition=new SkyTransition(this.profile);
  if(!this.ctx)return;

  this.textures=skyTextures();
  this.cloudSprites=null;
  const random=randomSequence();
  this.particles=Array.from({length:110},()=>({x:random(),y:random(),depth:random(),phase:random()*tau}));
  this.stars=Array.from({length:95},()=>({x:random(),y:random()*.5,size:.38+random()**3*.88,phase:random()*tau}));
  this.reduced=matchMedia('(prefers-reduced-motion:reduce)');
  this.tick=this.tick.bind(this);
  this.resize=this.resize.bind(this);
  this.state=this.state.bind(this);
  this.observer=new MutationObserver(this.state);
  this.observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',this.state);
  this.reduced.addEventListener('change',this.state);
  window.addEventListener('resize',this.resize,{passive:true});
  this.resize();
  box.append(this.canvas);
  box.classList.add('sky-live');
  this.state();
  this.assetPromise=loadClouds().then(sprites=>{
   if(this.disposed)return false;
   this.cloudSprites=sprites;
   this.spritesAt=this.time;
   if(!this.active&&!this.covered)this.draw();
   return true;
  }).catch(()=>{this.spriteError=true;return false;});
 }

 resize(){
  const next=skySize(innerWidth,innerHeight,devicePixelRatio,this.budget.quality);
  if(this.width===innerWidth&&this.height===innerHeight&&this.scale===next.scale)return;
  if(this.width!==innerWidth||this.height!==innerHeight)this.shade=skyShade(innerWidth,innerHeight);
  this.width=innerWidth;
  this.height=innerHeight;
  this.canvas.width=next.width;
  this.canvas.height=next.height;
  this.scale=next.scale;
  this.gradientColors=null;
  this.draw();
 }

 state(){
  if(this.disposed)return;
  const dialog=!!document.querySelector('dialog[open]'),hidden=document.hidden,reduced=this.reduced.matches;
  this.covered=hidden||dialog;
  if(reduced)this.transition.finish(this.time);
  const run=skyRunning({hidden,dialog,reduced});
  // A dialog may have covered the page while motion was disabled, an
  // image decoded, or a refresh arrived. Paint once on return, even if
  // neither lifecycle event changes the running flag.
  if(!run&&!this.covered)this.draw();
  if(run===this.active)return;
  this.active=run;
  cancelAnimationFrame(this.raf);
  this.raf=0;
  if(run){
   this.budget.reset();
   this.callbackAt=this.last=performance.now();
   this.nextFrame=this.last;
   this.raf=requestAnimationFrame(this.tick);
  }
 }

 tick(now){
  this.raf=0;
  if(!this.active||this.disposed)return;
  if(this.reduced.matches){this.state();return;}
  const gap=now-this.callbackAt;
  this.callbackAt=now;
  const fps=this.transition.frameRate(this.time,this.budget.quality);
  if(fps!==this.fps){
   this.fps=fps;
   this.nextFrame=this.last+1000/fps;
  }
  let cost;
  if(now>=this.nextFrame-1&&now>this.last){
   const start=performance.now(),dt=Math.min(.064,(now-this.last)/1000);
   this.nextFrame=Math.max(this.nextFrame+1000/this.fps,now+500/this.fps);
   this.last=now;
   this.advance(dt);
   cost=performance.now()-start;
   this.frames++;
   this.totalCost+=cost;
  }
  if(this.budget.observe(gap,cost))this.resize();
  this.raf=requestAnimationFrame(this.tick);
 }

 advance(dt){
  if(!this.visibleSky){this.draw();return;}
  const a=this.visibleSky,speed=this.visibleRain.rainSpeed;
  this.time+=dt;
  const b=this.transition.sample(this.time),rain=this.transition.rain.sample(this.time);
  const fall=dt*(speed+rain.rainSpeed)*.5;
  this.cloudTravel+=dt*(a.drift+b.drift)*.5;
  this.rainTravel+=fall;
  this.rainSide+=fall*this.slant((a.crosswind+b.crosswind)*.5);
  this.snowSide+=dt*(a.crosswind+b.crosswind)*.36;
  this.draw(b,rain);
 }
 slant(wind){return wind*.007;}

 setWeather(input){
  if(!this.ctx||this.disposed)return;
  this.profile=weatherScene(input);
  this.transition.setTarget(this.profile,this.time,this.reduced.matches);
  const bars=barColors(this.transition.to.colors);
  if(this.box.dataset.bars!==bars){
   this.box.dataset.bars=bars;
   document.documentElement.style.setProperty('--toolbar','#'+bars.slice(0,6));
  }
  if(!this.active&&!this.covered)this.draw();
 }

 setDepth(depth){
  if(!this.ctx||this.disposed||depth===this.depth)return;
  this.depth=depth;
  if(!this.active&&!this.covered)this.draw();
 }

 // Gradients depend on the viewport and sky colors only. Reuse them while
 // the wind, clouds and precipitation continue moving over a settled sky.
 gradients(colors){
  if(colors===this.gradientColors)return;
  const c=this.ctx,w=this.width,h=this.height;
  this.sky=c.createLinearGradient(0,0,w*.18,h);
  this.sky.addColorStop(0,rgba(colors[0]));
  this.sky.addColorStop(.45,rgba(colors[1]));
  this.sky.addColorStop(1,rgba(colors[2]));
  this.haze=c.createLinearGradient(0,h*.26,0,h);
  this.haze.addColorStop(0,rgba(colors[1],0));
  this.haze.addColorStop(.22,rgba(colors[1],.46));
  this.haze.addColorStop(.46,rgba(colors[1]));
  this.haze.addColorStop(1,rgba(colors[2]));
  this.topFade=c.createLinearGradient(0,0,0,h*.12);
  this.topFade.addColorStop(0,rgba(colors[0]));
  this.topFade.addColorStop(1,rgba(colors[0],0));
  this.gradientColors=colors;
 }

 draw(p=this.transition.sample(this.time),rain=this.transition.rain.sample(this.time)){
  if(!this.ctx||!this.width||this.disposed)return;
  this.visibleSky=p;
  this.visibleRain=rain;
  const c=this.ctx,w=this.width,h=this.height,t=this.time;
  c.setTransform(this.scale,0,0,this.scale,0,0);
  c.globalAlpha=1;
  this.gradients(p.colors);
  // The haze is fully opaque below 61% of the viewport.
  c.fillStyle=this.sky;c.fillRect(0,0,w,h*.61);
  const light=1-this.depth*.7;
  if(p.stars>0||p.moon>0)this.night(c,w,h,t,p,light);
  const sunY=Math.max(112,Math.min(h,960)*p.sunY);
  // Diffuse the sun near the source label and the central weather glyph.
  // Keep the surrounding light even when the disc slips behind the text.
  const clearance=Math.max((sunY-142)/65,(p.sunX-.53)*7);
  const disc=discLight(1-p.night)*Math.max(0,Math.min(1,clearance));
  const direct=light*disc;
  if(p.sun>0)this.sunlight(c,w,h,t,p,direct,sunY);
  this.cloudField(c,w,h,t,p,light);
  c.globalAlpha=1;c.fillStyle=this.haze;c.fillRect(0,h*.26,w,h*.74);
  c.fillStyle=this.topFade;c.fillRect(0,0,w,h*.12);
  if(p.sun>0){
   // A trace of forward scattering over the cloud nearest the light.
   const side=Math.min(w*1.25,h*.74);
   const x=p.sunX*w-side/2,y=sunY-side/2;
   c.globalAlpha=p.sun*light*(.26+.56*p.warmth+.23*(1-disc)*(1-p.warmth));
   c.drawImage(this.textures.scatter,x,y,side,side);
   c.globalAlpha=p.sun*direct*(.72+.24*p.warmth);
   c.fillStyle='#fffbe4';
   c.beginPath();c.arc(w*p.sunX,sunY,this.sunSize(w,h,t)*.043,0,tau);c.fill();
  }
  if(p.fog>0)this.fog(c,w,h,t,p.fog*light);
  const snow=this.transition.snow.sample(t);
  if(rain.particles>0)this.precipitation(c,w,h,t,p,rain,false);
  if(snow.particles>0)this.precipitation(c,w,h,t,p,snow,true);
  if(p.storm>0&&!this.reduced.matches){
   const pulse=t%19;
   if(pulse>9&&pulse<10.8){
    c.globalAlpha=Math.sin((pulse-9)/1.8*Math.PI)*.085*p.storm*light;
    c.fillStyle='#e4efff';c.fillRect(0,0,w,h);
   }
  }
  c.globalAlpha=1;
  c.drawImage(this.shade,0,0,w,h);
 }

 cloudField(c,w,h,t,p,light){
  const ready=this.cloudSprites?(this.reduced.matches?1:Math.min(1,(t-this.spritesAt)/.8)):0;
  const layers=p.clouds<=2?2:p.clouds<=6?6:8;
  for(let i=0;i<layers;i++){
   const b=cloudBand(i,t,p,w,h,this.cloudTravel);
   const y=b.y-this.depth*(9+b.depth*10);
   if(y+b.height<0||y>h*.6||b.x>w||b.x+b.width<0)continue;
   const alpha=b.alpha*light;
   if(ready<1){
    c.globalAlpha=alpha*(1-ready)*.53;
    c.drawImage(this.textures.mist,b.x,y,b.width,b.height);
   }
   if(ready>0)for(const style of styles){
    if(!p[style])continue;
    c.globalAlpha=alpha*ready*p[style];
    c.drawImage(this.cloudSprites[style][b.sprite],b.x,y,b.width,b.height);
   }
  }
 }

 sunSize(w,h,t){return Math.min(w*.9,h*.53,440)*(1+.018*Math.sin(t*.4));}
 sunlight(c,w,h,t,p,light,y){
  const x=w*p.sunX;
  const side=this.sunSize(w,h,t);
  const opacity=light*p.sun;
  c.save();
  c.translate(x,y);c.rotate((p.sunX-.5)*1.25+Math.sin(t*.12)*.09);
  c.globalAlpha=opacity*(.57+.11*Math.sin(t*.36));
  c.drawImage(this.textures.rays,-side*.72,0,side*1.44,side*.96);
  c.restore();
  if(p.warmth<1){
   c.globalAlpha=opacity*(1-p.warmth);
   c.drawImage(this.textures.sun,x-side/2,y-side/2,side,side);
  }
  if(p.warmth>0){
   c.globalAlpha=opacity*p.warmth;
   c.drawImage(this.textures.warm,x-side/2,y-side/2,side,side);
  }
 }

 night(c,w,h,t,p,light){
  c.fillStyle='#f0f8ff';
  for(const s of this.stars){
   c.globalAlpha=p.stars*light*(.24+(.5+Math.sin(t*.68+s.phase)*.5)*.55);
   c.beginPath();c.arc(s.x*w,s.y*h,s.size,0,tau);c.fill();
  }
  if(!p.moon)return;
  const x=w*.79,y=Math.max(113,h*.17),size=Math.min(w*.73,h*.38,330),r=size*.068;
  c.globalAlpha=p.moon*light*(.84+.08*Math.sin(t*.26));
  c.drawImage(this.textures.moonGlow,x-size/2,y-size/2,size,size);
  c.globalAlpha=p.moon*light*discLight(p.night);
  c.drawImage(this.textures.moon,x-r,y-r,r*2,r*2);
 }

 fog(c,w,h,t,opacity){
  for(let i=0;i<5;i++){
   c.globalAlpha=(.27+i*.032)*opacity;
   const x=Math.sin(t*.065+i)*w*.42-w*.68,y=h*(.055+i*.137);
   c.drawImage(this.textures.mist,x,y,w*2.3,h*.33);
  }
 }

 precipitation(c,w,h,t,p,visual,snow){
  const motion={...visual,snow,rainTravel:this.rainTravel,sideTravel:snow?this.snowSide:this.rainSide};
  const slant=this.slant(p.crosswind),opacity=1-this.depth*.55;
  if(!snow){c.save();c.transform(1,0,slant,1,0,0);}
  for(let i=0;i<this.particles.length;i++){
   const a=this.particles[i],weight=visual.opacity[i];
   if(!weight)continue;
   const {x,y,size}=particleAt(a,t,motion,w,h);
   if(y< -size||y>h+size)continue;
   if(snow){
    c.globalAlpha=(.35+a.depth*.53)*weight*opacity;
    const radius=size*1.33;
    c.drawImage(this.textures.flake,x-radius,y-radius,radius*2,radius*2);
   }else{
    const width=(1.2+a.depth*1.6)*visual.rainWidth;
    c.globalAlpha=(.16+a.depth*.33)*weight*opacity;
    c.drawImage(this.textures.streak,x-y*slant-width/2,y,width,size);
   }
  }
  if(!snow)c.restore();
 }

 status(){
  return {scene:this.profile.scene,phase:this.profile.phase,cloudSprites:this.cloudSprites?4:0,
   spriteError:!!this.spriteError,cloudLayers:this.profile.clouds,active:this.active,frames:this.frames,
   fps:this.fps,quality:this.budget.quality,pixels:this.canvas.width*this.canvas.height,
   averageDrawMs:this.frames?this.totalCost/this.frames:0};
 }
 dispose(){
  if(this.disposed)return;
  this.disposed=true;
  this.active=false;
  cancelAnimationFrame(this.raf);
  this.observer?.disconnect();
  document.removeEventListener('visibilitychange',this.state);
  this.reduced?.removeEventListener('change',this.state);
  window.removeEventListener('resize',this.resize);
  this.canvas.remove();
  this.box.classList.remove('sky-live');
 }
}
export function installSky(){
 if(!installed||installed.disposed)installed=new WeatherSky(document.querySelector('.sky'));
 return installed;
}
