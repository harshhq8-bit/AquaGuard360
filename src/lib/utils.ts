import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatLocalDateTime(isoString: string | null | undefined): string {
  if (!isoString) return 'No timestamp';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Invalid timestamp';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatShortTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatNumber(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/A';
  }
  return value.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function calculatePercentDelta(
  current: number,
  previous: number | null | undefined,
): { absDiff: number | null; pctChange: number | null; label: string } {
  if (previous === null || previous === undefined || previous === 0) {
    return {
      absDiff: previous === 0 ? current : null,
      pctChange: null,
      label: previous === 0 ? 'Baseline 0' : 'No prior period',
    };
  }
  const absDiff = current - previous;
  const pctChange = (absDiff / Math.abs(previous)) * 100;
  const sign = pctChange > 0 ? '+' : '';
  return {
    absDiff,
    pctChange,
    label: `${sign}${pctChange.toFixed(1)}%`,
  };
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const escapeCell = (cell: string | number | boolean | null | undefined): string => {
    const raw = cell === null || cell === undefined ? '' : String(cell);
    if (/[",\n\r]/.test(raw)) {
      return `"${raw.replace(/"/g, '""')}"`;
    }
    return raw;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
