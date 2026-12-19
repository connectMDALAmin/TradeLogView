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
  { slug: 'ghana', country: 'Ghana', tz: 'Africa/Accra', zone: 'GMT', city: 'Accra' },
  { slug: 'egypt', country: 'Egypt', tz: 'Africa/Cairo', zone: 'EET/EEST', city: 'Cairo' },
  { slug: 'saudi-arabia', country: 'Saudi Arabia', tz: 'Asia/Riyadh', zone: 'AST (UTC+3)', city: 'Riyadh' },
  { slug: 'turkey', country: 'Turkey', tz: 'Europe/Istanbul', zone: 'TRT', city: 'Istanbul' },
  { slug: 'germany', country: 'Germany', tz: 'Europe/Berlin', zone: 'CET/CEST', city: 'Frankfurt' },
  { slug: 'sri-lanka', country: 'Sri Lanka', tz: 'Asia/Colombo', zone: 'SLST', city: 'Colombo' },
  { slug: 'nepal', country: 'Nepal', tz: 'Asia/Kathmandu', zone: 'NPT', city: 'Kathmandu' },
  { slug: 'thailand', country: 'Thailand', tz: 'Asia/Bangkok', zone: 'ICT', city: 'Bangkok' },
  { slug: 'vietnam', country: 'Vietnam', tz: 'Asia/Ho_Chi_Minh', zone: 'ICT', city: 'Ho Chi Minh City' },
  { slug: 'singapore', country: 'Singapore', tz: 'Asia/Singapore', zone: 'SGT', city: 'Singapore' },
  { slug: 'australia', country: 'Australia (Sydney)', tz: 'Australia/Sydney', zone: 'AEST/AEDT', city: 'Sydney' },
  { slug: 'japan', country: 'Japan', tz: 'Asia/Tokyo', zone: 'JST', city: 'Tokyo' },
  { slug: 'hong-kong', country: 'Hong Kong', tz: 'Asia/Hong_Kong', zone: 'HKT', city: 'Hong Kong' },
  { slug: 'new-zealand', country: 'New Zealand', tz: 'Pacific/Auckland', zone: 'NZST/NZDT', city: 'Auckland' },
  { slug: 'brazil', country: 'Brazil (Brasília time)', tz: 'America/Sao_Paulo', zone: 'BRT', city: 'São Paulo' },
  { slug: 'mexico', country: 'Mexico (Mexico City)', tz: 'America/Mexico_City', zone: 'CST (UTC−6)', city: 'Mexico City' },
  { slug: 'colombia', country: 'Colombia', tz: 'America/Bogota', zone: 'COT', city: 'Bogotá' },
];
/** Country name for headings: "UK", "Philippines". */
export const placeName = (p: Place) => p.country.replace(/^the /, '').replace(/^./, (c) => c.toUpperCase());
/** Country name to start a sentence: "The UK", "Nigeria". */
export const placeSentence = (p: Place) => p.country.replace(/^./, (c) => c.toUpperCase());
export const findPlace = (slug: string) => PLACES.find((p) => p.slug === slug);
