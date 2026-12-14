// Fill in the URLs when the profiles are ready. An empty url renders a non-clickable icon.
import { siFacebook, siInstagram, siYoutube, siTiktok, siX, siWhatsapp, siTelegram, siDiscord, siGithub, siReddit, siMedium, siTwitch, siSnapchat, siThreads, siPinterest } from 'simple-icons';

const LINKEDIN = { title: 'LinkedIn', hex: '0A66C2', path: 'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z' };

const mk = (key, i, url = '') => ({ key, name: i.title, hex: i.hex, path: i.path, url });
export const SOCIALS = [
  mk('facebook', siFacebook), mk('instagram', siInstagram), mk('youtube', siYoutube), mk('tiktok', siTiktok), mk('x', { ...siX, title: 'X (Twitter)' }),
  mk('whatsapp', siWhatsapp), mk('telegram', siTelegram), mk('discord', siDiscord), mk('github', siGithub), mk('linkedin', LINKEDIN),
  mk('reddit', siReddit), mk('medium', siMedium), mk('twitch', siTwitch), mk('snapchat', siSnapchat), mk('threads', siThreads), mk('pinterest', siPinterest),
];
export const VISIBLE_SOCIALS = 5;

// WhatsApp (and other) community links. Paste the invite URLs here when ready.
export const COMMUNITY = {
  channel: '',  // WhatsApp Channel: learning + resources, open to anyone
  group: '',    // Free open WhatsApp group
  levels: { 'hacker-101': '', 'offensive-hacker': '', 'red-team-hacker': '' }, // private groups per training (we add students)
};
