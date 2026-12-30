// 插画位登记表。
// 场景插画在 assets/images/scenes/（WebP），角色立绘在 assets/images/CA/characters/（WebP）；
// 占位 SVG 与旧立绘（alice.jpg / ophelia.jpg）仍在 assets/images/。替换图片时只改这里。
export const ART = {
  title_bg: 'assets/images/scenes/title_bg.webp',
  // 标题封面（正午语域）：只给标题画面用，序章过场 / 结局仍走 title_bg。
  title_noon: 'assets/images/scenes/title_noon.webp',
  alice: 'assets/images/alice.jpg',
  alice_ca: 'assets/images/CA/characters/alice.webp',
  ophelia_ca: 'assets/images/CA/characters/ophelia.webp',
  ophelia: 'assets/images/ophelia.jpg',
  dream: 'assets/images/scenes/dream.webp',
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
