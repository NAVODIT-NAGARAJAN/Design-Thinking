import { useState, useEffect } from 'react';
import authApi from '../api/authApi';
import { useLanguage } from '../context/LanguageContext';

function SparklineBars({ values, height = 56, color = '#16a34a', label = '' }) {
  if (!values?.length) return null;
  const max = Math.max(...values.map(v => (typeof v === 'number' ? v : 0)), 1);
  return (
    <div className="w-full">
      {label && <div className="text-xs text-gray-600 mb-1">{label}</div>}
      <div className="flex items-end gap-1" style={{ height }}>
        {values.map((v, i) => {
          const val = typeof v === 'number' ? v : 0;
          const h = Math.max(2, Math.round((val / max) * height));
          return (
            <div
              key={i}
              title={`${val}`}
              className="flex-1 rounded-sm"
              style={{ height: h, backgroundColor: color, opacity: 0.85 }}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function Weather() {
  const { t, lang } = useLanguage();
  const [current, setCurrent] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState('New Delhi');
  const [error, setError] = useState('');

  const fetchWeather = async (loc) => {
    setLoading(true);
    setError('');
    try {
      const [curRes, fcRes] = await Promise.all([
        authApi.get(`/weather/current?location=${encodeURIComponent(loc)}`),
        authApi.get(`/weather/forecast?location=${encodeURIComponent(loc)}`),
      ]);
      setCurrent(curRes.data);
      setForecast(fcRes.data);
    } catch (e) {
      setError(t('weatherFetchError'));
      setCurrent(null);
      setForecast(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWeather(location);
  }, [lang]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (location.trim()) fetchWeather(location);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-2xl font-bold mb-4 text-gray-800">{t('weatherDashboardTitle')}</h2>
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            className="flex-1 border p-2 rounded focus:ring-green-500 focus:border-green-500"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={t('enterCityOrDistrict')}
          />
          <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">
            {t('search')}
          </button>
        </form>
        <p className="text-xs text-gray-500 mt-2">
          {t('weatherDashboardHint')}
        </p>
      </div>

      {loading && <p className="text-center text-gray-500">{t('loadingWeather')}</p>}
      
      {error && <p className="text-center text-red-500 bg-red-50 p-3 rounded">{error}</p>}

      {current && !loading && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="md:col-span-3 bg-gradient-to-br from-blue-500 to-sky-700 p-8 rounded-lg shadow-lg text-white">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div>
                <h3 className="text-3xl font-semibold">{current.location}</h3>
                <p className="text-blue-100 text-sm mt-1">
                  {t('provider')}: <span className="font-medium">{current.provider}</span>
                </p>
                <p className="text-blue-50 text-lg mt-3">
                  {current.condition ? current.condition : t('currentConditions')}
                  {current.description ? ` — ${current.description}` : ''}
                </p>
              </div>
              <div className="text-6xl font-bold">
                {current.temperature_c ?? '—'}°C
              </div>
            </div>
          </div>

          <div className="bg-white p-5 rounded-lg shadow">
            <p className="text-sm text-gray-500">{t('humidity')}</p>
            <p className="text-2xl font-semibold text-gray-800">{current.humidity_pct ?? '—'}%</p>
          </div>
          <div className="bg-white p-5 rounded-lg shadow">
            <p className="text-sm text-gray-500">{t('windSpeed')}</p>
            <p className="text-2xl font-semibold text-gray-800">{current.wind_speed_mps ?? '—'} m/s</p>
          </div>
          <div className="bg-white p-5 rounded-lg shadow">
            <p className="text-sm text-gray-500">{t('rainfall')}</p>
            <p className="text-2xl font-semibold text-gray-800">{current.rainfall_mm ?? 0} mm</p>
          </div>
        </div>
      )}

      {forecast && !loading && (
        <div className="bg-white p-6 rounded-lg shadow space-y-6">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <h3 className="text-xl font-bold text-gray-800">{t('sevenDayForecast')}</h3>
            <p className="text-sm text-gray-500">{forecast.location}</p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <SparklineBars
              label={t('maxTemperature')}
              color="#f97316"
              values={(forecast.days || []).map(d => d.temp_max_c ?? 0)}
            />
            <SparklineBars
              label={t('rainfallMm')}
              color="#2563eb"
              values={(forecast.days || []).map(d => d.rainfall_mm ?? 0)}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-sm font-medium text-gray-700">{t('date')}</th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-700">{t('condition')}</th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-700">{t('tempMinMax')}</th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-700">{t('rain')}</th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-700">{t('humidity')}</th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-700">{t('wind')}</th>
                </tr>
              </thead>
              <tbody>
                {(forecast.days || []).map((d, idx) => (
                  <tr key={idx} className="border-b border-gray-100">
                    <td className="px-4 py-3 text-gray-800">{d.date ?? `Day ${idx + 1}`}</td>
                    <td className="px-4 py-3 text-gray-700">{d.condition ?? '—'}</td>
                    <td className="px-4 py-3 text-gray-700">
                      {d.temp_min_c ?? '—'}°C – {d.temp_max_c ?? '—'}°C
                    </td>
                    <td className="px-4 py-3 text-gray-700">{d.rainfall_mm ?? 0} mm</td>
                    <td className="px-4 py-3 text-gray-700">{d.humidity_pct ?? '—'}%</td>
                    <td className="px-4 py-3 text-gray-700">{d.wind_speed_mps ?? '—'} m/s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
