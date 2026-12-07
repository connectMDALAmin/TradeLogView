// Legal texts. Bump TERMS_VERSION whenever the Terms or Privacy Policy change in a material way.
export const TERMS_VERSION = '2026-12-03';
export const LEGAL_UPDATED = 'December 7, 2026';

export type Section = { h: string; p: string[] };
type Ctx = { site: string; owner: string; email: string };

export const terms = ({ site, owner, email }: Ctx): Section[] => [
  { h: '1. Agreement', p: [
    `These Terms and Conditions ("Terms") are a binding agreement between you and ${owner} ("we", "us"), the operator of ${site} (the "Service"). By creating an account, ticking the consent box, or using the Service, you confirm that you have read, understood and accept these Terms and our Privacy Policy. If you do not agree, do not use the Service.`,
    'You must be at least 18 years old, or the age of majority where you live, and legally able to enter into a contract. You may not use the Service where doing so is against the law that applies to you.',
  ] },
  { h: '2. What the Service is — and is not', p: [
    `${site} is a trading journal and analytics tool. It stores and analyses trade records that you import or enter yourself.`,
    'The Service is NOT a broker, exchange, investment adviser, portfolio manager or financial institution. It does not execute trades, hold or move funds, or manage any account on your behalf.',
  ] },
  { h: '3. No financial advice and risk warning', p: [
    'Nothing in the Service — including statistics, scores, "what if" results, insights, AI output, playbooks, articles or any other content — is financial, investment, tax or legal advice, or a recommendation to buy or sell any instrument.',
    'Trading forex, CFDs, metals, crypto-assets, futures, options and stocks carries a high risk of loss and may not be suitable for you. Leverage can work against you, and you can lose more than you deposit. Past performance shown in the Service does not guarantee future results.',
    'You alone are responsible for your trading decisions and their results. We are not liable for any trading loss, missed profit or decision made using the Service.',
  ] },
  { h: '4. Accuracy of data and calculations', p: [
    'Results depend on the files and information you provide. Imports, conversions (for example cent accounts), P&L, R-multiples, contract sizes, charts and statistics may be incomplete, delayed or wrong. Third-party charts and market data are provided "as is" by their owners.',
    "Always check important figures against your broker's official statements. Your broker's records prevail over anything shown in the Service.",
  ] },
  { h: '5. Your account', p: [
    'Give accurate information and keep your login details private. You are responsible for all activity under your account. Tell us at once through a support ticket if you suspect unauthorised use.',
    'We will never ask for your broker or trading-platform password. Never share it with anyone claiming to be us.',
  ] },
  { h: '6. Plans, payments and IB partner access', p: [
    'The Starter plan is free with no time limit, within the limits shown on the Pricing page. Other features require a paid plan, qualifying IB partner access or a referral reward. When one of these ends, your account returns to Starter. Features, limits and prices are shown on the Pricing page and may change; changes do not affect a period you have already paid for.',
    'Payments are made manually in USDT through Binance (for example on the ERC20 network) and are activated after we confirm them. You are responsible for sending the correct amount, on the correct network, to the address or number shown. Payments sent to a wrong address, wrong network or wrong amount may be lost and cannot be recovered by us.',
    "Payments are non-refundable except where the law requires otherwise or we decide otherwise at our discretion, for example for a duplicate payment that we can verify.",
    "IB partner access is granted while your trading account is registered under our partner code and meets the lot target for each cycle, as shown in the broker's IB report. We may refuse, end or adjust IB access if eligibility cannot be verified, if the broker changes or ends its programme, or in case of abuse (such as wash trading or volume made only to qualify).",
    'When access ends, your data stays stored and you can still view billing, account and support pages.',
    'Referral programme: a new user who signs up with a valid invite link receives Pro for the number of days shown on the Refer & earn page when they sign up. The inviting user receives Pro for the number of days shown on that page when the invited user signed up, for each invited user who creates a new account and adds or imports their first trade. We may change these numbers for future sign-ups. Rewards stack, are added after any plan already paid for, have no cash value and cannot be transferred. Self-referrals, sign-ups from the same device or network, duplicate, fake or purchased accounts, spam and misleading promotion are not allowed; we may refuse, remove or reverse rewards and suspend accounts involved in abuse. We may change or end the programme at any time; rewards already earned remain until they expire.',
  ] },
  { h: '7. Acceptable use', p: [
    'You must not: break any law or third-party right; upload data you have no right to use; try to access other users’ accounts or data; probe, scan, overload or attack the Service; bypass limits, payments or security; use bots to scrape or create accounts; resell or sub-license access; upload malware; or use the Service for fraud, money laundering or market manipulation.',
    'We may investigate suspected misuse and, where appropriate, report it to the relevant authorities and share information as the law allows.',
  ] },
  { h: '8. Your content', p: [
    'You keep ownership of the trades, notes, journal entries, tags, playbooks, images, links and other content you add ("Your Content").',
    'You grant us a worldwide, non-exclusive, royalty-free licence to store, process, back up and display Your Content only as needed to run, secure and improve the Service for you. We do not sell Your Content.',
    'You are responsible for Your Content and confirm that you have the right to upload it.',
  ] },
  { h: '9. Source code, name and logo', p: [
    `The source code of ${site} is public on GitHub under the ${site} Community License (see the License page). It lets anyone read the code and contribute improvements, but it does not allow anyone else to host or run their own copy of the Service.`,
    `The name "${site}", the logo, the website design and the hosted Service are owned by ${owner}. Copies, forks or deployments run by anyone else are not authorised, are not ours, and are not covered by these Terms or our Privacy Policy. Never enter your data into an unofficial copy.`,
  ] },
  { h: '10. Third-party services', p: [
    'The Service relies on third parties, such as Google Firebase (login and database), Vercel (hosting), TradingView (charts), brokers and payment providers. Their own terms and privacy policies apply to them. We are not responsible for their availability, content, fees or actions.',
  ] },
  { h: '11. Availability and changes', p: [
    'We provide the Service on an "as is" and "as available" basis. We may change, suspend or stop any part of it at any time, and we do not promise that it will be uninterrupted, secure or error-free. Keep your own copies of important data using the export feature.',
  ] },
  { h: '12. Disclaimer of warranties', p: [
    'To the fullest extent allowed by law, we disclaim all warranties, express or implied, including merchantability, fitness for a particular purpose, accuracy, and non-infringement.',
  ] },
  { h: '13. Limitation of liability', p: [
    'To the fullest extent allowed by law, we and our contributors, partners and suppliers will not be liable for any indirect, incidental, special, consequential or punitive damages, or for any loss of profits, trading losses, revenue, data, goodwill or opportunity, arising from or related to the Service, even if we were told such loss was possible.',
    'Our total liability for any claim relating to the Service is limited to the greater of (a) the amount you paid us in the 3 months before the event giving rise to the claim, or (b) USD 10.',
    'Nothing in these Terms limits liability that cannot be limited by law.',
  ] },
  { h: '14. Indemnity', p: [
    'You agree to defend, indemnify and hold us harmless from any claim, loss, liability, cost or expense (including reasonable legal fees) arising from your use of the Service, Your Content, your trading, or your breach of these Terms or of any law or third-party right.',
  ] },
  { h: '15. Suspension and termination', p: [
    'You may stop using the Service and delete your data at any time from the Account page, or ask us to delete your login through a support ticket.',
    'We may suspend or close your account, with or without notice, if you break these Terms, if required by law, or to protect the Service or other users. Sections that by their nature should survive (including 3, 4, 8, 12, 13, 14, 16 and 17) survive termination.',
  ] },
  { h: '16. Governing law and disputes', p: [
    'These Terms are governed by the laws of the People’s Republic of Bangladesh, without regard to conflict-of-law rules. Before starting any formal claim, you agree to contact us through a support ticket and try in good faith to settle the dispute within 30 days.',
    'If it is not settled, the courts of Dhaka, Bangladesh will have exclusive jurisdiction, except where the consumer-protection law of your country of residence gives you a right that cannot be waived. Claims must be brought individually, not as part of a class or representative action, to the extent the law allows.',
  ] },
  { h: '17. General', p: [
    'These Terms and the Privacy Policy are the entire agreement between you and us about the Service. If any part is found unenforceable, the rest stays in force. Our failure to enforce a right is not a waiver. You may not transfer your rights under these Terms; we may transfer ours as part of a reorganisation or sale. If translations differ, the English version prevails.',
    'We may update these Terms. We will show the new date on this page and, for material changes, notify you in the app or ask you to accept again. Continuing to use the Service after the change means you accept it.',
  ] },
  { h: '18. Contact', p: [`Questions about these Terms: open a support ticket in the app${email ? ` or email ${email}` : ''}.`] },
];

export const privacy = ({ site, owner, email }: Ctx): Section[] => [
  { h: '1. Who we are', p: [
    `${owner} operates ${site} and is the controller of the personal data described here. Contact us through a support ticket${email ? ` or at ${email}` : ''}.`,
    'This policy covers the official Service only. Unofficial copies of the code run by others are not authorised and are not covered by this policy.',
  ] },
  { h: '2. Data we collect', p: [
    'Account data: name, email address, login method (email or Google), password (stored only as a secure hash by Google Firebase — we never see it), referral code, account creation date and your marketing choice.',
    'Trading data you provide: imported files’ contents and trades (symbols, sizes, prices, times, fees, P&L, ticket numbers), notes, journal entries, tags, ratings, playbooks, checklists, chart links and trading-account names.',
    'Billing and IB data: chosen plan, payment method, sender wallet / number / account, transaction ID, amount, and for IB claims your broker name, trading-account number and the email used at the broker, plus lot volumes reported by the broker.',
    'Support data: the content of support tickets and replies.',
    'Technical and security data: IP address, approximate location derived from the IP (country), browser and device type (user agent), date and time of sign-up and sign-in, and the version of the Terms you accepted. Our hosting and authentication providers also keep standard server logs that include IP addresses.',
    'Website visit counts: when you open a page we count it in daily totals — the page, the site you came from, your country and device type. These totals contain no IP address or name; a random value stored in your browser only tells a first visit apart from a return visit. Administrators are not counted.',
    'Data stored in your browser: essential local storage for sign-in, language, theme, menu state, your cookie choice and similar settings. This storage is needed for the site to work and does not track you across other sites.',
  ] },
  { h: '2a. Advertising and cookies', p: [
    'Some public pages and the free plan show ads. Our own ads and sponsor banners (for example from brokers) are served by us; we count views and clicks per ad in daily totals without storing your IP address or name. Paid plans can hide these ads.',
    'We may also show ads from Google AdSense and measure our own Google Ads campaigns (for example, whether a visit from an ad led to a sign-up). Google and its partners may use cookies or similar technologies to show ads based on your visits to this and other sites and to measure them. You can learn how Google uses this data at policies.google.com/technologies/partner-sites and manage personalised ads at adssettings.google.com.',
    'Visitors in the European Economic Area, the UK and Switzerland are asked first: advertising cookies are only used after you choose “Accept all”. If you choose “Essential only”, Google may still show non-personalised ads. You can change your choice at any time with “Cookie settings” at the bottom of every public page. Elsewhere you can opt out of personalised ads in your Google ad settings.',
    'Links in sponsor ads may be affiliate or partner links. If you open an account with a partner broker through our link, the broker may pay us a commission. This does not change what you pay.',
  ] },
  { h: '2b. AI coach and sharing', p: [
    'AI coach: when you ask for an AI report, we work out totals from your trades (for example win rate, profit and loss by symbol, setup, weekday and hour) and send only these totals to an AI provider to write the explanation. We do not send your name, email or account names. For an AI review of a single trade we send that trade’s numbers and tags, and its note only if you tick “Include my trade note”. Depending on availability the request goes to Google (Gemini), Groq, OpenRouter, Anthropic or OpenAI. Free tiers of some providers may use requests to improve their models. The report is saved in your account until you delete it.',
    'Other AI features: “Ask AI”, “Start my day” and auto-tag rules use totals and trade numbers from your journal (symbols, times, results, tags) plus the “About my trading” text you write. “Review my day” also sends that day’s trade notes unless you untick “Include my trade notes”. Agents you switch on (Start my day, Review my day, AI tagger) send the same kind of data automatically when you open the app; the AI tagger also sends the first part of each new trade’s note. Chat actions (tagging trades, writing notes or rules) only happen after you press Confirm. Voice notes are turned into text by your browser’s own speech recognition, and the text is sent to write up the note. AI providers process this only to answer your request.',
    'Share links and mentors: if you create a share link, anyone with the link can see what you chose to show. If you invite a mentor, that person sees your journal (including amounts and notes) and can comment until you remove them. Comments are visible only to you and that mentor.',
  ] },
  { h: '3. Why we use it (and legal basis)', p: [
    'To provide the Service you asked for — your journal, statistics, imports and plans (performance of our contract with you).',
    'To check payments and IB eligibility and to keep billing records (contract and legal obligation).',
    'To keep the Service secure: we record IP addresses and device information to detect and prevent fraud, account sharing, abuse of free trials and multiple accounts, unauthorised access and attacks, and to investigate incidents (our legitimate interest in protecting the Service and its users).',
    'To answer support requests (contract and legitimate interest).',
    'To send service messages (for example about your plan or security). We send tips and offers only if you did not opt out, and you can opt out at any time (consent / legitimate interest).',
    'To comply with the law, respond to lawful requests from authorities, and establish, exercise or defend legal claims (legal obligation and legitimate interest).',
  ] },
  { h: '4. Who can see your data', p: [
    'You. Site administrators can see account, plan, payment, IB, security (including IP addresses) and support data, and may view trading data only when needed for support or security. Other users cannot see your data — this is enforced by database security rules.',
    'Service providers that process data for us: Google Firebase (authentication and database), Vercel (hosting), Google advertising services (AdSense and Google Ads, as described in section 2a) and, when you open a chart, TradingView (which receives the symbol and your IP address as part of loading its widget). Brokers receive the account details you submit for IB verification.',
    'Authorities, courts or other parties when the law requires it, or to protect our rights, users or the public.',
    'A buyer or successor if the Service is reorganised or sold, under this policy.',
    'We do not sell or rent your personal data.',
  ] },
  { h: '5. International transfers', p: [
    'Our providers may store and process data in countries other than yours (for example the United States). Where required, we rely on the safeguards those providers offer, such as standard contractual clauses.',
  ] },
  { h: '6. How long we keep it', p: [
    'Account and trading data: while your account exists. You can delete trading data at any time from the Account page; when you ask us to delete your login, we delete the account within 30 days, except data we must keep.',
    'IP addresses and sign-in history: up to 12 months, then deleted or anonymised, unless needed longer for an ongoing security investigation or legal claim.',
    'Payment and billing records: as long as required for accounting, tax and dispute purposes (generally up to 7 years).',
    'Support tickets: up to 24 months after closing.',
    'Backups held by our providers may keep copies for a limited time before they are overwritten.',
  ] },
  { h: '7. Security', p: [
    'We use HTTPS, Google Firebase authentication, and database rules that limit each user to their own data. No system is completely secure; please use a strong, unique password.',
  ] },
  { h: '8. Your rights', p: [
    'Depending on where you live (for example under the EU/UK GDPR or California law), you may have the right to access, correct, export, delete or restrict the use of your personal data, to object to processing based on legitimate interests, and to withdraw consent at any time. You can do much of this yourself (export and delete on the Trades and Account pages); for anything else, open a support ticket.',
    'We will reply within 30 days. We may need to confirm your identity first. You may also complain to your local data-protection authority.',
  ] },
  { h: '9. Children', p: ['The Service is not for anyone under 18. We do not knowingly collect data from children; if we learn we have, we will delete it.'] },
  { h: '10. Changes', p: ['We may update this policy. The date at the top shows the latest version; for material changes we will notify you in the app.'] },
];

export const license = ({ site, owner }: Ctx): Section[] => [
  { h: 'Community License (code)', p: [
    `The source code of ${site} is public on GitHub under the ${site} Community License. It is source-available, not "open source" in the OSI sense.`,
    'You MAY: read and study the code; fork it on GitHub; run and change it on your own computer or a private test setup only to develop and test contributions; and submit pull requests.',
    `You MAY NOT, without written permission: deploy, host or run the code — or a modified version — as a website, app or service that anyone else can access (public or private, free or paid, cloud or local network); sell or commercially use it; or remove the ${site} name, notices or licence.`,
    'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND. THE LICENSOR AND CONTRIBUTORS ARE NOT LIABLE FOR ANY CLAIM OR DAMAGES ARISING FROM IT.',
  ] },
  { h: 'Contributions', p: [
    `Anyone can contribute through pull requests. By submitting a contribution you confirm it is your own work and grant ${owner} a perpetual, worldwide, royalty-free licence to use, change and publish it as part of ${site}. You keep your copyright.`,
    'Contributors whose work is merged receive lifetime Ultra on the official site and public credit on the Developer page. These are a thank-you, not payment.',
  ] },
  { h: 'Copyright', p: [`Copyright © 2026 ${owner}. All rights reserved except as granted by the Community License. The full text is in the LICENSE file of the GitHub repository.`] },
  { h: 'Name, logo and brand', p: [`"${site}", the ${site} logo and the brand design are reserved by ${owner}. They may not be used for other projects or services, or to suggest that something is official or endorsed by us.`] },
  { h: 'Earlier versions', p: ['Versions published before December 2, 2026 carried the MIT License. Copies made from those earlier versions keep that licence; all versions from December 2, 2026 onward are under the Community License only.'] },
  { h: 'Third-party components', p: ['The project uses third-party packages (such as Next.js, React and the Firebase SDK) under their own licences, and loads charts from TradingView under TradingView’s terms.'] },
  { h: 'Content on this website', p: [`Text, images and other content on the website are © ${owner}, all rights reserved, unless stated otherwise. Users keep the rights to their own trading data and notes.`] },
  { h: 'Report an unofficial copy or a copyright problem', p: ['If you find an unofficial deployment of TradeLogView, or believe content infringes your copyright, open a support ticket or a GitHub issue with the link and details. We will review and act.'] },
];
