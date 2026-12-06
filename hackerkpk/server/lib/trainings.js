import { Course, Enrollment, ALLOWED_PRICES } from '../models/index.js';

// [topic, what you learn (one line), 3 key points]. Each topic becomes a module with a Lesson, a Lab and a Quiz.
const mod = (i, [t, summary, topics]) => ({
  title: `${i + 1}. ${t}`, summary, topics,
  lessons: [`${i + 1}. ${t} · Lesson`, `${i + 1}. ${t} · Lab`, `${i + 1}. ${t} · Quiz`],
});
const mods = (list) => list.map((m, i) => mod(i, m));

const L1 = [
  ['Cybersecurity basics, CIA triad, hacker types', 'Understand what security really protects and who attacks it.', ['Confidentiality, Integrity, Availability', 'White, grey and black hat hackers', 'Common attacks and how they start']],
  ['Ethics, legal limits and cyber laws (PECA)', 'Learn exactly where legal hacking ends and crime begins.', ['Permission, scope and rules of engagement', 'Pakistan cyber crime law (PECA) basics', 'Responsible disclosure']],
  ['Lab setup: VirtualBox, Kali Linux', 'Build your own safe practice lab at home.', ['Install VirtualBox and Kali Linux', 'Snapshots and isolated networks', 'Vulnerable practice machines']],
  ['Linux fundamentals and command line', 'Become comfortable in the terminal, where hackers work.', ['Files, users and permissions', 'Core commands, pipes and scripts', 'Package and process management']],
  ['Networking: TCP/IP, DNS, HTTP, ports, protocols', 'Know how data travels so you can see where it breaks.', ['OSI and TCP/IP models, IP addressing', 'DNS, HTTP/HTTPS, ports and services', 'Packets, handshakes and firewalls']],
  ['Windows basics and CMD / PowerShell', 'Understand Windows systems from the attacker and defender side.', ['Users, services and the registry', 'CMD and PowerShell essentials', 'Windows logs and security settings']],
  ['OSINT and reconnaissance', 'Collect information on a target using only public sources.', ['Search operators and public records', 'Domains, subdomains and metadata', 'Building a recon report']],
  ['Nmap scanning and Wireshark basics', 'Discover hosts and services, then read the traffic.', ['Host discovery and port scans with Nmap', 'Service and version detection', 'Capture and filter packets in Wireshark']],
  ['Web basics: HTML, cookies, sessions, HTTP requests', 'Learn how websites work before learning how they break.', ['HTML, forms and HTTP methods', 'Cookies, sessions and tokens', 'Inspecting requests in the browser']],
  ['Password security and social engineering awareness', 'See how accounts are really lost and how to stop it.', ['Hashing, cracking basics and wordlists', 'Phishing and pretexting', 'MFA and password managers']],
  ['Malware types and defense basics', 'Recognise malware families and basic defenses.', ['Viruses, trojans, ransomware, spyware', 'Safe analysis in a lab', 'Antivirus, updates and backups']],
  ['Beginner CTF + final assessment', 'Prove your skills in a capture-the-flag challenge.', ['Solve beginner CTF challenges', 'Write down your steps', 'Final assessment for your certificate']],
];
const L2 = [
  ['Pentesting methodology (PTES / OWASP)', 'Follow the same process professional testers use.', ['Scoping, recon, exploitation, reporting', 'PTES and OWASP testing guides', 'Rules of engagement and legal papers']],
  ['Burp Suite in depth', 'Master the main tool for web application testing.', ['Proxy, Repeater and Intruder', 'Scanning and extensions', 'Finding bugs by editing requests']],
  ['OWASP Top 10: SQL Injection, XSS, CSRF, IDOR, auth flaws', 'Exploit and fix the most common web vulnerabilities.', ['SQL injection and XSS', 'CSRF, IDOR and broken access control', 'Authentication and session flaws']],
  ['File upload, SSRF and command injection', 'Go deeper into server-side attacks.', ['Unsafe file uploads', 'Server-side request forgery', 'OS command injection']],
  ['Network pentesting and Metasploit basics', 'Attack a network and learn the Metasploit framework.', ['Enumeration and exploitation', 'Metasploit modules and payloads', 'Pivoting basics']],
  ['Vulnerability scanning (Nessus / OpenVAS)', 'Find weaknesses quickly and sort real risks from noise.', ['Run and tune scans', 'Read and rate findings (CVSS)', 'Remove false positives']],
  ['Privilege escalation (Linux and Windows)', 'Turn a small foothold into full control.', ['Linux misconfigurations and SUID', 'Windows services and tokens', 'Enumeration scripts']],
  ['Active Directory basics', 'Understand the system most companies run on.', ['Domains, users and groups', 'Kerberos and NTLM basics', 'Simple lab attacks']],
  ['Wireless security', 'Test and secure Wi-Fi networks.', ['WPA2 handshakes and weaknesses', 'Rogue access points', 'Hardening Wi-Fi']],
  ['Report writing (professional pentest report)', 'Turn your findings into a report clients pay for.', ['Executive summary and technical details', 'Risk ratings and proof', 'Fix recommendations']],
  ['Hands-on labs (TryHackMe / HackTheBox style)', 'Practice on realistic machines from start to finish.', ['Full attack chains', 'Note-taking and time management', 'Walkthrough reviews']],
  ['Mid-level CTF + assessment', 'Test everything in a harder challenge.', ['Web, network and privilege tasks', 'Timed assessment', 'Certificate evaluation']],
];
const L3 = [
  ['Red team vs pentest, engagement planning', 'Learn how a red team operation is planned and run.', ['Goals, threat models and scope', 'Red, blue and purple teams', 'Planning and communication']],
  ['Advanced Active Directory attacks (lab environment)', 'Attack a full AD lab the way real adversaries do.', ['Kerberoasting and delegation', 'Credential attacks', 'Domain compromise paths']],
  ['Post-exploitation and lateral movement', 'Move through a network after the first foothold.', ['Persistence and credential access', 'Lateral movement techniques', 'Staying within scope']],
  ['API and mobile app security', 'Test the apps most people use every day.', ['REST API flaws and OWASP API Top 10', 'Android app testing basics', 'Intercepting mobile traffic']],
  ['Cloud security basics (AWS / Azure misconfigurations)', 'Find the mistakes that expose cloud data.', ['Storage, IAM and keys', 'Common misconfigurations', 'Cloud logging basics']],
  ['Evasion and detection concepts (blue team view)', 'Understand how defenders detect attacks.', ['Logs, EDR and SIEM concepts', 'How detection works', 'Improving defenses']],
  ['Bug bounty methodology (HackerOne, Bugcrowd)', 'Start earning from legal bug hunting.', ['Choosing programs and reading scope', 'Recon at scale and finding bugs', 'Writing reports that get paid']],
  ['Portfolio, GitHub, LinkedIn and CV building', 'Present your skills so employers notice you.', ['Portfolio and write-ups', 'GitHub and LinkedIn profile', 'CV and interview preparation']],
  ['Final exam', 'Final assessment before your Master Hacker certificate.', ['Practical exam', 'Written questions', 'Review and feedback']],
];

// Each level has 3 names used in 3 places: main name (cards), rank title (certificate / LinkedIn), track tag (badge).
export const TRAININGS = [
  {
    slug: 'hacker-essentials', order: 1, level: 'Beginner', pricePKR: 9300,
    title: 'Hacker Essentials', rankTitle: 'Associate Hacker', trackTag: 'Core Hacker Track', shortName: 'Core Hacker',
    tagline: 'Complete foundation training: systems, Linux and network hacking from zero.',
    description: 'Takes a student from zero and builds a strong base in systems, Linux and network hacking. "Associate" means you have entered the field and can do the work.',
    schedule: 'Self-paced. Start the day you enroll. Suggested pace: one module per week (about 12 weeks).',
    audience: 'Complete beginners, students and anyone who wants to start a cyber security career.',
    requirements: ['A laptop or PC with 8 GB RAM (4 GB works for light labs)', 'Basic computer knowledge', 'No coding experience needed'],
    outcomes: ['Set up and use your own hacking lab', 'Work confidently in Linux and the command line', 'Understand networks, ports and protocols', 'Run Nmap scans and read traffic in Wireshark', 'Do basic OSINT and understand web basics', 'Solve beginner CTF challenges'],
    tools: ['Kali Linux', 'VirtualBox', 'Nmap', 'Wireshark', 'Linux CLI', 'PowerShell'],
    hasProjects: false, hasInternship: false, modules: mods(L1), projects: [], internshipTrack: '',
  },
  {
    slug: 'offensive-hacker', order: 2, level: 'Intermediate', pricePKR: 11300,
    title: 'Offensive Hacker', rankTitle: 'Specialist Hacker', trackTag: 'Advanced Hacker Track', shortName: 'Advanced Hacker',
    tagline: 'Practical penetration testing: websites, servers and databases.',
    description: 'Learn to practically hack and penetration-test websites, servers and databases. "Specialist" means deep technical skill: you can break systems and defend them.',
    schedule: 'Self-paced. Start the day you enroll. Suggested pace: one module per week (about 12 weeks).',
    audience: 'Students who finished the basics (Hacker Essentials or equal skills) and want real pentesting skills.',
    requirements: ['Linux command line and basic networking', 'A laptop with 8 GB RAM or more', 'Finish Hacker Essentials or have equal knowledge'],
    outcomes: ['Follow a professional pentest methodology', 'Find and exploit OWASP Top 10 web bugs', 'Use Burp Suite, Metasploit and scanners', 'Escalate privileges on Linux and Windows', 'Understand Active Directory and Wi-Fi attacks', 'Write a professional pentest report'],
    tools: ['Burp Suite', 'Metasploit', 'Nessus / OpenVAS', 'Nmap', 'SQLmap', 'Kali Linux'],
    hasProjects: true, hasInternship: false, modules: mods(L2),
    projects: [{ title: 'Practical Pentest Project', brief: 'Test a lab target end to end and deliver a professional pentest report.' }], internshipTrack: '',
  },
  {
    slug: 'red-team-hacker', order: 3, level: 'Advanced', pricePKR: 14300,
    title: 'Red Team Hacker', rankTitle: 'Master Hacker', trackTag: 'Principal Hacker Track', shortName: 'Principal Hacker',
    tagline: 'Full-stack hacking + live projects + Bug Bounty + official internship.',
    description: 'Top expert level: live hacking projects on authorized targets, Bug Bounty and a supervised internship with real tasks. "Master" is the highest rank, with training, projects and internship complete.',
    schedule: 'Self-paced training, then live projects and a supervised internship. Suggested pace: one module per week (about 9 weeks) plus project time.',
    audience: 'Students who can already do web and network pentesting and want expert skills and real experience.',
    requirements: ['Hacker Essentials and Offensive Hacker skills', 'Comfortable with Linux, networking and Burp Suite', 'A laptop with 16 GB RAM is recommended for labs'],
    outcomes: ['Plan and run a red team engagement', 'Attack Active Directory in a lab', 'Move laterally and keep scope and ethics', 'Test APIs, mobile apps and cloud setups', 'Hunt bugs on bounty platforms', 'Build a portfolio and finish a supervised internship'],
    tools: ['Kali Linux', 'Burp Suite', 'BloodHound', 'Metasploit', 'AWS / Azure labs', 'HackerOne / Bugcrowd'],
    hasProjects: true, hasInternship: true, modules: mods(L3),
    projects: [
      { title: 'Live Hacking Project (authorized targets)', brief: 'Real engagement on an authorized target with a full findings report.' },
      { title: 'Capstone Project', brief: 'Final project that combines everything, with a report and presentation.' },
    ],
    internshipTrack: 'Red Team Intern (supervised, real tasks)',
  },
];

let done = false;
// Runs once per server start: creates the 3 trainings if missing and upgrades old ones that lack the detailed content.
export async function ensureTrainings() {
  if (done) return;
  for (const t of TRAININGS) {
    if (!ALLOWED_PRICES.includes(t.pricePKR)) throw new Error('Bad price on ' + t.slug);
    const existing = await Course.findOne({ slug: t.slug });
    if (!existing) { await Course.create(t); continue; }
    const set = { rankTitle: t.rankTitle, trackTag: t.trackTag, shortName: t.shortName, level: t.level, pricePKR: t.pricePKR, order: t.order, hasProjects: t.hasProjects, hasInternship: t.hasInternship };
    const detailed = existing.modules?.[0]?.topics?.length > 0;
    if (!detailed) Object.assign(set, t); // old / empty content: install the full detailed version
    await Course.updateOne({ _id: existing._id }, { $set: set });
  }
  const keep = TRAININGS.map((t) => t.slug);
  for (const old of await Course.find({ slug: { $nin: keep } })) {
    if (await Enrollment.exists({ course: old._id })) await Course.updateOne({ _id: old._id }, { published: false });
    else await Course.deleteOne({ _id: old._id });
  }
  done = true;
}
