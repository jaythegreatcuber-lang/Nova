import { useCallback, useEffect, useState } from 'react';
import { Cloud, CloudRain, Droplets, Search, Sun, Wind } from 'lucide-react';

interface WeatherData {
  city: string;
  tempC: number;
  humidity: number;
  windKmh: number;
  code: number;
  daily: { date: string; maxC: number; minC: number; code: number }[];
  source: 'live' | 'offline';
}

const FALLBACK_WEATHER: WeatherData = {
  city: 'Manila',
  tempC: 29,
  humidity: 72,
  windKmh: 12,
  code: 2,
  source: 'offline',
  daily: [
    { date: 'Today', maxC: 31, minC: 25, code: 2 },
    { date: 'Tomorrow', maxC: 30, minC: 24, code: 61 },
    { date: 'Day 3', maxC: 31, minC: 25, code: 1 },
    { date: 'Day 4', maxC: 32, minC: 26, code: 0 },
    { date: 'Day 5', maxC: 30, minC: 25, code: 3 },
  ],
};

function describeCode(code: number) {
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code <= 48) return 'Misty';
  if (code <= 67) return 'Rain showers';
  if (code <= 77) return 'Snow';
  return 'Thunderstorm';
}

export function WeatherApp() {
  const [cityQuery, setCityQuery] = useState('Manila');
  const [unit, setUnit] = useState<'C' | 'F'>('C');
  const [data, setData] = useState<WeatherData>(FALLBACK_WEATHER);
  const [loading, setLoading] = useState(false);

  const convert = (c: number) => (unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32));

  const fetchCity = useCallback(async (city: string) => {
    setLoading(true);
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
      );
      const geo = await geoRes.json();
      const loc = geo?.results?.[0];
      if (!loc) throw new Error('City not found');
      const wxRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`
      );
      const wx = await wxRes.json();
      setData({
        city: `${loc.name}${loc.country_code ? `, ${loc.country_code}` : ''}`,
        tempC: wx.current.temperature_2m,
        humidity: wx.current.relative_humidity_2m,
        windKmh: wx.current.wind_speed_10m,
        code: wx.current.weather_code,
        source: 'live',
        daily: (wx.daily.time as string[]).slice(0, 5).map((date, i) => ({
          date: i === 0 ? 'Today' : new Date(date + 'T12:00:00').toLocaleDateString([], { weekday: 'short' }),
          maxC: wx.daily.temperature_2m_max[i],
          minC: wx.daily.temperature_2m_min[i],
          code: wx.daily.weather_code[i],
        })),
      });
    } catch {
      setData({ ...FALLBACK_WEATHER, city: city || 'Manila' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCity('Manila');
  }, [fetchCity]);

  const Icon = data.code === 0 ? Sun : data.code >= 50 ? CloudRain : Cloud;

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-sky-900 to-slate-950 p-5 text-white overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (cityQuery.trim()) fetchCity(cityQuery.trim());
          }}
          className="flex flex-1 min-w-[180px] items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 backdrop-blur-md"
        >
          <Search size={14} className="text-sky-200" />
          <input
            type="text"
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
            placeholder="Search city..."
            aria-label="Weather city search"
            className="w-full bg-transparent text-xs text-white placeholder:text-sky-200/70 focus:outline-none"
          />
        </form>

        <div className="flex rounded-lg bg-white/15 p-0.5 text-xs">
          {(['C', 'F'] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnit(u)}
              className={`rounded-md px-2.5 py-1 font-medium ${unit === u ? 'bg-white text-slate-900' : 'text-white'}`}
            >
              °{u}
            </button>
          ))}
        </div>
      </div>

      <div className="my-8 flex flex-col items-center text-center">
        <div className="text-sm font-medium text-sky-100">{data.city}</div>
        <div className="mt-3 flex items-center gap-4">
          <Icon size={48} className="text-sky-200" />
          <span className="font-mono text-6xl font-semibold tabular-nums">
            {convert(data.tempC)}°
          </span>
        </div>
        <div className="mt-1 text-sm text-sky-100">
          {loading ? 'Updating...' : describeCode(data.code)}
        </div>
        <div className="mt-4 flex items-center gap-6 text-xs text-sky-100/90 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <Droplets size={14} /> {data.humidity}% humidity
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Wind size={14} /> {Math.round(data.windKmh)} km/h wind
          </span>
        </div>
        {data.source === 'offline' && (
          <div className="mt-2 text-[11px] text-sky-200/70">
            Showing cached offline forecast (live Open-Meteo unavailable).
          </div>
        )}
      </div>

      <div className="mt-auto grid grid-cols-5 gap-2">
        {data.daily.map((d) => (
          <div key={d.date} className="rounded-xl bg-white/10 p-3 text-center text-xs backdrop-blur-md">
            <div className="font-medium text-sky-100">{d.date}</div>
            <div className="mt-2 font-mono text-base font-semibold tabular-nums">
              {convert(d.maxC)}°
            </div>
            <div className="font-mono text-[11px] text-sky-200/70 tabular-nums">
              {convert(d.minC)}°
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
