import { Fragment } from 'react';
import { mdBlocks } from '@/lib/aiclient';
const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : <Fragment key={i}>{p}</Fragment>));
/** Renders the AI's short markdown answers (no HTML is ever injected). */
export function Md({ text }: { text: string }) {
  return <>{mdBlocks(text).map((b, i) => (b.t === 'p' ? <p key={i}>{inline(b.x)}</p> : <ul key={i}>{b.x.map((x, j) => <li key={j}>{inline(x)}</li>)}</ul>))}</>;
}
