import {introduction,openingLine,overview} from './learn';
import type {Session} from './api';
import {cardGallery,examples} from './cards';
import {logo,icon,coin,e} from './ui';
import {matchStory} from './story';
const navItems=[['home','Home','home'],['arena','Arena','arena'],['five-drop','Five Drop','drop'],['leaderboard','Rankings','rankings']];
const nav=(route:string)=>navItems.map(([id,label,glyph])=>`<a href="#${id}" ${route===id||id==='arena'&&route==='room'?'aria-current="page"':''}>${icon(glyph)}<span>${label}</span></a>`).join('');
export const mobileLinks=(route:string)=>`<nav class="menu-list" aria-label="Menu">${nav(route)}<a href="#profile">${icon('person')}Player profile</a><button class="linkish" data-act="how">${icon('book')}How to play</button></nav>`;
export function navigation(route:string,s:Session|null,theme:string){return `<header class="mast"><div class="width mast-row"><a class="brand" href="#home" aria-label="KNOWFIVE home">${logo()}</a><nav class="desktop-nav" aria-label="Main navigation">${nav(route)}</nav><div class="nav-tools"><button type="button" class="utility-button theme" data-act="theme" aria-label="Switch to ${theme==='dark'?'light':'dark'} theme">${icon(theme==='dark'?'sun':'moon')}</button><a class="identity-link" href="#profile" aria-label="Player profile">${icon('person')}<span>${e(s?.user?.name||'Sign in')}</span></a><button class="utility-button mobile-menu" data-act="menu" aria-label="Open menu" aria-haspopup="dialog"><i></i><i></i><i></i></button></div></div></header>`}
export function foot(){return `<footer class="foot"><div class="width foot-top"><a href="#home" aria-label="KNOWFIVE home">${logo()}</a><div><button class="linkish" data-act="how">How to play</button><button class="linkish" data-act="rules">Edition rules</button><button class="linkish" data-act="credits">Image credits</button><button class="linkish" data-act="privacy">Privacy</button><button class="linkish" data-act="feedback">Feedback</button></div></div><div class="width foot-bottom"><span>Hackathon edition · Simulated KNOW Credits have no monetary value.</span>${coin()}</div></footer>`}
const worlds = [
 ['cryptocurrencies','Cryptocurrencies','diamond'], ['nfts','NFT collections','layers'],
 ['events','Crypto events','clock'], ['memecoins','Memecoins','eye'], ['protocols','Blockchains & protocols','globe']
] as const;

export function home(active:number) {
 const card=examples[active];
 return `<section class="vault" data-world="${card.category}" aria-labelledby="hero-heading">
  <header class="opening-briefing width"><div><p class="micro">2–3 players · 3–5 minutes · No wallet needed</p><h2>${openingLine}</h2><p>${overview}</p></div><button class="button primary" data-act="play-now">${icon('play')} Start playing</button></header>
  <div class="vault-scene">
   <div class="scene-plates" aria-hidden="true">${worlds.map(([id])=>`<div class="world-plate" data-scenery="${id}"></div>`).join('')}</div>
   <div class="vault-heading"><p class="micro"><span class="cuts" aria-hidden="true"></span> Competitive crypto deduction</p>
    <h1 id="hero-heading">Five clues<span>.</span><span class="sr-only"> One truth.</span></h1></div>
   <section class="display-case" tabindex="0" aria-roledescription="carousel" aria-label="Five collectible cards, three identities and two clue dossiers">
    <div class="cast-shadow" aria-hidden="true"></div><div class="exhibit-stack">${cardGallery()}</div>
   </section>
   <div class="stage-controls"><span class="file-counter"><span data-gallery-position>01 / 05</span><i></i><span data-gallery-label>Cryptocurrency</span></span>
   <button class="inspect-deeper" data-act="inspect-art">Full dossier</button><button class="inspect-close" data-act="dismiss-art" aria-label="Close card inspection">${icon('close')} Close</button>
   <button class="motion-switch" data-act="pause-art" data-motion-toggle aria-label="Pause showcase">Ⅱ</button></div>
  </div>
  <div class="entry-strip"><div class="entry-title"><h2>One truth<span>.</span></h2><p>Reveal, trade, buy or sell clues before you submit your guess.</p></div>
   <div class="entry-actions"><button class="button primary play-cut" data-act="play-now">${icon('play')} Play now</button><a class="arena-link" href="#arena">Multiplayer arena ${icon('next')}</a><small>Instant guest practice · No wallet needed</small></div></div>
 </section>
 ${introduction()}
 ${matchStory()}
 <section id="tables" class="width playbill" aria-labelledby="playbill-title"><div class="bill-heading"><h2 id="playbill-title">Choose your table.</h2><button class="linkish with-icon" data-act="how">${icon('book')} How to play</button></div>
 <a class="bill-entry" href="#arena"><span class="bill-seal duel-seal" aria-hidden="true"><i></i><i></i></span><span><small>Head to head</small><strong>The Arena</strong></span><p>Two or three players. Buy, sell or exchange clues before the final call.</p>${icon('next')}</a>
 <a class="bill-entry" href="#five-drop"><span class="bill-seal drop-seal" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span><small>Weekly competition</small><strong>Five Drop</strong></span><p>A new clue each weekday. Make one prediction per category.</p>${icon('next')}</a>
 <div class="expansion"><span class="exp-emblem">${icon('lock')}</span><div><strong>Culture division</strong><p>Music, film, sports and general knowledge</p></div><span class="coming">Coming soon</span></div><div class="bill-credit">${coin()}</div></section>`;
}
