import { TZDate } from "@date-fns/tz";
import { differenceInMinutes, format } from "date-fns";
import { enGB } from "date-fns/locale";

/*
 * Display formats for dates, numbers and money (docs/design.md, Format rules).
 * Feature 2 (domain types) may settle a different locale or currency; if it
 * does, change it here and in docs/design.md.
 */

export const TIME_ZONE = "Africa/Lagos";
export const LOCALE = "en-GB";
export const CURRENCY = "NGN";

type DateInput = Date | string | number;

function inZone(value: DateInput) {
    return new TZDate(new Date(value).getTime(), TIME_ZONE);
}

/** 30 Nov 2026 */
export function formatDate(value: DateInput) {
    return format(inZone(value), "d MMM yyyy", { locale: enGB });
}

/** 14:05 (24 hour) */
export function formatTime(value: DateInput) {
    return format(inZone(value), "HH:mm", { locale: enGB });
}

/** 6AM, or 6:30AM off the hour. Only for a chart's time axis. */
export function formatHour(value: DateInput) {
    const time = inZone(value);
    return format(time, time.getMinutes() === 0 ? "haaa" : "h:mmaaa", {
        locale: enGB,
    }).toUpperCase();
}

/** 30 Nov 2026, 14:05 */
export function formatDateTime(value: DateInput) {
    return `${formatDate(value)}, ${formatTime(value)}`;
}

/** 30 Nov 2026, 13:05 UTC. Only where a record must also show UTC (audit log). */
export function formatDateTimeUtc(value: DateInput) {
    const utc = new TZDate(new Date(value).getTime(), "UTC");
    return `${format(utc, "d MMM yyyy, HH:mm", { locale: enGB })} UTC`;
}

/**
 * For activity: "Just now", "2 mins ago", "3 hrs ago" under 24 hours, then the
 * full date and time. Relative times are never used for anything older.
 */
export function formatActivityTime(
    value: DateInput,
    now: DateInput = new Date(),
) {
    const minutes = differenceInMinutes(new Date(now), new Date(value));
    if (minutes < 0 || minutes >= 24 * 60) return formatDateTime(value);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} ${minutes === 1 ? "min" : "mins"} ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours} ${hours === 1 ? "hr" : "hrs"} ago`;
}

/** ISO date for URLs and APIs: 2026-11-30 (the calendar day in Lagos). */
export function toIsoDate(value: DateInput) {
    return format(inZone(value), "yyyy-MM-dd");
}

/** True when `value` falls on the same calendar day in Lagos as `now`. */
export function isTodayInLagos(value: DateInput, now: DateInput = new Date()) {
    return toIsoDate(value) === toIsoDate(now);
}

const numberFormat = new Intl.NumberFormat(LOCALE);
const moneyFormatIn = (currency: string) =>
    new Intl.NumberFormat(LOCALE, {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
const moneyFormat = moneyFormatIn(CURRENCY);

/** 12,480. Never abbreviated to K or M. */
export function formatNumber(value: number) {
    return numberFormat.format(value);
}

/** A share of a whole: 0.632 gives "63.2%" with 1 digit, "63%" with 0. */
export function formatPercent(ratio: number, digits = 0) {
    return new Intl.NumberFormat(LOCALE, {
        style: "percent",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(Number.isFinite(ratio) ? ratio : 0);
}

/** A length of time in whole minutes: 65 gives "1h 05m", 60 "1h", 45 "45m". */
export function formatDuration(minutes: number) {
    const whole = Math.max(0, Math.round(minutes));
    const hours = Math.floor(whole / 60);
    const rest = whole % 60;
    if (hours === 0) return `${rest}m`;
    if (rest === 0) return `${hours}h`;
    return `${hours}h ${String(rest).padStart(2, "0")}m`;
}

/** 10:32:00 (24 hour), for a live view's last update. */
export function formatClock(value: DateInput) {
    return format(inZone(value), "HH:mm:ss", { locale: enGB });
}

/** A running time in seconds: 1920 gives "32m 00s", 3930 "1h 05m 30s". */
export function formatElapsed(seconds: number) {
    const whole = Math.max(0, Math.floor(seconds));
    const pad = (value: number) => String(value).padStart(2, "0");
    const hours = Math.floor(whole / 3600);
    const minutes = Math.floor((whole % 3600) / 60);
    const rest = `${pad(whole % 60)}s`;
    if (hours === 0) return `${minutes}m ${rest}`;
    return `${hours}h ${pad(minutes)}m ${rest}`;
}

/** ₦12,480.00, or another currency by its three letter code. */
export function formatMoney(value: number, currency: string = CURRENCY) {
    if (currency === CURRENCY) return moneyFormat.format(value);
    // Anything but three letters would throw, so it is shown as it came.
    if (!/^[A-Za-z]{3}$/.test(currency))
        return `${numberFormat.format(value)} ${currency}`.trim();
    return moneyFormatIn(currency).format(value);
}

/** A subscription price: ₦450,000, with kobo only when there are any. */
export function formatPrice(value: number) {
    return moneyFormat.format(value).replace(/\.00$/, "");
}

/**
 * A sentence case label for an enum value: "LOGGED_OUT" gives "Logged out".
 * Never throws, so a status the backend adds later still renders as a
 * readable neutral label (spec 0005, AC-5).
 */
export function humanizeEnum(value: string) {
    const words = value.toLowerCase().replace(/[_ ]+/g, " ").trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "145 MB", "2.4 MB", "820 KB". */
export function formatFileSize(bytes: number) {
    if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
    const megabytes = bytes / 1_000_000;
    return `${Number(megabytes.toFixed(1))} MB`;
}
