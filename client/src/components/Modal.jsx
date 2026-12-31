import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({ open = true, children, onClose, onExited, label, className = '', style, initialFocus }) {
  const ref = useRef(null);
  const content = useRef(null);
  const [present, setPresent] = useState(open);
  const visible = open || present;
  if (open) content.current = { children, label };

  useLayoutEffect(() => {
    if (!open) return;
    const dialog = ref.current;
    if (!dialog.open) {
      dialog.showModal();
      if (initialFocus) dialog.querySelector(initialFocus)?.focus({ preventScroll: true });
    }
    setPresent(true);
  }, [open, initialFocus]);

  useLayoutEffect(() => {
    if (!visible) return;
    const dialog = ref.current;
    return () => { if (dialog.open) dialog.close(); };
  }, [visible]);

  useLayoutEffect(() => {
    if (open || !present) return;
    const dialog = ref.current;
    let finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      dialog.close();
      content.current = null;
      setPresent(false);
      onExited?.();
    }
    function finishWhenHidden() {
      if (document.hidden) finish();
    }
    function finishAnimation(event) {
      if (event.target === dialog && event.animationName === 'modal-disappear') finish();
    }

    const { animationName, animationDuration } = getComputedStyle(dialog);
    if (animationName !== 'modal-disappear' || document.hidden) {
      finish();
      return;
    }
    const duration = Number.parseFloat(animationDuration) * (animationDuration.endsWith('ms') ? 1 : 1000);
    const fallback = setTimeout(finish, duration + 70);
    dialog.addEventListener('animationend', finishAnimation);
    dialog.addEventListener('animationcancel', finishAnimation);
    document.addEventListener('visibilitychange', finishWhenHidden);
    return () => {
      finished = true;
      clearTimeout(fallback);
      dialog.removeEventListener('animationend', finishAnimation);
      dialog.removeEventListener('animationcancel', finishAnimation);
      document.removeEventListener('visibilitychange', finishWhenHidden);
    };
  }, [open, present, onExited]);

  if (!visible) return null;
  function requestClose(event) {
    event.preventDefault();
    event.stopPropagation();
    if (open) onClose();
  }
  return createPortal(<dialog ref={ref} style={style} inert={!open}
    className={`themed-dialog ${open ? 'modal-enter' : 'modal-exit'} ${className}`}
    aria-label={content.current?.label} onCancel={requestClose} onKeyDown={event => {
      if (event.key === 'Escape') requestClose(event);
    }}>{content.current?.children}</dialog>, document.body);
}
