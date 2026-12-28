// Indonesian-language market hours page (plan day 11). Times are in WIB (Asia/Jakarta, UTC+7, no daylight saving);
// they move only when London (last Sunday of March/October) and New York (second Sunday of March, first Sunday of November) change their clocks.
// English twin: /tools/forex-market-hours/indonesia (hreflang pair).
import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicShell } from '@/components/public';
import { MarketHours } from '@/components/markethours';
import { crumbsLd, faqLd, ld, social, SITE_URL, BRAND } from '@/lib/seo';

const PATH = '/id/jadwal-forex';
const EN = '/tools/forex-market-hours/indonesia';
const title = 'Jadwal Sesi Forex dalam WIB: Jam Buka Pasar Forex 2027';
const description = 'Jadwal sesi forex dalam WIB: London 15.00–00.00, New York 20.00–05.00 (musim dingin), lebih awal 1 jam saat musim panas. Jam pasar forex live dan jam emas.';

export const metadata: Metadata = {
  title: { absolute: title }, description,
  alternates: { canonical: PATH, languages: { en: EN, id: PATH, 'x-default': EN } },
  ...social(title, description, PATH, 'website', { locale: 'id_ID' }),
};

const ROWS: [string, string, string][] = [
  ['Sydney', '03.00 – 12.00', '04.00 – 13.00'],
  ['Tokyo (Asia)', '07.00 – 16.00', '07.00 – 16.00'],
  ['London (Eropa)', '15.00 – 00.00', '14.00 – 23.00'],
  ['New York (Amerika)', '20.00 – 05.00', '19.00 – 04.00'],
  ['Overlap London–New York', '20.00 – 00.00', '19.00 – 23.00'],
];

const FAQ = [
  { q: 'Jam berapa pasar forex buka di Indonesia?', a: 'Pasar forex dibuka setiap Senin pukul 05.00 WIB saat musim dingin di belahan bumi utara (sekitar November–Maret) dan pukul 04.00 WIB saat musim panas (sekitar Maret–November). Itu sama dengan Minggu pukul 17.00 waktu New York.' },
  { q: 'Jam berapa pasar forex tutup?', a: 'Pasar forex tutup setiap Sabtu pukul 05.00 WIB (musim dingin) atau 04.00 WIB (musim panas), yaitu Jumat pukul 17.00 waktu New York. Sabtu dan Minggu pasar forex tutup.' },
  { q: 'Jam berapa sesi London dalam WIB?', a: 'Sesi London berlangsung pukul 15.00–00.00 WIB saat musim dingin dan 14.00–23.00 WIB saat musim panas Inggris (akhir Maret sampai akhir Oktober).' },
  { q: 'Jam berapa sesi New York (sesi Amerika) dalam WIB?', a: 'Sesi New York berlangsung pukul 20.00–05.00 WIB saat musim dingin dan 19.00–04.00 WIB saat musim panas Amerika (pertengahan Maret sampai awal November).' },
  { q: 'Kapan waktu terbaik trading forex di Indonesia?', a: 'Untuk EURUSD, GBPUSD, emas (XAUUSD) dan indeks AS, waktu paling ramai biasanya saat sesi London dan New York tumpang tindih: 20.00–00.00 WIB saat musim dingin dan 19.00–23.00 WIB saat musim panas. Untuk pasangan yen dan dolar Australia, sesi Tokyo (07.00–16.00 WIB) juga aktif.' },
  { q: 'Jam berapa pasar emas (XAUUSD) buka dalam WIB?', a: 'Di kebanyakan broker, emas dibuka sekitar satu jam setelah forex, yaitu Senin pukul 06.00 WIB (musim dingin) atau 05.00 WIB (musim panas), lalu berhenti sekitar satu jam setiap hari pukul 05.00–06.00 WIB (musim dingin) atau 04.00–05.00 WIB (musim panas). Jam pastinya bisa sedikit berbeda antar broker, jadi cek spesifikasi simbol di platform Anda.' },
  { q: 'Apakah Indonesia memakai waktu musim panas?', a: 'Tidak. WIB selalu UTC+7. Jadwal sesi forex dalam WIB hanya berubah ketika London dan New York mengganti jam mereka. Di WITA tambahkan 1 jam, di WIT tambahkan 2 jam.' },
  { q: 'Apakah pasar forex buka saat libur Natal dan Tahun Baru?', a: 'Kebanyakan broker menutup trading forex dan emas sepanjang hari pada 25 Desember dan 1 Januari, dan menutup lebih awal pada 24 dan 31 Desember. Di sekitar tanggal itu likuiditas tipis dan spread bisa melebar. Cek pengumuman broker Anda dan jadwal libur pasar forex untuk jam lengkapnya.' },
];

export default function Page() {
  const app = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Jadwal sesi forex dalam WIB', inLanguage: 'id', url: SITE_URL + PATH, applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: BRAND, url: SITE_URL } };
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([app, faqLd(FAQ), crumbsLd([['Beranda', '/'], ['Jam pasar forex', '/tools/forex-market-hours'], ['Jadwal forex Indonesia (WIB)', PATH]])])} />
    <section className="band" lang="id"><div className="wrap seo seotool">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Beranda</Link> <span aria-hidden="true">/</span> <Link href="/tools/forex-market-hours">Jam pasar forex</Link> <span aria-hidden="true">/</span> <span>Jadwal forex Indonesia</span></nav>
      <span className="kick">Jam pasar forex live · WIB (UTC+7)</span>
      <h1>Jadwal sesi forex dalam WIB (waktu Indonesia)</h1>
      <p className="seolead">Lihat sesi forex mana yang sedang buka sekarang, dalam waktu Indonesia Barat. Pasar forex buka Senin pukul 05.00 WIB dan tutup Sabtu pukul 05.00 WIB (musim dingin di belahan bumi utara). Jam paling ramai adalah saat sesi London dan New York tumpang tindih, pukul 20.00–00.00 WIB. Jam di bawah ini sudah diatur ke WIB; Anda bisa memilih zona waktu lain.</p>
      <p className="mute small">Jam live di bawah memakai bahasa Inggris. <Link href={EN} hrefLang="en">Read this page in English</Link>.</p>
      <MarketHours zone="Asia/Jakarta" />

      <section><h2>Jadwal sesi forex dalam WIB</h2>
        <p>Musim dingin berarti musim dingin di Eropa dan Amerika (sekitar November sampai Maret); musim panas sekitar Maret sampai November. Indonesia tidak mengganti jam, jadi jadwal dalam WIB bergeser satu jam ketika London atau New York mengganti jam mereka.</p>
        <div className="cmpwrap"><table className="cmp"><thead><tr><th scope="col">Sesi</th><th scope="col">Musim dingin (WIB)</th><th scope="col">Musim panas (WIB)</th></tr></thead>
          <tbody>{ROWS.map(([s, w, m]) => <tr key={s}><th scope="row">{s}</th><td>{w}</td><td>{m}</td></tr>)}</tbody></table></div>
        <p>Sesi yang melewati tengah malam berakhir pada hari berikutnya: sesi New York yang mulai Senin pukul 20.00 WIB selesai Selasa pukul 05.00 WIB.</p>
      </section>

      <section><h2>Perubahan jam di tahun 2027</h2>
        <p>New York mengganti jam pada 14 Maret dan 7 November 2027; London pada 28 Maret dan 31 Oktober 2027. Di antara tanggal itu, yaitu 14–27 Maret dan 31 Oktober–6 November 2027, hanya New York yang sudah memakai waktu musim panas. Selama minggu-minggu ini sesi New York mulai pukul 19.00 WIB sementara sesi London tetap 15.00–00.00 WIB, sehingga overlap berlangsung lima jam (19.00–00.00 WIB).</p>
      </section>

      <section><h2>Jam buka dan tutup pasar forex setiap minggu</h2>
        <ul className="seolist">
          <li><b>Buka:</b> Senin 05.00 WIB (musim dingin) atau 04.00 WIB (musim panas).</li>
          <li><b>Tutup:</b> Sabtu 05.00 WIB (musim dingin) atau 04.00 WIB (musim panas).</li>
          <li><b>Emas (XAUUSD):</b> buka sekitar satu jam setelah forex, Senin 06.00 WIB (musim dingin) atau 05.00 WIB (musim panas), dengan jeda harian sekitar satu jam pada 05.00–06.00 WIB (musim dingin) atau 04.00–05.00 WIB (musim panas).</li>
          <li><b>WITA dan WIT:</b> tambahkan 1 jam untuk WITA (Bali, Makassar) dan 2 jam untuk WIT (Jayapura).</li>
        </ul>
      </section>

      <section><h2>Memilih sesi trading dari Indonesia</h2>
        <p>Sesi Tokyo jatuh pada jam kerja di Indonesia dan biasanya lebih tenang; pasangan USDJPY, AUDUSD dan NZDUSD paling aktif di sini. Sesi London dimulai sore hari WIB, dan pergerakan terbesar untuk EURUSD, GBPUSD dan emas sering terjadi saat overlap London–New York di malam hari.</p>
        <p>Pilih satu sesi yang benar-benar bisa Anda pantau, catat sesi setiap transaksi di jurnal trading, lalu bandingkan hasilnya setelah beberapa minggu. TradeLogView menandai transaksi Anda menurut jam dan hari, sehingga Anda bisa melihat sesi mana yang paling cocok. Jurnal ini gratis dan tersedia dalam bahasa Indonesia.</p>
        <p><Link href="/signup">Buat jurnal trading gratis →</Link></p>
      </section>

      <section className="faq"><h2>Pertanyaan yang sering diajukan</h2>{FAQ.map((x) => <details key={x.q}><summary>{x.q}</summary><p>{x.a}</p></details>)}</section>

      <aside className="seorel"><h2>Halaman terkait (bahasa Inggris)</h2><ul>
        <li><Link href={EN} hrefLang="en">Forex market hours in Indonesia (WIB) →</Link></li>
        <li><Link href="/forex-market-clock" hrefLang="en">Full-screen forex market clock →</Link></li>
        <li><Link href="/gold-market-hours" hrefLang="en">Gold market hours (XAUUSD) →</Link></li>
        <li><Link href="/forex-market-holidays" hrefLang="en">Forex market holidays 2027 →</Link></li>
        <li><Link href="/tools/gold-lot-size-calculator" hrefLang="en">Gold lot size calculator →</Link></li>
      </ul></aside>
    </div></section>
  </PublicShell>);
}
