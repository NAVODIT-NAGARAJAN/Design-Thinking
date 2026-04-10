import { useState, useEffect } from 'react';
import authApi from '../api/authApi';
import { useLanguage } from '../context/LanguageContext';

function asNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function MiniLine({ points, color = '#16a34a', height = 80 }) {
  if (!points?.length) return null;
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = maxY - minY || 1;
  const w = 320;
  const h = height;
  const pad = 8;
  const x0 = Math.min(...xs);
  const xSpan = Math.max(...xs) - x0 || 1;
  const d = points
    .map((p, i) => {
      const x = pad + ((p.x - x0) / xSpan) * (w - pad * 2);
      const y = pad + (1 - (p.y - minY) / span) * (h - pad * 2);
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
      <path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function SoilHealth() {
  const { t, lang } = useLanguage();
  const [activeTab, setActiveTab] = useState('entry');
  const [farms, setFarms] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editRow, setEditRow] = useState({});
  const [soilData, setSoilData] = useState({
    ph_level: '',
    nitrogen: '',
    phosphorus: '',
    potassium: '',
    organic_carbon: '',
    moisture: ''
  });
  const [message, setMessage] = useState(null);

  useEffect(() => {
    const fetchFarms = async () => {
      try {
        const res = await authApi.get('/farms');
        setFarms(res.data);
        if (res.data.length > 0) setSelectedFarmId(res.data[0].id);
      } catch (e) {
        console.error('Failed to fetch farms', e);
      }
    };
    fetchFarms();
  }, [lang]);

  useEffect(() => {
    if (activeTab === 'history' || activeTab === 'charts') {
      fetchHistory();
    }
  }, [activeTab, selectedFarmId, lang]);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const url = selectedFarmId ? `/soil/${selectedFarmId}` : '/soil/history';
      const res = await authApi.get(url);
      setHistory(res.data);
    } catch (e) {
      console.error('Failed to fetch soil history', e);
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFarmId) return;
    try {
      setSaving(true);
      await authApi.post(`/soil/${selectedFarmId}`, soilData);
      setMessage({ type: 'success', text: t('soilSaved') });
      setSoilData({ ph_level: '', nitrogen: '', phosphorus: '', potassium: '', organic_carbon: '', moisture: '' });
      fetchHistory();
    } catch (e) {
      setMessage({ type: 'error', text: t('soilSaveFailed') });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (row) => {
    setEditingId(row.id);
    setEditRow({
      ph_level: row.ph_level ?? '',
      nitrogen: row.nitrogen ?? '',
      phosphorus: row.phosphorus ?? '',
      potassium: row.potassium ?? '',
      organic_carbon: row.organic_carbon ?? '',
      moisture: row.moisture ?? '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditRow({});
  };

  const saveEdit = async () => {
    if (!editingId) return;
    try {
      setSaving(true);
      await authApi.put(`/soil/${editingId}`, editRow);
      cancelEdit();
      fetchHistory();
      setMessage({ type: 'success', text: t('soilUpdated') });
    } catch (e) {
      setMessage({ type: 'error', text: t('soilUpdateFailed') });
    } finally {
      setSaving(false);
    }
  };

  const recent = [...history].slice(0, 10).reverse();
  const phPoints = recent
    .map((r, idx) => ({ x: idx, y: asNumber(r.ph_level) }))
    .filter(p => p.y !== null);
  const ocPoints = recent
    .map((r, idx) => ({ x: idx, y: asNumber(r.organic_carbon) }))
    .filter(p => p.y !== null);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-2xl font-bold text-gray-800">{t('soilHealthManagement')}</h2>
        <div className="mt-4 flex gap-2 border-b border-gray-200 pb-2">
          {[['entry', t('entryForm')], ['history', t('history')], ['charts', t('charts')]].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`px-4 py-2 rounded-t font-medium transition ${activeTab === key ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      
      {message && (
        <div className={`p-4 rounded ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {message.text}
        </div>
      )}

      {farms.length === 0 ? (
        <div className="text-yellow-600 bg-yellow-50 p-4 rounded">
          {t('addFarmFirst')}
        </div>
      ) : (
        <div className="bg-white p-6 rounded-lg shadow space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('selectFarm')}</label>
            <select
              value={selectedFarmId}
              onChange={e => setSelectedFarmId(e.target.value)}
              className="w-full px-3 py-2 border rounded focus:ring-green-500 focus:border-green-500"
            >
              {farms.map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>

          {activeTab === 'entry' && (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('soilPh')}</label>
                  <input type="number" step="0.1" value={soilData.ph_level} onChange={e => setSoilData({ ...soilData, ph_level: e.target.value })} className="w-full border p-2 rounded" placeholder={t('phPlaceholder')} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('organicCarbon')}</label>
                  <input type="number" step="0.01" value={soilData.organic_carbon} onChange={e => setSoilData({ ...soilData, organic_carbon: e.target.value })} className="w-full border p-2 rounded" placeholder={t('organicCarbonPlaceholder')} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('nitrogen')}</label>
                  <input type="text" value={soilData.nitrogen} onChange={e => setSoilData({ ...soilData, nitrogen: e.target.value })} className="w-full border p-2 rounded" placeholder="e.g., 280 (kg/ha) or Low/Med/High" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('phosphorus')}</label>
                  <input type="text" value={soilData.phosphorus} onChange={e => setSoilData({ ...soilData, phosphorus: e.target.value })} className="w-full border p-2 rounded" placeholder="e.g., 18 (kg/ha) or Low/Med/High" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('potassium')}</label>
                  <input type="text" value={soilData.potassium} onChange={e => setSoilData({ ...soilData, potassium: e.target.value })} className="w-full border p-2 rounded" placeholder="e.g., 220 (kg/ha) or Low/Med/High" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('moistureOptional')}</label>
                  <input type="number" value={soilData.moisture} onChange={e => setSoilData({ ...soilData, moisture: e.target.value })} className="w-full border p-2 rounded" placeholder="e.g., 40" />
                </div>
              </div>

              <button disabled={saving} type="submit" className="w-full bg-green-600 text-white p-2 rounded hover:bg-green-700 font-semibold transition disabled:opacity-50">
                {t('saveSoilTestReport')}
              </button>
            </form>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              {loadingHistory ? (
                <p className="text-gray-500">{t('loadingHistory')}</p>
              ) : history.length === 0 ? (
                <p className="text-gray-500">{t('noSoilRecords')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="px-4 py-3 text-sm font-medium text-gray-700">{t('date')}</th>
                        <th className="px-4 py-3 text-sm font-medium text-gray-700">pH</th>
                        <th className="px-4 py-3 text-sm font-medium text-gray-700">N</th>
                        <th className="px-4 py-3 text-sm font-medium text-gray-700">P</th>
                        <th className="px-4 py-3 text-sm font-medium text-gray-700">K</th>
                        <th className="px-4 py-3 text-sm font-medium text-gray-700">{t('organicCarbonShort')}</th>
                        <th className="px-4 py-3 text-sm font-medium text-gray-700">{t('actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((r) => (
                        <tr key={r.id} className="border-b border-gray-100">
                          <td className="px-4 py-3 text-gray-700">{new Date(r.created_at).toLocaleString()}</td>
                          <td className="px-4 py-3 text-gray-700">{r.ph_level ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-700">{r.nitrogen ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-700">{r.phosphorus ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-700">{r.potassium ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-700">{r.organic_carbon ?? '—'}</td>
                          <td className="px-4 py-3">
                            {editingId === r.id ? (
                              <div className="flex gap-2">
                                <button disabled={saving} onClick={saveEdit} className="text-green-600 font-medium disabled:opacity-50">{t('save')}</button>
                                <button onClick={cancelEdit} className="text-gray-600">{t('cancel')}</button>
                              </div>
                            ) : (
                              <button onClick={() => startEdit(r)} className="text-blue-600 hover:underline font-medium">{t('edit')}</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {editingId && (
                <div className="p-4 bg-green-50 border border-green-100 rounded">
                  <h3 className="font-semibold mb-3">{t('editSoilRecord')}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input className="border p-2 rounded" placeholder="pH" value={editRow.ph_level} onChange={e => setEditRow({ ...editRow, ph_level: e.target.value })} />
                    <input className="border p-2 rounded" placeholder="Nitrogen" value={editRow.nitrogen} onChange={e => setEditRow({ ...editRow, nitrogen: e.target.value })} />
                    <input className="border p-2 rounded" placeholder="Phosphorus" value={editRow.phosphorus} onChange={e => setEditRow({ ...editRow, phosphorus: e.target.value })} />
                    <input className="border p-2 rounded" placeholder="Potassium" value={editRow.potassium} onChange={e => setEditRow({ ...editRow, potassium: e.target.value })} />
                    <input className="border p-2 rounded" placeholder={t('organicCarbon')} value={editRow.organic_carbon} onChange={e => setEditRow({ ...editRow, organic_carbon: e.target.value })} />
                    <input className="border p-2 rounded" placeholder="Moisture" value={editRow.moisture} onChange={e => setEditRow({ ...editRow, moisture: e.target.value })} />
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'charts' && (
            <div className="space-y-6">
              {loadingHistory ? (
                <p className="text-gray-500">{t('loadingCharts')}</p>
              ) : history.length === 0 ? (
                <p className="text-gray-500">{t('noSoilRecordsForCharts')}</p>
              ) : (
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="border rounded-lg p-4 bg-gray-50">
                    <h3 className="font-semibold text-gray-800">{t('soilPhRecent')}</h3>
                    {phPoints.length ? <MiniLine points={phPoints} color="#2563eb" /> : <p className="text-sm text-gray-500 mt-2">{t('enterNumericPh')}</p>}
                  </div>
                  <div className="border rounded-lg p-4 bg-gray-50">
                    <h3 className="font-semibold text-gray-800">{t('organicCarbonRecent')}</h3>
                    {ocPoints.length ? <MiniLine points={ocPoints} color="#16a34a" /> : <p className="text-sm text-gray-500 mt-2">{t('enterNumericOrganicCarbon')}</p>}
                  </div>
                </div>
              )}
              <p className="text-xs text-gray-500">
                {t('soilChartsTip')}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
