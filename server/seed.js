// Twelve sample PGs so a new install isn't empty. They belong to an account
// nobody can sign in to. See `npm run samples` to take them over or remove them.
export const SAMPLE_EMAIL = 'samples@eazypg.invalid';

const rows = [
  // name, city, area, landmark, who, single, double, triple, deposit months, about, amenities
  ['Marigold House', 'Bengaluru', 'Indiranagar', '8 minutes on foot from the metro', 'women', 19500, 13500, null, 2,
    'Four floors on a quiet cross road, with plants on every landing. Breakfast and dinner are cooked downstairs, and the terrace is open until eleven.',
    ['Meals', 'Wi-Fi', 'Washing machine', 'Power backup', 'Housekeeping', 'Study desk']],
  ['The Long Balcony', 'Mumbai', 'Bandra West', '10 minutes on foot from the station', 'anyone', 28000, 18500, null, 3,
    'A third-floor flat turned into five rooms along one shared balcony. The kitchen is yours to cook in, and each shelf in the fridge has a name on it.',
    ['Wi-Fi', 'Air conditioning', 'Washing machine', 'Kitchen access', 'Housekeeping']],
  ['Lamp & Ledger', 'Hyderabad', 'Gachibowli', '5 minutes by auto from the Financial District', 'men', 16000, 10500, 8000, 1,
    'Built for people with early shifts. Breakfast starts at six, the study room never closes, and the lift works through power cuts.',
    ['Meals', 'Wi-Fi', 'Air conditioning', 'Power backup', 'Study desk', 'Two-wheeler parking']],
  ['Whitewash', 'Pune', 'Viman Nagar', '12 minutes by bus from the airport road offices', 'women', 14500, 9800, null, 2,
    'Bright rooms with big windows and proper cupboards. The warden lives on the ground floor and hands out keys to the front gate.',
    ['Meals', 'Wi-Fi', 'Attached bathroom', 'Washing machine', 'Housekeeping']],
  ['Corner Room', 'Chennai', 'Adyar', '15 minutes on foot from the beach', 'anyone', 15500, 10000, null, 2,
    'A family home with six guest rooms upstairs. Filter coffee is at seven, and lunch is packed for you if you ask the night before.',
    ['Meals', 'Wi-Fi', 'Air conditioning', 'Attached bathroom', 'Two-wheeler parking']],
  ['The Yellow Chair', 'Delhi', 'Hauz Khas', '7 minutes on foot from the metro', 'anyone', 24000, 15000, null, 2,
    'Eight rooms above a small bookshop. There is a shared living room with a table long enough for everyone, and no curfew.',
    ['Wi-Fi', 'Air conditioning', 'Washing machine', 'Kitchen access', 'Power backup']],
  ['Top Bunk', 'Bengaluru', 'Koramangala', '4 minutes on foot from Forum bus stop', 'men', null, 9500, 7200, 1,
    'The simplest and least expensive beds in the area. Lockers, blackout curtains and a hot lunch on Sundays.',
    ['Meals', 'Wi-Fi', 'Washing machine', 'Two-wheeler parking']],
  ['Blue Door Courtyard', 'Chennai', 'Mylapore', '6 minutes on foot from the MRTS station', 'women', 13500, 9000, 7000, 2,
    'Rooms open onto a tiled courtyard that stays cool until noon. The gate closes at ten thirty, and visitors are welcome until eight.',
    ['Meals', 'Wi-Fi', 'Housekeeping', 'Power backup', 'Study desk']],
  ['Fig & Fern', 'Hyderabad', 'Banjara Hills', '10 minutes by auto from Punjagutta metro', 'anyone', 18000, 12000, null, 2,
    'A slow, leafy street and tall ceilings. Rooms come with a desk, a reading lamp and enough space to unpack fully.',
    ['Wi-Fi', 'Air conditioning', 'Attached bathroom', 'Study desk', 'Kitchen access']],
  ['Red Armchair', 'Pune', 'Koregaon Park', '9 minutes on foot from the main road', 'anyone', 17000, 11500, null, 2,
    'An old bungalow with wooden floors and an open kitchen. Ten people live here, and dinner is usually cooked together.',
    ['Wi-Fi', 'Washing machine', 'Kitchen access', 'Housekeeping', 'Two-wheeler parking']],
  ['Second Sunrise', 'Mumbai', 'Powai', '12 minutes on foot from the lake', 'women', 25500, 16500, 12000, 2,
    'East-facing rooms on the ninth floor. There is a guard at the gate all night and a shuttle to the station on weekday mornings.',
    ['Meals', 'Wi-Fi', 'Air conditioning', 'Power backup', 'Washing machine']],
  ['The Brick Studio', 'Delhi', 'Lajpat Nagar', '5 minutes on foot from the metro', 'men', 20500, 13000, null, 1,
    'A converted print workshop with brick walls and high windows. The shared floor has a sofa, a long table and good light for working.',
    ['Wi-Fi', 'Air conditioning', 'Kitchen access', 'Study desk', 'Power backup']],
];

export function seed(db) {
  const { lastInsertRowid: owner } = db
    .prepare('INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)')
    .run('Sample owner', SAMPLE_EMAIL, '', 'disabled');
  const add = db.prepare(`INSERT INTO listings
    (owner_id, name, city, area, landmark, who, single, double, triple, deposit_months, about, amenities, photos, sample)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`);
  rows.forEach((r, i) => add.run(owner, ...r.slice(0, 10), JSON.stringify(r[10]),
    JSON.stringify([`/photos/pg-${i + 1}-a.jpg`, `/photos/pg-${i + 1}-b.jpg`])));
}
