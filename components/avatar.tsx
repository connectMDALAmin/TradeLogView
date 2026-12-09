'use client';
import { initials } from '@/lib/format';
/** Round profile picture, or initials when there is no photo. */
export function Avatar({ name, photo, lg, xl }: { name: string; photo?: string; lg?: boolean; xl?: boolean }) {
  return <span className={'av' + (lg ? ' lg' : '') + (xl ? ' xl' : '')}>{photo ? <img src={photo} alt="" /> : initials(name)}</span>;
}
