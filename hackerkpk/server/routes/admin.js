import { Router } from 'express';
import mongoose from 'mongoose';
import { Course, Hacker, Enrollment, Certificate, User, Message, PaymentRequest, Setting, ALLOWED_PRICES } from '../models/index.js';
import { requireAuth, requireAdmin, validId, pick } from '../middleware/auth.js';
import { issueCertificate } from './learn.js';

const r = Router();
r.use(requireAuth, requireAdmin);
const priceOk = (p) => ALLOWED_PRICES.includes(Number(p));
const priceErr = { error: `Price must be one of ${ALLOWED_PRICES.join(', ')} PKR` };
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MB = (n) => Math.round(((n || 0) / 1024 / 1024) * 100) / 100;

// ---------- Overview: users, money, database size ----------
r.get('/stats', async (_req, res) => {
  const week = new Date(Date.now() - 7 * 864e5);
  const [users, newUsers, enrollments, certs, paid, messages, revenue] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'student', createdAt: { $gte: week } }),
    Enrollment.countDocuments({ status: 'active' }),
    Certificate.countDocuments(),
    Enrollment.countDocuments({ status: 'active', provider: { $in: ['stripe', 'paypal'] } }),
    Message.countDocuments(),
    Enrollment.aggregate([
      { $match: { status: 'active', paidCurrency: { $exists: true } } },
      { $group: { _id: '$paidCurrency', total: { $sum: '$paidAmount' }, count: { $sum: 1 } } },
    ]),
  ]);
  let database = null;
  try {
    const s = await mongoose.connection.db.stats();
    database = { dataMB: MB(s.dataSize), storageMB: MB(s.storageSize), indexMB: MB(s.indexSize), documents: s.objects, collections: s.collections, freeTierLimitMB: 512 };
  } catch { /* stats may be restricted */ }
  res.json({ students: users, newThisWeek: newUsers, enrollments, paidOnline: paid, certificates: certs, messages, revenue, database });
});

// ---------- Trainings (courses) ----------
r.get('/courses', async (_req, res) => res.json(await Course.find().sort({ order: 1, pricePKR: 1 })));
const COURSE_FIELDS = ['title', 'shortName', 'rankTitle', 'trackTag', 'tagline', 'description', 'level', 'pricePKR', 'durationWeeks', 'schedule', 'audience', 'requirements', 'outcomes', 'tools', 'hasProjects', 'hasInternship', 'modules', 'resources', 'projects', 'internshipTrack', 'published', 'order'];
r.post('/courses', async (req, res) => {
  if (!priceOk(req.body.pricePKR)) return res.status(400).json(priceErr);
  res.status(201).json(await Course.create(pick(req.body, ['slug', ...COURSE_FIELDS])));
});
r.put('/courses/:id', validId('id'), async (req, res) => {
  if (req.body.pricePKR !== undefined && !priceOk(req.body.pricePKR)) return res.status(400).json(priceErr);
  const c = await Course.findByIdAndUpdate(req.params.id, pick(req.body, COURSE_FIELDS), { new: true, runValidators: true });
  if (!c) return res.status(404).json({ error: 'Not found' });
  res.json(c);
});

// ---------- Hackers portal: hidden until permission is granted ----------
const HACKER_FIELDS = ['name', 'email', 'handle', 'bio', 'link', 'photo', 'displayConsent', 'marketingConsent', 'permissionGranted', 'contributedContent', 'applicationStatus'];
r.get('/hackers', async (_req, res) => res.json(await Hacker.find().sort({ createdAt: -1 })));
r.post('/hackers', async (req, res) => res.status(201).json(await Hacker.create(pick(req.body, HACKER_FIELDS))));
r.put('/hackers/:id', validId('id'), async (req, res) => {
  const patch = pick(req.body, HACKER_FIELDS);
  const existing = await Hacker.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  if (patch.permissionGranted === true && !(patch.displayConsent === true || existing.displayConsent === true)) {
    return res.status(400).json({ error: 'Explicit profile display permission must be recorded before publishing.' });
  }
  if (patch.permissionGranted === true) patch.applicationStatus = 'approved';
  if (patch.permissionGranted === false && existing.permissionGranted) patch.applicationStatus = 'pending';
  res.json(await Hacker.findByIdAndUpdate(req.params.id, patch, { new: true, runValidators: true }));
});
r.delete('/hackers/:id', validId('id'), async (req, res) => { await Hacker.findByIdAndDelete(req.params.id); res.json({ ok: true }); });

// ---------- Projects portal ----------
r.get('/projects', async (_req, res) => {
  const list = await Enrollment.find({
    status: 'active',
    $or: [{ 'projectsSubmitted.0': { $exists: true } }, { internshipStatus: { $in: ['open', 'applied', 'ongoing'] } }],
  }).sort({ updatedAt: -1 }).limit(200).populate('user', 'name email').populate('course', 'title projects internshipTrack hasInternship');
  res.json(list.filter((e) => e.user && e.course));
});

async function enrollmentWithCourse(req, res) {
  const en = await Enrollment.findById(req.params.id).populate('course');
  if (!en) { res.status(404).json({ error: 'Not found' }); return null; }
  return en;
}

r.post('/enrollments/:id/approve-project', validId('id'), async (req, res) => {
  const en = await enrollmentWithCourse(req, res); if (!en) return;
  const p = en.projectsSubmitted.find((x) => x.title === req.body.title);
  if (!p) return res.status(404).json({ error: 'Project not found' });
  p.approved = true;
  const required = en.course.projects.map((x) => x.title);
  const done = required.every((t) => en.projectsSubmitted.some((s) => s.title === t && s.approved));
  if (done && !en.projectsCompleted) {
    en.projectsCompleted = true;
    if (en.course.hasInternship && en.internshipStatus === 'locked') en.internshipStatus = 'open';
  }
  await en.save();
  res.json(en);
});

// Reject: removes the submission so the student can send a new link.
r.post('/enrollments/:id/reject-project', validId('id'), async (req, res) => {
  const en = await Enrollment.findById(req.params.id);
  if (!en) return res.status(404).json({ error: 'Not found' });
  en.projectsSubmitted = en.projectsSubmitted.filter((x) => x.title !== req.body.title || x.approved);
  await en.save();
  res.json(en);
});

r.post('/enrollments/:id/internship', validId('id'), async (req, res) => {
  const { status } = req.body; // ongoing | completed
  if (!['ongoing', 'completed'].includes(status)) return res.status(400).json({ error: 'Bad status' });
  const en = await Enrollment.findById(req.params.id);
  if (!en) return res.status(404).json({ error: 'Not found' });
  en.internshipStatus = status;
  await en.save();
  if (status === 'completed') await issueCertificate(en.user, en.course, 'internship');
  res.json(en);
});

// For offline / video-only trainings: admin can mark the training complete for a student.
r.post('/enrollments/:id/complete-course', validId('id'), async (req, res) => {
  const en = await enrollmentWithCourse(req, res); if (!en) return;
  en.courseCompleted = true;
  if (!en.course.hasProjects) en.projectsCompleted = true;
  await en.save();
  await issueCertificate(en.user, en.course._id, 'course');
  res.json(en);
});

r.post('/certificates/:code/revoke', async (req, res) => {
  await Certificate.updateOne({ code: String(req.params.code) }, { revoked: true });
  res.json({ ok: true });
});

// ---------- Students portal ----------
r.get('/students', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const q = String(req.query.q || '').trim().slice(0, 60);
  const filter = { role: 'student', ...(q ? { $or: [{ name: new RegExp(esc(q), 'i') }, { email: new RegExp(esc(q), 'i') }] } : {}) };
  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter).select('-password').sort({ createdAt: -1 }).skip((page - 1) * 25).limit(25).lean(),
  ]);
  const ens = await Enrollment.find({ user: { $in: users.map((u) => u._id) }, status: 'active' }).populate('course', 'title').lean();
  res.json({ total, page, pages: Math.ceil(total / 25), students: users.map((u) => ({ ...u, enrollments: ens.filter((e) => String(e.user) === String(u._id)).map((e) => ({ id: e._id, course: e.course?.title, courseId: e.course?._id, provider: e.provider })) })) });
});

// Manual access (for bank transfer, JazzCash, scholarships) until online gateways are approved.
r.post('/students/:id/enroll', validId('id', 'courseId'), async (req, res) => {
  const [u, c] = await Promise.all([User.findById(req.params.id), Course.findById(req.body.courseId)]);
  if (!u || !c) return res.status(404).json({ error: 'Not found' });
  await Enrollment.findOneAndUpdate({ user: u._id, course: c._id }, { status: 'active', provider: 'manual', paidAt: new Date() }, { upsert: true, setDefaultsOnInsert: true });
  res.json({ ok: true });
});
r.post('/students/:id/unenroll', validId('id', 'courseId'), async (req, res) => {
  await Enrollment.updateOne({ user: req.params.id, course: req.body.courseId }, { status: 'pending' });
  res.json({ ok: true });
});

// ---------- Payments + messages ----------
r.get('/payments', async (_req, res) => {
  const list = await Enrollment.find({ status: 'active', paidAt: { $exists: true } }).sort({ paidAt: -1 }).limit(100).populate('user', 'name email').populate('course', 'title pricePKR');
  res.json(list.filter((e) => e.user && e.course));
});
r.get('/payment-requests', async (_req, res) => {
  const list = await PaymentRequest.find().sort({ status: 1, createdAt: -1 }).limit(100).populate('user', 'name email').populate('course', 'title');
  res.json(list.filter((x) => x.user && x.course));
});
r.post('/payment-requests/:id/approve', validId('id'), async (req, res) => {
  const pr = await PaymentRequest.findById(req.params.id);
  if (!pr) return res.status(404).json({ error: 'Not found' });
  await Enrollment.findOneAndUpdate({ user: pr.user, course: pr.course },
    { status: 'active', provider: 'manual', paidAmount: pr.amountPKR, paidCurrency: 'PKR', paidAt: new Date() }, { upsert: true, setDefaultsOnInsert: true });
  pr.status = 'approved'; await pr.save();
  res.json({ ok: true });
});
r.post('/payment-requests/:id/reject', validId('id'), async (req, res) => {
  await PaymentRequest.updateOne({ _id: req.params.id }, { status: 'rejected' });
  res.json({ ok: true });
});
// Payment numbers shown to students (JazzCash / Easypaisa / bank)
const SETTING_FIELDS = ['jazzcashNumber', 'jazzcashName', 'easypaisaNumber', 'easypaisaName', 'bank'];
r.get('/settings', async (_req, res) => res.json((await Setting.findOne({ key: 'payments' }))?.value || {}));
r.put('/settings', async (req, res) => {
  const value = {};
  for (const k of SETTING_FIELDS) value[k] = typeof req.body?.[k] === 'string' ? req.body[k].trim().slice(0, 300) : '';
  await Setting.findOneAndUpdate({ key: 'payments' }, { value }, { upsert: true });
  res.json(value);
});
r.get('/messages', async (_req, res) => res.json(await Message.find().sort({ createdAt: -1 }).limit(100)));
r.delete('/messages/:id', validId('id'), async (req, res) => { await Message.findByIdAndDelete(req.params.id); res.json({ ok: true }); });

export default r;
