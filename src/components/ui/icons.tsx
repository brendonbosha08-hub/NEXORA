import type { SVGProps } from "react";

const I = (d: string) =>
  function Icon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
        <path d={d} />
      </svg>
    );
  };

export const HomeIcon = I("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z");
export const BookIcon = I("M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 0v16M8 7h7");
export const ChartIcon = I("M4 20V10m6 10V4m6 16v-7m4 7H3");
export const RepeatIcon = I("M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3m13-3v2a4 4 0 0 1-4 4H4");
export const UserIcon = I("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9a7 7 0 0 1 14 0");
export const GearIcon = I("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.4 7.4 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z");
export const ArrowRight = I("M5 12h14m-6-6 6 6-6 6");
export const CheckIcon = I("M5 12.5 10 17l9-10");
export const XIcon = I("M6 6l12 12M18 6 6 18");
export const BulbIcon = I("M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z");
export const SparkIcon = I("M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z");
export const LockIcon = I("M6 11h12v10H6zm2 0V7a4 4 0 0 1 8 0v4");
export const WifiOffIcon = I("M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10 5.1M5 12.5a10 10 0 0 1 3.6-2M19 12.5a10 10 0 0 0-2.4-1.6M8.5 16a5 5 0 0 1 6 0M12 20h.01M3 3l18 18");
export const AtomIcon = I("M12 12h.01M12 3c4 0 7 4 7 9s-3 9-7 9-7-4-7-9 3-9 7-9zm-8.5 4.5c2-3.5 7-4 11.5-1.5s6.5 7 4.5 10.5-7 4-11.5 1.5-6.5-7-4.5-10.5z");
export const PiIcon = I("M4 7h16M8 7v12M16 7v9a3 3 0 0 0 3 3");
export const WhatsAppIcon = I("M3 21l1.6-4.7A8.5 8.5 0 1 1 7.8 19.6zM8.5 8.5c0 4 3 7 7 7l1.5-1.5-2-1-1 1c-1.5-.5-3-2-3.5-3.5l1-1-1-2z");
