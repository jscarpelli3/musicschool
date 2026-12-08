type AccentProps = { className?: string };

export function PencilRule({ className = "" }: AccentProps) {
  return <svg aria-hidden="true" viewBox="0 0 900 16" fill="none" className={className} preserveAspectRatio="none">
    <path d="M4 7.5C142 5.4 271 8.8 421 6.4C574 4.1 724 6.2 896 4.8" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" opacity=".52" />
    <path d="M14 10.7C161 8.7 304 11.1 457 8.9C614 6.8 751 8.3 880 7.2" stroke="currentColor" strokeWidth=".8" strokeLinecap="round" opacity=".3" />
    <path d="M202 12.8C340 10.8 491 11.8 649 9.7" stroke="currentColor" strokeWidth=".55" strokeLinecap="round" opacity=".2" />
  </svg>;
}

export function RoughCorner({ className = "" }: AccentProps) {
  return <svg aria-hidden="true" viewBox="0 0 190 100" fill="none" className={className} preserveAspectRatio="none">
    <path d="M3 96C4 66 1.5 35 5 7C55 4.5 104 6.5 157 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
    <path d="M7 91C7.5 63 5 33 8.5 10C52 7.5 98 9 174 6.5" stroke="currentColor" strokeWidth=".9" strokeLinecap="round" opacity=".3" />
    <path d="M1.5 69C3 45 1 24 4 13C35 9.5 67 11 94 8.5" stroke="currentColor" strokeWidth=".65" strokeLinecap="round" opacity=".22" />
  </svg>;
}

export function SketchNoteMark({ className = "" }: AccentProps) {
  return <svg aria-hidden="true" viewBox="0 0 22 22" fill="none" className={className}>
    <path d="M5.2 3.1C8.8 2.7 12.6 3.2 16.7 2.8C16.9 7.8 16.4 13.1 16.8 18.3C12.9 18 9 18.5 5.1 18.1C5.4 13.4 4.9 8.3 5.2 3.1Z" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4.4 4C8.7 3.5 12.6 4 17.5 3.6M4.5 17.2C8.7 16.8 12.5 17.4 17.5 16.9" stroke="currentColor" strokeWidth=".75" strokeLinecap="round" opacity=".5" />
    <path d="M8 7.4C9.8 7 12.2 7.5 14.3 7.1M7.8 10.6C10 10.2 12.1 10.8 14 10.4M8.2 13.7C9.6 13.4 11 13.8 12.4 13.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
  </svg>;
}
