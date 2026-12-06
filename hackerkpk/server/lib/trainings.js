import { Course, Enrollment, ALLOWED_PRICES } from '../models/index.js';

// Each topic becomes a module with a Lesson, a Lab and a Quiz. Lesson content / videos are added later in Admin > Trainings.
const mods = (topics) => topics.map((t, i) => ({
  title: `${i + 1}. ${t}`,
  lessons: [`${i + 1}. ${t} · Lesson`, `${i + 1}. ${t} · Lab`, `${i + 1}. ${t} · Quiz`],
}));

const L1 = [
  'Cybersecurity basics, CIA triad, hacker types', 'Ethics, legal limits and cyber laws (PECA)', 'Lab setup: VirtualBox, Kali Linux',
  'Linux fundamentals and command line', 'Networking: TCP/IP, DNS, HTTP, ports, protocols', 'Windows basics and CMD / PowerShell',
  'OSINT and reconnaissance', 'Nmap scanning and Wireshark basics', 'Web basics: HTML, cookies, sessions, HTTP requests',
  'Password security and social engineering awareness', 'Malware types and defense basics', 'Beginner CTF + final assessment',
];
const L2 = [
  'Pentesting methodology (PTES / OWASP)', 'Burp Suite in depth', 'OWASP Top 10: SQL Injection, XSS, CSRF, IDOR, auth flaws',
  'File upload, SSRF and command injection', 'Network pentesting and Metasploit basics', 'Vulnerability scanning (Nessus / OpenVAS)',
  'Privilege escalation (Linux and Windows)', 'Active Directory basics', 'Wireless security', 'Report writing (professional pentest report)',
  'Hands-on labs (TryHackMe / HackTheBox style)', 'Mid-level CTF + assessment',
];
const L3 = [
  'Red team vs pentest, engagement planning', 'Advanced Active Directory attacks (lab environment)', 'Post-exploitation and lateral movement',
  'API and mobile app security', 'Cloud security basics (AWS / Azure misconfigurations)', 'Evasion and detection concepts (blue team view)',
  'Bug bounty methodology (HackerOne, Bugcrowd)', 'Portfolio, GitHub, LinkedIn and CV building', 'Final exam',
];

// Each level has 3 names used in 3 places: main name (cards), rank title (certificate / LinkedIn), track tag (badge).
export const TRAININGS = [
  {
    slug: 'hacker-essentials', order: 1, level: 'Beginner', pricePKR: 9300,
    title: 'Hacker Essentials', rankTitle: 'Associate Hacker', trackTag: 'Core Hacker Track', shortName: 'Core Hacker',
    tagline: 'Complete foundation training. Real beginning: systems, Linux and network hacking from zero.',
    description: 'Takes a student from zero and builds a strong base in systems, Linux and network hacking. "Associate" means you have entered the field and can do the work.',
    hasProjects: false, hasInternship: false, modules: mods(L1), projects: [], internshipTrack: '',
  },
  {
    slug: 'offensive-hacker', order: 2, level: 'Intermediate', pricePKR: 11300,
    title: 'Offensive Hacker', rankTitle: 'Specialist Hacker', trackTag: 'Advanced Hacker Track', shortName: 'Advanced Hacker',
    tagline: 'Practical penetration testing. Real attack and defense on websites, servers and databases.',
    description: 'Learn to practically hack and penetration-test websites, servers and databases. "Specialist" means deep technical skill: you can break systems and defend them.',
    hasProjects: true, hasInternship: false, modules: mods(L2),
    projects: [{ title: 'Practical Pentest Project', brief: 'Test a lab target and deliver a professional pentest report. Details coming soon.' }], internshipTrack: '',
  },
  {
    slug: 'red-team-hacker', order: 3, level: 'Advanced', pricePKR: 14300,
    title: 'Red Team Hacker', rankTitle: 'Master Hacker', trackTag: 'Principal Hacker Track', shortName: 'Principal Hacker',
    tagline: 'Full-stack hacking + live projects + Bug Bounty + official internship.',
    description: 'Top expert level: live hacking projects on authorized targets, Bug Bounty and a supervised internship with real tasks. "Master" is the highest rank, with training, projects and internship complete.',
    hasProjects: true, hasInternship: true, modules: mods(L3),
    projects: [
      { title: 'Live Hacking Project (authorized targets)', brief: 'Real engagement on an authorized target. Details coming soon.' },
      { title: 'Capstone Project', brief: 'Final project with a full report. Details coming soon.' },
    ],
    internshipTrack: 'Red Team Intern (supervised, real tasks)',
  },
];

let done = false;
// Runs once per server start: creates the 3 trainings if missing and fills in anything that is still empty. Admin edits are never overwritten.
export async function ensureTrainings() {
  if (done) return;
  for (const t of TRAININGS) {
    if (!ALLOWED_PRICES.includes(t.pricePKR)) throw new Error('Bad price on ' + t.slug);
    const existing = await Course.findOne({ slug: t.slug });
    if (!existing) { await Course.create(t); continue; }
    const set = { rankTitle: t.rankTitle, trackTag: t.trackTag, shortName: t.shortName, level: t.level, pricePKR: t.pricePKR, order: t.order, hasProjects: t.hasProjects, hasInternship: t.hasInternship };
    if (!existing.modules?.length) Object.assign(set, { modules: t.modules, projects: t.projects, internshipTrack: t.internshipTrack, tagline: t.tagline, description: t.description, title: t.title });
    await Course.updateOne({ _id: existing._id }, { $set: set });
  }
  // Old 8-course layout: hide if students are enrolled, delete if nobody is.
  const keep = TRAININGS.map((t) => t.slug);
  for (const old of await Course.find({ slug: { $nin: keep } })) {
    if (await Enrollment.exists({ course: old._id })) await Course.updateOne({ _id: old._id }, { published: false });
    else await Course.deleteOne({ _id: old._id });
  }
  done = true;
}
