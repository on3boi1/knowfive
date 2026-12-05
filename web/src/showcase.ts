export function canRotate(home:boolean,paused:boolean,hovered:boolean,inspected:number|null,hidden:boolean){
 return home&&!paused&&!hovered&&inspected===null&&!hidden;
}
export function nextInspection(current:number|null,mode:'hover'|'pinned'|null,tapped:number){
 return mode==='pinned'&&current===tapped?null:tapped;
}
