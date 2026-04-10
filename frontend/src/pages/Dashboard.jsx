import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import authApi from '../api/authApi';
import { CloudSun, Sprout, Droplets, TrendingUp, Tractor, Lightbulb, ArrowRight, Activity } from 'lucide-react';

function MiniBars({ values, height = 56, color = '#2563eb', label = '' }) {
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
              style={{ height: h, backgroundColor: color, opacity: 0.9 }}
            />
          );
        })}
      </div>
    </div>
  );
}

function MiniLine({ values, height = 64, color = '#16a34a', label = '' }) {
  const pts = (values || []).map((y, x) => ({ x, y })).filter(p => typeof p.y === 'number' && Number.isFinite(p.y));
  if (pts.length < 2) return null;
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = maxY - minY || 1;
  const w = 260;
  const h = height;
  const pad = 8;
  const x0 = Math.min(...xs);
  const xSpan = Math.max(...xs) - x0 || 1;
  const d = pts
    .map((p, i) => {
      const x = pad + ((p.x - x0) / xSpan) * (w - pad * 2);
      const y = pad + (1 - (p.y - minY) / span) * (h - pad * 2);
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
  return (
    <div className="w-full">
      {label && <div className="text-xs text-gray-600 mb-1">{label}</div>}
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
        <path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function StatCard({ icon: Icon, title, value, sub, tone = 'green' }) {
  const tones = {
    green: 'bg-green-50 text-green-700 border-green-100',
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  };
  return (
    <div className={`border rounded-2xl p-4 ${tones[tone] || tones.green}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide opacity-90">{title}</div>
          <div className="mt-1 text-2xl font-bold">{value}</div>
          {sub && <div className="mt-1 text-xs opacity-80">{sub}</div>}
        </div>
        <div className="p-2 rounded-xl bg-white/70 border">
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { farmer } = useAuth();
  const { t, lang } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [farm, setFarm] = useState(null);
  const [stats, setStats] = useState({ farms: 0, cropRecords: 0, soilReports: 0 });
  const [currentWeather, setCurrentWeather] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [soilLatest, setSoilLatest] = useState(null);
  const [soilHistory, setSoilHistory] = useState([]);
  const [latestPrediction, setLatestPrediction] = useState(null);
  const [activeRecs, setActiveRecs] = useState([]);

  const quickLinks = [
    { title: t('navFarmCrop') || 'Farm & Crop Data', path: '/farm-crop', icon: '🌾', color: 'bg-blue-100 text-blue-800' },
    { title: t('navSoilHealth') || 'Soil Health', path: '/soil-health', icon: '🌱', color: 'bg-green-100 text-green-800' },
    { title: t('navWeather') || 'Weather Forecast', path: '/weather', icon: '🌤️', color: 'bg-yellow-100 text-yellow-800' },
    { title: t('navPredict') || 'Yield Prediction', path: '/predict', icon: '📊', color: 'bg-purple-100 text-purple-800' },
    { title: t('navRecommendations') || 'Smart Recommendations', path: '/recommendations', icon: '💡', color: 'bg-indigo-100 text-indigo-800' },
    { title: t('profile') || 'Profile Settings', path: '/profile', icon: '⚙️', color: 'bg-gray-100 text-gray-800' },
  ];

  useEffect(() => {
    const load = async () => {
      try {
        const farmsRes = await authApi.get('/farms');
        const farms = farmsRes.data || [];
        setStats(s => ({ ...s, farms: farms.length }));
        const f = farms[0] || null;
        setFarm(f);

        const [cropHist, predLatest] = await Promise.all([
          authApi.get('/crops/history').catch(() => ({ data: [] })),
          authApi.get('/predict/latest').catch(() => ({ data: null })),
        ]);
        setStats(s => ({ ...s, cropRecords: (cropHist.data || []).length }));
        setLatestPrediction(predLatest.data || null);

        if (f?.id) {
          const [soilRes, recRes] = await Promise.all([
            authApi.get(`/soil/${f.id}`).catch(() => ({ data: [] })),
            authApi.get(`/recommendations/${f.id}`).catch(() => ({ data: [] })),
          ]);
          const soil = soilRes.data || [];
          setSoilHistory(soil);
          setSoilLatest(soil[0] || null);
          setStats(s => ({ ...s, soilReports: soil.length }));
          setActiveRecs((recRes.data || []).slice(0, 4));
        } else {
          setSoilHistory([]);
          setSoilLatest(null);
          setActiveRecs([]);
        }

        const loc = (f?.location || farmer?.region || 'New Delhi').trim();
        const [curW, fcW] = await Promise.all([
          authApi.get(`/weather/current?location=${encodeURIComponent(loc)}`).catch(() => ({ data: null })),
          authApi.get(`/weather/forecast?location=${encodeURIComponent(loc)}`).catch(() => ({ data: null })),
        ]);
        setCurrentWeather(curW.data);
        setForecast(fcW.data);
      } catch (e) {
        setFarm(null);
        setActiveRecs([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [farmer?.region, lang]);

  const forecastTemps = (forecast?.days || []).map(d => (typeof d?.temp_max_c === 'number' ? d.temp_max_c : null)).filter(v => v !== null);
  const forecastRain = (forecast?.days || []).map(d => (typeof d?.rainfall_mm === 'number' ? d.rainfall_mm : 0));
  const soilPhTrend = [...soilHistory].slice(0, 8).reverse().map(r => Number(r?.ph_level)).filter(n => Number.isFinite(n));
  const soilOcTrend = [...soilHistory].slice(0, 8).reverse().map(r => Number(r?.organic_carbon)).filter(n => Number.isFinite(n));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl shadow p-6 border border-gray-100">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-green-700">{t('agriAIDashboard')}</div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mt-1">{t('hello')}, {farmer.full_name}</h1>
            <p className="text-gray-600 mt-2">
              {farm ? `${t('farmLabel')}: ${farm.name}` : t('addFarmToUnlock')}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Link to="/farm-crop" className="px-4 py-2 rounded-xl bg-green-600 text-white font-medium hover:bg-green-700 inline-flex items-center gap-2">
              <Tractor className="w-4 h-4" />
              {t('updateFarmData')}
            </Link>
            <Link to="/recommendations" className="px-4 py-2 rounded-xl bg-white border font-medium text-gray-800 hover:bg-gray-50 inline-flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-indigo-600" />
              {t('recommendations')}
            </Link>
          </div>
        </div>
      </div>

      {loading && (
        <div className="bg-white rounded-2xl shadow p-6 border border-gray-100 text-gray-600">
          {t('loadingDashboard')}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {quickLinks.map((link) => (
          <Link 
            key={link.path} 
            to={link.path}
            className="flex items-start p-6 bg-white rounded-lg shadow hover:shadow-lg transition-shadow border border-gray-100 hover:border-green-200"
          >
            <div className={`text-3xl p-3 rounded-full mr-4 ${link.color}`}>
              {link.icon}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-800 mb-1">{link.title}</h3>
            </div>
          </Link>
        ))}
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <StatCard icon={Tractor} title={t('farms')} value={stats.farms} sub={t('totalFarms')} tone="green" />
        <StatCard icon={TrendingUp} title={t('cropRecords')} value={stats.cropRecords} sub={t('historicalCropEntries')} tone="blue" />
        <StatCard icon={Sprout} title={t('soilReports')} value={stats.soilReports} sub={t('soilTestsSaved')} tone="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow p-6 border border-gray-100">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{t('cropYieldPrediction')}</h2>
              <p className="text-sm text-gray-500 mt-1">{t('latestSavedPrediction')}</p>
            </div>
            <div className="p-2 rounded-xl bg-purple-50 border border-purple-100">
              <Activity className="w-5 h-5 text-purple-700" />
            </div>
          </div>

          <div className="mt-4">
            {latestPrediction ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border rounded-xl p-4 bg-gray-50">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-600">{t('thCrop')}</div>
                  <div className="text-lg font-semibold text-gray-900 mt-1">{latestPrediction.crop_name}</div>
                </div>
                <div className="border rounded-xl p-4 bg-gray-50">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-600">{t('expectedYield')}</div>
                  <div className="text-lg font-semibold text-gray-900 mt-1">{latestPrediction.predicted_yield}</div>
                </div>
                <div className="border rounded-xl p-4 bg-gray-50 sm:col-span-2">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-600">{t('aiConfidence')}</div>
                  <div className="text-lg font-semibold text-gray-900 mt-1">{latestPrediction.confidence_score ?? '—'}</div>
                </div>
              </div>
            ) : (
              <p className="text-gray-600">{t('noPredictionYet')}</p>
            )}
          </div>

          <div className="mt-5">
            <Link to="/predict" className="inline-flex items-center gap-2 text-green-700 font-medium hover:underline">
              {t('goToYieldPrediction')} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow p-6 border border-gray-100">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{t('weatherCardTitle')}</h2>
              <p className="text-sm text-gray-500 mt-1">{t('currentAnd7Day')}</p>
            </div>
            <div className="p-2 rounded-xl bg-sky-50 border border-sky-100">
              <CloudSun className="w-5 h-5 text-sky-700" />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border rounded-xl p-3 bg-gray-50">
              <div className="text-xs text-gray-600">{t('temp')}</div>
              <div className="text-lg font-semibold">{currentWeather?.temperature_c ?? '—'}°C</div>
            </div>
            <div className="border rounded-xl p-3 bg-gray-50">
              <div className="text-xs text-gray-600">{t('humidity')}</div>
              <div className="text-lg font-semibold">{currentWeather?.humidity_pct ?? '—'}%</div>
            </div>
            <div className="border rounded-xl p-3 bg-gray-50">
              <div className="text-xs text-gray-600">{t('wind')}</div>
              <div className="text-lg font-semibold">{currentWeather?.wind_speed_mps ?? '—'} m/s</div>
            </div>
            <div className="border rounded-xl p-3 bg-gray-50">
              <div className="text-xs text-gray-600">{t('rain')}</div>
              <div className="text-lg font-semibold">{currentWeather?.rainfall_mm ?? 0} mm</div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <MiniBars values={forecastTemps} color="#f97316" label="Max temp (°C)" />
            <MiniBars values={forecastRain} color="#2563eb" label="Rainfall (mm)" />
          </div>

          <div className="mt-5">
            <Link to="/weather" className="inline-flex items-center gap-2 text-green-700 font-medium hover:underline">
              {t('viewWeatherDashboard')} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow p-6 border border-gray-100">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{t('soilIndicators')}</h2>
              <p className="text-sm text-gray-500 mt-1">{t('latestValuesTrends')}</p>
            </div>
            <div className="p-2 rounded-xl bg-green-50 border border-green-100">
              <Sprout className="w-5 h-5 text-green-700" />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="border rounded-xl p-3 bg-gray-50">
              <div className="text-xs text-gray-600">pH</div>
              <div className="text-lg font-semibold">{soilLatest?.ph_level ?? '—'}</div>
            </div>
            <div className="border rounded-xl p-3 bg-gray-50">
              <div className="text-xs text-gray-600">{t('organicCarbon')}</div>
              <div className="text-lg font-semibold">{soilLatest?.organic_carbon ?? '—'}</div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <MiniLine values={soilPhTrend} color="#2563eb" label="pH trend" />
            <MiniLine values={soilOcTrend} color="#16a34a" label="Organic carbon trend" />
          </div>

          <div className="mt-5">
            <Link to="/soil-health" className="inline-flex items-center gap-2 text-green-700 font-medium hover:underline">
              {t('manageSoilHealth')} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow p-6 border border-gray-100">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{t('recommendedActions')}</h2>
              <p className="text-sm text-gray-500 mt-1">{t('recommendationsSubtitle')}</p>
            </div>
            <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-100">
              <Lightbulb className="w-5 h-5 text-indigo-700" />
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {activeRecs.length === 0 ? (
              <p className="text-gray-600">{t('noRecommendationsYet')}</p>
            ) : (
              activeRecs.map((r) => (
                <div key={r.id} className="border rounded-xl p-4 bg-gray-50">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wide text-indigo-700">{r.type}</div>
                      <div className="text-sm text-gray-800 mt-1">{r.content}</div>
                    </div>
                    {r.type === 'irrigation' && <Droplets className="w-5 h-5 text-blue-600 mt-1" />}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-5">
            <Link to="/recommendations" className="inline-flex items-center gap-2 text-green-700 font-medium hover:underline">
              {t('viewAllRecommendations')} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
