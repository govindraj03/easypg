import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CITIES } from '../../shared/options.js';
import { rupees, useApi, type Listing } from '../api';
import { Arrow, Card, Loading, Notice, RoomDrawing, SearchBar, useTitle } from '../parts';

export function Home() {
  useTitle('');
  const { data, error } = useApi<Listing[]>('/listings');
  const [budget, setBudget] = useState(12000);
  const within = data?.filter((l) => l.from <= budget).length;
  return (
    <>
      <section className="hero">
        <h1>Find a PG you’ll look forward to coming home to.</h1>
        <figure className="a"><img src="/photos/hero-room.jpg" alt="Sunlit shared room with a sofa, wooden chairs and hanging plants" />
          <figcaption><small>Rooms</small> See the actual room before you pay for it.</figcaption></figure>
        <figure className="b"><img src="/photos/hero-chai.jpg" alt="A cup of tea on a linen cloth" />
          <figcaption><small>Mornings</small> Know if chai and breakfast come with the rent.</figcaption></figure>
        <SearchBar />
      </section>

      <section>
        <div className="head"><h2>Have a look around</h2><Link className="btn line" to="/stays">See all PGs <Arrow /></Link></div>
        {error ? <Notice title="We couldn’t load the PGs."><p>{error.message}</p></Notice>
          : data ? <div className="grid">{data.slice(0, 6).map((l) => <Card key={l.id} l={l} />)}</div> : <Loading />}
        {data?.some((l) => l.sample) && <p className="hint">Some of these are sample listings.</p>}
      </section>

      <section className="panel budget">
        <div>
          <h2>Not sure where to look? Start with what you can spend.</h2>
          <Link className="btn" to={`/stays?max=${budget}&sort=low`}>
            {within === undefined ? 'See PGs' : `See ${within} ${within === 1 ? 'PG' : 'PGs'}`} <Arrow />
          </Link>
        </div>
        <label>
          <span>Up to</span>
          <output>{rupees(budget)}</output>
          <input type="range" min={6000} max={30000} step={500} value={budget}
            aria-valuetext={`${rupees(budget)} a month`} onChange={(e) => setBudget(+e.target.value)} />
          <span>a month</span>
        </label>
      </section>

      <section>
        <h2>Pick a city</h2>
        <ul className="cities">
          {CITIES.map((c) => (
            <li key={c}><Link to={`/stays?city=${c}`}>{c}<span>{data ? data.filter((l) => l.city === c).length : ''}</span></Link></li>
          ))}
        </ul>
      </section>

      <section className="panel owner">
        <div>
          <h2>Have rooms to fill? Put them where people are looking.</h2>
          <p>Add photos and rent, choose which visits to accept, and pause your listing when you’re full.</p>
          <Link className="btn" to="/list">List your PG <Arrow /></Link>
        </div>
        <RoomDrawing />
      </section>
    </>
  );
}
