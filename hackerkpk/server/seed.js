import 'dotenv/config';
import mongoose from 'mongoose';
import { Course, Enrollment, ALLOWED_PRICES } from './models/index.js';

// Final trainings. Only 9,300 / 11,300 / 14,300 PKR are accepted by the schema.
// Syllabus is "coming soon": modules stay empty and are added later from Admin > Trainings.
const SOON = 'Detailed syllabus coming soon.';
const trainings = [
  {
    slug: 'hacker-essentials', order: 1, title: 'Hacker Essentials', shortName: 'Core Hacker', level: 'Beginner', pricePKR: 9300,
    tagline: 'Real beginning: from zero to a strong base in systems, Linux and network hacking.',
    description: 'Takes a student from zero and builds a solid foundation in systems, Linux and network hacking. ' + SOON,
    hasProjects: false, hasInternship: false, modules: [], projects: [], internshipTrack: '',
  },
  {
    slug: 'offensive-hacker', order: 2, title: 'Offensive Hacker', shortName: 'Advanced Hacker', level: 'Intermediate', pricePKR: 11300,
    tagline: 'Real attack and defense: practically hack and penetration-test websites, servers and databases.',
    description: 'Learn attack and defense by practically testing websites, servers and databases in safe labs. ' + SOON,
    hasProjects: true, hasInternship: false, modules: [],
    projects: [{ title: 'Practical Pentest Project', brief: 'Details coming soon.' }], internshipTrack: '',
  },
  {
    slug: 'red-team-hacker', order: 3, title: 'Red Team Hacker', shortName: 'Principal Hacker', level: 'Advanced', pricePKR: 14300,
    tagline: 'Top expert level: live hacking projects, Bug Bounty and an official internship.',
    description: 'Our top training. Live hacking projects, Bug Bounty and an official internship experience that make you a complete expert. ' + SOON,
    hasProjects: true, hasInternship: true, modules: [],
    projects: [{ title: 'Live Hacking Project', brief: 'Details coming soon.' }, { title: 'Bug Bounty Report', brief: 'Details coming soon.' }],
    internshipTrack: 'Red Team Intern',
  },
];

if (!process.env.MONGODB_URI) { console.error('Set MONGODB_URI in .env first.'); process.exit(1); }

await mongoose.connect(process.env.MONGODB_URI);

for (const c of trainings) {
  if (!ALLOWED_PRICES.includes(c.pricePKR)) throw new Error(`Bad price on ${c.slug}`);
  // $set keeps admin edits to modules/resources/projects safe on re-seed, except the basics below.
  const existing = await Course.findOne({ slug: c.slug });
  if (!existing) await Course.create(c);
  else await Course.updateOne({ slug: c.slug }, { $set: { title: c.title, shortName: c.shortName, level: c.level, pricePKR: c.pricePKR, order: c.order, hasProjects: c.hasProjects, hasInternship: c.hasInternship } });
}

// Older 8-course layout: delete if nobody enrolled, otherwise just hide.
const keep = trainings.map((t) => t.slug);
for (const old of await Course.find({ slug: { $nin: keep } })) {
  if (await Enrollment.exists({ course: old._id })) await Course.updateOne({ _id: old._id }, { published: false });
  else await Course.deleteOne({ _id: old._id });
}

console.log(`Seeded ${trainings.length} trainings.`);
await mongoose.disconnect();
