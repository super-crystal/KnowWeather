import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherScene,particleAt,cloudBand,SkyBudget} from './web-src/sky-model.mjs';
import {SkyTransition,barColors,discLight} from './web-src/sky-transition.mjs';
import {scrollState,skyAt} from './web-src/home-weather.mjs';
import {installTabSwipe,swipeDirection} from './web-src/interactions.mjs';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `${a} vs ${b}`);
const day=weatherScene({scene:'sunny',is_day:1,time:'2026-06-02T12:00'});
const night=weatherScene({scene:'night',is_day:0,time:'2026-06-02T22:00'});
const rain=weatherScene({scene:'rain',precipitation:5,wind_speed_10m:35,wind_direction_10m:90});
const snow=weatherScene({scene:'snow',snowfall:4,wind_speed_10m:35,wind_direction_10m:270});

test('preview selects the matching local sunrise after midnight without changing the live snapshot',()=>{
 const daily={time:['2026-06-01','2026-06-02'],sunrise:['2026-06-01T08:00','2026-06-02T04:15'],sunset:['2026-06-01T17:30','2026-06-02T20:05']};
 const current={time:'2026-06-01T23:30',weather_code:3,is_day:0};
 const data={daily,current},unchanged=JSON.stringify(data);
 const preview=at=>weatherScene(skyAt(data,{time:'2026-06-02T'+at,weather_code:1,is_day:1}));
 assert.equal(preview('04:30').phase,'sunrise');
 assert.equal(preview('17:00').phase,'day');
 assert.equal(preview('19:54').phase,'sunset');
 assert(preview('04:30').sunY>preview('12:00').sunY);
 assert(preview('19:54').sunX>preview('12:00').sunX);
 assert.equal(JSON.stringify(data),unchanged);
});

test('night takes precedence over wall time and missing or invalid daylight uses the fallback',()=>{
 const input={scene:'cloudy',time:'2026-02-03T17:30',sunrise:'invalid',sunset:null};
 assert.equal(weatherScene(input).phase,'sunset');
 assert.equal(weatherScene({...input,is_day:0}).phase,'night');
 for(const scene of ['rain','snow','storm','fog']){
  const p=weatherScene({...input,scene,is_day:0});
  assert.equal(p.sun,0);assert.equal(p.moon,0);assert.equal(p.warmth,0);
 }
 assert.equal(weatherScene({scene:'cloudy',time:'invalid'}).phase,'day');
});

test('interrupted twilight keeps visible light, clouds and color continuous; identical updates do not restart',()=>{
 const sky=new SkyTransition(day);
 sky.setTarget(night,0);
 const half=sky.sample(.6);
 close(half.sun,.5);close(half.moon,.5);
 sky.setTarget(rain,.6);
 assert.deepEqual(sky.sample(.6),half);
 sky.setTarget(rain,1.3);
 const final=sky.sample(1.81);
 assert.equal(final.moon,0);assert.equal(final.sun,0);assert.equal(final.wetCloud,1);
 assert.equal(sky.sample(2),final);
 assert.match(barColors(final.colors),/^[0-9a-f]{6},[0-9a-f]{6}$/);
});

test('twilight never shows both discs and an overcast night has no moon or stars',()=>{
 const sky=new SkyTransition(day);
 sky.setTarget(night,0);
 assert.equal(discLight(1),1);
 for(let i=0;i<=120;i++){
  const dark=sky.sample(i/100).night;
  assert.equal(discLight(dark)*discLight(1-dark),0);
 }
 const covered=weatherScene({scene:'nightcloud',weather_code:3,is_day:0});
 assert.equal(covered.moon+covered.stars,0);
 assert.equal(covered.clouds,8);
});

test('changing coverage preserves cloud placement and fades in the whole bank',()=>{
 const sky=new SkyTransition(day);
 sky.setTarget(rain,0);
 for(let i=0;i<8;i++){
  const band=t=>cloudBand(i,18,sky.sample(t),390,840,56);
  const before=band(0),mid=band(.6),after=band(1.2);
  assert.equal(before.x,after.x);assert.equal(before.y,after.y);
  if(i>=2)assert.equal(before.alpha,0);
  if(i>=2&&i<6)assert(mid.alpha>0&&mid.alpha<after.alpha);
 }
});

test('rain and snow coexist while changing type and retain per-particle opacity across interruptions',()=>{
 const sky=new SkyTransition(rain);
 sky.setTarget(snow,0);
 const middle=sky.rain.sample(.8),flakes=sky.snow.sample(.8);
 close(middle.opacity[0],.5);close(flakes.opacity[0],.5);
 assert(middle.particles>0&&flakes.particles>0);
 sky.setTarget(day,.8);
 assert.deepEqual(sky.rain.sample(.8),middle);
 assert.deepEqual(sky.snow.sample(.8),flakes);
 assert.equal(sky.rain.sample(2.5).particles,0);
 assert.equal(sky.snow.sample(2.5).particles,0);
});

test('reducing motion mid-transition settles every channel and resuming cannot rewind it',()=>{
 const sky=new SkyTransition(night);
 sky.setTarget(snow,1);
 sky.finish(1.34);
 for(const time of [1.34,1.35,2,10]){
  assert.equal(sky.snow.sample(time).particles,snow.particles);
  assert.equal(sky.rain.sample(time).particles,0);
  assert.equal(sky.sample(time).moon,0);
 }
 sky.setTarget(day,10,true);
 assert.equal(sky.sample(10).sun,1);
 assert.equal(sky.snow.sample(10).particles,0);
});

test('wind reversal at a late refresh preserves both rain and snow coordinates',()=>{
 const seed={x:.7,y:.42,phase:1.2,depth:.2};
 for(const profile of [rain,snow]){
  const position=(wind,sideTravel)=>particleAt(seed,50000,{...profile,wind,sideTravel,rainTravel:8},393,837);
  assert.deepEqual(position(5,700),position(68,700));
  assert.notEqual(position(68,700).x,position(68,701).x);
 }
 assert(rain.crosswind<0&&snow.crosswind>0);
});

test('ambient sky coasts at 30, transitions and precipitation run at 60 through the last drop',()=>{
 const sky=new SkyTransition(day);
 assert.equal(sky.frameRate(0),30);
 sky.setTarget(night,.1);
 assert.equal(sky.frameRate(.6),60);
 assert.equal(sky.frameRate(1.4),30);
 sky.setTarget(snow,2);
 assert.equal(sky.frameRate(6),60);
 assert.equal(sky.frameRate(6,.76),30);
 sky.setTarget(rain,7);
 assert.equal(sky.frameRate(9),60);
 sky.setTarget(day,10);
 assert.equal(sky.frameRate(11.5),60);
 assert.equal(sky.frameRate(11.7),30);
});

test('frame budget ignores an isolated stall, reduces on sustained pressure, then recovers with hysteresis',()=>{
 const budget=new SkyBudget();
 const frames=(count,gap,cost)=>{for(let i=0;i<count;i++)budget.observe(gap,cost);};
 frames(1,1000,100);frames(1,66,40);frames(89,16.7,1);
 assert.equal(budget.quality,1);
 frames(90,34,1);assert(budget.quality<1);
 frames(450,16.7,1);assert(budget.quality<1);
 frames(90,16.7,1);assert.equal(budget.quality,1);
 frames(90,16.7,11);assert(budget.quality<1);
});

test('compact readout and hero interpolate only across the visible header',()=>{
 assert.deepEqual(scrollState(-50,390),{depth:0,fade:1,compact:0});
 const mid=scrollState(290,390);assert(mid.compact>0&&mid.compact<1);
 assert.deepEqual(scrollState(600,390),{depth:1,fade:0,compact:1});
 assert.deepEqual(scrollState(0,0),{depth:0,fade:1,compact:0});
});

test('tab gestures respect direction, short flicks and vertical or incomplete drags',()=>{
 assert.equal(swipeDirection(-100,24,350,390),1);
 assert.equal(swipeDirection(175,14,400,970),-1);
 assert.equal(swipeDirection(-39,10,130,393),1);
 assert.equal(swipeDirection(39,10,370,393),0);
 assert.equal(swipeDirection(60,130,100,385),0);
 assert.equal(swipeDirection(7,3,60,320),0);
});

test('only a horizontal tab gesture consumes movement, leaving vertical scroll, edges and maps alone',t=>{
 for(const [name,value] of Object.entries({innerWidth:390,matchMedia:()=>({matches:true})})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,name);
  globalThis[name]=value;
  t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else delete globalThis[name];});
 }
 const content=new EventTarget(),page=new EventTarget(),rail=new EventTarget();
 let map=false;
 Object.assign(page,{classList:{contains:()=>false},querySelector:()=>rail});
 Object.assign(content,{clientWidth:390,style:{},closest:q=>q==='dialog'?page:map?content:null});
 const tabs=[];
 installTabSwipe(content,d=>d===1?'hourly':null,target=>tabs.push(target));
 function event(type,x,y){
  const e=new Event(type,{cancelable:true});
  e.changedTouches=[{clientX:x,clientY:y}];
  e.touches=type==='touchend'?[]:e.changedTouches;
  content.dispatchEvent(e);
  return e.defaultPrevented;
 }
 function drag(x,y,toX,toY){
  event('touchstart',x,y);
  const consumed=event('touchmove',toX,toY);
  event('touchend',toX,toY);
  return consumed;
 }
 assert(!drag(300,200,301,340));
 assert(!drag(380,200,190,201));
 map=true;assert(!drag(300,200,130,201));
 map=false;assert(drag(300,200,130,201));
 assert.deepEqual(tabs,['hourly']);
});
