import { useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { api, send } from '../api/client';
import Button from '../components/Button';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import PageSkeleton from '../components/PageSkeleton';
import { AppReadyContext } from '../context/AppReadyContext';
import '../year-letter.css';

const path = '/year-letter';
const blank = { reflection: '', plans: '' };
const greeting = 'Assalamualaikum,';
const limit = 7500;
const sections = [
  { name: 'reflection', label: 'This year', hint: 'What you achieved, what you saw, and what you want to remember.' },
  { name: 'plans', label: 'Next year', hint: 'What you hope to do, try, or make time for.' },
];

function Envelope({ preview = false }) {
  return <div className="year-envelope" aria-hidden="true">
    <div className="year-envelope-base"/>
    <div className="year-envelope-insert">{preview && <span>{greeting}</span>}</div>
    <div className="year-envelope-pocket"/>
    <div className="year-envelope-flap"/>
    <div className="year-envelope-seal"><Icon name="mail" size={18}/></div>
  </div>;
}

function EnvelopeReverse() {
  return <div className="year-envelope-reverse" aria-hidden="true">
    <span className="year-envelope-address">To my future self</span>
    <span className="year-envelope-stamp"><Icon name="mail" size={19}/></span>
  </div>;
}

function OpeningEnvelope() {
  return <div className="year-arrival" aria-hidden="true">
    <div className="year-arrival-turn">
      <div className="year-arrival-front"><Envelope preview/></div>
      <div className="year-arrival-reverse"><EnvelopeReverse/></div>
    </div>
  </div>;
}

function Countdown({ snapshot, onElapsed }) {
  const duration = Date.parse(snapshot.opensAt) - Date.parse(snapshot.serverNow);
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil(duration / 1000)));

  useEffect(() => {
    const deadline = performance.now() + duration;
    const tick = () => {
      const remaining = Math.ceil((deadline - performance.now()) / 1000);
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        clearInterval(timer);
        onElapsed();
      }
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [duration, onElapsed]);

  const units = [
    [Math.floor(left / 86400), 'Days'],
    [Math.floor(left / 3600) % 24, 'Hours'],
    [Math.floor(left / 60) % 60, 'Minutes'],
    [left % 60, 'Seconds'],
  ];

  return <div className="year-clock" role="timer" aria-label="Time until your letter opens">
    {units.map(([value, label]) => <div key={label}>
      <strong>{String(value).padStart(2, '0')}</strong><span>{label}</span>
    </div>)}
  </div>;
}

function SealedLetter({ snapshot, dateLabel, animate, refresh }) {
  useEffect(() => {
    const check = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [refresh]);

  return <section className={`year-sealed-stage${animate ? ' year-sealed-stage--turn' : ''}`} aria-label="Sealed letter">
    <div className="year-envelope-turn">
      <div className="year-turn-front"><Envelope/></div>
      <div className="year-turn-back">
        <div className="year-lock-seal"><Icon name="lock" size={22}/></div>
        <h2>Your letter is sealed</h2>
        <p>Opens <time dateTime={snapshot.opensAt}>{dateLabel}</time></p>
        <Countdown snapshot={snapshot} onElapsed={refresh}/>
      </div>
    </div>
  </section>;
}

export default function YearLetter() {
  const ready = useContext(AppReadyContext);
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(blank);
  const [letter, setLetter] = useState(null);
  const [editing, setEditing] = useState(false);
  const [turn, setTurn] = useState(false);
  const [opening, setOpening] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async signal => {
    setError('');
    try {
      const data = await api(path, { signal });
      if (!signal?.aborted) setSnapshot(data);
    } catch (failure) {
      if (!signal?.aborted) setError(failure.message);
    }
  }, []);

  useEffect(() => {
    const request = new AbortController();
    refresh(request.signal);
    return () => request.abort();
  }, [refresh]);

  useLayoutEffect(() => { if (snapshot || error) ready(); }, [snapshot, error, ready]);

  const writing = snapshot?.state === 'empty' || editing;
  const dirty = writing && sections.some(({ name }) => draft[name] !== (letter?.[name] ?? ''));
  useEffect(() => {
    if (!dirty) return;
    function warn(event) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function submitDraft(event) {
    event.preventDefault();
    if (!draft.reflection.trim() && !draft.plans.trim()) {
      setError('Write a few words before saving your letter.');
      return;
    }
    setError('');
    setSaveError('');
    setConfirming(true);
  }

  function closeConfirmation() {
    if (saving) return;
    setConfirming(false);
    setPassword('');
  }

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError('');
    try {
      if (editing) {
        const data = await send(`${path}/content`, 'PATCH', { ...draft, password, version: letter.version });
        setLetter(data);
        setEditing(false);
      } else {
        const data = await send(path, 'POST', { ...draft, password });
        setTurn(data.state === 'sealed');
        setSnapshot(data);
      }
      setDraft(blank);
      setConfirming(false);
    } catch (failure) {
      if (!editing && failure.status === 409) {
        setDraft(blank);
        setConfirming(false);
        await refresh();
      } else {
        setSaveError(failure.message);
      }
    } finally {
      setPassword('');
      setSaving(false);
    }
  }

  async function open() {
    if (opening) return;
    setOpening(true);
    setError('');
    try { setLetter(await api(`${path}/content`)); }
    catch (failure) { setError(failure.message); }
    finally { setOpening(false); }
  }

  if (!snapshot && !error) return <PageSkeleton/>;

  const dateLabel = snapshot ? new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: snapshot.timeZone }).format(new Date(snapshot.opensAt)) : '';
  const willSeal = snapshot?.state === 'empty' && Date.parse(snapshot.opensAt) > Date.parse(snapshot.serverNow);
  const canRetry = !snapshot || snapshot.state === 'sealed';

  return <div className="year-letter">
    <header className="year-header">
      <div><h1>Year Letter</h1>{writing && <p>Write to your future self about this year and the year ahead.</p>}</div>
      {willSeal && <p className="year-open-date"><Icon name="calendar" size={17}/><time dateTime={snapshot.opensAt}>Opens {dateLabel}</time></p>}
    </header>
    {error && <div className="year-error"><p className="error-message" role="alert">{error}</p>{canRetry && <Button onClick={() => refresh()}>Retry</Button>}</div>}
    {writing && <div className={`year-stationery${editing ? '' : ' year-stationery--arrival'}`}>
      {!editing && <OpeningEnvelope/>}
      <form className="year-sheet" onSubmit={submitDraft}>
        <div className="year-sheet-heading"><h2>{greeting}</h2><Icon name="mail" size={24}/></div>
        {sections.map(({ name, label, hint }) => <label className="year-prompt" key={name}>
          <span className="year-prompt-title">{label}</span>
          <textarea aria-label={label} value={draft[name]} placeholder={hint} rows={5} maxLength={limit} onChange={event => setDraft(current => ({ ...current, [name]: event.target.value }))}/>
        </label>)}
        <div className="year-sheet-actions">
          {editing && <Button onClick={() => { setDraft(blank); setEditing(false); setError(''); }}>Cancel</Button>}
          <Button type="submit" variant="primary"><Icon name={willSeal ? 'lock' : 'check'} size={17}/>{willSeal ? 'Save and seal' : 'Save letter'}</Button>
        </div>
      </form>
    </div>}
    {snapshot?.state === 'sealed' && <SealedLetter snapshot={snapshot} dateLabel={dateLabel} animate={turn} refresh={refresh}/>}
    {snapshot?.state === 'available' && !letter && <section className="year-ready-stage">
      <EnvelopeReverse/>
      <div className="year-ready-copy"><h2>Your letter is ready</h2><Button variant="primary" loading={opening} onClick={open}>Open letter</Button></div>
    </section>}
    {letter && !editing && <div className="year-stationery year-stationery--arrival">
      <OpeningEnvelope/>
      <article className="year-sheet">
        <div className="year-sheet-heading"><h2>{greeting}</h2><Icon name="mail" size={24}/></div>
        {sections.filter(({ name }) => letter[name].trim()).map(({ name, label }) => <section className="year-read-section" key={name}>
          <h3>{label}</h3><p>{letter[name]}</p>
        </section>)}
        <div className="year-sheet-actions"><Button onClick={() => {
          setDraft({ reflection: letter.reflection, plans: letter.plans });
          setEditing(true);
        }}><Icon name="edit" size={17}/>Edit letter</Button></div>
      </article>
    </div>}
    <Modal open={confirming} className="year-confirm-dialog" label="Confirm your password" initialFocus="input" onClose={closeConfirmation}>
      {confirming && <form className="card year-confirm-form" onSubmit={save}>
        <h2>Confirm your password</h2>
        <p>{willSeal ? `Your letter will stay sealed until ${dateLabel}.` : 'Enter your MySystem password to save your letter.'}</p>
        <label>MySystem password<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} maxLength={200} required disabled={saving}/></label>
        {saveError && <p className="error-message" role="alert">{saveError}</p>}
        <div className="year-sheet-actions">
          <Button disabled={saving} onClick={closeConfirmation}>Cancel</Button>
          <Button type="submit" variant="primary" loading={saving}>{willSeal ? 'Seal letter' : 'Save letter'}</Button>
        </div>
      </form>}
    </Modal>
  </div>;
}
