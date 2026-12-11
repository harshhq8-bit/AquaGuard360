import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type BadgeTone =
  | 'normal'
  | 'warning'
  | 'critical'
  | 'info'
  | 'demo'
  | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  normal: 'ag-badge-normal',
  warning: 'ag-badge-warning',
  critical: 'ag-badge-critical',
  info: 'ag-badge-info',
  demo: 'ag-badge-demo',
  neutral: 'ag-badge-neutral',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
