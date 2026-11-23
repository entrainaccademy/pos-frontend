/**
 * Date and Timezone Utilities for The Laban Wala POS & Admin
 * Standardized to Indian Standard Time (Asia/Kolkata, UTC+5:30)
 */

export const KOLKATA_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns today's date string in YYYY-MM-DD format in Asia/Kolkata timezone
 */
export function getKolkataTodayString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Returns yesterday's date string in YYYY-MM-DD format in Asia/Kolkata timezone
 */
export function getKolkataYesterdayString() {
  const d = new Date();
  // Subtract 24 hours
  d.setTime(d.getTime() - 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Converts a YYYY-MM-DD date in Asia/Kolkata to exact UTC ISO start & end strings
 */
export function getKolkataDayRangeISO(dateStr) {
  if (!dateStr) return { startISO: '', endISO: '' };
  const start = new Date(`${dateStr}T00:00:00+05:30`);
  const end = new Date(`${dateStr}T23:59:59.999+05:30`);
  return {
    startISO: start.toISOString(),
    endISO: end.toISOString(),
  };
}

/**
 * Converts custom startDate and endDate (YYYY-MM-DD) in Asia/Kolkata to UTC ISO strings
 */
export function getKolkataCustomRangeISO(startDateStr, endDateStr) {
  const sStr = startDateStr || getKolkataTodayString();
  const eStr = endDateStr || sStr;
  const start = new Date(`${sStr}T00:00:00+05:30`);
  const end = new Date(`${eStr}T23:59:59.999+05:30`);
  return {
    startISO: start.toISOString(),
    endISO: end.toISOString(),
  };
}

/**
 * Formats an ISO string to a 12-hour time in Asia/Kolkata (e.g. "10:30 AM")
 */
export function formatKolkataTime(isoString) {
  if (!isoString) return '--:--';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: KOLKATA_TIMEZONE,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(isoString));
  } catch {
    return '--:--';
  }
}

/**
 * Formats an ISO string to a short human date in Asia/Kolkata (e.g. "23 Nov 2026")
 */
export function formatKolkataDate(isoString) {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: KOLKATA_TIMEZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(isoString));
  } catch {
    return '';
  }
}

/**
 * Formats an ISO string to full date and time in Asia/Kolkata (e.g. "23 Nov 2026, 10:30 AM")
 */
export function formatKolkataDateTime(isoString) {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: KOLKATA_TIMEZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(isoString));
  } catch {
    return '';
  }
}

/**
 * Returns integer hour (0-23) in Asia/Kolkata for hourly charts
 */
export function getKolkataHour(isoString) {
  if (!isoString) return 0;
  try {
    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: KOLKATA_TIMEZONE,
      hour: 'numeric',
      hour12: false,
    }).format(new Date(isoString));
    const h = parseInt(hourStr, 10);
    return isNaN(h) ? 0 : h % 24;
  } catch {
    return 0;
  }
}

/**
 * Returns YYYY-MM-DD string in Asia/Kolkata for grouping orders by day
 */
export function getKolkataDateKey(isoString) {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: KOLKATA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return '';
  }
}
