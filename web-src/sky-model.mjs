const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number.isFinite(value)?value:min));
export const scenes=['sunny','cloudy','overcast','fog','rain','snow','storm','night','nightcloud','unknown'];
// Visual strength uses available precipitation, with weather-code fallback only when missing.
export function rainStrength(input={}){
 if(Number.isFinite(input.precipitation)&&input.precipitation>=0)return .08+.92*Math.log1p(clamp(input.precipitation,0,12))/Math.log(13);
 const code=input.weather_code;
 if([55,65,82,99].includes(code))return .9;
 return [53,63,81,95,96].includes(code) ? .5 : .15;
}
export function snowStrength(input={}){
 if(Number.isFinite(input.snowfall)&&input.snowfall>=0)return .08+.92*Math.log1p(clamp(input.snowfall,0,5))/Math.log(6);
 if(Number.isFinite(input.precipitation)&&input.precipitation>=0)return .08+.92*Math.log1p(clamp(input.precipitation,0,12))/Math.log(13);
 if([75,86].includes(input.weather_code))return .9;
 return input.weather_code===73 ? .5 : .15;
}
const palettes={
 sunny:['#1163c8','#499fea','#8acde8'], cloudy:['#194fa2','#579bdc','#8ac5ed'],
 overcast:['#365272','#819bb5','#a4b8ca'], fog:['#6a839b','#a1b6c8','#bfd2d8'],
 rain:['#203a58','#536f8d','#8babb9'], storm:['#111f3d','#354861','#748497'],
 snow:['#4a6d9b','#92b2d3','#cbdde8'], night:['#060e2a','#142d5a','#436594'],
 sunrise:['#3b5ca5','#c486a1','#ffcca5'], sunset:['#333f8c','#b66990','#ffb678'],
 unknown:['#3d6691','#6589ac','#a1b8d0']
};
const cloudCounts={sunny:2,cloudy:6,overcast:8,fog:6,rain:8,snow:8,storm:8,night:2,nightcloud:6,unknown:4};
const smooth=x=>x*x*(3-2*x);
function localMinutes(time){
 const parts=typeof time==='string'&&time.match(/T([01]\d|2[0-3]):([0-5]\d)/);
 return parts?Number(parts[1])*60+Number(parts[2]):NaN;
}

// All three clock readings are in the forecast city's wall time. Avoid the
// device time zone, especially when previewing a different date or country.
export function daylight(input,night){
 const minute=localMinutes(input.time),rise=localMinutes(input.sunrise),set=localMinutes(input.sunset);
 const solar=Number.isFinite(rise)&&set>rise&&Number.isFinite(minute);
 const day=solar?clamp((minute-rise)/(set-rise),0,1):clamp(((Number.isFinite(minute)?minute:720)-360)/720,0,1);
 let warmth=0,phase=night?'night':'day';
 if(!night&&solar){
  const edge=Math.min(115,(set-rise)*.3);
  const proximity=Math.min(Math.abs(minute-rise),Math.abs(set-minute));
  warmth=1-smooth(clamp(proximity/edge,0,1));
  if(warmth>0)phase=day<.5?'sunrise':'sunset';
 }else if(!night&&((minute>=300&&minute<480)||(minute>=990&&minute<1200))){
  phase=minute<480?'sunrise':'sunset';
  warmth=.78;
 }
 // A projected arc keeps the midday light to the side of the weather
 // glyph. The endpoints still track the city's sunrise and sunset.
 const angle=Math.PI*(day+.19*Math.sin(Math.PI*day));
 return {phase,warmth,sunX:.5-.38*Math.cos(angle),sunY:.385-.27*Math.sin(angle)};
}

export function weatherScene(input={}){
 const scene=scenes.includes(input.scene)?input.scene:'unknown',night=input.is_day===0||scene==='night'||scene==='nightcloud';
 const wind=clamp(input.wind_speed_10m,0,70),strength=rainStrength(input),snowIntensity=snowStrength(input);
 const {phase,warmth,sunX,sunY}=daylight(input,night);
 const clear=scene==='sunny'||scene==='night', broken=scene==='cloudy'||scene==='nightcloud';
 const overcast=night&&input.weather_code===3;
 const defaultCover=clear ? .05 : broken ? .5 : 1;
 const cover=Number.isFinite(input.cloud_cover)?clamp(input.cloud_cover/100,0,1):defaultCover;
 const side=Number.isFinite(input.wind_direction_10m)?-Math.sin(input.wind_direction_10m*Math.PI/180):1;
 const crosswind=wind*side;
 const rain=scene==='rain'||scene==='storm',snow=scene==='snow';
 const palette=night?palettes.night:palettes[scene];
 return {
  scene,night,phase,wind,crosswind,rain,snow,sunX,sunY,clouds:overcast?8:cloudCounts[scene],
  warmth:clear||broken?warmth:0,palette:warmth&&(clear||broken)?palettes[phase]:palette,basePalette:palette,
  cloudAlpha:clear ? .14+cover*.28 : broken ? .38+cover*.52 : scene==='fog' ? .35 : .89,
  sun:!night&&(clear||broken) ? (clear ? 1 : 1-cover*.72) : 0,
  moon:night&&!overcast&&(clear||broken) ? (clear ? 1 : 1-cover*.82) : 0,
  stars:night&&!overcast ? (clear ? 1 : broken ? 1-cover : 0) : 0,
  fog:scene==='fog'?1:0,storm:scene==='storm'?1:0,
  snowSize:.55+snowIntensity*1.3,rainLength:.55+strength*1.15,rainWidth:.6+strength*.8,rainSpeed:.8+strength*.45,
  particles:snow?Math.round(20+snowIntensity*90):rain?Math.round(26+strength*84):0,
  drift:(1.8+wind*.10)*(Number.isFinite(input.wind_direction_10m)?side:1)
 };
}
// Fixed anchors prevent existing clouds sweeping across the screen as
// coverage changes. The upper bank and the storm bank fade in as groups.
const cloudAnchors=[
 // x, y, depth, texture
 [-.55,.064,1,1],[.57,.125,2,0],[-.78,-.058,2,2],[.44,.003,0,2],
 [-.65,-.18,0,0],[.56,-.119,1,3],[-.4,.186,0,0],[.28,.247,1,3]
];
export function cloudBand(index,time,profile,width,height,travel=time*profile.drift){
 const [x,y,depth,sprite]=cloudAnchors[index%cloudAnchors.length];
 const span=Math.min(width*(1.33+depth*.26),height*1.15),period=span+width*1.15;
 const base=x*width;
 const offset=((travel*(.4+depth*.36)+time*(depth-1)*.48+base+span)%period+period)%period;
 const visibility=index<2?1:index<6?clamp((profile.clouds-2)/4,0,1):clamp((profile.clouds-6)/2,0,1);
 return {x:-span+offset,y:height*y+Math.sin(time*.055+index)*2,
  width:span,height:span*.6,period,depth,sprite,
  alpha:visibility*(profile.cloudAlpha+depth*.03)};
}
export function skySize(width,height,dpr=1,quality=1){
 width=clamp(width,1,5000);height=clamp(height,1,5000);const scale=Math.min(clamp(dpr,.5,1.35),Math.sqrt(600000/(width*height)))*clamp(quality,.55,1);
 return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale)),scale};
}
export function skyRunning({hidden=false,dialog=false,reduced=false,enabled=true}={}){return enabled&&!hidden&&!dialog&&!reduced;}

// JS submission time alone misses work queued on the GPU. Sample actual
// frame opportunities as well. Ignore isolated hiccups and lifecycle gaps.
export class SkyBudget{
 constructor(){
  this.quality=1;
  this.healthy=0;
  this.reset();
 }
 reset(){this.count=this.late=this.cost=this.draws=0;}
 observe(interval,drawCost){
  if(interval<=0||interval>250)return false;
  if(interval>24)this.late++;
  if(drawCost!=null){this.draws++;this.cost+=drawCost;}
  if(++this.count<90)return false;
  const ms=this.cost/Math.max(1,this.draws),previous=this.quality;
  if(this.late>=24||ms>9){
   this.quality=.76;
   this.healthy=0;
  }else if(this.quality<1){
   this.healthy=this.late<=3&&ms<4?this.healthy+1:0;
   if(this.healthy>=6)this.quality=1;
  }
  this.reset();
  return this.quality!==previous;
 }
}
export function particleAt(p,time,profile,width,height){
 const snow=profile.snow, speed=snow?22+p.depth*28:270+p.depth*370;
 const padding=snow?40:80,span=height+padding*2;
 const vertical=snow?time:(profile.rainTravel??time*(profile.rainSpeed??1));
 const y=((p.y*span+vertical*speed)%span+span)%span-padding;
 // Integrate wind just like drop speed. Changing wind must never multiply
 // the new velocity by the entire elapsed time since the app opened.
 const dx=profile.sideTravel!=null
  ? profile.sideTravel*(snow ? .5+p.depth : speed)
  : time*(profile.wind*(snow ? .5 : 1.1)+12);
 const sway=snow?Math.sin(time*(.55+p.depth*.3)+p.phase)*(10+p.depth*13):0;
 return {x:((p.x*(width+120)+dx+sway)%(width+120)+width+120)%(width+120)-60,y,size:snow?(.7+p.depth*2.4)*(profile.snowSize??1):(7+p.depth*20)*(profile.rainLength??1)};
}
export function randomSequence(seed=719){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
