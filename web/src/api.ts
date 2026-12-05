export type Candidate={id:string;name:string;symbol:string;image?:string};
export type Clue={index:number;text:string;weight:number;public?:boolean};
export type User={id:string;name:string;guest:boolean;balance?:number};
export type Category={id:string;name:string;division:string;supported:boolean;reason?:string};
export type Meta={categories:Category[];privyAppId?:string;publicRooms:number;rules?:Record<string,unknown>};
export type Session={user:User|null;activeRoom:string|null};
export type Player={id:string;name:string;ready:boolean;bot?:boolean;opened?:boolean;submitted?:boolean};
export type Listing={id:string;seller:string;subject:string;index:number;weight:number;price:number;active:boolean;bought?:boolean};
export type Offer={id:string;from:string;to:string;index:number;weight:number;counterWeight?:number;status:string};
export type Message={id:string;from:string;text:string};
export type Rank={id:string;score:number;rank:number;complete:boolean};
export type Result={rankings:Rank[];identities:Record<string,string>;payout?:number;void?:boolean;reason?:string;predictions?:Record<string,unknown>};
export type Room={code:string;mode:string;category:string;capacity:number;phase:string;deadline:number|null;now:number;commitment?:string;me:string;players:Player[];own:(Candidate&{clues:Clue[]})|null;pool:Candidate[];intel:Record<string,Clue[]>;comparisons:Record<string,string>;boards:Record<string,string[]>;listings:Listing[];offers:Offer[];chat:Message[];leads?:Record<string,{investigate:boolean;compare:boolean}>;used:{investigation:boolean;comparisons:string[];exchanges:number};balance:number;result:Result|null;source?:unknown;asOf?:string|number;openingChoice?:number|null;muted?:string[]};
export type HistoryItem={code:string;category:string;mode:string;at:number;rank:number;score:number;gross:number;net:number};
export type Stats={matches:number;wins:number;losses:number;correctGuesses:number;incorrectGuesses:number;points:number;streak:number;bestStreak:number;rank:number|null;sales:number;purchases:number;byCategory:Record<string,unknown>;winRate:number;accuracy:number};
export type Profile={wallet?:{address:string;current:boolean;pending?:boolean}|null;user:User;stats:Stats;history:HistoryItem[];ledger?:{id:string;at:number;reason:string;delta:number;balance:number}[];weeklyHistory?:unknown[]};
export type Leader={id:string;name:string;points:number;wins:number;matches:number;rank:number};
export type Cycle={id:string;category:string;demo:boolean;openedAt:number;entriesOpen:number;closesAt:number;nextAt:number;poolTotal:number;entries:number;clues:{text:string;weight:number}[];pool:Candidate[];bonusPrompt:string;bonusOptions:string[];status:'revealing'|'open'|'closed';entered:boolean;result:null|{answer:string;winners:unknown[]}};
export class ApiError extends Error{constructor(text:string,readonly status:number){super(text)}}
export async function api<T>(path:string,payload?:unknown):Promise<T>{
 const ctrl=new AbortController();const timer=window.setTimeout(()=>ctrl.abort(),30000);
 try{const resp=await fetch('/api'+path,{method:payload===undefined?'GET':'POST',credentials:'same-origin',signal:ctrl.signal,headers:payload===undefined?{'Accept':'application/json'}:{'Content-Type':'application/json','Accept':'application/json'},body:payload===undefined?undefined:JSON.stringify(payload),cache:'no-store'});
 const json:unknown=await resp.json().catch(()=>null);
 if(!resp.ok||json===null){const err=(json as {error?:unknown}|null)?.error;throw new ApiError(typeof err==='string'?err:'Game service unavailable. Try again shortly.',resp.status)}return json as T;
 }catch(err){if(err instanceof ApiError)throw err;throw new ApiError('Could not reach the game server. Check your connection and retry.',0)}finally{clearTimeout(timer)}
}
