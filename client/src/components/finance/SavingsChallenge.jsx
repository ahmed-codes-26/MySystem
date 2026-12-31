import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, send } from '../../api/client';
import { formatMoney } from '../../utils/finance';
import Button from '../Button';
import FinanceState from './FinanceState';

const path = '/finance/savings-challenge';
const amounts = Array.from({ length: 365 }, (_, index) => index + 1);
const target = amounts.reduce((sum, amount) => sum + amount, 0);

export default function SavingsChallenge({ onReady }) {
  const [savedAmounts, setSavedAmounts] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(new Set());
  const loaded = Boolean(savedAmounts || loadError);
  useLayoutEffect(() => { if (loaded) onReady(true); }, [loaded, onReady]);

  useEffect(() => {
    const request = new AbortController();
    api(path, { signal: request.signal })
      .then(({ savedAmounts }) => {
        if (!request.signal.aborted) setSavedAmounts(new Set(savedAmounts));
      })
      .catch(error => {
        if (!request.signal.aborted) setLoadError(error.message);
      });
    return () => request.abort();
  }, [attempt]);

  function showSelection(amount, saved) {
    setSavedAmounts(current => {
      const next = new Set(current);
      if (saved) next.add(amount);
      else next.delete(amount);
      return next;
    });
  }

  async function toggle(amount, saved) {
    if (pending.current.has(amount)) return;
    pending.current.add(amount);
    setSaveError('');
    showSelection(amount, saved);
    try {
      await send(path, 'PUT', { amount, saved });
    } catch (error) {
      showSelection(amount, !saved);
      setSaveError(`Could not update box ${amount}. ${error.message} Select the box again to retry.`);
    } finally {
      pending.current.delete(amount);
    }
  }

  const balance = savedAmounts ? [...savedAmounts].reduce((sum, amount) => sum + amount, 0) : 0;

  return <section className="card savings-challenge" aria-labelledby="savings-challenge-title">
    <header className="finance-section-heading">
      <div>
        <h2 id="savings-challenge-title">365-day savings challenge</h2>
        <p className="finance-muted">Choose one amount to set aside each day. Tap a marked box to undo it.</p>
      </div>
      {savedAmounts && <div className="savings-challenge-balance" role="status" aria-atomic="true">
        <span>Challenge balance</span>
        <strong>{formatMoney(balance)}</strong>
        <span>of {formatMoney(target)} · {savedAmounts.size}/{amounts.length} boxes</span>
      </div>}
    </header>
    <FinanceState loading={!savedAmounts && !loadError} error={loadError} label="savings challenge" retry={() => {
      setLoadError('');
      setAttempt(value => value + 1);
    }}>
      {saveError && <p className="finance-error" role="alert">{saveError}</p>}
      {savedAmounts && <div className="savings-challenge-grid" role="group" aria-label="Savings amounts">
        {amounts.map(amount => <Button key={amount} className="savings-challenge-cell"
          aria-label={formatMoney(amount)} aria-pressed={savedAmounts.has(amount)}
          onClick={() => toggle(amount, !savedAmounts.has(amount))}>{amount}</Button>)}
      </div>}
    </FinanceState>
  </section>;
}
