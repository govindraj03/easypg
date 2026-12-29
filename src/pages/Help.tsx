import { Link } from 'react-router-dom';
import { Arrow, useTitle } from '../parts';

const LOOKING = [
  ['Do I pay anything here?', 'No. Eazypg doesn’t take payments. You agree the rent and deposit with the owner, after you’ve seen the room.'],
  ['What happens when I request a visit?', 'The owner gets your name, phone number, day and time. When they confirm, their number appears in your account.'],
  ['Can I change a visit?', 'Cancel it from your account, then request a new day. You can have one open visit with each PG.'],
  ['What should I check in the room?', 'Look at the actual bed you’d get. Ask about the notice period, how the deposit is returned, electricity charges, gate timings and meals. Get it in writing before you pay.'],
];
const OWNERS = [
  ['What does it cost to list?', 'Nothing.'],
  ['How do I answer requests?', 'Open your account. Each request shows who’s coming and when, with buttons to confirm or decline.'],
  ['My rooms are full. What now?', 'Pause the listing. It disappears from search, and you can make it live again whenever you like.'],
];

const List = ({ of }: { of: string[][] }) => <dl className="faq">{of.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>;

export function Help() {
  useTitle('How it works');
  return (
    <div className="first">
      <h1>See the room first. Decide after.</h1>
      <section><h2>If you’re looking</h2><List of={LOOKING} />
        <Link className="btn" to="/stays">Find a PG <Arrow /></Link></section>
      <section><h2>If you own a PG</h2><List of={OWNERS} />
        <Link className="btn" to="/list">List your PG <Arrow /></Link></section>
    </div>
  );
}
