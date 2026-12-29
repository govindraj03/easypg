import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { SHARING } from '../../shared/options.js';
import { api, day, message, rupees, useApi, type Account, type Status } from '../api';
import { Arrow, Card, Loading, Notice, useTitle } from '../parts';
import { useSession } from '../session';

const LABEL: Record<Status, string> = { pending: 'Waiting for the owner', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled' };

export function AccountPage() {
  const { user } = useSession();
  useTitle('Your account');
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to="/sign-in" replace />;
  return <Signed />;
}

function Signed() {
  const { user, setUser, saved } = useSession();
  const navigate = useNavigate();
  const { data, stale, error, reload } = useApi<Account>('/account');
  const [problem, setProblem] = useState('');
  const act = (method: string, path: string, body: unknown) => {
    setProblem('');
    api(method, path, body).catch((e) => setProblem(message(e))).finally(reload);
  };
  const a = data ?? stale;
  if (error) return <Notice title="We couldn’t load your account."><button className="btn" onClick={reload}>Try again</button></Notice>;
  if (!a) return <Loading />;
  const visit = (id: number, status: Status) => act('PATCH', `/visits/${id}`, { status });
  const keep = a.saved.filter((l) => saved.has(l.id));

  return (
    <div className="account first">
      <div className="head"><h1>Hello, {user!.name.split(' ')[0]}</h1>
        <button className="btn line" onClick={() => api('POST', '/logout', {}).then(() => { navigate('/'); setUser(null); }, (e) => setProblem(message(e)))}>Sign out</button></div>
      {problem && <p className="error" role="alert">{problem}</p>}

      <section>
        <h2>Your visits</h2>
        {a.visits.length ? <ul className="rows">{a.visits.map((v) => (
          <li key={v.id}>
            <div><h3><Link to={`/stays/${v.listing_id}`}>{v.name}</Link></h3><p>{v.area}, {v.city} · {SHARING[v.sharing]}</p></div>
            <div><b>{day(v.date)}</b><p>{v.slot}</p></div>
            <div><span className={`tag ${v.status}`}>{LABEL[v.status]}</span>
              {v.phone && <p>Call {v.owner}: <a href={`tel:+91${v.phone}`}>{v.phone}</a></p>}
              {v.sample === 1 && v.status === 'pending' && <p>Sample listing, so nobody may answer.</p>}</div>
            <div>{(v.status === 'pending' || v.status === 'confirmed') && <button className="link" onClick={() => visit(v.id, 'cancelled')}>Cancel visit</button>}</div>
          </li>))}</ul> : <p>No visits yet. <Link to="/stays">Find a PG to see</Link>.</p>}
      </section>

      {a.listings.length > 0 && <section>
        <h2>Visit requests</h2>
        {a.requests.length ? <ul className="rows">{a.requests.map((v) => (
          <li key={v.id}>
            <div><h3>{v.guest}</h3><p>{v.name} · {SHARING[v.sharing]}</p>{v.note && <p>“{v.note}”</p>}</div>
            <div><b>{day(v.date)}</b><p>{v.slot}</p></div>
            <div><span className={`tag ${v.status}`}>{v.status === 'pending' ? 'Needs your answer' : LABEL[v.status]}</span><p><a href={`tel:+91${v.phone}`}>{v.phone}</a></p></div>
            <div>{v.status === 'pending' && <button className="btn" onClick={() => visit(v.id, 'confirmed')}>Confirm</button>}
              {(v.status === 'pending' || v.status === 'confirmed') && <button className="link" onClick={() => visit(v.id, 'declined')}>Decline</button>}</div>
          </li>))}</ul> : <p>Nobody has asked to visit yet.</p>}
      </section>}

      <section>
        <div className="head"><h2>Your PGs</h2><Link className="btn line" to="/list">Add a PG <Arrow /></Link></div>
        {a.listings.length ? <ul className="rows">{a.listings.map((l) => (
          <li key={l.id}>
            <div><h3><Link to={`/stays/${l.id}`}>{l.name}</Link></h3><p>{l.area}, {l.city}</p></div>
            <div><b>From {rupees(l.from)}</b><p>a month</p></div>
            <div><span className={`tag ${l.paused ? 'cancelled' : 'confirmed'}`}>{l.paused ? 'Paused' : 'Live'}</span></div>
            <div><Link to={`/edit/${l.id}`}>Edit</Link>
              <button className="link" onClick={() => act('PATCH', `/listings/${l.id}`, { paused: !l.paused })}>{l.paused ? 'Make live' : 'Pause'}</button></div>
          </li>))}</ul> : <p>You haven’t listed a PG.</p>}
      </section>

      <section>
        <h2>Saved</h2>
        {keep.length ? <div className="grid">{keep.map((l) => <Card key={l.id} l={l} />)}</div> : <p>Use the bookmark on any PG to keep it here.</p>}
      </section>
    </div>
  );
}
