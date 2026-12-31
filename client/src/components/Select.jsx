import { useEffect, useId, useRef } from 'react';
import Icon from './Icon';

// Themed native radio choices retain arrow-key support inside the existing popup.
export default function Select({ label, value, options, onChange, disabled = false, placeholder = 'Choose', className = '' }) {
  const menu = useRef(null);
  const trigger = useRef(null);
  const id = useId();
  const selectedLabel = options.find(option => option.value === value)?.label ?? placeholder;

  useEffect(() => {
    const dismiss = event => {
      if (menu.current?.open && !menu.current.contains(event.target)) menu.current.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);

  useEffect(() => { if (disabled) menu.current.open = false; }, [disabled]);

  function close() {
    menu.current.open = false;
    trigger.current.focus({ preventScroll: true });
  }

  function keyDown(event) {
    if (disabled) return;
    if (event.key === 'Tab' && menu.current.open) {
      const details = menu.current;
      requestAnimationFrame(() => { if (!details.contains(document.activeElement)) details.open = false; });
    } else if (menu.current.open && (event.key === 'Escape' || (event.key === 'Enter' && event.target.type === 'radio'))) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.target === trigger.current && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      menu.current.open = true;
      const enabled = [...menu.current.querySelectorAll('input:not(:disabled)')];
      const target = enabled.find(input => input.checked) ?? (event.key === 'ArrowUp' ? enabled.at(-1) : enabled[0]);
      target?.focus();
    }
  }

  return <details ref={menu} className={`theme-picker app-select ${className}`} onKeyDown={keyDown}>
    <summary ref={trigger} aria-label={`${label}: ${selectedLabel}`} aria-disabled={disabled || undefined} tabIndex={disabled ? -1 : 0} onClick={event => { if (disabled) event.preventDefault(); }}>
      <span className="select-value">{selectedLabel}</span><Icon name="down" className="theme-chevron" size={18}/>
    </summary>
    <fieldset className="theme-options" disabled={disabled}>
      <legend>{label}</legend>
      {options.length ? options.map(option => <label key={option.value} className="theme-option" onClick={event => {
        if (!event.detail || disabled || option.disabled) return;
        event.preventDefault();
        onChange(option.value);
        close();
      }}>
        <input type="radio" name={id} value={option.value} checked={value === option.value} disabled={option.disabled} onChange={() => onChange(option.value)}/>
        <span>{option.label}</span>
      </label>) : <p className="select-empty">No choices available.</p>}
    </fieldset>
  </details>;
}
