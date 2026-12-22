import { useEffect, useRef, type ReactNode } from 'react';

/** The screen's title, focused on arrival so keyboards and screen readers start here. */
export default function ScreenHeading({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className={`hard-title ${className}`}>
      {children}
    </h1>
  );
}
