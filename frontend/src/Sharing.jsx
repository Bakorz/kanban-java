import { useEffect, useId, useRef, useState } from 'react';
import { ErrorMessage, Field, WorkspaceLoading, useOperation } from './ui.jsx';

const UUID_PATTERN = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

function SharingDialog({ title, onClose, children }) {
  const panel = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = panel.current;
    const trigger = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  return <dialog ref={panel} className="modal-panel sharing-dialog" aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <header className="sharing-dialog__header">
      <h2 id={titleId}>{title}</h2>
      <button type="button" onClick={onClose}>Close</button>
    </header>
    {children}
  </dialog>;
}

export function SharingIdDialog({ sharingId, onClose }) {
  const fieldId = useId();
  const target = useRef(null);
  const timer = useRef(null);
  const [feedback, setFeedback] = useState('');
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    let message;
    try {
      await navigator.clipboard.writeText(sharingId);
      message = 'Sharing ID copied.';
    } catch {
      message = 'Couldn’t copy automatically. Select the ID and copy it manually.';
    }
    clearTimeout(timer.current);
    setFeedback((previous) => previous === message ? `${message}\u00a0` : message);
    timer.current = setTimeout(() => setFeedback(''), 5000);
  }
  useEffect(() => {
    const field = target.current;
    const handle = (event) => { if (event.command === '--copy-sharing-id') void copy(); };
    field.addEventListener('command', handle);
    return () => field.removeEventListener('command', handle);
  }, [sharingId]);
  return <SharingDialog title="Your sharing ID" onClose={onClose}>
    <p className="sharing-dialog__copy">Send this ID to a board owner you know. After they add you, the board will appear under My boards.</p>
    <label className="sharing-label" htmlFor={fieldId}>Sharing ID</label>
    <div className="sharing-row">
      <input id={fieldId} className="sharing-id" ref={target} readOnly value={sharingId} onFocus={(event) => event.currentTarget.select()} />
      <button type="button" command="--copy-sharing-id" commandfor={fieldId}
        onClick={'CommandEvent' in window ? undefined : () => { void copy(); }}>Copy ID</button>
    </div>
    <p className="sharing-feedback" role="status" aria-atomic="true">{feedback}</p>
  </SharingDialog>;
}

export function BoardSharingDialog({ api, board, onClose }) {
  const path = `/api/boards/${board.id}/members`;
  const hintId = useId();
  const [members, setMembers] = useState(null);
  const [sharingId, setSharingId] = useState('');
  const [status, setStatus] = useState('');
  const [removing, setRemoving] = useState(null);
  const focusTarget = useRef(null);
  const removeTrigger = useRef(null);
  const [loadError, setLoadError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const cancelRemoval = useRef(null);
  const mutation = useOperation();
  useEffect(() => {
    let active = true;
    api(path).then(({ members: current }) => {
      if (active) setMembers(current);
    }).catch((error) => {
      if (active) setLoadError(error);
    });
    return () => { active = false; };
  }, [api, path, loadAttempt]);
  useEffect(() => { if (removing) cancelRemoval.current?.focus(); }, [removing]);

  function load() {
    setLoadError(null);
    setLoadAttempt((attempt) => attempt + 1);
  }
  function add(event) {
    event.preventDefault();
    if (members === null || removing) return;
    setStatus('');
    void mutation.run(async () => {
      const id = sharingId.trim();
      const { members: current } = await api(path, { method: 'POST', body: { sharingId: id } });
      setStatus(members.includes(id.toLowerCase()) ? 'This editor already has access.' : 'Editor added.');
      setMembers(current);
      setSharingId('');
    });
  }
  function confirmRemoval() {
    setStatus('');
    void mutation.run(async () => {
      const { members: current } = await api(`${path}/${removing}`, { method: 'DELETE' });
      setMembers(current);
      setRemoving(null);
      setStatus('Editor access removed.');
      focusTarget.current?.focus();
    });
  }

  return <SharingDialog title="Share board" onClose={onClose}>
    <p className="sharing-dialog__copy">Editors can add, edit, move, and delete cards on <strong>{board.name}</strong>. Only you can change the board or manage access.</p>
    {members === null && !loadError && <WorkspaceLoading label="Loading editors…" />}
    {loadError && <><ErrorMessage error={loadError} /><button type="button" onClick={load}>Try again</button></>}
    {members !== null && <>
      <form className="sharing-form" method="post" onSubmit={add}>
        <p id={hintId}>Ask the other person for the sharing ID on their My boards page.</p>
        <div className="sharing-row">
          <Field label="Editor’s sharing ID" name="sharingId" aria-describedby={hintId} required
            pattern={`\\s*${UUID_PATTERN}\\s*`} title="Enter the full sharing ID, including hyphens."
            autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80}
            readOnly={mutation.pending || !!removing} value={sharingId} onChange={(event) => setSharingId(event.target.value)} />
          <button type="submit" className="primary" disabled={mutation.pending || !!removing}>{mutation.pending && !removing ? 'Adding…' : 'Add editor'}</button>
        </div>
      </form>
      <h3 className="sharing-list-title" ref={focusTarget} tabIndex={-1}>Editors <span>{members.length}</span></h3>
      {members.length ? <ul className="sharing-list" role="list">
        {members.map((member) => <li key={member}>
          <code>{member}</code>
          <button type="button" className="sharing-remove" aria-label={`Remove editor ${member}`}
            disabled={mutation.pending} aria-expanded={removing === member} onClick={(event) => {
              removeTrigger.current = event.currentTarget;
              setRemoving(member);
            }}>Remove</button>
          {removing === member && <div className="sharing-confirm">
            <p>This editor will lose access. Their saved card changes will stay.</p>
            <div className="actions">
              <button type="button" ref={cancelRemoval} disabled={mutation.pending} onClick={() => {
                setRemoving(null); removeTrigger.current?.focus();
              }}>Cancel</button>
              <button type="button" className="danger" disabled={mutation.pending} onClick={confirmRemoval}>{mutation.pending ? 'Removing…' : 'Remove access'}</button>
            </div>
          </div>}
        </li>)}
      </ul> : <p className="sharing-empty">This board is private. Add an editor to share it.</p>}
    </>}
    <ErrorMessage error={mutation.error} />
    <p className="sharing-feedback" role="status" aria-atomic="true">{status}</p>
  </SharingDialog>;
}
