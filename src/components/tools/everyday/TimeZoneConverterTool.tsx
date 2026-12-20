import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Clock, Globe, Search } from 'lucide-react';
import {
  convertZonedDateTime,
  formatIsoDateParts,
  getAllTimeZoneOptions,
} from '../../../utils/everydayEngines';

const WORLD_CLOCK_ZONES = [
  { city: 'New York', tz: 'America/New_York' },
  { city: 'London', tz: 'Europe/London' },
  { city: 'Kampala', tz: 'Africa/Kampala' },
  { city: 'Dubai', tz: 'Asia/Dubai' },
  { city: 'Tokyo', tz: 'Asia/Tokyo' },
  { city: 'Sydney', tz: 'Australia/Sydney' },
];

export const TimeZoneConverterTool: React.FC = () => {
  const allZones = useMemo(() => getAllTimeZoneOptions(), []);
  const localTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }, []);

  const [fromTz, setFromTz] = useState<string>(() =>
    allZones.some((z) => z.iana === localTz) ? localTz : 'America/New_York'
  );
  const [toTz, setToTz] = useState<string>('Europe/London');
  const [fromSearch, setFromSearch] = useState<string>('');
  const [toSearch, setToSearch] = useState<string>('');

  const [dateIso, setDateIso] = useState<string>(() => {
    const now = new Date();
    return formatIsoDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
  });
  const [time24, setTime24] = useState<string>(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });

  const [liveNowMs, setLiveNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setLiveNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const filteredFromZones = useMemo(() => {
    const q = fromSearch.trim().toLowerCase();
    if (!q) return allZones;
    const matches = allZones.filter((z) => z.searchText.includes(q));
    return matches.length > 0 ? matches : allZones;
  }, [allZones, fromSearch]);

  const filteredToZones = useMemo(() => {
    const q = toSearch.trim().toLowerCase();
    if (!q) return allZones;
    const matches = allZones.filter((z) => z.searchText.includes(q));
    return matches.length > 0 ? matches : allZones;
  }, [allZones, toSearch]);

  const conversion = useMemo(
    () => convertZonedDateTime(dateIso, time24, fromTz, toTz),
    [dateIso, time24, fromTz, toTz]
  );

  const handleSetNow = () => {
    const now = new Date();
    setDateIso(formatIsoDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate()));
    setTime24(
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    );
  };

  const handleSwap = () => {
    setFromTz(toTz);
    setToTz(fromTz);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        {/* Date & Time Selection */}
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-xs flex-1 min-w-36">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Source Date
            </span>
            <input
              type="date"
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="space-y-1 text-xs flex-1 min-w-32">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Source Time
            </span>
            <input
              type="time"
              value={time24}
              onChange={(e) => setTime24(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </label>

          <button
            type="button"
            onClick={handleSetNow}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white transition"
          >
            <Clock className="h-3.5 w-3.5" />
            Set to Now
          </button>
        </div>

        {/* Searchable Time Zones + Swap */}
        <div className="grid gap-4 lg:grid-cols-11 items-end">
          <div className="lg:col-span-5 space-y-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Origin City / Time Zone
            </label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={fromSearch}
                onChange={(e) => setFromSearch(e.target.value)}
                placeholder="Search city or zone (e.g. Tokyo, Kampala, New York)..."
                aria-label="Search origin time zone"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <select
              value={fromTz}
              onChange={(e) => setFromTz(e.target.value)}
              aria-label="Origin time zone"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              {filteredFromZones.map((z) => (
                <option key={z.iana} value={z.iana}>
                  {z.cityLabel} — {z.iana}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap time zones"
              className="h-11 w-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center hover:border-blue-500 transition"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="lg:col-span-5 space-y-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Destination City / Time Zone
            </label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={toSearch}
                onChange={(e) => setToSearch(e.target.value)}
                placeholder="Search city or zone (e.g. London, Dubai, Sydney)..."
                aria-label="Search destination time zone"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <select
              value={toTz}
              onChange={(e) => setToTz(e.target.value)}
              aria-label="Destination time zone"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              {filteredToZones.map((z) => (
                <option key={z.iana} value={z.iana}>
                  {z.cityLabel} — {z.iana}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Conversion Result */}
        {!conversion.valid ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-300"
          >
            {conversion.error}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-1.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {fromTz} · {conversion.sourceOffsetLabel}
              </div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {conversion.sourceTime24}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                {conversion.sourceFormatted}
              </div>
            </div>

            <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 p-5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-blue-700 dark:text-blue-300">
                <span>
                  {toTz} · {conversion.targetOffsetLabel}
                </span>
                <span className="font-mono">{conversion.dayDifferenceLabel}</span>
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tabular-nums">
                {conversion.targetTime12} ({conversion.targetTime24})
              </div>
              <div className="text-xs text-slate-700 dark:text-slate-200">
                {conversion.targetFormatted} · Offset diff: <strong>{conversion.offsetDifferenceLabel}</strong>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Quick World Clocks */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Live Major World Clocks (Click to Select Destination)
          </h3>
        </div>
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          {WORLD_CLOCK_ZONES.map((item) => {
            const clockStr = new Intl.DateTimeFormat('en-US', {
              timeZone: item.tz,
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            }).format(new Date(liveNowMs));
            const dayStr = new Intl.DateTimeFormat('en-US', {
              timeZone: item.tz,
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            }).format(new Date(liveNowMs));
            return (
              <button
                key={item.tz}
                type="button"
                onClick={() => setToTz(item.tz)}
                className={`rounded-xl border p-3 text-left transition ${
                  toTz === item.tz
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-400'
                }`}
              >
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {item.city}
                </div>
                <div className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
                  {clockStr}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{dayStr}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
