import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AMENITIES, CITIES, SHARING, WHO } from '../../shared/options.js';
import { api, message, useApi, type ListingPage, type Sharing } from '../api';
import { Arrow, Loading, Notice, Options, useTitle } from '../parts';
import { useSession } from '../session';

/** Phone photos are huge, so shrink them before upload. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => { throw new Error(`${file.name} isn’t a photo we can read. Use JPG, PNG or WebP.`); });
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('We couldn’t read that photo.'))), 'image/jpeg', 0.82));
}

export function ListingForm() {
  const { id } = useParams();
  const { user } = useSession();
  useTitle(id ? 'Edit your PG' : 'List your PG');
  if (user === undefined) return <Loading />;
  if (!user) {
    if (id) return <Navigate to="/sign-in" state={{ from: `/edit/${id}` }} replace />;
    return (
      <Notice title="List your PG for free">
        <p>You’ll need a few photos, the rent for each room type, and about five minutes. Listings go live straight away.</p>
        <Link className="btn" to="/sign-in" state={{ from: '/list' }}>Sign in to start <Arrow /></Link>
      </Notice>
    );
  }
  return id ? <Edit id={id} /> : <Form />;
}

function Edit({ id }: { id: string }) {
  const { data, error } = useApi<ListingPage>(`/listings/${id}`);
  if (error || (data && !data.mine)) return <Notice title={error?.message ?? 'Only the owner can edit this PG.'} />;
  return data ? <Form was={data} /> : <Loading />;
}

function Form({ was }: { was?: ListingPage }) {
  const [photos, setPhotos] = useState(was?.photos ?? []);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true); setError('');
    try {
      for (const file of [...files].slice(0, 8 - photos.length)) {
        const { url } = await api<{ url: string }>('POST', '/uploads', await shrink(file));
        setPhotos((p) => [...p, url]);
      }
    } catch (e) { setError(message(e)); }
    setUploading(false);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError('');
    try {
      const { id } = await api<{ id: number }>(was ? 'PUT' : 'POST', was ? `/listings/${was.id}` : '/listings',
        { ...Object.fromEntries(f), amenities: f.getAll('amenities'), photos });
      navigate(`/stays/${id}`);
    } catch (err) { setError(message(err)); setBusy(false); }
  }
  const field = (name: 'name' | 'area' | 'landmark') => ({ name, defaultValue: was?.[name] });

  return (
    <section className="panel form">
      <h1>{was ? `Edit ${was.name}` : 'List your PG'}</h1>
      <form onSubmit={submit}>
        <div className="two">
          <label>Name of the PG<input {...field('name')} required minLength={3} maxLength={60} /></label>
          <label>City<select name="city" defaultValue={was?.city}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Area<input {...field('area')} required minLength={2} maxLength={60} /></label>
          <label>Getting around (optional)<input {...field('landmark')} maxLength={100} placeholder="5 minutes on foot from the metro" /></label>
          <label>Who can stay<select name="who" defaultValue={was?.who}><Options of={WHO} /></select></label>
          <label>Deposit, in months of rent<input name="deposit_months" type="number" min={0} max={12} required defaultValue={was?.deposit_months ?? 2} /></label>
        </div>
        <fieldset><legend>Rent a month, in rupees. Leave a room type empty if you don’t have it.</legend>
          <div className="three">{(Object.keys(SHARING) as Sharing[]).map((k) => (
            <label key={k}>{SHARING[k]}<input name={k} type="number" inputMode="numeric" min={1000} max={200000} defaultValue={was?.rents[k] ?? ''} /></label>
          ))}</div></fieldset>
        <label>What’s it like to live there?<textarea name="about" rows={5} required minLength={30} maxLength={1200} defaultValue={was?.about} /></label>
        <fieldset><legend>Included in the rent</legend>
          <div className="checks">{AMENITIES.map((a) => (
            <label key={a}><input type="checkbox" name="amenities" value={a} defaultChecked={was?.amenities.includes(a)} /><span>{a}</span></label>
          ))}</div></fieldset>
        <fieldset><legend>Photos. The first one is the cover.</legend>
          <div className="photos">
            {photos.map((p, i) => (
              <div key={p}><img src={p} alt={`Photo ${i + 1}`} />
                <button type="button" onClick={() => setPhotos(photos.filter((x) => x !== p))} aria-label={`Remove photo ${i + 1}`}>Remove</button></div>
            ))}
            {photos.length < 8 && <label className="drop"><input type="file" accept="image/*" multiple disabled={uploading}
              onChange={(e) => { add(e.target.files); e.target.value = ''; }} /><span>{uploading ? 'Uploading…' : 'Add photos'}</span></label>}
          </div></fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy || uploading}>{was ? 'Save changes' : 'Publish'}</button>
      </form>
    </section>
  );
}
