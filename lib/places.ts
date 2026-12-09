// Country pages for forex market hours ("forex market hours in India" and so on).
export type Place = { slug: string; country: string; tz: string; zone: string; city: string; note?: string };
export const PLACES: Place[] = [
  { slug: 'india', country: 'India', tz: 'Asia/Kolkata', zone: 'IST', city: 'Mumbai' },
  { slug: 'pakistan', country: 'Pakistan', tz: 'Asia/Karachi', zone: 'PKT', city: 'Karachi' },
  { slug: 'bangladesh', country: 'Bangladesh', tz: 'Asia/Dhaka', zone: 'BST (UTC+6)', city: 'Dhaka' },
  { slug: 'nigeria', country: 'Nigeria', tz: 'Africa/Lagos', zone: 'WAT', city: 'Lagos' },
  { slug: 'south-africa', country: 'South Africa', tz: 'Africa/Johannesburg', zone: 'SAST', city: 'Johannesburg' },
  { slug: 'kenya', country: 'Kenya', tz: 'Africa/Nairobi', zone: 'EAT', city: 'Nairobi' },
  { slug: 'uae', country: 'the UAE', tz: 'Asia/Dubai', zone: 'GST', city: 'Dubai' },
  { slug: 'philippines', country: 'the Philippines', tz: 'Asia/Manila', zone: 'PHT', city: 'Manila' },
  { slug: 'indonesia', country: 'Indonesia', tz: 'Asia/Jakarta', zone: 'WIB', city: 'Jakarta' },
  { slug: 'malaysia', country: 'Malaysia', tz: 'Asia/Kuala_Lumpur', zone: 'MYT', city: 'Kuala Lumpur' },
  { slug: 'uk', country: 'the UK', tz: 'Europe/London', zone: 'GMT/BST', city: 'London' },
  { slug: 'usa', country: 'the USA (Eastern Time)', tz: 'America/New_York', zone: 'ET', city: 'New York' },
  { slug: 'australia', country: 'Australia (Sydney)', tz: 'Australia/Sydney', zone: 'AEST/AEDT', city: 'Sydney' },
];
export const findPlace = (slug: string) => PLACES.find((p) => p.slug === slug);
