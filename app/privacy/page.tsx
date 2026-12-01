import { Legal } from '@/components/legal';
export const metadata = { title: 'Privacy Policy — TradeLogView' };
export default function Page() {
  return <Legal title="Privacy Policy" items={[
    ['What we collect', 'Your name and email, the trades and journal entries you add, your plan and payment requests (method, sender and transaction ID), and support tickets.'],
    ['How we use it', 'To run your journal, show your statistics, check payments and IB claims, and answer support requests. If you chose not to receive tips and offers, we do not send them.'],
    ['Who can see it', 'Only you. Site admins can see account, plan and payment details to manage access and support. Database security rules stop other users from reading your data.'],
    ['Where it is stored', 'In Google Firebase (Authentication and Cloud Firestore).'],
    ['Your choices', 'Export your trades from the Trades page. Delete one trading account’s data or all of it from the Account page. Ask us to delete your login through a support ticket.'],
    ['Cookies', 'We store small preferences in your browser, such as language, theme and menu state. We do not use advertising cookies.'],
  ]} />;
}
