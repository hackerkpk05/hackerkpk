import { Router } from 'express';
import crypto from 'crypto';
import { Course, Enrollment, Certificate } from '../models/index.js';
import { requireAuth, validId } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth);

const newCode = () => 'HKPK-' + crypto.randomBytes(4).toString('hex').toUpperCase();

export async function issueCertificate(userId, courseId, type) {
  const existing = await Certificate.findOne({ user: userId, course: courseId, type });
  return existing || Certificate.create({ code: newCode(), user: userId, course: courseId, type });
}

r.get('/my', async (req, res) => {
  const list = await Enrollment.find({ user: req.user._id, status: 'active' }).populate('course');
  const certs = await Certificate.find({ user: req.user._id, revoked: false }).populate('course', 'title');
  res.json({ enrollments: list.filter((e) => e.course), certificates: certs.filter((c) => c.course) });
});

const findActive = (req) => Enrollment.findOne({ user: req.user._id, course: req.params.courseId, status: 'active' });

// Mark a lesson done. Course completes when every lesson is done -> course certificate + projects unlock.
r.post('/:courseId/lesson', validId('courseId'), async (req, res) => {
  const { lesson } = req.body || {};
  const en = await findActive(req);
  if (!en) return res.status(403).json({ error: 'Not enrolled' });
  const course = await Course.findById(en.course);
  const all = course.modules.flatMap((m) => m.lessons);
  if (typeof lesson !== 'string' || !all.includes(lesson)) return res.status(400).json({ error: 'Unknown lesson' });
  if (!en.completedLessons.includes(lesson)) en.completedLessons.push(lesson);
  if (!en.courseCompleted && all.length > 0 && all.every((l) => en.completedLessons.includes(l))) {
    en.courseCompleted = true;
    await issueCertificate(req.user._id, course._id, 'course');
    // Courses without a projects step are finished here.
    if (!course.hasProjects) en.projectsCompleted = true;
  }
  await en.save();
  res.json(en);
});

// Projects only after the course is finished.
r.post('/:courseId/project', validId('courseId'), async (req, res) => {
  const { title, url } = req.body || {};
  const en = await findActive(req);
  if (!en) return res.status(403).json({ error: 'Not enrolled' });
  if (!en.courseCompleted) return res.status(403).json({ error: 'Finish the training first' });
  const course = await Course.findById(en.course);
  if (!course.hasProjects || !course.projects.some((p) => p.title === title)) return res.status(400).json({ error: 'Unknown project' });
  if (typeof url !== 'string' || url.length > 500 || !/^https?:\/\//i.test(url)) return res.status(400).json({ error: 'A valid project link is required' });
  const existing = en.projectsSubmitted.find((p) => p.title === title);
  if (existing) { if (existing.approved) return res.status(400).json({ error: 'Already approved' }); existing.url = url; }
  else en.projectsSubmitted.push({ title, url });
  await en.save();
  res.json(en);
});

// Internship only after all projects are approved by an admin.
r.post('/:courseId/internship/apply', validId('courseId'), async (req, res) => {
  const en = await findActive(req);
  if (!en) return res.status(403).json({ error: 'Not enrolled' });
  if (en.internshipStatus !== 'open') return res.status(403).json({ error: 'Internship is not open yet. Complete and get all projects approved first.' });
  en.internshipStatus = 'applied';
  await en.save();
  res.json(en);
});

export default r;
