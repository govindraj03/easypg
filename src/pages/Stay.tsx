import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SHARING, SLOTS, WHO, indiaDate } from '../../shared/options.js';
import { api, day, message, rupees, useApi, type ListingPage, type Sharing } from '../api';
import { Arrow, Loading, Notice, SaveButton, useTitle } from '../parts';
import { useSession } from '../session';

export function Stay() {
  const { id } = useParams();
  const { user } = useSession();
  const { data: l, error, reload } = useApi<ListingPage>(`/listings/${id}`);
  useTitle(l?.name ?? 'PG');
  if (error) return <Notice title={error.message}><Link className="btn" to="/stays">See all PGs <Arrow /></Link></Notice>;
  if (!l) return <Loading />;
  return (
    <article className="stay first" key={l.id}>
      <div className="title">
        <div>
          <p>{l.area}, {l.city}</p>
          <h1>{l.name}</h1>
        </div>
        <SaveButton id={l.id} name={l.name} />
      </div>
      <div className={`shots n${Math.min(l.photos.length, 3)}`}>
        {l.photos.map((p, i) => <img key={p} src={p} alt={`${l.name}, photo ${i + 1} of ${l.photos.length}`} />)}
      </div>
      <div className="split">
        <div className="facts">
          <p className="lede">{l.about}</p>
          <dl>
            <dt>Who can stay</dt><dd>{WHO[l.who]}</dd>
            {l.landmark && <><dt>Getting around</dt><dd>{l.landmark}</dd></>}
            <dt>Included</dt><dd>{l.amenities.length ? l.amenities.join(', ') : 'Ask the owner'}</dd>
          </dl>
          {l.sample && <p className="hint">This is a sample listing. The photos and prices are placeholders.</p>}
        </div>
        <Booking l={l} signedIn={Boolean(user)} reload={reload} />
      </div>
    </article>
  );
}

function Booking({ l, signedIn, reload }: { l: ListingPage; signedIn: boolean; reload: () => void }) {
  const kinds = (Object.keys(SHARING) as Sharing[]).filter((k) => l.rents[k]);
  const [sharing, setSharing] = useState<Sharing>(kinds[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const rent = l.rents[sharing]!;
  const deposit = rent * l.deposit_months;

  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError('');
    try {
      await api('POST', '/visits', { listing_id: l.id, sharing, ...Object.fromEntries(f) });
      reload();
    } catch (err) { setError(message(err)); }
    setBusy(false);
  }

  return (
    <aside className="panel booking">
      <fieldset className="kinds">
        <legend>Rent a month</legend>
        {kinds.map((k) => (
          <label key={k}><input type="radio" name="kind" checked={k === sharing} onChange={() => setSharing(k)} />
            <span>{SHARING[k]}</span><b>{rupees(l.rents[k]!)}</b></label>
        ))}
      </fieldset>
      <div className="cost">
        <p>To move in you’ll pay <b>{rupees(rent + deposit)}</b></p>
        <div className="bar" aria-hidden="true"><i style={{ flex: 1 }} />{l.deposit_months > 0 && <i style={{ flex: l.deposit_months }} />}</div>
        <p className="hint">{rupees(rent)} first month{deposit > 0 && `, plus a ${rupees(deposit)} deposit (${l.deposit_months} ${l.deposit_months === 1 ? 'month' : 'months'})`}</p>
      </div>

      {l.mine ? <Link className="btn" to={`/edit/${l.id}`}>Edit this PG <Arrow /></Link>
        : l.visit ? (
          <div className="done" role="status">
            <h2>{l.visit.status === 'confirmed' ? 'Your visit is confirmed.' : 'Visit requested.'}</h2>
            <p>{day(l.visit.date)}. {l.visit.slot}.</p>
            <Link className="btn line" to="/account">See your visits <Arrow /></Link>
          </div>
        ) : !signedIn ? (
          <button className="btn" onClick={() => navigate('/sign-in', { state: { from: `/stays/${l.id}` } })}>Sign in to book a visit <Arrow /></button>
        ) : (
          <form onSubmit={book}>
            <div className="two">
              <label>Day<input type="date" name="date" required min={indiaDate(1)} max={indiaDate(60)} defaultValue={indiaDate(1)} /></label>
              <label>Time<select name="slot">{SLOTS.map((s) => <option key={s}>{s}</option>)}</select></label>
            </div>
            <label>Anything the owner should know (optional)<textarea name="note" maxLength={500} rows={2} /></label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Request a visit'}</button>
            <p className="hint">Visits are free. The owner sees your name and phone number.</p>
          </form>
        )}
    </aside>
  );
}
