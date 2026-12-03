export interface AchievementStats {
  matches?: number; firstMatchWon?: boolean | number; wins?: number; unreadableWins?: number;
  perfectMatches?: number; bestStreak?: number; correctGuesses?: number; sales?: number;
  cryptoWins?: number; nftWins?: number; cultureWins?: number; weeklyWins?: number;
}

const entries = [
  ['genesis', 'Genesis', 'Complete your first match.', 'matches', 1, '#8ce9c4', 'M-39 22 Q-24 1 0 15 Q24 1 39 22 L0 -40 Z M0 -40 V15 M-29 31 L0 43 L29 31'],
  ['first-blood', 'First Blood', 'Win your first match.', 'firstMatchWon', 1, '#ff836a', 'M-35 30 L29 -38 L17 -6 L36 -12 L-18 42 L-7 14 Z'],
  ['unreadable', 'Unreadable', 'Win while every opponent misses your identity.', 'unreadableWins', 1, '#ae9cfe', 'M-42 -17 Q0 -42 42 -17 L32 19 L13 33 L0 26 L-13 33 L-32 19 Z M-28 -3 L-10 4 L-21 9 Z M28 -3 L10 4 L21 9 Z'],
  ['absolute-certainty', 'Absolute Certainty', 'Identify every opponent correctly at 100% confidence.', 'perfectMatches', 1, '#f5d277', 'M0 -40 L34 -18 V18 L0 40 L-34 18 V-18 Z M-22 2 L-6 18 L26 -18'],
  ['unstoppable', 'Unstoppable', 'Win five consecutive matches.', 'bestStreak', 5, '#ff9866', 'M-39 19 L-22 -19 L-13 -19 L-28 19 Z M-18 19 L0 -22 L10 -22 L-7 19 Z M5 19 L21 -20 L39 -20 L22 19 Z'],
  ['master-detective', 'Master Detective', 'Identify 100 opponents correctly.', 'correctGuesses', 100, '#9edff8', 'M14 15 L37 38 L42 32 L20 9 M20 -10 A25 25 0 1 1 -30 -10 A25 25 0 1 1 20 -10 M-17 -10 L-7 -18 L5 -10 L-7 -2 Z'],
  ['information-broker', 'Information Broker', 'Complete 50 eligible clue sales.', 'sales', 50, '#aee3a1', 'M-36 -16 L-18 -27 L0 -16 L-18 -4 Z M0 -16 L18 -27 L36 -16 L18 -4 Z M-18 -4 L0 -15 L18 -4 L0 7 Z M-36 -6 V8 L-18 20 L0 9 L18 20 L36 8 V-6 M0 9 V32 M-18 20 L0 32 L18 20'],
  ['crypto-savant', 'Crypto Savant', 'Win 25 cryptocurrency matches.', 'cryptoWins', 25, '#f5b86b', 'M0 -38 L31 -19 V19 L0 38 L-31 19 V-19 Z M-10 -16 H8 Q25 -9 9 -1 Q25 8 9 16 H-10 Z M-10 -1 H8 M-5 -22 V-16 M4 -22 V-16 M-5 16 V22 M4 16 V22'],
  ['nft-scholar', 'NFT Scholar', 'Win 25 NFT collection matches.', 'nftWins', 25, '#c6a9ef', 'M-38 -13 L0 -32 L38 -13 L0 6 Z M-23 -2 V17 Q0 38 23 17 V-2 M38 -13 V16 M34 22 L38 14 L42 22'],
  ['cultural-icon', 'Cultural Icon', 'Win 25 Culture matches.', 'cultureWins', 25, '#f1a7c5', 'M-35 -14 L0 -36 L35 -14 Z M-27 27 H27 M-34 35 H34 M-21 -8 V21 M-7 -8 V21 M7 -8 V21 M21 -8 V21'],
  ['five-drop-champion', 'Five Drop Champion', 'Win a weekly FIVE DROP competition.', 'weeklyWins', 1, '#ffe08d', 'M-37 -18 L-19 -4 L0 -30 L19 -4 L37 -18 L26 21 H-26 Z M-26 30 H26 M0 -3 L7 5 L0 13 L-7 5 Z']
] as const;

export const achievementCatalog = entries.map(([id,name,description,stat,threshold,color,art], i) => ({
  id, name, description, stat, threshold, color, art, edition: String(i + 1).padStart(2, '0'),
  image: '/api/identity/metadata/' + id + '.svg'
}));

export type Badge = typeof achievementCatalog[number];

export function earnedAchievements(stats: AchievementStats): Set<string> {
  const earned = new Set<string>();
  for (const badge of achievementCatalog) {
    const progress = stats[badge.stat];
    if ((progress === true && badge.stat === 'firstMatchWon') ||
      (typeof progress === 'number' && Number.isSafeInteger(progress) && progress >= badge.threshold)) earned.add(badge.id);
  }
  return earned;
}

export function badgeMetadata(badge: Badge, origin: string) {
  return { name: badge.name, symbol: 'KNOW5', description: badge.description + ' A non-transferable KNOWFIVE achievement.',
    image: origin + badge.image, external_url: origin + '/profile', attributes: [
      { trait_type: 'Series', value: 'Founding Season' }, { trait_type: 'Edition', value: badge.edition },
      { trait_type: 'Achievement', value: badge.id }, { trait_type: 'Transferable', value: 'No' }
    ], properties: { category: 'image', files: [{ uri: origin + badge.image, type: 'image/svg+xml' }] } };
}

/** All artwork, paths and lettering originate in this fixed server-owned catalog. */
export function badgeSvg(b: Badge): string {
  const marks = Array.from({length: 60}, (_, i) => '<path transform="rotate(' + i * 6 + ')" d="M0 -126v' + (i % 5 ? 4 : 10) + '"/>').join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="680" viewBox="0 0 600 680" role="img" aria-label="${b.name} achievement"><defs>
  <radialGradient id="field"><stop stop-color="${b.color}" stop-opacity=".25"/><stop offset="1" stop-color="#131c21"/></radialGradient>
  <linearGradient id="metal" x2=".55" y2="1"><stop stop-color="#fff8e9"/><stop offset=".38" stop-color="${b.color}"/><stop offset="1" stop-color="#445353"/></linearGradient>
  <pattern id="lines" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8 8 0" stroke="#a7c2ba" opacity=".08"/></pattern></defs>
  <rect width="600" height="680" fill="#10191d"/><path d="M30 70 70 30H530l40 40v540l-40 40H70l-40-40Z" fill="url(#field)" stroke="${b.color}" stroke-width="2"/>
  <path d="M38 74 74 38h452l36 36v532l-36 36H74l-36-36Z" fill="url(#lines)" stroke="${b.color}" stroke-opacity=".25"/>
  <g fill="${b.color}" font-family="sans-serif" font-weight="700" letter-spacing="3"><text x="65" y="95" font-size="17">KNOWFIVE</text><text x="535" y="95" font-size="15" text-anchor="end">S1 / ${b.edition}</text></g>
  <g transform="translate(300 302)"><circle r="149" fill="#142025" stroke="${b.color}"/><circle r="140" fill="url(#field)" stroke="${b.color}" stroke-opacity=".55"/>
  <g stroke="${b.color}" stroke-width="1.7">${marks}</g><path d="M0 -104 86 -50v100L0 104l-86-54V-50Z" fill="#15202a" stroke="url(#metal)" stroke-width="4"/>
  <path d="${b.art}" transform="scale(1.8)" fill="none" stroke="url(#metal)" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round"/></g>
  <g fill="${b.color}" text-anchor="middle" font-family="sans-serif"><text x="300" y="516" font-size="13" letter-spacing="5">FOUNDING SEASON</text>
  <text x="300" y="567" font-size="35" font-weight="800">${b.name}</text><text x="300" y="608" font-size="12" letter-spacing="3">ACHIEVEMENT CREDENTIAL</text></g></svg>`;
}
