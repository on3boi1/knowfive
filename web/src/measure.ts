// Opt-in lab measurements. No beacon, persistence or player information.
export function measure(){
 const panel=document.createElement('output');panel.id='performance-sample';panel.hidden=true;document.body.appendChild(panel);
 const values={lcpMs:0,cls:0,interactionMs:null as number|null,interactions:0,longTasks:0};
 const events=new Map<number,number>();
 let start=0,last=0,windowShift=0;
 function watch(type:string,read:(entry:PerformanceEntry)=>void,options:Record<string,unknown>={}){
  if(!PerformanceObserver.supportedEntryTypes.includes(type))return;
  const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())read(e);panel.textContent=JSON.stringify(values)});
  observer.observe({type,buffered:true,...options});
 }
 watch('largest-contentful-paint',e=>{values.lcpMs=Math.round(e.startTime)});
 watch('layout-shift',entry=>{const e=entry as PerformanceEntry&{hadRecentInput:boolean;value:number};if(e.hadRecentInput)return;
  if(e.startTime-last>=1000||e.startTime-start>=5000){windowShift=0;start=e.startTime}
  last=e.startTime;windowShift+=e.value;values.cls=Math.max(values.cls,windowShift)});
 watch('event',entry=>{const e=entry as PerformanceEventTiming;if(!e.interactionId)return;events.set(e.interactionId,Math.max(e.duration,events.get(e.interactionId)||0));
  values.interactions=events.size;values.interactionMs=[...events.values()].sort((a,b)=>b-a)[Math.floor(events.size/50)]},{durationThreshold:16});
 watch('longtask',()=>{values.longTasks++});panel.textContent=JSON.stringify(values);
}
