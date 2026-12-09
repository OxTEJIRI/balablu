// The ruling panel on a claim page: start a challenge, object, finalize,
// and see every bond.
import { useState, useEffect } from 'preact/hooks';
import { html, toast, emit } from './ui.js';
import { act, friendly, short, fmt, countdown, dateOf, isSettled } from './data.js';
import { BASE_BOND } from './config.js';

function useNow() {
  const [now, setNow] = useState(Date.now() / 1000);
  useEffect(() => { const t = setInterval(() => setNow(Date.now() / 1000), 15_000); return () => clearInterval(t); }, []);
  return now;
}

function EvidenceForm({ title, side, bond, allowCorrection, onSubmit, onCancel, busy }) {
  const [url, setUrl] = useState('');
  const [quote, setQuote] = useState('');
  const [correction, setCorrection] = useState('');
  return html`<form class="card stack" style="gap:12px" onSubmit=${(e) => { e.preventDefault(); onSubmit({ url: url.trim(), quote: quote.trim(), correction: correction.trim() }); }}>
    <b style="font-size:18px">${title}</b>
    <label class="stack" style="gap:6px"><span><b>Source</b> (https link)</span><input class="field" required type="url" pattern="https://.*" value=${url} onInput=${(e) => setUrl(e.target.value)} placeholder="https://…"/></label>
    <label class="stack" style="gap:6px"><span><b>Quote from that source</b> (10 to 400 characters)</span><textarea class="field" required minlength="10" maxlength="400" rows="3" value=${quote} onInput=${(e) => setQuote(e.target.value)}></textarea></label>
    ${allowCorrection && html`<label class="stack" style="gap:6px"><span><b>Corrected sentence</b> (optional). If BALABLU wins, it opens as a new claim.</span><input class="field" maxlength="200" value=${correction} onInput=${(e) => setCorrection(e.target.value)} placeholder="What the line should say"/></label>`}
    <div class="payout" style="font-size:15px">You post a <b class="mono">${bond}-point bond</b> on <b>${side}</b>. If the ruling ends on ${side}, you get it back plus a share of the losing bonds. If not, you lose it.</div>
    <div class="row"><button class="btn dark" disabled=${busy}>${busy ? 'Working…' : `Post ${bond} pts and ${title.toLowerCase().startsWith('object') ? 'object' : 'challenge'}`}</button><button type="button" class="btn" onClick=${onCancel}>Cancel</button></div>
  </form>`;
}

export function RulingPanel({ detail, onChange }) {
  const c = detail.claim;
  const r = c.ruling;
  const now = useNow();
  const [form, setForm] = useState(null); // 'fact' | 'balablu' | 'object'
  const [busy, setBusy] = useState(false);

  async function run(action, args, msg) {
    setBusy(true);
    try {
      await act(action, { claim: c.id, ...args });
      toast(msg);
      setForm(null);
      emit('bet', { claim: c.id });
      onChange && onChange();
    } catch (e) { toast(friendly(e.message), true); } finally { setBusy(false); }
  }

  const forecastWaiting = c.settles && now < c.settles;
  const bondRows = detail.bonds.length > 0 && html`<ol class="bonds">${detail.bonds.map((b, i) => html`<li>
    <span class=${'status ' + (b.side === 'fact' ? 'won' : 'lost')}>${b.side.toUpperCase()}</span>
    <span><b>${short(b.who)}</b> ${i === 0 ? 'challenged' : 'objected'} with <b class="mono">${fmt(b.amount)}</b> pts${b.paid ? html` · got back <b class="mono good">${fmt(b.paid)}</b>` : ''}</span>
    ${b.correction && html`<span class="muted" style="flex-basis:100%;font-size:14px">Correction: “${b.correction}”</span>`}
  </li>`)}</ol>`;

  // settled: show the record
  if (isSettled(c)) {
    if (!r) return null;
    return html`<section class="card stack"><span class="kicker">Ruling</span>
      <b style="font-size:20px">Settled ${c.status === 'void' ? 'as withdrawn' : c.status.toUpperCase()} on ${dateOf(c.resolved)}</b>
      ${r.by_council && html`<span class="muted">Opened by the council.</span>`}
      ${bondRows}</section>`;
  }

  // a ruling is running
  if (r) {
    const proposed = r.proposed.toUpperCase();
    const other = r.proposed === 'fact' ? 'BALABLU' : 'FACT';
    const closed = c.status === 'challenged' && now >= r.deadline;
    return html`<section class="card pop stack" style="gap:14px" aria-live="polite">
      <span class="kicker">Ruling in progress</span>
      ${c.status === 'escalated'
        ? html`<b style="font-size:22px">With the council</b><p style="margin:0">Three objections sent this ruling to the council. A majority decides.</p>`
        : html`<b style="font-size:22px">Proposed: <span class=${'status ' + (r.proposed === 'fact' ? 'won' : 'lost')} style="font-size:16px">${proposed}</span></b>
          <p style="margin:0">${closed ? 'The objection window has closed. Anyone can finalize it now.' : html`Objection window closes <b>${countdown(r.deadline, now)}</b> (${dateOf(r.deadline)}). Objections so far: ${r.objections} of 3.`}</p>`}
      ${bondRows}
      ${c.status === 'challenged' && (closed
        ? html`<button class="btn lime big" disabled=${busy} onClick=${() => run('finalize', {}, `Settled: ${proposed}.`)}>${busy ? 'Settling…' : `Finalize: settle as ${proposed}`}</button>`
        : form === 'object'
          ? html`<${EvidenceForm} title=${`Object: argue ${other}`} side=${other} bond=${r.next_bond} allowCorrection=${other === 'BALABLU'} busy=${busy}
              onCancel=${() => setForm(null)} onSubmit=${(v) => run('object', v, `You objected. The ruling now says ${other}.`)}/>`
          : html`<button class="btn" disabled=${busy} onClick=${() => setForm('object')}>Disagree? Object with ${fmt(r.next_bond)} pts</button>`)}
    </section>`;
  }

  // open claim: offer a challenge
  if (forecastWaiting) {
    return html`<section class="card stack"><span class="kicker">Ruling</span>
      <p style="margin:0">This forecast can be challenged once its date passes: <b>${dateOf(c.settles)}</b> (${countdown(c.settles, now)}). Then anyone can start a ruling with the answer from ${c.settle_by}.</p></section>`;
  }
  return html`<section class="card stack" style="gap:12px">
    <span class="kicker">Know the answer?</span>
    <p style="margin:0">Start a ruling with a source and a ${BASE_BOND}-point bond. Betting pauses, anyone can object, and the bonds go to whoever is right.</p>
    ${form === 'fact' || form === 'balablu'
      ? html`<${EvidenceForm} title=${`Challenge: it is ${form.toUpperCase()}`} side=${form.toUpperCase()} bond=${BASE_BOND} allowCorrection=${form === 'balablu'} busy=${busy}
          onCancel=${() => setForm(null)} onSubmit=${(v) => run('challenge', { ...v, fact: form === 'fact' }, 'Ruling started. Betting is paused while it runs.')}/>`
      : html`<div class="callpair"><button class="call fact" onClick=${() => setForm('fact')}>It's a FACT</button><button class="call bla" onClick=${() => setForm('balablu')}>It's BALABLU</button></div>`}
  </section>`;
}
