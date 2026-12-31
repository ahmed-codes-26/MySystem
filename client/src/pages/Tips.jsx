import { useContext, useEffect, useLayoutEffect, useState } from 'react';
import { api, send } from '../api/client';
import Button from '../components/Button';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import PageSkeleton from '../components/PageSkeleton';
import Select from '../components/Select';
import { AppReadyContext } from '../context/AppReadyContext';
import '../tips.css';

const path = '/tips';
const categories = { tip: 'Tip', 'how-to': 'How-to', recipe: 'Recipe', other: 'Other' };
const categoryOptions = Object.entries(categories).map(([value, label]) => ({ value, label }));
const filterOptions = [{ value: '', label: 'All categories' }, ...categoryOptions];

function NoteDialog({ note, deleting, open, onClose, onExited, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [category, setCategory] = useState(note.category ?? 'tip');
  const label = deleting ? 'Delete note' : note.id ? 'Edit note' : 'Add note';
  const close = () => { if (!busy) onClose(); };

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const title = form.get('title')?.trim();
    const text = form.get('text')?.trim();
    if (!deleting && (!title || !text)) {
      setError('Enter a title and some notes.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const destination = note.id ? `${path}/${note.id}` : path;
      if (deleting) {
        await send(destination, 'DELETE', { version: note.version });
        onChange(note.id, null);
      } else {
        const fields = { title, text, category };
        if (note.id) fields.version = note.version;
        const saved = await send(destination, note.id ? 'PATCH' : 'POST', fields);
        onChange(saved.id, saved);
      }
      onClose();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <Modal open={open} label={label} className="tips-dialog" initialFocus={deleting ? '[data-cancel]' : '[name=title]'} onClose={close} onExited={onExited}>
    <form className="card tips-form" onSubmit={submit}>
      <h2>{label}</h2>
      {deleting ? <p>Delete “{note.title}” from Tips and Tricks?</p> :
        <fieldset disabled={busy}>
          <label>Title<input name="title" defaultValue={note.title} maxLength={120} required/></label>
          <div className="tips-category-field"><span>Category</span><Select label="Category" value={category} options={categoryOptions} onChange={setCategory} disabled={busy}/></div>
          <label>Notes<textarea name="text" defaultValue={note.text} rows={8} maxLength={15000} required
            placeholder="Write down the steps, ingredients, or details you want to remember."/></label>
        </fieldset>}
      {error && <p className="error-message" role="alert">{error}</p>}
      <div className="tips-actions">
        <Button data-cancel onClick={close} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy} variant={deleting ? 'destructive' : 'primary'} confirm={deleting}>
          {deleting ? 'Delete note' : 'Save note'}
        </Button>
      </div>
    </form>
  </Modal>;
}

export default function Tips() {
  const ready = useContext(AppReadyContext);
  const [library, setLibrary] = useState({ notes: [], loading: true, error: '' });
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    const request = new AbortController();
    api(path, { signal: request.signal })
      .then(notes => {
        if (!request.signal.aborted) setLibrary({ notes, loading: false, error: '' });
      })
      .catch(error => {
        if (!request.signal.aborted) setLibrary({ notes: [], loading: false, error: error.message });
      });
    return () => request.abort();
  }, [attempt]);

  useLayoutEffect(() => { if (!library.loading) ready(); }, [library.loading, ready]);

  function updateNotes(id, saved) {
    setLibrary(current => {
      const notes = current.notes.filter(note => note.id !== id);
      if (saved) notes.unshift(saved);
      return { ...current, notes };
    });
    if (saved && !dialog.note.id) {
      setQuery('');
      setCategory('');
    }
  }

  if (library.loading) return <PageSkeleton/>;

  const search = query.trim().toLocaleLowerCase();
  const matches = library.notes.filter(note => (!category || category === note.category) &&
    [note.title, note.text, categories[note.category]].some(value => value.toLocaleLowerCase().includes(search)));

  return <div className="tips-page">
    <header className="tips-heading">
      <div><h1>Tips and Tricks</h1><p>Keep how-tos, recipes, and quick reminders within reach.</p></div>
      <Button variant="primary" disabled={Boolean(library.error)} onClick={() => setDialog({ note: {}, open: true })}>
        <Icon name="plus" size={17}/>Add note
      </Button>
    </header>

    {library.error ? <div className="tips-list">
      <p className="error-message" role="alert">{library.error}</p>
      <Button onClick={() => {
        setLibrary({ notes: [], loading: true, error: '' });
        setAttempt(value => value + 1);
      }}>Retry</Button>
    </div> : <>
      {library.notes.length > 0 && <div className="tips-filters">
        <label className="tips-search">
          <Icon name="search" size={17}/>
          <input type="search" aria-label="Search notes" placeholder="Search notes" value={query} onChange={event => setQuery(event.target.value)}/>
        </label>
        <Select label="Filter by category" value={category} options={filterOptions} onChange={setCategory}/>
      </div>}
      {matches.length ? <ul className="tips-list">
        {matches.map(note => <li key={note.id}>
          <details className="card tip-note">
            <summary>
              <span className="tip-note-title">{note.title}</span>
              <span className="tip-note-category">{categories[note.category]}</span>
              <Icon name="right" size={16} className="tip-note-chevron"/>
            </summary>
            <div className="tip-note-body">
              <p>{note.text}</p>
              <div className="tips-actions">
                <Button size="small" variant="ghost" onClick={() => setDialog({ note, open: true })}><Icon name="edit" size={15}/>Edit</Button>
                <Button size="small" variant="ghost" onClick={() => setDialog({ note, deleting: true, open: true })}><Icon name="trash" size={15}/>Delete</Button>
              </div>
            </div>
          </details>
        </li>)}
      </ul> : <div className="card tips-empty">
        <Icon name={library.notes.length ? 'search' : 'lightbulb'} size={27}/>
        <h2>{library.notes.length ? 'No matching notes' : 'No notes yet'}</h2>
        <p>{library.notes.length ? 'Try a different search or category.' : 'Add your first note to keep it handy.'}</p>
      </div>}
    </>}

    {dialog && <NoteDialog {...dialog} onClose={() => setDialog(current => ({ ...current, open: false }))} onExited={() => setDialog(null)} onChange={updateNotes}/>}
  </div>;
}
