import credit from '../../src/data/culture-art.json';
import {examples} from './cards';
import {coin,e,safeExternal} from './ui';
export function imageCredits(){const entries=credit as Record<string,{author:string;source:string;license:string;licenseUrl:string;change:string}>;
 return `<p>Crypto logos and collection images identify their respective projects. Identity images and market information are supplied by CoinGecko. ${coin()}</p><div class="credit-list">${examples.filter(x=>entries[x.id]).map(c=>{const a=entries[c.id];return `<p><b>${e(c.name)}</b><br>${e(a.author)} · <a href="${safeExternal(a.source)}" target="_blank" rel="noopener">Original file</a> · ${a.licenseUrl?`<a href="${safeExternal(a.licenseUrl)}" target="_blank" rel="noopener">${e(a.license)}</a>`:e(a.license)}. ${e(a.change)}</p>`}).join('')}</div>`;
}
