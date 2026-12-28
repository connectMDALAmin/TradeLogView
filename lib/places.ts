// Country pages for forex market hours ("forex market hours in India" and so on).
export type Place = { slug: string; country: string; tz: string; zone: string; city: string; note?: string; title?: string; desc?: string; /** Indonesian-language twin page (hreflang pair). */ idPage?: string };
export const PLACES: Place[] = [
  { slug: 'india', country: 'India', tz: 'Asia/Kolkata', zone: 'IST', city: 'Mumbai' },
  { slug: 'pakistan', country: 'Pakistan', tz: 'Asia/Karachi', zone: 'PKT', city: 'Karachi', title: 'Forex Session Times in Pakistan (PKT): London, New York & Asian', desc: 'London session 13:00–22:00, New York 18:00–03:00 and Asian (Tokyo) 05:00–14:00 Pakistan time in winter; London and New York are one hour earlier in summer.' },
  { slug: 'bangladesh', country: 'Bangladesh', tz: 'Asia/Dhaka', zone: 'BST (UTC+6)', city: 'Dhaka', title: 'Forex Market Time in Bangladesh: Opening and Session Times', desc: 'Forex opens Monday 04:00 Bangladesh time in winter, 03:00 in summer. London session 14:00–23:00, New York 19:00–04:00 (winter). Live clock in BD time.' },
  { slug: 'nigeria', country: 'Nigeria', tz: 'Africa/Lagos', zone: 'WAT', city: 'Lagos' },
  { slug: 'south-africa', country: 'South Africa', tz: 'Africa/Johannesburg', zone: 'SAST', city: 'Johannesburg' },
  { slug: 'kenya', country: 'Kenya', tz: 'Africa/Nairobi', zone: 'EAT', city: 'Nairobi' },
  { slug: 'uae', country: 'the UAE', tz: 'Asia/Dubai', zone: 'GST', city: 'Dubai' },
  { slug: 'philippines', country: 'the Philippines', tz: 'Asia/Manila', zone: 'PHT', city: 'Manila', title: 'Forex Trading Hours in the Philippines (PHT): Session Times', desc: 'Forex opens Monday 06:00 Philippine time (05:00 in northern summer). London session 16:00–01:00, New York 21:00–06:00, plus a live session clock.' },
  { slug: 'indonesia', country: 'Indonesia', tz: 'Asia/Jakarta', zone: 'WIB', city: 'Jakarta', title: 'Forex Market Hours in Indonesia (WIB): London & New York Session Times', desc: 'London session 15:00–00:00 and New York 20:00–05:00 Jakarta time (WIB) in northern winter, an hour earlier in summer. Live session clock and gold hours.', idPage: '/id/jadwal-forex' },
  { slug: 'malaysia', country: 'Malaysia', tz: 'Asia/Kuala_Lumpur', zone: 'MYT', city: 'Kuala Lumpur' },
  { slug: 'uk', country: 'the UK', tz: 'Europe/London', zone: 'GMT/BST', city: 'London', title: 'London Session Time: Forex Market Hours in the UK (GMT/BST)', desc: 'The London forex session opens at 08:00 and closes at 17:00 UK time. Live clock with the New York, Tokyo and Sydney sessions and the best hours to trade.' },
  { slug: 'usa', country: 'the USA (Eastern Time)', tz: 'America/New_York', zone: 'ET', city: 'New York', note: 'This page uses US Eastern Time (New York). Central, Mountain and Pacific time are 1, 2 and 3 hours behind.' },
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
  { slug: 'australia', country: 'Australia (Sydney)', tz: 'Australia/Sydney', zone: 'AEST/AEDT', city: 'Sydney', note: 'This page uses Sydney time. Queensland, the Northern Territory and Western Australia do not use daylight saving time, so their times differ for part of the year.' },
  { slug: 'japan', country: 'Japan', tz: 'Asia/Tokyo', zone: 'JST', city: 'Tokyo' },
  { slug: 'hong-kong', country: 'Hong Kong', tz: 'Asia/Hong_Kong', zone: 'HKT', city: 'Hong Kong' },
  { slug: 'new-zealand', country: 'New Zealand', tz: 'Pacific/Auckland', zone: 'NZST/NZDT', city: 'Auckland' },
  { slug: 'brazil', country: 'Brazil (Brasília time)', tz: 'America/Sao_Paulo', zone: 'BRT', city: 'São Paulo', note: 'This page uses Brasília time (UTC−3), the time in São Paulo, Rio de Janeiro and Brasília. Brazil has not used daylight saving time since 2019; the western states are one or two hours behind.' },
  { slug: 'mexico', country: 'Mexico (Mexico City)', tz: 'America/Mexico_City', zone: 'CST (UTC−6)', city: 'Mexico City', note: 'Most of Mexico, including Mexico City, has not used daylight saving time since 2022. Some municipalities on the US border still change their clocks with the US.' },
  { slug: 'colombia', country: 'Colombia', tz: 'America/Bogota', zone: 'COT', city: 'Bogotá' },
];
/** Country name for headings: "UK", "Philippines". */
export const placeName = (p: Place) => p.country.replace(/^the /, '').replace(/^./, (c) => c.toUpperCase());
/** Short country name for titles and running text, without the city in brackets: "Brazil", "USA". */
export const placeShort = (p: Place) => placeName(p).replace(/ \(.*\)$/, '');
/** Short name with its article for running text: "the USA", "Brazil". */
export const placeText = (p: Place) => p.country.replace(/ \(.*\)$/, '');
/** Country name to start a sentence: "The UK", "Nigeria". */
export const placeSentence = (p: Place) => p.country.replace(/^./, (c) => c.toUpperCase());
export const findPlace = (slug: string) => PLACES.find((p) => p.slug === slug);
