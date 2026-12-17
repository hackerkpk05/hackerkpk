import Developer from './pages/Developer';
import ProjectsPage from './pages/ProjectsPage';
import { Jobs, Business, Portfolio, Internship } from './pages/Career';
import Affiliate from './pages/Affiliate';
import Community from './pages/Community';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Preloader, Background, Effects, Navbar, Footer } from './components/Shell.jsx';
import { Spinner } from './components/ui.jsx';
import { useAuth } from './lib/auth.jsx';
import Home from './pages/Home.jsx';
import { Trainings, TrainingDetail } from './pages/Trainings.jsx';
import { Hackers, Verify, About, Mission, Privacy, Disclaimer, Contact, NotFound } from './pages/Public.jsx';
import { Login, Register, Forgot, ResetPassword, AuthCallback } from './pages/Auth.jsx';
import { PaymentReturn, PaymentCancel } from './pages/Payment.jsx';
import Portal from './pages/Portal.jsx';
import Admin from './pages/admin/Admin.jsx';

function Private({ admin, children }) {
  const { ready, user, isAdmin } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="page"><Spinner label="Checking your session" /></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (admin && !isAdmin) return <Navigate to="/portal" replace />;
  return children;
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <Preloader />
      <Background />
      <Effects />
      <Navbar />
      <main className="page" key={pathname.split('/')[1]}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/trainings" element={<Trainings />} />
          <Route path="/trainings/:slug" element={<TrainingDetail />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/internship" element={<Internship />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/business" element={<Business />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/hackers" element={<Hackers />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/verify/:code" element={<Verify />} />
          <Route path="/developer" element={<Developer />} />
          <Route path="/affiliate" element={<Affiliate />} />
          <Route path="/community" element={<Community />} />
          <Route path="/about" element={<About />} />
          <Route path="/mission" element={<Mission />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/disclaimer" element={<Disclaimer />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<Forgot />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/payment/return" element={<Private><PaymentReturn /></Private>} />
          <Route path="/payment/cancel" element={<PaymentCancel />} />
          <Route path="/portal/*" element={<Private><Portal /></Private>} />
          <Route path="/admin/*" element={<Private admin><Admin /></Private>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
