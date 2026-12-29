import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CITIES, SHARING, WHO } from '../shared/options.js';
import { rupees, type Listing } from './api';
import { useSession } from './session';

export const BUDGETS = [8000, 10000, 15000, 20000, 30000];

export function useTitle(title: string) {
  useEffect(() => { document.title = title ? `${title} | Eazypg` : 'Eazypg: find a PG and book a visit'; }, [title]);
}

export const Arrow = () => (
  <svg className="arrow" viewBox="0 0 20 12" aria-hidden="true"><path d="M1 6h17M13 1l5 5-5 5" /></svg>
);

export function Select({ label, value, onChange, children }: {
  label: string; value: string; onChange: (v: string) => void; children: ReactNode;
}) {
  return (
    <label className="pick">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
    </label>
  );
}

export function Options({ of }: { of: Record<string, string> }) {
  return <>{Object.entries(of).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</>;
}

export function SearchBar() {
  const [f, set] = useState({ city: '', max: '', sharing: '' });
  const go = useNavigate();
  function submit(e: FormEvent) {
    e.preventDefault();
    go(`/stays?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}`);
  }
  return (
    <form className="search" onSubmit={submit} role="search">
      <Select label="City" value={f.city} onChange={(city) => set({ ...f, city })}>
        <option value="">All cities</option>{CITIES.map((c) => <option key={c}>{c}</option>)}
      </Select>
      <Select label="Monthly rent" value={f.max} onChange={(max) => set({ ...f, max })}>
        <option value="">Any rent</option>
        {BUDGETS.map((b) => <option key={b} value={b}>Up to {rupees(b)}</option>)}
      </Select>
      <Select label="Room" value={f.sharing} onChange={(sharing) => set({ ...f, sharing })}>
        <option value="">Any room</option><Options of={SHARING} />
      </Select>
      <button className="btn">Search</button>
    </form>
  );
}

export function SaveButton({ id, name }: { id: number; name: string }) {
  const { saved, toggleSaved } = useSession();
  const on = saved.has(id);
  return (
    <button className="save" aria-pressed={on} aria-label={`Save ${name}`} onClick={() => toggleSaved(id)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12V21l-6-4.6L6 21z" /></svg>
    </button>
  );
}

export function Card({ l, sharing }: { l: Listing; sharing?: string }) {
  const rent = l.rents[sharing as keyof Listing['rents']];
  return (
    <article className="card">
      <Link to={`/stays/${l.id}`}>
        <img src={l.photos[0]} alt="" loading="lazy" />
        <p className="meta">{l.area}, {l.city}</p>
        <h3>{l.name}</h3>
        <p className="price">{rent ? rupees(rent) : `From ${rupees(l.from)}`} a month <span>· {WHO[l.who]}</span></p>
      </Link>
      <SaveButton id={l.id} name={l.name} />
    </article>
  );
}

export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="notice"><h2>{title}</h2>{children}</div>;
}
export const Loading = () => <p className="loading" role="status">Loading…</p>;

/** Brush drawing: a made bed, an open window, a hanging bulb and a glass of chai. */
export function RoomDrawing() {
  return (
    <svg className="drawing" viewBox="0 0 420 320" role="img" aria-label="Line drawing of a small room with a bed, a window and a glass of chai">
      <path d="M38 40c42-5 82-4 118-1 3 38 2 74 0 108-40 4-78 3-116 1-4-36-4-72-2-108Z" />
      <path d="M97 38c2 36 1 74 0 111M38 92c40 3 78 2 118-1" />
      <path d="M52 132c10-16 18-18 27-4 8-22 14-26 22-20" />
      <path d="M262 4c3 26-2 42 0 60M246 88c-2-34 34-34 32-1-2 12-6 14-7 23h-18c0-9-5-12-7-22Z" />
      <path d="M232 98l-14 7M292 98l15 8M262 126v12" />
      <path d="M128 296c3-42 0-66 2-88M130 262c84-4 170-3 256 0M388 298c-2-36 2-78-2-112-20-8-34-6-44-2" />
      <path d="M134 258c-2-24 8-34 40-34 66-2 120-8 168 2 26 4 42 14 42 34" />
      <path d="M296 220c-6-22 6-34 40-32 34 0 46 8 44 32M176 226c10 12 12 24 8 34M214 224c12 12 14 24 10 36M252 222c12 12 12 26 10 38" />
      <path d="M30 252c24-4 44-4 68 0M40 254c0 16-2 30-5 44M88 254c0 16 2 30 6 44" />
      <path d="M50 214c10-3 20-3 30 0-2 14-3 24-5 34-8 2-14 2-20 0-2-10-4-22-5-34ZM51 224c10 3 18 3 28 0M58 202c-6-8 6-12 0-22M71 202c-6-8 6-12 0-20" />
    </svg>
  );
}
