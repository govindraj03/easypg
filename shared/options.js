// Used by both the server (validation) and the site (forms and filters).
export const CITIES = ['Bengaluru', 'Chennai', 'Delhi', 'Hyderabad', 'Mumbai', 'Pune'];

/** @type {Record<string, string>} */
export const WHO = { anyone: 'Anyone', women: 'Women only', men: 'Men only' };

/** @type {Record<string, string>} */
export const SHARING = { single: 'Single room', double: 'Two sharing', triple: 'Three sharing' };

export const AMENITIES = [
  'Meals', 'Wi-Fi', 'Air conditioning', 'Washing machine', 'Attached bathroom',
  'Power backup', 'Housekeeping', 'Study desk', 'Two-wheeler parking', 'Kitchen access',
];

export const SLOTS = ['Morning, 10 to 12', 'Afternoon, 12 to 4', 'Evening, 4 to 8'];

/** Today, or a day offset from it, as YYYY-MM-DD in India. */
export function indiaDate(offsetDays = 0) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })
    .format(new Date(Date.now() + offsetDays * 86_400_000));
}
