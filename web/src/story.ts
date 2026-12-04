import {cardFront,examples} from './cards';
import {e,icon} from './ui';

const chapters=[
 ['Draw your identity.','Open a pack. Only you can see the identity and its five clues. Everyone gets the same candidate list.'],
 ['Choose what to reveal.','Share one opening clue with the table. Then offer a private clue in exchange for one of theirs. Both players must agree.'],
 ['Investigate a rival.','Investigate once to uncover another clue. Compare identities and rule out candidates on your own board.'],
 ['Put a price on a clue.','List verified intelligence for simulated KNOW Credits. A buyer sees its contents after the purchase.'],
 ['Lock your prediction.','Choose an identity and a confidence level for each opponent. Lock them together before the clock runs out.'],
 ['Turn the cards.','A correct call earns its confidence in points. A miss costs half. The final reveal lets you check each clue and its source.']
] as const;
const candidates=[['Bitcoin','bitcoin'],['Ethereum','ethereum'],['Solana','solana']];

export function matchStory(){
 const card=examples[0];
 return `<section class="match-story" aria-labelledby="story-heading"><div class="story-width">
  <header class="story-heading"><div><p class="micro"><span class="cuts" aria-hidden="true"></span> How to play</p><h2 id="story-heading">Read the table.</h2></div>
  <a href="#tables" class="story-skip" data-act="to-tables">Skip to tables ${icon('next')}</a></header>
  <div class="story-flow"><div class="story-board" data-story-state="0" role="img" aria-label="Guided example. A private Bitcoin identity card.">
   <div class="story-marks"><span>Guided example</span><span data-story-count>01 / 06</span></div>
   <div class="story-floor" aria-hidden="true"></div><div class="lesson-card" aria-hidden="true"><div class="lesson-turn"><div class="lesson-front">${cardFront(card,card.category,'gallery')}</div><div class="lesson-back"><i class="cuts"></i></div></div></div>
   <div class="lesson-note" aria-hidden="true"><span data-note-label>Private hand</span><strong data-note-text>Five sealed clues</strong><i class="note-shutter"></i></div>
   <div class="lesson-pool" aria-hidden="true">${candidates.map(([name,id])=>`<span><img src="/identities/${id}.webp" alt="" loading="lazy">${name}<i></i></span>`).join('')}</div>
   <div class="lesson-payment" aria-hidden="true">${icon('compare')} 0.30 KNOW</div><div class="lesson-lock" aria-hidden="true">${icon('lock')} Bitcoin <b>75%</b></div>
   <div class="lesson-result" aria-hidden="true">${icon('check')} Correct <b>+75 pts</b></div>
  </div><ol class="story-chapters">${chapters.map(([title,body],i)=>`<li data-chapter="${i}"><div class="chapter-index">0${i+1}</div><div><h3>${e(title)}</h3><p>${e(body)}</p></div></li>`).join('')}</ol></div>
 </div></section>`;
}

const captions=[
 ['Private hand','Five sealed clues','A private Bitcoin identity card.'],
 ['Opening clue','The block reward falls roughly every four years.','An opening clue is unsealed and passed across the table.'],
 ['Investigation','Miners compete to add each block.','The mining clue rules out Ethereum and Solana in this example.'],
 ['Purchased clue','Its smallest unit is a satoshi.','A simulated 0.30 KNOW purchase discloses a verified clue.'],
 ['Prediction','Locked before the deadline.','Bitcoin is locked at 75% confidence.'],
 ['Verified identity','Bitcoin','The identity turns over. A correct 75% call earns 75 points.']
] as const;

export function observeStory(){
 const board=document.querySelector<HTMLElement>('.story-board');
 const chapters=Array.from(document.querySelectorAll<HTMLElement>('[data-chapter]'));
 if(!board||!chapters.length)return ()=>{};
 const label=board.querySelector<HTMLElement>('[data-note-label]')!,body=board.querySelector<HTMLElement>('[data-note-text]')!,counter=board.querySelector<HTMLElement>('[data-story-count]')!;
 let state=-1;
 function choose(index:number){
  if(index===state||!board)return;
  state=index;board.dataset.storyState=String(index);
  label.textContent=captions[index][0];body.textContent=captions[index][1];counter.textContent='0'+(index+1)+' / 06';
  board.setAttribute('aria-label','Guided example. '+captions[index][2]);
  chapters.forEach((chapter,i)=>chapter.classList.toggle('reading',i===index));
 }
 function nearest(){
  const line=window.innerHeight*(window.innerWidth<=700?.60:.48);
  let index=0;
  for(let i=1;i<chapters.length;i++)if(chapters[i].getBoundingClientRect().top<=line)index=i;
  choose(index);
 }
 let frame=0;
 function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;nearest()})}
 const flow=board.parentElement!;
 const observer=new IntersectionObserver(entries=>{
  if(entries[0].isIntersecting)window.addEventListener('scroll',schedule,{passive:true});
  else window.removeEventListener('scroll',schedule);
  schedule();
 });
 observer.observe(flow);window.addEventListener('resize',schedule);nearest();
 return ()=>{observer.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);cancelAnimationFrame(frame)};
}
