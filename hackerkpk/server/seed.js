import 'dotenv/config';
import mongoose from 'mongoose';
import { ensureTrainings } from './lib/trainings.js';

// Optional: the website creates the 3 trainings automatically on its first request. This just does it from your computer.
if (!process.env.MONGODB_URI) { console.error('Set MONGODB_URI in .env first.'); process.exit(1); }
await mongoose.connect(process.env.MONGODB_URI);
await ensureTrainings();
console.log('Trainings are ready.');
await mongoose.disconnect();
