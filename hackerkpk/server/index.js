// Local / traditional server entry. On Vercel, api/index.js is used instead.
import app from './app.js';
import { connectDB } from './lib/db.js';

const port = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(port, () => console.log('Hacker KPK running on http://localhost:' + port)))
  .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
