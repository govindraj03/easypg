import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CITIES, SHARING } from '../../shared/options.js';
import { rupees, useApi, type Listing } from '../api';
import { BUDGETS, Card, Loading, Notice, Options, Select, useTitle } from '../parts';

export function Stays() {
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';
  const put = (k: string, v: string) => setParams((p) => {
    const next = new URLSearchParams(p);
    if (v) next.set(k, v); else next.delete(k);
    return next;
  }, { replace: true });
  const [q, setQ] = useState(get('q'));
  useEffect(() => {
    if (q === get('q')) return;
    const t = setTimeout(() => put('q', q), 250);
    return () => clearTimeout(t);
  }, [q]);
  // Footer links and the Back button change the address without touching the box.
  useEffect(() => setQ(get('q')), [params.get('q')]);

  const { data, stale, error } = useApi<Listing[]>(`/listings?${params}`);
  const list = data ?? stale;
  const city = get('city');
  const title = city ? `PGs in ${city}` : 'All PGs';
  useTitle(title);
  const max = get('max');
  const budgets = max && !BUDGETS.includes(+max) ? [...BUDGETS, +max].sort((a, b) => a - b) : BUDGETS;
  const filtered = ['city', 'max', 'who', 'sharing', 'q'].some(get);

  return (
    <section className="first">
      <h1>{title}</h1>
      <div className="search filters">
        <label className="pick"><span>Area or name</span>
          <input type="search" value={q} placeholder="Try Indiranagar" onChange={(e) => setQ(e.target.value)} /></label>
        <Select label="City" value={city} onChange={(v) => put('city', v)}>
          <option value="">All cities</option>{CITIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Select label="Monthly rent" value={max} onChange={(v) => put('max', v)}>
          <option value="">Any rent</option>{budgets.map((b) => <option key={b} value={b}>Up to {rupees(b)}</option>)}
        </Select>
        <Select label="Room" value={get('sharing')} onChange={(v) => put('sharing', v)}>
          <option value="">Any room</option><Options of={SHARING} />
        </Select>
        <Select label="Who’s moving in" value={get('who')} onChange={(v) => put('who', v)}>
          <option value="">Anyone</option><option value="women">A woman</option><option value="men">A man</option>
        </Select>
      </div>
      {error ? <Notice title="We couldn’t load the PGs."><p>{error.message}</p></Notice> : !list ? <Loading /> : (
        <>
          <div className="head">
            <p role="status">{list.length} {list.length === 1 ? 'PG' : 'PGs'}</p>
            <Select label="Sort by" value={get('sort')} onChange={(v) => put('sort', v)}>
              <option value="">Newest</option><option value="low">Lowest rent</option><option value="high">Highest rent</option>
            </Select>
          </div>
          {list.length ? <div className="grid">{list.map((l) => <Card key={l.id} l={l} sharing={get('sharing')} />)}</div> : (
            <Notice title="No PGs match all of that.">
              <p>Try a higher rent or another area.</p>
              {filtered && <button className="btn" onClick={() => setParams({})}>Clear filters</button>}
            </Notice>
          )}
        </>
      )}
    </section>
  );
}
