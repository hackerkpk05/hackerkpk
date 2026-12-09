// Small animated line icons. On hover (or when their card is hovered) the strokes redraw.
const base = { width: 40, height: 40, viewBox: '0 0 48 48', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', className: 'ico', 'aria-hidden': true };
const P = ({ d }) => <path d={d} pathLength="1" />;

export const IconCap = () => <svg {...base}><P d="M4 18 24 8l20 10-20 10L4 18Z" /><P d="M12 23v10c0 3 6 6 12 6s12-3 12-6V23" /><P d="M44 18v12" /></svg>;
export const IconShield = () => <svg {...base}><P d="M24 4 8 10v12c0 10 7 18 16 22 9-4 16-12 16-22V10L24 4Z" /><P d="m16 24 6 6 11-12" /></svg>;
export const IconBolt = () => <svg {...base}><P d="M27 4 10 26h12l-2 18 18-24H26l1-16Z" /></svg>;
export const IconTerminal = () => <svg {...base}><P d="M6 8h36v32H6V8Z" /><P d="m13 18 7 6-7 6" /><P d="M24 32h10" /></svg>;
export const IconUsers = () => <svg {...base}><P d="M18 22a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z" /><P d="M4 42c0-8 6-13 14-13s14 5 14 13" /><P d="M33 9a6 6 0 0 1 0 12M36 30c5 1 8 5 8 12" /></svg>;
export const IconWallet = () => <svg {...base}><P d="M6 14h32a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V14Z" /><P d="M6 14 32 6v8" /><P d="M42 26H32a3 3 0 0 0 0 6h10" /></svg>;
export const IconBug = () => <svg {...base}><P d="M16 16a8 8 0 0 1 16 0v14a8 8 0 0 1-16 0V16Z" /><P d="M24 18v22M8 22h8M32 22h8M9 36l7-4M39 36l-7-4M18 7l3 4M30 7l-3 4" /></svg>;
export const IconKey = () => <svg {...base}><P d="M30 20a10 10 0 1 1 6-8" /><P d="M24 20 6 38v6h8v-4h4v-4h4l4-4" /></svg>;
export const IconLock = () => <svg {...base}><P d="M12 22h24v20H12V22Z" /><P d="M16 22v-6a8 8 0 0 1 16 0v6" /><P d="M24 30v5" /></svg>;
export const IconNetwork = () => <svg {...base}><P d="M24 6v10M24 32v10M8 24h10M30 24h10" /><P d="M18 18h12v12H18V18Z" /><P d="M6 6h6v6H6zM36 6h6v6h-6zM6 36h6v6H6zM36 36h6v6h-6z" /></svg>;
export const IconCert = () => <svg {...base}><P d="M8 6h32v26H8V6Z" /><P d="M14 14h20M14 20h14" /><P d="M28 32l-2 10 6-3 6 3-2-10" /><P d="M32 34a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z" /></svg>;
export const IconRadar = () => <svg {...base}><P d="M24 42a18 18 0 1 0 0-36 18 18 0 0 0 0 36Z" /><P d="M24 32a8 8 0 1 0 0-16" /><P d="M24 24 38 12" /></svg>;
export const IconCode = () => <svg {...base}><P d="m16 14-10 10 10 10M32 14l10 10-10 10M28 8l-8 32" /></svg>;
export const IconBell = () => <svg {...base} width={22} height={22}><P d="M12 34V22a12 12 0 0 1 24 0v12l4 4H8l4-4Z" /><P d="M20 42a4 4 0 0 0 8 0" /></svg>;
