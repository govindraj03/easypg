import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, message, type User } from '../api';
import { useTitle } from '../parts';
import { useSession } from '../session';

export function SignIn() {
  const { user, setUser } = useSession();
  const { state } = useLocation();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useTitle(joining ? 'Create an account' : 'Sign in');
  if (user) return <Navigate to={state?.from ?? '/account'} replace />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setError('');
    try { setUser(await api<User>('POST', joining ? '/signup' : '/login', body)); }
    catch (err) { setError(message(err)); setBusy(false); }
  }
  return (
    <section className="panel narrow">
      <h1>{joining ? 'Create an account' : 'Sign in'}</h1>
      <form onSubmit={submit}>
        {joining && <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={60} /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        {joining && <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required />
          <small>Shared only with the owner or guest of a visit.</small></label>}
        <label>Password<input name="password" type="password" required minLength={joining ? 8 : undefined}
          autoComplete={joining ? 'new-password' : 'current-password'} />
          {joining && <small>At least 8 characters.</small>}</label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{joining ? 'Create account' : 'Sign in'}</button>
      </form>
      <p>{joining ? 'Already have an account?' : 'New here?'}{' '}
        <button className="link" onClick={() => { setJoining(!joining); setError(''); }}>{joining ? 'Sign in' : 'Create an account'}</button></p>
    </section>
  );
}
