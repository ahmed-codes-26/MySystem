import { useState } from 'react';
import Button from './Button';
import Icon from './Icon';
import Modal from './Modal';

export default function MemoryEditor({ entry, people, open, close, onExited, save }) {
  const isPerson = entry.kind === 'person';
  const label = `${entry.id ? 'Edit' : isPerson ? 'Add' : 'Write'} ${isPerson ? 'person' : 'story'}`;
  const [draft, setDraft] = useState(() => isPerson ? {
    title: entry.title ?? '', relationship: entry.relationship ?? '', text: entry.text ?? '',
  } : {
    title: entry.title ?? '', happenedOn: entry.happenedOn ?? '', text: entry.text ?? '',
    personIds: (entry.personIds ?? []).filter(id => people.some(person => person.id === id)),
  });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function update(name, value) {
    setDraft(current => ({ ...current, [name]: value }));
    setDirty(true);
  }

  function cancel() {
    if (!busy && (!dirty || window.confirm('Discard your unsaved changes?'))) close();
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!draft.title.trim() || (!isPerson && !draft.text.trim())) {
      setError(isPerson ? 'Enter a name.' : 'Enter a title and write your story.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const fields = { ...draft, kind: entry.kind };
      if (!isPerson) fields.happenedOn = draft.happenedOn || null;
      if (entry.id) fields.version = entry.version;
      await save(entry.id, fields);
      close();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <Modal open={open} label={label} className="memory-dialog" initialFocus="[name=title]" onClose={cancel} onExited={onExited}>
    <form className="memory-form card" onSubmit={submit}>
      <div className="memory-form-heading">
        <h2>{label}</h2>
        <Button variant="icon" aria-label="Close editor" disabled={busy} onClick={cancel}><Icon name="close"/></Button>
      </div>
      <fieldset className="memory-form-fields" disabled={busy}>
        <label>{isPerson ? 'Name' : 'Title'}
          <input name="title" autoComplete="off" maxLength={120} required value={draft.title} onChange={e => update('title', e.target.value)}/>
        </label>
        {isPerson ? <label>Relationship <span>(optional)</span>
          <input name="relationship" autoComplete="off" maxLength={60} placeholder="Family, friend, mentor…" value={draft.relationship} onChange={e => update('relationship', e.target.value)}/>
        </label> : <label>When it happened <span>(optional)</span>
          <input name="happenedOn" type="date" min="0001-01-01" max="9999-12-31" value={draft.happenedOn} onChange={e => update('happenedOn', e.target.value)}/>
        </label>}
        <label>{isPerson ? 'Biography' : 'Story'}{isPerson && <> <span>(optional)</span></>}
          <textarea name="text" rows={8} maxLength={15000} required={!isPerson} value={draft.text} onChange={e => update('text', e.target.value)} placeholder={isPerson ? 'What would you like to remember about them?' : 'What happened? What made it worth remembering?'}/>
        </label>
        {!isPerson && people.length > 0 && <fieldset className="memory-people-picker">
          <legend>People in this story <span>(optional)</span></legend>
          <div className="memory-person-options">
            {people.map(person => <label key={person.id}>
              <input type="checkbox" checked={draft.personIds.includes(person.id)} disabled={draft.personIds.length >= 30 && !draft.personIds.includes(person.id)} onChange={e => update('personIds', e.target.checked ? [...draft.personIds, person.id] : draft.personIds.filter(id => id !== person.id))}/>
              {person.title}
            </label>)}
          </div>
          {draft.personIds.length === 30 && <p>Up to 30 people can be linked to a story.</p>}
        </fieldset>}
      </fieldset>
      {error && <p role="alert" className="error-message">{error}</p>}
      <div className="memory-form-actions">
        <Button onClick={cancel} disabled={busy}>Cancel</Button>
        <Button type="submit" variant="primary" loading={busy}>{isPerson ? 'Save person' : 'Save story'}</Button>
      </div>
    </form>
  </Modal>;
}
