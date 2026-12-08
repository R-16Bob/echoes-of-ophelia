// 插画位登记表。
// 先由占位图填充；替换真实图片时只改这里，或直接把同名文件覆盖到 assets/images/。
export const ART = {
  title_bg: 'assets/images/title_bg.png',
  alice: 'assets/images/alice.jpg',
  alice_ca: 'assets/images/alice_CA_0.png',
  ophelia_ca: 'assets/images/ophelia_CA_0.png',
  ophelia: 'assets/images/ophelia.jpg',
  gate: 'assets/images/gate.svg',
  hall: 'assets/images/hall.svg',
  council: 'assets/images/council.svg',
  club: 'assets/images/club.svg',
  music: 'assets/images/music.svg',
  saferoom: 'assets/images/saferoom.svg',
  event_default: 'assets/images/event_default.svg',
  enemy_crawler: 'assets/images/enemy_crawler.svg',
  enemy_doll: 'assets/images/enemy_doll.svg',
  enemy_chorus: 'assets/images/enemy_chorus.svg',
  card_madness: 'assets/images/card_madness.svg',
  card_virtue: 'assets/images/card_virtue.svg',
};

export function artOf(key) {
  return ART[key] || ART.event_default;
}
