import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ColorShiftBackground, PointerEffects, Navbar, Footer, Preloader } from './components/Shell';
import { useAuth } from './auth';
import Home from './pages/Home';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import { Login, Register, Forgot, Reset } from './pages/AuthPages';
import Dashboard from './pages/Dashboard';
import Verify from './pages/Verify';
import Hackers from './pages/Hackers';
import Admin from './pages/Admin';
import { About, Mission, Privacy, Disclaimer, Contact } from './pages/Info';
import Terminal from './pages/Terminal';

function Private({ children, admin }) {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <Preloader />
      <ColorShiftBackground />
      <PointerEffects />
      <Navbar />
      <main key={pathname} className="page">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/courses" element={<Courses />} />
          <Route path="/courses/:slug" element={<CourseDetail />} />
          <Route path="/hackers" element={<Hackers />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/verify/:code" element={<Verify />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot" element={<Forgot />} />
          <Route path="/reset" element={<Reset />} />
          <Route path="/about" element={<About />} />
          <Route path="/mission" element={<Mission />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/disclaimer" element={<Disclaimer />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/terminal" element={<Terminal />} />
          <Route path="/dashboard" element={<Private><Dashboard /></Private>} />
          <Route path="/admin" element={<Private admin><Admin /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
