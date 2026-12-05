export const openingLine='Guess their crypto identity before they guess yours.';
export const overview='Everyone gets a different secret crypto card with five clues. Use their clues to guess their cards. Better guesses earn more points.';
const steps=[
 ['Get your card','Only you can see your identity and its five clues. Everyone can see the same list of possible answers.'],
 ['Work out theirs','Reveal one clue about yourself. Investigate for free, trade clues with a rival, or buy a clue with game credits. Cross off identities that no longer fit.'],
 ['Make your guess','Choose an identity and confidence for each rival. Correct guesses earn points. A miss costs half your confidence. Finish every guess to qualify, then highest score wins. Faster submissions break ties.']
];
export function introduction(){return `<section class="learn-first width" aria-labelledby="learn-title"><h2 id="learn-title">One secret identity. Five clues. Outsmart everyone.</h2><ol class="learn-steps">${steps.map(([title,body])=>`<li><h3>${title}</h3><p>${body}</p></li>`).join('')}</ol><details class="worked-example" open><summary>Example round · You hold Bitcoin</summary><div><p>Your opponent could hold Ethereum, Solana, Dogecoin or another card. Their first clue says the coin launched in <strong>2013</strong>. A second says its mascot is a <strong>Shiba Inu</strong>.</p><p><strong>Your guess is Dogecoin.</strong> At 100% confidence you earn 100 points if correct or lose 50 if wrong. Choose 25% when unsure to risk only 12½ points.</p></div></details><p class="learn-source">Crypto facts come from CoinGecko and cited project records. KNOW Credits are simulated and have no monetary value.</p></section>`}
export function phaseTip(phase:string,tool:string){
 if(phase==='OPENING')return 'Choose one of your five clues to reveal to everyone. A clue that fits several possible identities gives less away.';
 if(phase==='PREDICTION')return 'Guess every opponent’s identity. Higher confidence earns more points if you are right and costs more if you are wrong.';
 if(phase!=='INVESTIGATION')return '';
 if(tool==='offers')return 'Trade a clue without spending credits. Both players see the clue strengths. The words stay hidden until both agree.';
 if(tool==='market')return 'Buy a clue that could rule out an answer, or sell a private clue you own. Sales change your credits. Only guesses earn points.';
 return 'Investigate for one free private clue. Compare to learn how their card relates to yours. Cross off identities that no longer fit.';
}
