import { useEffect, useRef, useState } from 'react';

// A tiny fun hacker terminal with a mini challenge. Runs fully in the browser.
const FLAG = 'flag{become_hacker_kpk}';
const FILES = { 'notes.txt': 'Intern note: the secret is stored encoded. Try: decode <text>', 'secret.b64': 'ZmxhZ3tiZWNvbWVfaGFja2VyX2twa30=' };
const HELP = `Commands:
  help              show this list
  whoami            who are you?
  ls                list files
  cat <file>        read a file
  decode <base64>   decode base64 text
  nmap              scan the demo target
  flag <value>      submit the flag
  clear             clean the screen`;

export default function Terminal() {
  const [lines, setLines] = useState([{ t: 'Welcome to the Hacker KPK terminal. Mini challenge: find the flag. Type "help".' }]);
  const [val, setVal] = useState('');
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [lines]);

  const run = (raw) => {
    const [cmd, ...rest] = raw.trim().split(/\s+/);
    const arg = rest.join(' ');
    switch ((cmd || '').toLowerCase()) {
      case '': return [];
      case 'help': return [HELP];
      case 'whoami': return ['future-hacker-kpk'];
      case 'ls': return [Object.keys(FILES).join('   ')];
      case 'cat': return [FILES[arg] || `cat: ${arg || '?'}: no such file`];
      case 'decode': try { return [atob(arg)]; } catch { return ['decode: not valid base64']; }
      case 'nmap': return ['Starting scan of demo-target (practice only)...\n22/tcp   open  ssh\n80/tcp   open  http\n443/tcp  open  https\nTip: only scan systems you own or have permission to test.'];
      case 'flag': return [arg === FLAG ? 'Correct! You found it. Become Hacker KPK.' : 'Wrong flag. Keep trying.'];
      case 'clear': return null;
      default: return [`${cmd}: command not found. Type "help".`];
    }
  };
  const submit = (e) => {
    e.preventDefault();
    const out = run(val);
    if (out === null) setLines([]);
    else setLines((l) => [...l, { c: val }, ...out.map((t) => ({ t }))]);
    setVal('');
  };

  return (
    <section className="block"><div className="container" style={{ maxWidth: 760 }}>
      <h1 className="title">Hacker Terminal</h1>
      <p className="sub">A small playground to warm up. Nothing here touches real systems.</p>
      <div className="term">
        <div className="term-bar">hackerkpk@lab ~ </div>
        <div className="term-body">
          {lines.map((l, i) => l.c !== undefined ? <div key={i} className="cmd">$ {l.c}</div> : <div key={i}>{l.t}</div>)}
          <div ref={end} />
        </div>
        <form className="term-in" onSubmit={submit}>
          <span>$</span>
          <input value={val} onChange={(e) => setVal(e.target.value)} autoFocus spellCheck={false} autoComplete="off" aria-label="Terminal input" />
        </form>
      </div>
    </div></section>
  );
}
