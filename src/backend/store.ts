import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {RULES,requireGame} from './rules.ts';
import type {Match, MatchIO} from './match.ts';

export type Actor={id:string;name:string;guest:number};
export const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
export class Store implements MatchIO {
  sql:SqlStorage;
  constructor(sql:SqlStorage){
    this.sql=sql;
    sql.exec(`
      CREATE TABLE IF NOT EXISTS actors(id TEXT PRIMARY KEY,name TEXT NOT NULL,guest INTEGER NOT NULL,principal TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT NOT NULL,expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS wallets(id TEXT PRIMARY KEY,balance INTEGER NOT NULL CHECK(balance>=0));
      CREATE TABLE IF NOT EXISTS transfers(id TEXT PRIMARY KEY,src TEXT NOT NULL,dst TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),reason TEXT NOT NULL,at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS debit ON transfers(src,at);
      CREATE INDEX IF NOT EXISTS credit ON transfers(dst,at);
      CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,phase TEXT NOT NULL,mode TEXT NOT NULL,category TEXT NOT NULL,capacity INTEGER NOT NULL,realm TEXT NOT NULL,deadline INTEGER NOT NULL,body TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS queue ON rooms(phase,mode,category,capacity,realm);
      CREATE INDEX IF NOT EXISTS due ON rooms(deadline);
      CREATE TABLE IF NOT EXISTS members(code TEXT NOT NULL,uid TEXT NOT NULL,active INTEGER NOT NULL,PRIMARY KEY(code,uid));
      CREATE UNIQUE INDEX IF NOT EXISTS busy ON members(uid) WHERE active=1;
      CREATE TABLE IF NOT EXISTS actions(code TEXT,uid TEXT,key TEXT,body TEXT,PRIMARY KEY(code,uid,key));
      CREATE TABLE IF NOT EXISTS results(code TEXT,uid TEXT,category TEXT,mode TEXT,ranked INTEGER,rank INTEGER,score2 INTEGER,correct INTEGER,incorrect INTEGER,gross INTEGER,net INTEGER,at INTEGER,PRIMARY KEY(code,uid));
      CREATE INDEX IF NOT EXISTS performance ON results(uid,at);
      CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY,uid TEXT,kind TEXT,body TEXT,at INTEGER);
      CREATE TABLE IF NOT EXISTS comparison_history(uid TEXT,category TEXT,families TEXT NOT NULL,PRIMARY KEY(uid,category));
      CREATE TABLE IF NOT EXISTS rates(key TEXT PRIMARY KEY,window INTEGER,n INTEGER);
    `);
  }
  rows<T>(query:string,...args:(string|number|null)[]):T[]{return this.sql.exec(query,...args).toArray() as T[];}
  one<T>(query:string,...args:(string|number|null)[]):T|undefined{return this.rows<T>(query,...args)[0];}
  balance=(id:string)=>this.one<{balance:number}>('SELECT balance FROM wallets WHERE id=?',id)?.balance??0;
  pay=(src:string,dst:string,amount:number,reason:string,id:string)=>{
    requireGame(Number.isSafeInteger(amount)&&amount>0&&src!==dst,'Invalid credit transfer.');
    const old=this.one<{src:string;dst:string;amount:number}>('SELECT src,dst,amount FROM transfers WHERE id=?',id);
    if(old){requireGame(old.src===src&&old.dst===dst&&old.amount===amount,'Transfer conflict.',409);return;}
    if(src!=='issuance'){requireGame(this.balance(src)>=amount,'Insufficient available KNOW Credits.',409);this.sql.exec('UPDATE wallets SET balance=balance-? WHERE id=?',amount,src);}
    this.sql.exec('INSERT INTO wallets VALUES(?,?) ON CONFLICT(id) DO UPDATE SET balance=balance+excluded.balance',dst,amount);
    this.sql.exec('INSERT INTO transfers VALUES(?,?,?,?,?,?)',id,src,dst,amount,reason,Date.now());
  };
  actor(name:string,principal:string|null=null):Actor{
    const existing=principal&&this.one<Actor>('SELECT id,name,guest FROM actors WHERE principal=?',principal);
    if(existing)return existing;
    const id=randomUUID(),guest=Number(!principal);
    this.sql.exec('INSERT INTO actors VALUES(?,?,?,?)',id,name,guest,principal);
    this.pay('issuance',id,RULES.grant,'welcome','grant:'+id);return {id,name,guest};
  }
  session(id:string,expires:number){const token=randomBytes(32).toString('hex');this.sql.exec('INSERT INTO sessions VALUES(?,?,?)',hash(token),id,expires);return token;}
  authenticate(token:string,now:number){return this.one<Actor>('SELECT a.id,a.name,a.guest FROM sessions s JOIN actors a ON a.id=s.uid WHERE s.token=? AND s.expires>?',hash(token),now);}
  active(id:string){return this.one<{code:string}>('SELECT code FROM members WHERE uid=? AND active=1',id)?.code??null;}
  room(code:string){const r=this.one<{body:string}>('SELECT body FROM rooms WHERE code=?',code);requireGame(r,'Room not found.',404);return JSON.parse(r.body) as Match;}
  save(m:Match){
    this.sql.exec('INSERT INTO rooms VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET phase=excluded.phase,deadline=excluded.deadline,body=excluded.body',m.code,m.phase,m.mode,m.category,m.capacity,m.realm,m.deadline,JSON.stringify(m));
    for(const p of m.seats)this.sql.exec('INSERT INTO members VALUES(?,?,?) ON CONFLICT(code,uid) DO UPDATE SET active=excluded.active',m.code,p.id,Number(!p.forfeited&&!['CANCELLED','COMPLETE'].includes(m.phase)));
  }
  recentComparisons=(id:string,category:string):string[]=>{
    const r=this.one<{families:string}>('SELECT families FROM comparison_history WHERE uid=? AND category=?',id,category);
    return r?JSON.parse(r.families):[];
  };
  rememberComparison=(id:string,category:string,family:string)=>{
    const history=[family,...this.recentComparisons(id,category)].slice(0,6);
    this.sql.exec('INSERT INTO comparison_history VALUES(?,?,?) ON CONFLICT(uid,category) DO UPDATE SET families=excluded.families',id,category,JSON.stringify(history));
  };
  record=(m:Match)=>{
    if(!m.result||m.result.void)return;
    for(const r of m.result.rankings)this.sql.exec('INSERT OR IGNORE INTO results VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',m.code,r.id,m.category,m.mode,Number(m.realm==='registered'&&m.mode!=='practice'),r.rank,r.score2,r.correct,r.incorrect,r.gross,r.net,m.result.at);
  };
  limited(key:string,window:number,limit:number){
    this.sql.exec('INSERT INTO rates VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET n=CASE WHEN window=excluded.window THEN n+1 ELSE 1 END,window=excluded.window',key,window);
    requireGame(this.one<{n:number}>('SELECT n FROM rates WHERE key=?',key)!.n<=limit,'Please slow down and try again.',429);
  }
  leaders(category=''){
    return this.rows<{id:string;name:string;points:number;wins:number;matches:number;rank:number}>(`SELECT a.id,a.name,SUM(r.score2)/2.0 points,SUM(r.rank=1) wins,COUNT(*) matches,ROW_NUMBER() OVER(ORDER BY SUM(r.score2) DESC,SUM(r.rank=1) DESC,a.id) rank FROM results r JOIN actors a ON a.id=r.uid WHERE r.ranked=1 AND (?='' OR r.category=?) GROUP BY a.id ORDER BY rank LIMIT 100`,category,category);
  }
  profile(a:Actor,priv:boolean){
    const history=this.rows<{code:string;category:string;mode:string;rank:number;score:number;correct:number;incorrect:number;gross:number;net:number;at:number}>('SELECT code,category,mode,rank,score2/2.0 score,correct,incorrect,gross,net,at FROM results WHERE uid=? AND (ranked=1 OR ?=1) ORDER BY at DESC,code',a.id,a.guest);
    const matches=history.length,wins=history.filter(r=>r.rank===1).length,correctGuesses=history.reduce((v,r)=>v+r.correct,0),incorrectGuesses=history.reduce((v,r)=>v+r.incorrect,0);
    const ledger=priv?this.rows('SELECT id,at,reason,CASE WHEN dst=? THEN amount ELSE -amount END delta FROM transfers WHERE src=? OR dst=? ORDER BY at DESC,rowid DESC LIMIT 120',a.id,a.id,a.id):[];
    const byCategory:Record<string,{wins:number;matches:number;points:number}>={};let bestStreak=0,streak=0;
    for(const r of [...history].reverse()){const c=byCategory[r.category]??={wins:0,matches:0,points:0};c.matches++;c.wins+=Number(r.rank===1);c.points+=r.score;streak=r.rank===1?streak+1:0;bestStreak=Math.max(bestStreak,streak);}
    const market=(field:'src'|'dst')=>this.one<{n:number}>('SELECT COUNT(*) n FROM transfers WHERE reason=\'market\' AND '+field+'=?',a.id)!.n;
    return {user:{id:a.id,name:a.name,guest:!!a.guest,...(priv?{balance:this.balance(a.id)}:{})},stats:{matches,wins,losses:matches-wins,correctGuesses,incorrectGuesses,points:history.reduce((v,r)=>v+r.score,0),streak,bestStreak,byCategory,rank:this.leaders().find(r=>r.id===a.id)?.rank??null,sales:market('dst'),purchases:market('src'),winRate:matches?wins/matches*100:0,accuracy:correctGuesses?100*correctGuesses/(correctGuesses+incorrectGuesses):0},history:priv?history.slice(0,100):[],ledger,weeklyHistory:priv&&this.one("SELECT name FROM sqlite_master WHERE type='table' AND name='weeks'")?this.rows("SELECT w.id,w.category,e.at,e.payout,CASE WHEN w.result IS NULL THEN 'Entered' ELSE 'Settled' END status FROM entries e JOIN weeks w ON w.id=e.cycle WHERE e.uid=? ORDER BY e.at DESC LIMIT 100",a.id):[]};
  }
}
