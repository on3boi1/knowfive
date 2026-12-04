// A profile can mention other collections. Require the canonical ID as well as the supporting words.
type Reading = readonly [ids:readonly string[], field:string, passage:RegExp, fact:string];
const readings:Reading[]=[
 [['cryptopunks','solana-monkey-business','chimpers','moonbirds'],'medium',/pixel/i,'Look for pixel artwork.'],
 [['azuki','milady-maker'],'medium',/anime/i,'The portraits draw on anime.'],
 [['pudgy-penguins','doodles-official'],'medium',/hand[- ]drawn/i,'Hand-drawn elements give the characters their look.'],
 [['meebits'],'medium',/voxel/i,'The characters are built from three-dimensional pixels.'],
 [['mad-lads'],'subject',/illustrated humans/i,'Illustrated human characters appear on the cards.'],
 [['pudgy-penguins'],'subject',/cartoon penguins/i,'Its cartoon characters are seabirds.'],
 [['cryptopunks'],'subject',/zombies.*apes.*alien/i,'Zombies, apes and aliens appear alongside human portraits.'],
 [['milady-maker'],'subject',/street-style tribes/i,'Street fashion inspired the characters.'],
 [['fidenza-by-tyler-hobbs'],'subject',/structured curves and blocks/i,'Curves and blocks form abstract compositions.'],
 [['cryptopunks','azuki','milady-maker','mad-lads','bored-ape-yacht-club'],'use',/profile picture|pfp/i,'Collectors use the artwork as profile pictures.'],
 [['mad-lads'],'mechanic',/executable scripts/i,'The collectible can run code.'],
 [['autoglyphs'],'mechanic',/on.chain.*generative art/i,'The art is generated on the blockchain itself.'],
 [['meebits','fidenza-by-tyler-hobbs','chromie-squiggle-by-snowfro','autoglyphs'],'process',/generative|algorithm/i,'An algorithm helps generate the artwork.'],
 [['chromie-squiggle-by-snowfro','fidenza-by-tyler-hobbs','meridian-by-matt-deslauriers'],'platform',/Art Blocks/i,'It belongs to the Art Blocks catalogue.'],
 [['chromie-squiggle-by-snowfro'],'history',/launched in 2020 by Erick Calderon/i,'The artist also founded Art Blocks.'],
 [['nodemonkes','bitcoin-shrooms','bitcoin-puppets','taproot-wizards','ordinal-maxi-biz-omb'],'medium',/ordinals?|inscriptions?/i,'Look for an inscription on Bitcoin.'],
 [['azuki'],'mechanic',/Dutch Auction/i,'The public mint used a Dutch auction.'],
 [['pudgy-penguins','milady-maker'],'history',/launched (?:on \d+ \w+ |in \w+ )2021/i,'The collection made its debut in 2021.']
];
export function collectionFacts(id:string,description:string){
 const facts:Record<string,string>={};
 for(const [ids,field,passage,fact] of readings)if(ids.includes(id)&&passage.test(description))facts['collection_'+field]=fact;
 return facts;
}

