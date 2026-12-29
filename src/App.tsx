import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { CITIES } from '../shared/options.js';
import { Arrow, Notice, useTitle } from './parts';
import { useSession } from './session';
import { Home } from './pages/Home';
import { Stays } from './pages/Stays';
import { Stay } from './pages/Stay';
import { SignIn } from './pages/SignIn';
import { AccountPage } from './pages/Account';
import { ListingForm } from './pages/ListingForm';
import { Help } from './pages/Help';

function Header() {
  const { user } = useSession();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  return (
    <header className={pathname === '/' ? 'top big' : 'top'}>
      <Link to="/" className="wordmark" aria-label="Eazypg home">eazypg</Link>
      <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      <nav id="nav" className={open ? 'open' : ''}>
        <NavLink to="/stays">Find a PG</NavLink>
        <NavLink to="/list">List your PG</NavLink>
        <NavLink to="/help">How it works</NavLink>
        {user ? <NavLink to="/account" className="pill">{user.name.split(' ')[0]}</NavLink>
          : <NavLink to="/sign-in" className="pill">Sign in</NavLink>}
      </nav>
    </header>
  );
}

function Footer() {
  const { user } = useSession();
  return (
    <footer>
      <span className="wordmark" aria-hidden="true">eazy<br />pg</span>
      <div>
        <h2>Looking</h2>
        <Link to="/stays">All PGs</Link>
        <Link to="/stays?who=women">Women-friendly PGs</Link>
        <Link to="/stays?sharing=single">Single rooms</Link>
        <Link to="/help">How visits work</Link>
      </div>
      <div>
        <h2>Cities</h2>
        {CITIES.map((c) => <Link key={c} to={`/stays?city=${c}`}>{c}</Link>)}
      </div>
      <div>
        <h2>Owners</h2>
        <Link to="/list">List your PG</Link>
        <Link to="/account">Visit requests</Link>
        <Link to="/help">Help for owners</Link>
        {user === null && <Link to="/sign-in">Sign in</Link>}
      </div>
    </footer>
  );
}

function Missing() {
  useTitle('Page not found');
  return <Notice title="That page isn’t here."><Link className="btn" to="/stays">See all PGs <Arrow /></Link></Notice>;
}

export function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <p className="strip">Own a PG? Listing it is free. <Link to="/list">Add yours <Arrow /></Link></p>
      <Header />
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/stays" element={<Stays />} />
          <Route path="/stays/:id" element={<Stay />} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/list" element={<ListingForm key="new" />} />
          <Route path="/edit/:id" element={<ListingForm key="edit" />} />
          <Route path="/help" element={<Help />} />
          <Route path="*" element={<Missing />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
