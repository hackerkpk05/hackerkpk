import mongoose from 'mongoose';
const { Schema, model } = mongoose;

// Only these three price points are allowed (PKR), all under 15,000.
export const ALLOWED_PRICES = [9300, 11300, 14300];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    city: { type: String, maxlength: 60 },
    supabaseId: { type: String, unique: true, sparse: true }, // id of the user in Supabase Auth
    avatar: String,
    lastLoginAt: Date,
  },
  { timestamps: true }
);

const moduleSchema = new Schema({ title: String, summary: String, topics: [String], lessons: [String] }, { _id: false });

const courseSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    shortName: String, // e.g. "Core Hacker"
    rankTitle: String, // shown on certificates, e.g. "Associate Hacker"
    trackTag: String, // small badge, e.g. "Core Hacker Track"
    tagline: String,
    description: String,
    level: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'] },
    pricePKR: { type: Number, required: true, enum: ALLOWED_PRICES },
    durationWeeks: Number,
    schedule: String,
    audience: String,
    requirements: [String],
    outcomes: [String], // what you will be able to do
    tools: [String],
    hasProjects: { type: Boolean, default: false },
    hasInternship: { type: Boolean, default: false },
    modules: [moduleSchema],
    resources: [{ _id: false, lesson: String, url: String }], // video / drive links, only sent to enrolled students
    projects: [{ _id: false, title: String, brief: String }], // unlocked after course completion
    internshipTrack: String, // unlocked after projects
    instructorIds: [{ type: Schema.Types.ObjectId, ref: 'Hacker' }],
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Hackers / mentors whose name is shown with permission.
const hackerSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    email: { type: String, maxlength: 120, lowercase: true, trim: true },
    handle: String,
    bio: { type: String, maxlength: 600 },
    link: String,
    photo: String, // image URL
    permissionGranted: { type: Boolean, default: false }, // admin approval + explicit consent required
    displayConsent: { type: Boolean, default: false },
    marketingConsent: { type: Boolean, default: false },
    consentAt: Date,
    applicationStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    contributedContent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Flow: paid -> learning -> projects -> internship -> completed
const enrollmentSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    status: { type: String, enum: ['pending', 'active'], default: 'pending' },
    completedLessons: [String],
    courseCompleted: { type: Boolean, default: false },
    projectsSubmitted: [{ _id: false, title: String, url: String, approved: { type: Boolean, default: false } }],
    projectsCompleted: { type: Boolean, default: false },
    internshipStatus: { type: String, enum: ['locked', 'open', 'applied', 'ongoing', 'completed'], default: 'locked' },
    provider: { type: String, enum: ['stripe', 'paypal', 'manual'] },
    stripeSessionId: String,
    paypalOrderId: { type: String, unique: true, sparse: true },
    paidAmount: Number,
    paidCurrency: String,
    paidAt: Date,
  },
  { timestamps: true }
);
enrollmentSchema.index({ user: 1, course: 1 }, { unique: true });
enrollmentSchema.index({ status: 1, paidAt: -1 });

const certificateSchema = new Schema(
  {
    code: { type: String, required: true, unique: true }, // e.g. HKPK-7F3A9C2B
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    type: { type: String, enum: ['course', 'internship'], default: 'course' },
    issuedAt: { type: Date, default: Date.now },
    revoked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const messageSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    email: { type: String, required: true, maxlength: 120 },
    text: { type: String, required: true, maxlength: 1500 },
  },
  { timestamps: true }
);

// Manual JazzCash / Easypaisa / bank payments: the student sends money, submits the transaction id, an admin verifies it.
const paymentRequestSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    method: { type: String, enum: ['jazzcash', 'easypaisa', 'bank'], required: true },
    txnId: { type: String, required: true, maxlength: 60 },
    senderNumber: { type: String, maxlength: 30 },
    amountPKR: Number,
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  },
  { timestamps: true }
);
paymentRequestSchema.index({ status: 1, createdAt: -1 });
paymentRequestSchema.index({ method: 1, txnId: 1 }, { unique: true }); // one transaction id can only be used once

export const User = model('User', userSchema);
export const Course = model('Course', courseSchema);
export const Hacker = model('Hacker', hackerSchema);
export const Enrollment = model('Enrollment', enrollmentSchema);
export const Certificate = model('Certificate', certificateSchema);
export const Message = model('Message', messageSchema);
export const PaymentRequest = model('PaymentRequest', paymentRequestSchema);

// Site settings editable from the admin portal (payment numbers, etc.)
const settingSchema = new Schema({ key: { type: String, unique: true }, value: Schema.Types.Mixed }, { timestamps: true });
export const Setting = model('Setting', settingSchema);
