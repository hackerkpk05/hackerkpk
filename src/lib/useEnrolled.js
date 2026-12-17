import { useEffect, useState } from 'react';
import { useAuth } from './auth';
import { sb } from './supabase';

export const LEVELS = [
  { slug: 'hacker-101', name: 'HACKER 101', tag: 'LEVEL 01', rank: 'Associate Hacker' },
  { slug: 'offensive-hacker', name: 'Offensive Hacker', tag: 'LEVEL 02', rank: 'Specialist Hacker' },
  { slug: 'red-team-hacker', name: 'Red Team Hacker', tag: 'LEVEL 03', rank: 'Master Hacker' },
];

// The signed-in student's enrollments. `top` = index of the highest level they are enrolled in (-1 = none).
export function useEnrolled() {
  const { user } = useAuth();
  const [slugs, setSlugs] = useState(user ? null : []);
  useEffect(() => {
    if (!user) { setSlugs([]); return undefined; }
    let on = true;
    sb.from('enrollments').select('status, trainings(slug)').eq('user_id', user.id).neq('status', 'revoked')
      .then(({ data }) => { if (on) setSlugs((data || []).map((e) => e.trainings?.slug).filter(Boolean)); });
    return () => { on = false; };
  }, [user]);
  const top = slugs ? Math.max(-1, ...LEVELS.map((l, i) => (slugs.includes(l.slug) ? i : -1))) : -1;
  return { user, slugs, top, loading: slugs === null };
}
