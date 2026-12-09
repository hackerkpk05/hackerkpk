import { sb, q, invoke } from './supabase';

let trainingsCache = null;
export const getTrainings = async (fresh) => {
  if (!fresh && trainingsCache) return trainingsCache;
  trainingsCache = await q(sb.from('trainings').select('*').order('level'));
  return trainingsCache;
};

let settingsCache = null;
export const getSettings = async () => {
  if (settingsCache) return settingsCache;
  const rows = await q(sb.from('website_settings').select('key, value').eq('is_public', true));
  settingsCache = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return settingsCache;
};
export const clearSettingsCache = () => { settingsCache = null; trainingsCache = null; };

export const usdFor = (pricePkr, rate) => (rate > 0 ? (Math.ceil((pricePkr / rate) * 100) / 100).toFixed(2) : null);

let ppStatus = null;
export const paypalStatus = async () => {
  if (ppStatus) return ppStatus;
  try { ppStatus = await invoke('paypal', { action: 'status' }); } catch { ppStatus = { configured: false, unreachable: true }; }
  return ppStatus;
};

export const myEnrollments = async (uid) => q(sb.from('enrollments').select('*, trainings(*)').eq('user_id', uid).order('enrolled_at'));
