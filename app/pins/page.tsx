// Pin images for TradeLogView's Pinterest boards. Pinterest's "Save from URL" reads the pictures from this page.
// Not for search: noindex, and not in the sitemap.
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'TradeLogView pins', robots: { index: false, follow: true } };

const PINS: [string, string][] = [
  ['01-journal', 'Free trading journal for forex and gold'], ['02-lot-size', 'Forex lot size calculator'], ['03-gold-pip', 'Gold pip calculator XAUUSD'],
  ['04-margin', 'Forex margin calculator'], ['05-one-percent', 'The 1% risk rule for traders'], ['06-drawdown', 'Max drawdown calculator'],
  ['07-prop', 'Free prop firm challenge tracker'], ['08-backtest', 'How to backtest a trading strategy'], ['09-gold-time', 'Best time to trade gold'],
  ['10-market-hours', 'Forex market hours in your time zone'], ['11-plan', 'Free trading plan template'],
  ['12-profit-factor', 'What is a good profit factor in trading'], ['13-pip-value', 'Pip value calculator for forex and gold'],
  ['14-win-rate-rr', 'Win rate vs risk-reward: break-even win rates'],
  ['15-market-clock', 'Is the forex market open right now? Live market clock'], ['16-nigeria-sessions', 'Forex session times in Nigeria (WAT)'],
  ['17-malaysia-sessions', 'Forex and gold market hours in Malaysia (MYT)'],
];

export default function Pins() {
  return (
    <main style={{ maxWidth: 1100, margin: '40px auto', padding: '0 20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
      {PINS.map(([f, alt]) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={f} src={`/media/pins/${f}.jpg`} alt={alt} width={1000} height={1500} style={{ width: '100%', height: 'auto', borderRadius: 12 }} />
      ))}
    </main>
  );
}
