import { useState } from 'react';
import { api, useConfig } from '../api';

const Page = ({ title, children }) => (
  <section className="block"><div className="container prose">
    <h1 className="title">{title}</h1>{children}
  </div></section>
);

export const About = () => (
  <Page title="About Hacker KPK">
    <p>Hacker KPK is a learning platform for ethical hacking and cyber security. It is made for students across Khyber Pakhtunkhwa, Pakistan, and learners around the world.</p>
    <p>The founder is not a hacker by profession. The reason we exist is cost: good security training is expensive. Hacker KPK keeps every training under PKR 15,000 so that more people can learn.</p>
    <p>Each training ends with a certificate you can verify online. The top training also includes live projects and an internship, so you finish with real experience.</p>
  </Page>
);

export const Mission = () => (
  <Page title="Our Mission">
    <p>Make hacking education affordable and accessible. If you have the will to learn, price should not stop you.</p>
    <p>We want every student to follow a clear path: learn the skills, prove them with projects, then gain experience through an internship. Skills, not just certificates.</p>
    <p>We also work with hackers and mentors who allow us to feature their name, giving them more visibility while students get real guidance. Become Hacker KPK.</p>
  </Page>
);

export const Privacy = () => (
  <Page title="Privacy Policy">
    <p>We collect only what we need: your name, email, city (optional) and your learning progress. If you sign in with Google, we receive your name, email and profile picture from Google. We never see your Google password.</p>
    <p>Payment gateways are currently marked Coming Soon and no payment is collected through the website yet. When enabled, payment providers will process card or wallet details; Hacker KPK will store only payment references and enrollment records, not full card details.</p>
    <p>We do not sell your data. We use it to run your account, issue certificates and contact you about your training. To delete your account or data, use the Contact page.</p>
  </Page>
);

export const Disclaimer = () => (
  <Page title="Disclaimer">
    <p>Hacker KPK teaches ethical hacking for learning and legal security work only. Never test a system without written permission. You alone are responsible for how you use what you learn.</p>
    <p>We do not promise jobs, income or results. Certificates show that you completed a Hacker KPK training or internship; they are not a government or university degree.</p>
    <p>Training content may change as we improve. Names of mentors are shown only with their permission and do not mean they endorse every part of the platform.</p>
  </Page>
);

export function Contact() {
  const cfg = useConfig();
  const [f, setF] = useState({ name: '', email: '', text: '' });
  const [state, setState] = useState({ busy: false, ok: false, err: '' });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, ok: false, err: '' });
    try { await api('/public/contact', { method: 'POST', body: f }); setState({ busy: false, ok: true, err: '' }); setF({ name: '', email: '', text: '' }); }
    catch (er) { setState({ busy: false, ok: false, err: er.message }); }
  };
  return (
    <Page title="Contact">
      <p>Questions about trainings, payments or certificates? Send us a message and we will reply by email.</p>
      {cfg?.contactEmail && <p>Email: <a href={`mailto:${cfg.contactEmail}`} style={{ color: '#fff' }}>{cfg.contactEmail}</a></p>}
      <form onSubmit={submit} className="stack" style={{ marginTop: 20 }}>
        <input placeholder="Your name" value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        <input type="email" placeholder="Your email" value={f.email} maxLength={120} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        <textarea placeholder="Your message" value={f.text} maxLength={1500} onChange={(e) => setF({ ...f, text: e.target.value })} required />
        {state.err && <p className="err">{state.err}</p>}
        {state.ok && <p className="okmsg">Message sent. Thank you!</p>}
        <button className="btn" disabled={state.busy}>{state.busy ? 'Sending…' : 'Send message'}</button>
      </form>
    </Page>
  );
}
