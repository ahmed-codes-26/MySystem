import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, send } from '../api/client';
import Button from '../components/Button';
import Icon from '../components/Icon';
import MemoryEditor from '../components/MemoryEditor';
import Modal from '../components/Modal';
import PageSkeleton from '../components/PageSkeleton';
import { AppReadyContext } from '../context/AppReadyContext';
import '../memories.css';

const path = '/memories';
const dates = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });
const formatDate = value => dates.format(new Date(value));
const storyDate = story => story.happenedOn ?? story.createdAt.slice(0, 10);

export default function Memories() {
  const ready = useContext(AppReadyContext);
  const [library, setLibrary] = useState({ entries: [], loading: true, error: '' });
  const [view, setView] = useState('person');
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState(null);
  const [opened, setOpened] = useState(null);
  const [editor, setEditor] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [retry, setRetry] = useState(0);
  const readerRef = useRef(null);
  const searchRef = useRef(null);
  const selectedId = selection?.id;

  useEffect(() => {
    const request = new AbortController();
    api(path, { signal: request.signal })
      .then(entries => { if (!request.signal.aborted) setLibrary({ entries, loading: false, error: '' }); })
      .catch(error => { if (!request.signal.aborted) setLibrary({ entries: [], loading: false, error: error.message }); });
    return () => request.abort();
  }, [retry]);

  useLayoutEffect(() => { if (!library.loading) ready(); }, [library.loading, ready]);

  useEffect(() => {
    if (!selection) return;
    const request = new AbortController();
    api(`${path}/${selection.id}`, { signal: request.signal })
      .then(entry => { if (!request.signal.aborted) setOpened({ entry, selection }); })
      .catch(error => { if (!request.signal.aborted) setOpened({ error: error.message, selection }); });
    return () => request.abort();
  }, [selection]);

  useEffect(() => { if (selectedId) readerRef.current?.focus(); }, [selectedId]);

  function switchView(kind) {
    if (kind === view) return;
    setView(kind);
    setSelection(null);
    setOpened(null);
    setQuery('');
  }

  function open(entry) {
    if (entry.id === selectedId) return;
    if (entry.kind !== view) setQuery('');
    setView(entry.kind);
    setSelection({ id: entry.id });
  }

  function back(restoreFocus = true) {
    setOpened(null);
    setSelection(null);
    if (restoreFocus) requestAnimationFrame(() => searchRef.current?.focus());
  }

  async function save(id, input) {
    const entry = await send(id ? `${path}/${id}` : path, id ? 'PATCH' : 'POST', input);
    const { text, ...summary } = entry;
    setLibrary(current => ({ ...current, entries: [...current.entries.filter(item => item.id !== entry.id), summary] }));
    if (entry.id === selectedId) setOpened({ entry, selection });
    else open(entry);
    setQuery('');
  }

  async function remove() {
    if (deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await send(`${path}/${selectedId}`, 'DELETE');
      setLibrary(current => ({ ...current, entries: current.entries.filter(item => item.id !== selectedId) }));
      setRemoving(false);
      back(false);
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeleteBusy(false);
    }
  }

  if (library.loading) return <PageSkeleton/>;

  const people = library.entries.filter(item => item.kind === 'person').sort((a, b) => a.title.localeCompare(b.title));
  const stories = library.entries.filter(item => item.kind === 'story').sort((a, b) => storyDate(b).localeCompare(storyDate(a)) || b.createdAt.localeCompare(a.createdAt));
  const peopleById = new Map(people.map(person => [person.id, person]));
  const isPerson = view === 'person';
  const list = isPerson ? people : stories;
  const search = query.trim().toLocaleLowerCase();
  const matches = list.filter(item => [item.title, item.relationship, item.happenedOn,
    ...((item.personIds ?? []).map(id => peopleById.get(id)?.title)),
  ].some(value => value?.toLocaleLowerCase().includes(search)));
  const reading = opened?.selection === selection ? opened : null;
  const entry = reading?.entry;
  const related = entry && (entry.kind === 'person'
    ? stories.filter(story => story.personIds.includes(entry.id))
    : entry.personIds.map(id => peopleById.get(id)).filter(Boolean));

  return <div className="memories">
    <header className="memory-heading">
      <div><h1>Memories</h1><p>A place for the people and stories you want to remember.</p></div>
      <Button variant="primary" disabled={Boolean(library.error)} onClick={() => setEditor({ entry: { kind: view }, open: true })}>
        <Icon name="plus" size={17}/>{isPerson ? 'Add person' : 'Write story'}
      </Button>
    </header>
    {library.error ? <div className="memory-message">
      <p className="error-message" role="alert">{library.error}</p>
      <Button onClick={() => { setLibrary(current => ({ ...current, loading: true, error: '' })); setRetry(value => value + 1); }}>Retry</Button>
    </div> : <div className={`memory-layout${selection ? ' memory-layout--reading' : ''}`}>
      <section className="memory-library" aria-label="Memories library">
        <div className="memory-views" role="group" aria-label="Entry type">
          <Button variant="ghost" aria-pressed={isPerson} onClick={() => switchView('person')}><Icon name="person" size={18}/>People</Button>
          <Button variant="ghost" aria-pressed={!isPerson} onClick={() => switchView('story')}><Icon name="book" size={18}/>Stories</Button>
        </div>
        <label className="memory-search">
          <Icon name="search" size={17}/><input ref={searchRef} type="search" autoComplete="off" aria-label={isPerson ? 'Search people' : 'Search stories'} placeholder={isPerson ? 'Search people' : 'Search stories'} value={query} onChange={e => setQuery(e.target.value)}/>
        </label>
        {matches.length > 0 ? <ul className="memory-list">
          {matches.map(item => <li key={item.id}>
            <Button variant="ghost" aria-current={item.id === selectedId ? 'true' : undefined} onClick={() => open(item)}>
              <span className="memory-list-icon" aria-hidden="true">{isPerson ? Array.from(item.title)[0].toLocaleUpperCase() : <Icon name="book" size={17}/>}</span>
              <span className="memory-list-text"><strong>{item.title}</strong>
                <small>{isPerson ? item.relationship || 'Biography' : item.happenedOn ? formatDate(item.happenedOn) : `Added ${formatDate(item.createdAt)}`}</small>
              </span>
              <Icon name="right" size={15}/>
            </Button>
          </li>)}
        </ul> : <div className="memory-list-empty">
          <strong>{search ? (isPerson ? 'No matching people' : 'No matching stories') : isPerson ? 'No people yet' : 'No stories yet'}</strong>
          <p>{search ? 'Try a different search.' : isPerson ? 'Start with someone you know well.' : 'Write down a moment that stuck with you.'}</p>
        </div>}
      </section>
      <section className="memory-reader" ref={readerRef} tabIndex={-1} aria-label="Reading pane">
        {selection ? <>
          <Button className="memory-back" variant="ghost" size="small" onClick={() => back()}><Icon name="left" size={16}/>Back to {isPerson ? 'people' : 'stories'}</Button>
          {reading?.error ? <div className="memory-message">
            <p className="error-message" role="alert">{reading.error}</p>
            <Button onClick={() => setSelection({ id: selectedId })}>Retry</Button>
          </div> : !entry ? <p role="status">Opening entry…</p> : <article className="memory-entry">
            <div className="memory-entry-top">
              <div>
                <p className="memory-entry-type"><Icon name={isPerson ? 'person' : 'book'} size={16}/>{isPerson ? 'Biography' : 'Story'}</p>
                <h2>{entry.title}</h2>
                {isPerson && entry.relationship && <p className="memory-entry-meta">{entry.relationship}</p>}
                {!isPerson && entry.happenedOn && <time className="memory-entry-meta" dateTime={entry.happenedOn}>{formatDate(entry.happenedOn)}</time>}
              </div>
              <div className="memory-entry-actions">
                <Button variant="icon" aria-label={`Edit ${view}`} onClick={() => setEditor({ entry, open: true })}><Icon name="edit" size={18}/></Button>
                <Button variant="icon" aria-label={`Delete ${view}`} onClick={() => { setDeleteError(''); setRemoving(true); }}><Icon name="trash" size={18}/></Button>
              </div>
            </div>
            {entry.text.trim() ? <p className="memory-prose">{entry.text}</p> : <p className="memory-no-text">No biography written yet.</p>}
            {related.length > 0 && <section className="memory-related">
              <h3>{isPerson ? 'Stories with this person' : 'People in this story'}</h3>
              <ul>{related.map(item => <li key={item.id}>
                <Button variant="ghost" onClick={() => open(item)}>{item.title}<Icon name="right" size={14}/></Button>
              </li>)}</ul>
            </section>}
          </article>}
        </> : <div className="memory-reader-empty">
          <div className="memory-book-mark"><Icon name="book" size={34}/></div>
          <h2>{list.length ? 'Open an entry' : isPerson ? 'Start with a person' : 'Begin with a moment'}</h2>
          <p>{list.length ? 'Select an entry from the library to read or edit it.' : isPerson ? 'Write about family, friends, or someone who made an impression.' : 'Save a conversation, an adventure, or an ordinary day you want to keep.'}</p>
        </div>}
      </section>
    </div>}
    {editor && <MemoryEditor {...editor} people={people} close={() => setEditor(current => ({ ...current, open: false }))} onExited={() => setEditor(null)} save={save}/>}
    <Modal open={removing} label={isPerson ? 'Delete person' : 'Delete story'} className="memory-dialog memory-dialog--confirm" initialFocus="[data-cancel]" onClose={() => { if (!deleteBusy) setRemoving(false); }} onExited={() => { if (!selection) searchRef.current?.focus(); }}>
      {removing && <div className="memory-form card">
        <h2>{isPerson ? 'Delete this person?' : 'Delete this story?'}</h2>
        <p>{isPerson ? 'This removes the profile and its biography. Stories linked to this person stay in your journal.' : 'This permanently removes the story from your journal.'}</p>
        {deleteError && <p className="error-message" role="alert">{deleteError}</p>}
        <div className="memory-form-actions">
          <Button data-cancel disabled={deleteBusy} onClick={() => setRemoving(false)}>Cancel</Button>
          <Button variant="destructive" confirm loading={deleteBusy} onClick={remove}>Delete {view}</Button>
        </div>
      </div>}
    </Modal>
  </div>;
}
