import { Legal } from '@/components/legal';
export const metadata = { title: 'Terms of Use — TradeLogView' };
export default function Page() {
  return <Legal title="Terms of Use" items={[
    ['The service', 'TradeLogView is a trading journal. It records and analyses trades you import or enter. It does not place trades, hold money or give financial advice. Trading is risky and you are responsible for your own decisions.'],
    ['Your account', 'Keep your login private. You are responsible for activity on your account. We never ask for your trading or broker password.'],
    ['Plans and payments', 'New accounts get a free trial. Paid plans are paid manually and turn on after an admin confirms the payment. IB partner access is given while your account meets the lot target for each cycle. Access ends when the plan period ends; your data is kept.'],
    ['Your data', 'You own your trading data. You can export it from the Trades page and delete it at any time from the Account page.'],
    ['Fair use', 'Do not abuse the service, try to access other users’ data, or upload harmful content. We may suspend accounts that do.'],
    ['Changes', 'We may update these terms. Continued use after a change means you accept the new terms.'],
  ]} />;
}
