import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { ErrorNote } from '../components/ErrorNote';

export function DailyWeightForm({ date, weightKg, onSaved }: {
  date: string;
  weightKg: number | null;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<string>();
  const [error, setError] = useState<Error | string>();
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const savedWeight = weightKg == null ? '' : String(weightKg);
  const value = draft ?? savedWeight;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = value.trim().replace(',', '.');
    const weight = text === '' ? null : Number(text);
    if (weight !== null && (!/^\d*\.?\d+$/.test(text) || !Number.isFinite(weight) || weight <= 0)) {
      setError('Enter a weight above zero, or leave the field blank to clear it.');
      return;
    }

    setSaving(true);
    setError(undefined);
    try {
      await api.put<void>(`/api/diary/${date}/weight`, { weightKg: weight });
      setDraft(weight === null ? '' : String(weight));
      setMessage(weight === null ? 'Weight cleared.' : 'Weight saved.');
      onSaved();
    } catch (err) {
      setError(err as Error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card stack" onSubmit={submit}>
      <label className="stack">
        <span>Weight (kg)</span>
        <input
          className="input"
          inputMode="decimal"
          value={value}
          disabled={saving}
          onChange={(event) => {
            setDraft(event.target.value);
            setMessage('');
            setError(undefined);
          }}
        />
      </label>
      <div className="button-row">
        <button className="button" disabled={saving || value === savedWeight}>
          {saving ? 'Saving…' : value.trim() === '' && savedWeight ? 'Clear weight' : 'Save weight'}
        </button>
      </div>
      <ErrorNote error={error} />
      {message && <p className="note" role="status">{message}</p>}
    </form>
  );
}
