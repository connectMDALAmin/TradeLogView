'use client';
import { useEffect, useRef, useState } from 'react';

/** Slide-to-fit puzzle shown before sign-up. Checks position and that the drag looked human (time, steps, small wobble). */
export function SlideCaptcha({ onChange }: { onChange: (ok: boolean) => void }) {
  const W = 300, P = 44; // track width and piece size
  const [target, setTarget] = useState(150); const [x, setX] = useState(0); const [state, setState] = useState<'idle' | 'drag' | 'ok' | 'fail'>('idle');
  const [hue, setHue] = useState(150); const [py, setPy] = useState(30);
  const drag = useRef<{ sx: number; t: number; n: number; ys: Set<number> } | null>(null); const box = useRef<HTMLDivElement>(null);
  const reset = () => { setTarget(110 + Math.floor(Math.random() * (W - P - 120))); setPy(18 + Math.floor(Math.random() * 40)); setHue(Math.floor(Math.random() * 360)); setX(0); setState('idle'); onChange(false); };
  useEffect(reset, []); // eslint-disable-line
  const scale = () => (box.current ? box.current.getBoundingClientRect().width / W : 1);
  const down = (e: React.PointerEvent) => { if (state === 'ok') return; (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { sx: e.clientX, t: Date.now(), n: 0, ys: new Set() }; setState('drag'); };
  const move = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; d.n++; d.ys.add(Math.round(e.clientY)); setX(Math.max(0, Math.min(W - P, (e.clientX - d.sx) / scale()))); };
  const up = () => {
    const d = drag.current; drag.current = null; if (!d) return;
    const human = Date.now() - d.t > 250 && d.n >= 6;
    if (Math.abs(x - target) <= 6 && human) { setX(target); setState('ok'); onChange(true); }
    else { setState('fail'); onChange(false); setTimeout(reset, 700); }
  };
  const piece = (cx: number, fill: string, stroke: string) => (
    <path transform={`translate(${cx},${py})`} d={`M0 6a6 6 0 0 1 6-6h10a6 6 0 0 0 12 0h10a6 6 0 0 1 6 6v10a6 6 0 0 0 0 12v10a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V6z`} fill={fill} stroke={stroke} strokeWidth="1.5" />
  );
  return (
    <div className={'scap ' + state}>
      <div className="scap-img" ref={box}>
        <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="scapbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={`hsl(${hue} 55% 42%)`} /><stop offset="1" stopColor={`hsl(${(hue + 70) % 360} 60% 30%)`} /></linearGradient></defs>
          <rect width={W} height="100" fill="url(#scapbg)" />
          {[...Array(7)].map((_, i) => <circle key={i} cx={(i * 53 + hue) % W} cy={(i * 37 + hue) % 100} r={10 + (i % 3) * 8} fill="#fff" opacity=".08" />)}
          <path d={`M0 ${70 - (hue % 20)} L60 50 L110 62 L170 30 L230 48 L300 20`} stroke="#fff" strokeOpacity=".35" strokeWidth="3" fill="none" />
          {piece(target, 'rgba(0,0,0,.45)', 'rgba(255,255,255,.7)')}
          {piece(x, `hsl(${hue} 70% 60%)`, '#fff')}
        </svg>
        {state === 'ok' && <span className="scap-msg">✓ Verified</span>}
      </div>
      <div className="scap-track">
        <div className="scap-fill" style={{ width: `calc(${(x / (W - P)) * 100}% + 22px)` }} />
        <span className="scap-hint">{state === 'ok' ? 'You are human 👍' : state === 'fail' ? 'Try again' : 'Slide to fit the puzzle piece'}</span>
        <button type="button" className="scap-knob" style={{ left: `calc(${(x / (W - P)) * 100}% - ${(x / (W - P)) * 44}px)` }} aria-label="Slide to verify"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>{state === 'ok' ? '✓' : '→'}</button>
      </div>
    </div>
  );
}
