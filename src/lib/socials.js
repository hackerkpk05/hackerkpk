// Social profiles. Empty url = icon shows but is not clickable.
import { siFacebook, siInstagram, siYoutube, siTiktok, siX, siWhatsapp, siTelegram, siDiscord, siReddit, siThreads, siPinterest, siSnapchat, siTwitch, siBluesky, siTumblr, siVk, siSubstack, siBilibili, siXiaohongshu } from 'simple-icons';

const mk = (key, i, url = '', name) => ({ key, name: name || i.title, hex: i.hex, path: i.path, url });
// Likee, Bigo Live and Snack Video have no icon in the icon library, so they use a lettered badge (colours approximate).
const glyph = (key, name, hex, letter, url) => ({ key, name, hex, glyph: letter, url });

export const SOCIALS = [
  mk('facebook', siFacebook, 'https://www.facebook.com/share/1HPouFqM3Z/'),
  mk('instagram', siInstagram, 'https://www.instagram.com/hackerkpk'),
  mk('youtube', siYoutube, 'https://www.youtube.com/@HACKERKPK05'),
  mk('tiktok', siTiktok, 'https://www.tiktok.com/@.hackerkpk'),
  mk('x', siX, 'https://x.com/HACKERKPK', 'X (Twitter)'),
  mk('telegram', siTelegram, 'https://t.me/hackerkpk05'),
  mk('discord', siDiscord, 'https://discord.gg/hackerkpk'),
  mk('threads', siThreads, 'https://www.threads.com/@hackerkpk'),
  mk('reddit', siReddit, 'https://www.reddit.com/u/HACKERKPK/s/JTX824r7Vz'),
  mk('pinterest', siPinterest, 'https://pin.it/6xu4H0YVc'),
  mk('snapchat', siSnapchat, 'https://www.snapchat.com/add/hackerkpk05'),
  mk('twitch', siTwitch, 'https://www.twitch.tv/hackerkpk'),
  mk('bluesky', siBluesky, 'https://bsky.app/profile/hackerkpk.bsky.social'),
  mk('tumblr', siTumblr, 'https://www.tumblr.com/hackerkpk'),
  mk('vk', siVk, 'https://vk.ru/hackerkpk', 'VK'),
  mk('substack', siSubstack, 'https://hackerkpk.substack.com'),
  mk('bilibili', siBilibili, 'https://b23.tv/StKw3EX'),
  mk('xiaohongshu', siXiaohongshu, 'https://xhslink.com/m/AD7Y5imNA5G', 'Xiaohongshu (RedNote)'),
  glyph('likee', 'Likee', 'FF3B7E', 'L', 'https://l.likee.video/p/i4unT5'),
  glyph('bigo', 'Bigo Live', '00C48C', 'B', 'https://www.bigo.tv/user/174248283'),
  glyph('snack', 'Snack Video', 'FF8A00', 'S', 'https://s.snackvideo.com/u/@hackerkpk/187AfgdC'),
  mk('whatsapp', siWhatsapp, ''),
];
export const VISIBLE_SOCIALS = 5;

// WhatsApp (and other) community links. Paste the invite URLs here when ready.
export const COMMUNITY = {
  channel: '',
  group: '',
  levels: { 'hacker-101': '', 'offensive-hacker': '', 'red-team-hacker': '' },
};
