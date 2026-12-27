import {condition,finite,hours} from './weather-data.mjs';

const $=id=>document.getElementById(id);
const smooth=x=>x*x*(3-2*x);
const clamp=x=>Math.max(0,Math.min(1,x));
const ease='cubic-bezier(.2,.72,.22,1)';

export function scrollState(scrollY,bottom){
 const progress=clamp(scrollY/Math.max(1,bottom));
 return {
  depth:smooth(progress),
  fade:1-smooth(clamp((progress-.35)/.48)),
  compact:smooth(clamp((progress-.66)/.22))
 };
}

export function skyAt(data,reading){
 const date=reading?.time?.slice(0,10),day=data?.daily;
 const index=date?day?.time?.indexOf(date):-1;
 return {...reading,scene:condition(reading?.weather_code,reading?.is_day!==0).scene,
  sunrise:day?.sunrise?.[index],sunset:day?.sunset?.[index]};
}

// An hour preview is local to the hero. The live snapshot (cards, native
// sync and cache) never receives a forecast in place of current conditions.
export function installHomeWeather({sky,icon,temp,cityClock}){
 const strip=$('hourlyStrip'),hero=document.querySelector('.hero'),bar=$('compactBar');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const timeline=CSS.supports('animation-timeline: scroll(root block)')&&CSS.supports('animation-range: 0px 10px');
 document.documentElement.classList.toggle('scroll-effects',timeline);
 const reveals=new WeakMap();
 let data,place,selected='',readings=[],bottom=1,scrollFrame=0,lastDepth=-1;
 let previousIcon,previousValue,previousLine;

 function reveal(element,direction=1){
  reveals.get(element)?.cancel();
  if(reduced.matches||document.hidden||!element.animate||lastDepth===1)return;
  const animation=element.animate([
   {opacity:.36,transform:'translate3d(0,'+(direction*9)+'px,0)'},
   {opacity:1,transform:'translate3d(0,0,0)'}
  ],{duration:340,easing:ease});
  reveals.set(element,animation);
 }

 function onScroll(){
  scrollFrame=0;
  const {depth,fade,compact}=scrollState(scrollY,bottom);
  if(lastDepth===depth)return;
  lastDepth=depth;
  const still=reduced.matches;
  // Prefer scroll-linked compositor animations. Older WebViews use the
  // same distances and curve sampled once per frame.
  if(!timeline){
   hero.style.opacity=still?'':String(fade);
   hero.style.transform=still||!depth?'':'translate3d(0,'+(depth*31)+'px,0) scale('+(1-.09*depth)+')';
   bar.style.opacity=still?'':String(compact);
   bar.style.transform=still||compact===1?'':'translate3d(0,'+((compact-1)*11)+'px,0)';
  }
  const inactive=compact<.5;
  const hidden=still?inactive:timeline?depth<.25:compact===0;
  if(bar.hidden!==hidden)bar.hidden=hidden;
  bar.toggleAttribute('inert',inactive);
  hero.toggleAttribute('inert',!still&&fade===0);
  sky.setDepth(still?0:depth);
 }
 function measure(){
  const measured=hero.offsetTop+hero.offsetHeight;
  if(timeline&&measured!==bottom)document.documentElement.style.setProperty('--hero-end',measured+'px');
  bottom=measured;
  lastDepth=-1;
  onScroll();
 }
 new ResizeObserver(measure).observe(hero);
 window.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(onScroll);},{passive:true});
 reduced.addEventListener('change',()=>{
  if(reduced.matches){
   for(const el of [$('heroIcon'),$('temperature').parentElement,$('conditionLine')])reveals.get(el)?.cancel();
  }
  measure();
 });
 $('toTop').onclick=()=>window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});

 function show(direction=1,loading=false){
  const index=readings.findIndex(h=>h.time===selected&&finite(h.temperature_2m)&&finite(h.weather_code));
  const preview=readings[index];
  if(!preview)selected='';
  const reading=preview||data?.current,daily=data?.daily;
  const cond=condition(reading?.weather_code,reading?.is_day!==0);
  const value=String(temp(reading?.temperature_2m));
  const when=preview?(preview.time.slice(0,10)===data.current.time.slice(0,10)?'今天 ':'明天 ')+preview.time.slice(11,16):'';
  const precipitation=finite(reading?.precipitation_probability)?'  降水概率 '+Math.round(reading.precipitation_probability)+'%':'';
  const feelsLike=finite(reading?.apparent_temperature)?'  体感 '+temp(reading.apparent_temperature)+'°':'';
  const line=preview?cond.name+feelsLike+precipitation:
   data?cond.name+'  '+temp(daily.temperature_2m_min?.[0])+'° / '+temp(daily.temperature_2m_max?.[0])+'°  体感 '+temp(reading.apparent_temperature)+'°':'等待天气数据';
  // During an uncached city change leave just the sky in place until the
  // response arrives, so the old and new weather blend without a grey flash.
  if(reading||!loading){
   document.body.dataset.scene=cond.scene;
   sky.setWeather(skyAt(data,reading));
  }
  if(previousIcon!==cond.icon){
   $('heroIcon').innerHTML=icon(cond.icon);
   if(previousIcon)reveal($('heroIcon'),direction);
   previousIcon=cond.icon;
  }
  if(previousValue!==value){
   $('temperature').textContent=value;
   if(previousValue)reveal($('temperature').parentElement,direction);
   previousValue=value;
  }
  if(previousLine!==line){
   $('conditionLine').textContent=line;
   if(previousLine)reveal($('conditionLine'),direction);
   previousLine=line;
  }
  $('localTime').hidden=!!preview;
  hero.setAttribute('aria-label',preview?when+' 天气预报':'当前天气');
  $('localTime').textContent='当地时间 '+cityClock();
  $('endPreview').hidden=!preview;
  $('endPreview').textContent=preview?when+' 预报  ·  返回实况':'';
  $('previewBadge').hidden=!preview;
  $('compactCity').textContent=place;
  $('compactCondition').textContent=(preview?when+' 预报  ':'')+cond.name+'  '+value+'°';
  $('toTop').setAttribute('aria-label',place+' '+$('compactCondition').textContent+'，回到顶部');
  strip.toggleAttribute('data-preview',!!preview);
  if(preview)strip.style.setProperty('--hour-index',index);
  for(const [i,button] of strip.querySelectorAll('[data-hour]').entries()){
   button.setAttribute('aria-pressed',String(i===index));
  }
 }

 function reset(){
  if(!selected)return false;
  selected='';
  show(-1);
  return true;
 }
 $('endPreview').onclick=()=>{
  const button=strip.querySelector('[aria-pressed=true]');
  reset();
  button?.focus({preventScroll:true});
 };
 strip.addEventListener('click',event=>{
  const button=event.target.closest('[data-hour]');
  if(!button||button.disabled)return;
  const previous=selected;
  selected=button.dataset.hour===previous?'':button.dataset.hour;
  show(selected>previous?1:-1);
  // Keep the selected forecast visible without scrolling the entire document
  // to the tapped tile or interrupting a horizontal drag.
  const behavior=reduced.matches?'instant':'smooth';
  const box=button.getBoundingClientRect(),bounds=strip.getBoundingClientRect();
  if(box.left<bounds.left||box.right>bounds.right)strip.scrollBy({left:box.left-bounds.left-(bounds.width-box.width)/2,behavior});
  if(hero.getBoundingClientRect().top<0)window.scrollTo({top:0,behavior});
 });
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!document.querySelector('dialog[open]')&&reset())event.preventDefault();
 });

 function update(weather,city,loading){
  if(place!==city.name||data?.timezone!==weather?.timezone||!weather)selected='';
  place=city.name;
  data=weather;
  readings=hours(data,12);
  if(!data){
   strip.innerHTML='<span class="skeleton"></span>';
  }else{
   const nodes=readings.map((h,i)=>{
    const button=strip.children[i]?.tagName==='BUTTON'?strip.children[i]:document.createElement('button');
    const cond=condition(h.weather_code,h.is_day!==0);
    const time=h.time.slice(11,16),value=temp(h.temperature_2m);
    const label=(data.current.time.slice(0,10)===h.time.slice(0,10)?'今天':'明天')+time+' '+cond.name+' '+value+'°';
    if(button.getAttribute('aria-label')!==label){
     button.className='hour-item';
     button.type='button';
     button.disabled=!finite(h.temperature_2m)||!finite(h.weather_code);
     button.setAttribute('aria-label',label);
     const clock=document.createElement('span'),degrees=document.createElement('strong');
     clock.textContent=time;
     degrees.textContent=value+'°';
     button.innerHTML=icon(cond.icon);
     button.prepend(clock);button.append(degrees);
    }
    button.dataset.hour=h.time;
    return button;
   });
   if(nodes.length!==strip.children.length||nodes[0]!==strip.firstElementChild)strip.replaceChildren(...nodes);
  }
  show(1,loading);
 }
 return {update,reset};
}
