import { useState } from 'react';
import { sb, rpc } from '../lib/supabase';
import { pkr, safeName } from '../lib/util';
import { Field, Modal, ErrorBox } from './ui';

export const WALLET_NAMES = { jazzcash: 'JazzCash', easypaisa: 'Easypaisa' };
const pretty = (n) => String(n || '').replace(/^(\d{4})(\d{7})$/, '$1 $2');

/** Student pays by wallet transfer, then submits the transaction ID. An admin verifies it before the training unlocks. */
export function WalletPay({ open, onClose, provider, wallet, training, user, onDone }) {
  const [txn, setTxn] = useState(''), [sender, setSender] = useState(''), [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(false), [copied, setCopied] = useState(false);
  if (!open || !wallet) return null;
  const name = WALLET_NAMES[provider];
  const copy = async () => { try { await navigator.clipboard.writeText(wallet.number); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ } };
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (file && (!/^image\/(png|jpe?g|webp)$/.test(file.type) || file.size > 3 * 1024 * 1024)) return setErr('Screenshot must be a PNG, JPG or WebP image under 3 MB.');
    setBusy(true);
    try {
      let proof = null;
      if (file) {
        proof = `${user.id}/payments/${Date.now()}-${safeName(file.name)}`;
        const { error } = await sb.storage.from('submissions').upload(proof, file, { contentType: file.type });
        if (error) throw error;
      }
      await rpc('submit_wallet_payment', { p_training: training.id, p_provider: provider, p_txn: txn, p_sender: sender, p_proof: proof });
      setDone(true); onDone?.();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <Modal open onClose={onClose} title={`Pay with ${name}`}>
      {done ? (
        <div className="stack" style={{ textAlign: 'center' }}>
          <div className="alert ok">Thank you! We received your {name} payment details.</div>
          <p className="muted">We check every payment by hand. Your training unlocks as soon as it is verified, and you will get a notification. Track it on your Payments page.</p>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="stack">
          <ol className="steps">
            <li><b>Send exactly {pkr(training.price_pkr)}</b> to this {name} account:
              <div className="wallet-box">
                <div><span className="mini">Account title</span><b>{wallet.name}</b></div>
                <div><span className="mini">{name} number</span><b className="mono">{pretty(wallet.number)}</b></div>
                <button type="button" className="btn xs ghost" onClick={copy}>{copied ? 'Copied ✓' : 'Copy number'}</button>
              </div>
              <span className="mini">In the {name} app choose Send Money (or Mobile Account), enter the number above, and check the name shows as {wallet.name} before you confirm.</span></li>
            <li><b>Copy the transaction ID</b> (TID) from the confirmation message or the app history.</li>
            <li><b>Enter it below.</b> We verify and unlock your training.</li>
          </ol>
          <Field label="Transaction ID (TID)" id="wtid"><input id="wtid" value={txn} onChange={(e) => setTxn(e.target.value)} autoCapitalize="characters" autoComplete="off" placeholder="e.g. 12345678901" /></Field>
          <Field label={`Mobile number you paid from`} id="wsnd"><input id="wsnd" value={sender} onChange={(e) => setSender(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="03xx xxxxxxx" /></Field>
          <Field label="Payment screenshot (optional, helps us verify faster)" id="wfile"><input id="wfile" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files[0] || null)} /></Field>
          <ErrorBox error={err} />
          <button className="btn block" disabled={busy}>{busy ? 'Submitting…' : 'I have paid, submit details'}</button>
          <p className="mini">Please send the exact amount. Wrong amounts or reused transaction IDs are rejected. Never share your {name} PIN with anyone, including us.</p>
        </form>
      )}
    </Modal>
  );
}
