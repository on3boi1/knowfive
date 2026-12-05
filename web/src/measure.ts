// Local, opt-in measurements. No player identifiers, storage or network reporting.
export function measure() {
 const panel=document.createElement('output');
 panel.id='performance-sample';
 panel.hidden=true;
 document.body.appendChild(panel);
 type Interaction={event:string;duration:number;inputDelay:number;processing:number;presentation:number};
 const values={lcpMs:0,cls:0,interactionMs:null as number|null,interactions:0,longTasks:0,
  slowestSample:null as Interaction|null,fps:null as number|null,frameP95Ms:null as number|null,frameCount:0};
 const publish=()=>{panel.textContent=JSON.stringify(values)};
 const events=new Map<number,Interaction>();
 let start=0,last=0,windowShift=0;
 function watch(type:string,read:(entry:PerformanceEntry)=>void,options:Record<string,unknown>={}){
  if(!PerformanceObserver.supportedEntryTypes.includes(type))return;
  const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())read(e);publish()});
  observer.observe({type,buffered:true,...options});
 }
 watch('largest-contentful-paint',e=>{values.lcpMs=Math.round(e.startTime)});
 watch('layout-shift',entry=>{
  const e=entry as PerformanceEntry&{hadRecentInput:boolean;value:number};
  if(e.hadRecentInput)return;
  if(e.startTime-last>=1000||e.startTime-start>=5000){windowShift=0;start=e.startTime}
  last=e.startTime;windowShift+=e.value;values.cls=Math.max(values.cls,windowShift);
 });
 watch('event',entry=>{
  const e=entry as PerformanceEventTiming;
  if(!e.interactionId||e.duration<=(events.get(e.interactionId)?.duration??-1))return;
  const inputDelay=e.processingStart-e.startTime,processing=e.processingEnd-e.processingStart;
  events.set(e.interactionId,{event:e.name,duration:e.duration,inputDelay:Math.round(inputDelay),
   processing:Math.round(processing),presentation:Math.round(Math.max(0,e.duration-inputDelay-processing))});
  const ranked=[...events.values()].sort((a,b)=>b.duration-a.duration);
  values.interactions=ranked.length;values.slowestSample=ranked[0];values.interactionMs=ranked[Math.floor(ranked.length/50)].duration;
 },{durationThreshold:16});
 watch('longtask',()=>{values.longTasks++});
 // Count only a contiguous foreground interval; background throttling must not pollute this sample.
 const intervals:number[]=[];
 let request=0,first:number|undefined,previous:number|undefined;
 function sampleFrame(now:number){
  if(document.hidden)return;
  first??=now;
  if(previous!==undefined)intervals.push(now-previous);
  previous=now;
  if(now-first<12000){request=requestAnimationFrame(sampleFrame);return}
  intervals.sort((a,b)=>a-b);
  values.fps=Math.round(intervals.length*10000/(now-first))/10;
  values.frameCount=intervals.length;
  values.frameP95Ms=Math.round(intervals[Math.floor((intervals.length-1)*.95)]*10)/10;
  publish();document.removeEventListener('visibilitychange',restart);
 }
 function restart(){
  cancelAnimationFrame(request);intervals.length=0;first=previous=undefined;
  if(!document.hidden)request=requestAnimationFrame(sampleFrame);
 }
 document.addEventListener('visibilitychange',restart);
 restart();publish();
}
