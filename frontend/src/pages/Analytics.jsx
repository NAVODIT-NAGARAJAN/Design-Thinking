import { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, Area, AreaChart,
  ReferenceLine,
} from 'recharts';
import { TrendingUp, CloudSun, Sprout, RefreshCw, BarChart2 } from 'lucide-react';
import authApi from '../api/authApi';
import { useLanguage } from '../context/LanguageContext';

const C = {
  green:  '#16a34a', lime:   '#84cc16', blue:   '#2563eb',
  sky:    '#0ea5e9', orange: '#f97316', amber:  '#f59e0b',
  red:    '#ef4444', purple: '#7c3aed', teal:   '#0d9488',
};

function ChartCard({ title, subtitle, icon: Icon, iconColor = 'text-green-700', iconBg = 'bg-green-50 border-green-100', children, empty, loading }) {
  return (
    <div className="bg-white rounded-2xl shadow border border-gray-100 p-6">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        <div className={`p-2 rounded-xl border ${iconBg}`}>
          <Icon className={`w-5 h-5 ${iconColor}`} />
        </div>
      </div>
      {loading ? (
        <div className="flex justify-center items-center h-48">
          <RefreshCw className="w-7 h-7 text-gray-300 animate-spin" />
        </div>
      ) : empty ? (
        <div className="flex flex-col items-center justify-center h-48 text-center">
          <BarChart2 className="w-10 h-10 text-gray-200 mb-3" />
          <p className="text-gray-400 text-sm">{empty}</p>
        </div>
      ) : (
        children
      )}
    </div>
  );
}

function CustomTooltip({ active, payload, label, unit = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 text-sm">
      {label && <p className="font-semibold text-gray-700 mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
          {p.name}: <span className="font-medium">{p.value}{unit}</span>
        </p>
      ))}
    </div>
  );
}

export default function Analytics() {
  const [farms, setFarms] = useState([]);
  const [selectedFarm, setSelectedFarm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cropHistory, setCropHistory] = useState([]);
  const [cropAnalytics, setCropAnalytics] = useState(null);
  const [soilHistory, setSoilHistory] = useState([]);
  const [forecast, setForecast] = useState(null);
  const [weatherLocation, setWeatherLocation] = useState('New Delhi');
  
  const { t, lang } = useLanguage();

  useEffect(() => {
    (async () => {
      try {
        const farmsRes = await authApi.get('/farms');
        const farmList = farmsRes.data || [];
        setFarms(farmList);
        if (farmList.length) setSelectedFarm(farmList[0]);

        const [cropHist, cropAna] = await Promise.all([
          authApi.get('/crops/history').catch(() => ({ data: [] })),
          authApi.get('/crops/analytics').catch(() => ({ data: null })),
        ]);
        setCropHistory(cropHist.data || []);
        setCropAnalytics(cropAna.data || null);

        if (farmList[0]) {
          const soilRes = await authApi.get(`/soil/${farmList[0].id}`).catch(() => ({ data: [] }));
          setSoilHistory(soilRes.data || []);
        }

        const wLoc = farmList[0]?.location || 'New Delhi';
        setWeatherLocation(wLoc);
        const fcRes = await authApi.get(`/weather/forecast?location=${encodeURIComponent(wLoc)}`).catch(() => ({ data: null }));
        setForecast(fcRes.data || null);
      } catch { /* ignore */ } finally {
        setLoading(false);
      }
    })();
  }, [lang]);

  useEffect(() => {
    if (!selectedFarm) return;
    authApi.get(`/soil/${selectedFarm.id}`).then(r => setSoilHistory(r.data || [])).catch(() => setSoilHistory([]));
  }, [selectedFarm, lang]);

  const cropByCropType = (cropAnalytics?.by_crop || []).map(item => ({
    name: item.crop_name,
    records: item.record_count,
  }));

  const cropYieldTrend = [...cropHistory]
    .filter(c => c.previous_yield)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((c, idx) => {
      const rawYield = parseFloat(c.previous_yield);
      return {
        index: idx + 1,
        label: c.name,
        date: c.planting_date ? new Date(c.planting_date).toLocaleDateString() : `#${idx + 1}`,
        yield: Number.isFinite(rawYield) ? rawYield : null,
        crop: c.name,
      };
    })
    .filter(c => c.yield !== null);

  const soilTrend = [...soilHistory]
    .slice(0, 12).reverse()
    .map((r, idx) => ({
      idx: idx + 1,
      date: new Date(r.created_at).toLocaleDateString(),
      ph: r.ph_level != null ? parseFloat(r.ph_level) : null,
      nitrogen: r.nitrogen != null ? parseFloat(r.nitrogen) : null,
      phosphorus: r.phosphorus != null ? parseFloat(r.phosphorus) : null,
      potassium: r.potassium != null ? parseFloat(r.potassium) : null,
      organic_carbon: r.organic_carbon != null ? parseFloat(r.organic_carbon) : null,
    }))
    .map(r => ({
      ...r,
      ph: Number.isFinite(r.ph) ? r.ph : undefined,
      nitrogen: Number.isFinite(r.nitrogen) ? r.nitrogen : undefined,
      phosphorus: Number.isFinite(r.phosphorus) ? r.phosphorus : undefined,
      potassium: Number.isFinite(r.potassium) ? r.potassium : undefined,
      organic_carbon: Number.isFinite(r.organic_carbon) ? r.organic_carbon : undefined,
    }));

  const latestSoil = soilHistory[0];
  const soilRadar = latestSoil ? [
    { nutrient: `pH (\u00D710)`, value: parseFloat(latestSoil.ph_level) * 10 || 0, fullMark: 140 },
    { nutrient: t('nitrogenLabel'), value: parseFloat(latestSoil.nitrogen) || 0, fullMark: 300 },
    { nutrient: t('phosphorusLabel'), value: parseFloat(latestSoil.phosphorus) || 0, fullMark: 100 },
    { nutrient: t('potassiumLabel'), value: parseFloat(latestSoil.potassium) || 0, fullMark: 300 },
    { nutrient: `OC (\u00D710)`, value: parseFloat(latestSoil.organic_carbon) * 10 || 0, fullMark: 30 },
  ].filter(d => d.value > 0) : [];

  const weatherData = (forecast?.days || []).map((d, idx) => ({
    day: d.date || `Day ${idx + 1}`,
    maxTemp: d.temp_max_c ?? null,
    minTemp: d.temp_min_c ?? null,
    rain: d.rainfall_mm ?? 0,
    humidity: d.humidity_pct ?? null,
    wind: d.wind_speed_mps ?? null,
  }));

  const overallLoading = loading;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl shadow border border-gray-100 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-green-700" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{t('analyticsTitle')}</h1>
              <p className="text-sm text-gray-500">{t('analyticsSubtitle')}</p>
            </div>
          </div>

          {farms.length > 1 && (
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-600 whitespace-nowrap">{t('farmLabel')}</label>
              <select
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                value={selectedFarm?.id || ''}
                onChange={e => setSelectedFarm(farms.find(f => f.id === e.target.value))}
              >
                {farms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: t('cropRecordsKPI'), value: cropHistory.length, color: 'bg-blue-50 border-blue-100 text-blue-700' },
          { label: t('yieldDataKPI'), value: cropYieldTrend.length, color: 'bg-green-50 border-green-100 text-green-700' },
          { label: t('soilTestsKPI'), value: soilHistory.length, color: 'bg-amber-50 border-amber-100 text-amber-700' },
          { label: t('forecastDaysKPI'), value: weatherData.length, color: 'bg-sky-50 border-sky-100 text-sky-700' },
        ].map(kpi => (
          <div key={kpi.label} className={`rounded-2xl border p-4 ${kpi.color}`}>
            <div className="text-xs font-semibold uppercase tracking-wide opacity-80">{kpi.label}</div>
            <div className="text-3xl font-bold mt-1">
              {overallLoading ? '—' : kpi.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title={t('cropYieldTrendTitle')}
          subtitle={t('cropYieldTrendSub')}
          icon={TrendingUp}
          loading={overallLoading}
          empty={cropYieldTrend.length < 2 ? t('addYieldRecordsMsg') : null}
        >
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={cropYieldTrend} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="yieldGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={C.green} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={C.green} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6b7280' }} />
              <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} unit="" />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="yield" name="Yield" stroke={C.green} fill="url(#yieldGrad)" strokeWidth={2.5} dot={{ r: 4, fill: C.green }} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title={t('recordsByCropTitle')}
          subtitle={t('recordsByCropSub')}
          icon={TrendingUp}
          loading={overallLoading}
          empty={cropByCropType.length === 0 ? t('noCropRecordsMsg') : null}
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={cropByCropType} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6b7280' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6b7280' }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="records" name="Records" fill={C.lime} radius={[6, 6, 0, 0]} maxBarSize={60} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title={t('tempForecastTitle')}
          subtitle={t('tempForecastSub')}
          icon={CloudSun}
          iconColor="text-sky-700"
          iconBg="bg-sky-50 border-sky-100"
          loading={overallLoading}
          empty={weatherData.length === 0 ? t('noForecastMsg') : null}
        >
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={weatherData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#6b7280' }} />
              <YAxis unit="°C" tick={{ fontSize: 11, fill: '#6b7280' }} />
              <Tooltip content={<CustomTooltip unit="°C" />} />
              <Legend />
              <Line type="monotone" dataKey="maxTemp" name={t('maxTempLabel')} stroke={C.orange} strokeWidth={2.5} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="minTemp" name={t('minTempLabel')} stroke={C.sky} strokeWidth={2.5} dot={{ r: 4 }} strokeDasharray="5 3" />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title={t('rainHumForecastTitle')}
          subtitle={t('rainHumForecastSub')}
          icon={CloudSun}
          iconColor="text-blue-700"
          iconBg="bg-blue-50 border-blue-100"
          loading={overallLoading}
          empty={weatherData.length === 0 ? t('noForecastMsg') : null}
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={weatherData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#6b7280' }} />
              <YAxis yAxisId="rain" unit="mm" tick={{ fontSize: 11, fill: '#6b7280' }} />
              <YAxis yAxisId="hum" orientation="right" unit="%" tick={{ fontSize: 11, fill: '#6b7280' }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <Bar yAxisId="rain" dataKey="rain" name={t('rainfallLabel')} fill={C.blue} radius={[5, 5, 0, 0]} maxBarSize={40} />
              <Line yAxisId="hum" type="monotone" dataKey="humidity" name={t('humidityLabel')} stroke={C.teal} strokeWidth={2} dot={{ r: 3 }} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title={t('soilTrendsTitle')}
          subtitle={t('soilTrendsSub')}
          icon={Sprout}
          iconColor="text-green-700"
          iconBg="bg-green-50 border-green-100"
          loading={overallLoading}
          empty={soilTrend.length < 2 ? t('noSoilTrendsMsg') : null}
        >
          <ResponsiveContainer width="100%" height={270}>
            <LineChart data={soilTrend} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6b7280' }} />
              <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <Line type="monotone" dataKey="nitrogen" name={t('nitrogenLabel')} stroke={C.green} strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
              <Line type="monotone" dataKey="phosphorus" name={t('phosphorusLabel')} stroke={C.orange} strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
              <Line type="monotone" dataKey="potassium" name={t('potassiumLabel')} stroke={C.purple} strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title={t('soilPhOcTitle')}
          subtitle={t('soilPhOcSub')}
          icon={Sprout}
          iconColor="text-amber-700"
          iconBg="bg-amber-50 border-amber-100"
          loading={overallLoading}
          empty={soilTrend.length < 2 ? t('noPhOcMsg') : null}
        >
          <ResponsiveContainer width="100%" height={270}>
            <AreaChart data={soilTrend} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="phGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={C.blue} stopOpacity={0.2} />
                  <stop offset="95%" stopColor={C.blue} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="ocGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={C.amber} stopOpacity={0.2} />
                  <stop offset="95%" stopColor={C.amber} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6b7280' }} />
              <YAxis yAxisId="ph" tick={{ fontSize: 11, fill: '#6b7280' }} />
              <YAxis yAxisId="oc" orientation="right" tick={{ fontSize: 11, fill: '#6b7280' }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <ReferenceLine yAxisId="ph" y={6} stroke={C.green} strokeDasharray="4 2" />
              <ReferenceLine yAxisId="ph" y={7.5} stroke={C.amber} strokeDasharray="4 2" />
              <Area yAxisId="ph" type="monotone" dataKey="ph" name={t('phLabel')} stroke={C.blue} fill="url(#phGrad)" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
              <Area yAxisId="oc" type="monotone" dataKey="organic_carbon" name={t('organicCLabel')} stroke={C.amber} fill="url(#ocGrad)" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {soilRadar.length > 0 && (
        <ChartCard
          title={t('soilRadarTitle')}
          subtitle={t('soilRadarSub')}
          icon={Sprout}
          iconColor="text-teal-700"
          iconBg="bg-teal-50 border-teal-100"
          loading={overallLoading}
        >
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="w-full md:w-1/2">
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={soilRadar}>
                  <PolarGrid stroke="#e5e7eb" />
                  <PolarAngleAxis dataKey="nutrient" tick={{ fontSize: 12, fill: '#374151' }} />
                  <PolarRadiusAxis tick={false} axisLine={false} />
                  <Radar name="Soil Profile" dataKey="value" stroke={C.teal} fill={C.teal} fillOpacity={0.25} strokeWidth={2} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full md:w-1/2 grid grid-cols-2 gap-3">
              {[
                { key: 'ph_level', label: 'pH', unit: '', ideal: '6.0–7.5', color: 'bg-blue-50 border-blue-100' },
                { key: 'nitrogen', label: t('nitrogenLabel'), unit: ' kg/ha', ideal: '> 50', color: 'bg-green-50 border-green-100' },
                { key: 'phosphorus', label: t('phosphorusLabel'), unit: ' kg/ha', ideal: '> 15', color: 'bg-orange-50 border-orange-100' },
                { key: 'potassium', label: t('potassiumLabel'), unit: ' kg/ha', ideal: '> 50', color: 'bg-purple-50 border-purple-100' },
                { key: 'organic_carbon', label: t('organicCLabel'), unit: '%', ideal: '> 0.5%', color: 'bg-amber-50 border-amber-100' },
                { key: 'moisture', label: 'Moisture', unit: '%', ideal: '40–60%', color: 'bg-sky-50 border-sky-100' },
              ].map(({ key, label, unit, ideal, color }) => (
                <div key={key} className={`rounded-xl border p-3 ${color}`}>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</div>
                  <div className="text-xl font-bold text-gray-800 mt-0.5">
                    {latestSoil?.[key] ?? '—'}{latestSoil?.[key] ? unit : ''}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">{t('idealLabel')} {ideal}</div>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>
      )}

      <p className="text-xs text-gray-400 text-center pb-4">
        {t('chartsUpdateMsg')}
      </p>
    </div>
  );
}
