import { useState, useEffect } from 'react';
import authApi from '../api/authApi';
import { useLanguage } from '../context/LanguageContext';

function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return isNaN(date.getTime()) ? d : date.toLocaleDateString();
}

export default function FarmCropData() {
  const [activeTab, setActiveTab] = useState('farms');
  const [farms, setFarms] = useState([]);
  const [cropHistory, setCropHistory] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingCropId, setEditingCropId] = useState(null);
  const { t, lang } = useLanguage();

  const TABS = { 
    farms: t('tabFarms'), 
    addCrop: t('tabAddCrop'), 
    history: t('tabCropHistory'), 
    analytics: t('tabYieldAnalytics') 
  };

  const [newFarm, setNewFarm] = useState({ name: '', location: '', area_acres: '', irrigation_type: '', soil_type: '' });
  const [newCrop, setNewCrop] = useState({ farm_id: '', name: '', variety: '', planting_date: '', expected_harvest: '', harvest_date: '', fertilizer_usage: '', previous_yield: '' });
  const [editCrop, setEditCrop] = useState({});
  const CROP_VARIETY_OPTIONS = {
    Paddy: ['IR64', 'Samba', 'BPT 5204', 'ADT-43', 'Ponni'],
    Wheat: ['HD-2967', 'PBW-343', 'Lok-1', 'Sharbati', 'WH-1105'],
    Maize: ['HQPM-1', 'DHM-117', 'Ganga-5', 'Bioseed-9544'],
    Cotton: ['Bt Cotton', 'Suraj', 'Bunny', 'RCH-2'],
    Sugarcane: ['Co-86032', 'Co-0238', 'CoJ-64', 'CoS-767'],
    Groundnut: ['TMV-7', 'JL-24', 'Kadiri-6', 'GG-20'],
    Soybean: ['JS-335', 'MAUS-71', 'NRC-37'],
    Tomato: ['Arka Rakshak', 'Pusa Ruby', 'Sakthi', 'PKM-1'],
  };
  const CROP_OPTIONS = Object.keys(CROP_VARIETY_OPTIONS);
  const FERTILIZER_OPTIONS = [
    'Urea',
    'DAP',
    'NPK 10:26:26',
    'NPK 19:19:19',
    'NPK 20:20:0',
    'Potash',
    'Compost',
    'Vermicompost',
    'Organic manure',
    'None',
  ];
  const selectedVarieties = CROP_VARIETY_OPTIONS[newCrop.name] || [];

  useEffect(() => { fetchFarms(); }, [lang]);
  useEffect(() => {
    if (activeTab === 'history') fetchCropHistory();
    if (activeTab === 'analytics') fetchAnalytics();
  }, [activeTab]);

  const fetchFarms = async () => {
    try {
      const res = await authApi.get('/farms');
      setFarms(res.data);
      if (res.data.length && !newCrop.farm_id) setNewCrop(prev => ({ ...prev, farm_id: res.data[0].id }));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchCropHistory = async () => {
    try {
      const res = await authApi.get('/crops/history');
      setCropHistory(res.data);
    } catch (e) { console.error(e); }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await authApi.get('/crops/analytics');
      setAnalytics(res.data);
    } catch (e) { console.error(e); }
  };

  const handleAddFarm = async (e) => {
    e.preventDefault();
    try {
      await authApi.post('/farms', newFarm);
      await fetchFarms();
      setNewFarm({ name: '', location: '', area_acres: '', irrigation_type: '', soil_type: '' });
    } catch (e) { console.error(e); }
  };

  const handleAddCrop = async (e) => {
    e.preventDefault();
    if (!newCrop.farm_id || !newCrop.name?.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: newCrop.name.trim(),
        variety: newCrop.variety || null,
        planting_date: newCrop.planting_date || null,
        expected_harvest: newCrop.expected_harvest || null,
        harvest_date: newCrop.harvest_date || null,
        fertilizer_usage: newCrop.fertilizer_usage || null,
        previous_yield: newCrop.previous_yield || null
      };
      const res = await authApi.post(`/crops/${newCrop.farm_id}`, payload);
      const createdCrop = res.data;
      setCropHistory(prev => [createdCrop, ...prev]);
      setNewCrop(prev => ({ ...prev, name: '', variety: '', planting_date: '', expected_harvest: '', harvest_date: '', fertilizer_usage: '', previous_yield: '' }));
      await fetchCropHistory();
      setActiveTab('history');
    } catch (e) { console.error(e); } finally { setSaving(false); }
  };

  const startEdit = (crop) => {
    setEditingCropId(crop.id);
    setEditCrop({
      name: crop.name,
      variety: crop.variety ?? '',
      planting_date: crop.planting_date ? crop.planting_date.slice(0, 10) : '',
      expected_harvest: crop.expected_harvest ? crop.expected_harvest.slice(0, 10) : '',
      harvest_date: crop.harvest_date ? crop.harvest_date.slice(0, 10) : '',
      fertilizer_usage: crop.fertilizer_usage ?? '',
      previous_yield: crop.previous_yield ?? ''
    });
  };

  const cancelEdit = () => { setEditingCropId(null); setEditCrop({}); };

  const handleUpdateCrop = async (cropId) => {
    setSaving(true);
    try {
      const payload = {
        name: editCrop.name,
        variety: editCrop.variety || null,
        planting_date: editCrop.planting_date || null,
        expected_harvest: editCrop.expected_harvest || null,
        harvest_date: editCrop.harvest_date || null,
        fertilizer_usage: editCrop.fertilizer_usage || null,
        previous_yield: editCrop.previous_yield || null
      };
      await authApi.put(`/crops/${cropId}`, payload);
      setEditingCropId(null);
      setEditCrop({});
      fetchCropHistory();
    } catch (e) { console.error(e); } finally { setSaving(false); }
  };

  const getFarmName = (farmId) => farms.find(f => f.id === farmId)?.name ?? farmId;

  if (loading) return <div className="flex items-center justify-center min-h-[200px]">Loading...</div>;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex gap-2 border-b border-gray-200 pb-2">
        {Object.entries(TABS).map(([key, label]) => (
           <button
             key={key}
             onClick={() => setActiveTab(key)}
             className={`px-4 py-2 rounded-t font-medium transition ${activeTab === key ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
           >
             {label}
           </button>
        ))}
      </div>

      {activeTab === 'farms' && (
        <>
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-bold mb-4">{t('addNewFarm')}</h2>
            <form onSubmit={handleAddFarm} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input required placeholder={t('farmNameObj')} className="border p-2 rounded" value={newFarm.name} onChange={e => setNewFarm({ ...newFarm, name: e.target.value })} />
              <input placeholder={t('locationObj')} className="border p-2 rounded" value={newFarm.location} onChange={e => setNewFarm({ ...newFarm, location: e.target.value })} />
              <input placeholder={t('areaAcres')} type="number" step="0.1" className="border p-2 rounded" value={newFarm.area_acres} onChange={e => setNewFarm({ ...newFarm, area_acres: e.target.value })} />
              <select className="border p-2 rounded" value={newFarm.irrigation_type} onChange={e => setNewFarm({ ...newFarm, irrigation_type: e.target.value })}>
                <option value="">{t('selectIrrigation')}</option>
                <option value="Drip">Drip</option>
                <option value="Sprinkler">Sprinkler</option>
                <option value="Rainfed">Rainfed</option>
              </select>
              <select className="border p-2 rounded" value={newFarm.soil_type} onChange={e => setNewFarm({ ...newFarm, soil_type: e.target.value })}>
                <option value="">{t('selectSoilType')}</option>
                <option value="Loam">Loam</option>
                <option value="Clay">Clay</option>
                <option value="Sandy">Sandy</option>
              </select>
              <button type="submit" className="bg-green-600 text-white rounded p-2 md:col-span-2 hover:bg-green-700">{t('addFarmBtn')}</button>
            </form>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-bold mb-4">{t('yourFarms')}</h2>
            {farms.length === 0 ? (
              <p className="text-gray-500 text-sm">{t('noFarmsAdded')}</p>
            ) : (
              <ul className="space-y-4">
                {farms.map(farm => (
                  <li key={farm.id} className="border p-4 rounded bg-gray-50 flex justify-between items-center">
                    <div>
                      <h3 className="font-semibold text-lg">{farm.name}</h3>
                      <p className="text-sm text-gray-600">{farm.location} • {farm.area_acres} Acres • {farm.soil_type}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {activeTab === 'addCrop' && (
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">{t('addCropDataTitle')}</h2>
          {farms.length === 0 ? (
            <p className="text-gray-500">{t('addFarmFirstTab')}</p>
          ) : (
            <form onSubmit={handleAddCrop} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('farmReq')}</label>
                <select required className="w-full border p-2 rounded" value={newCrop.farm_id} onChange={e => setNewCrop({ ...newCrop, farm_id: e.target.value })}>
                  <option value="">{t('selectFarmReq')}</option>
                  {farms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('cropTypeReq')}</label>
                <select
                  required
                  className="w-full border p-2 rounded"
                  value={newCrop.name}
                  onChange={e => setNewCrop({ ...newCrop, name: e.target.value, variety: '' })}
                >
                  <option value="">{t('cropTypePlaceholder')}</option>
                  {CROP_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('varietyOpt')}</label>
                <select
                  className="w-full border p-2 rounded"
                  value={newCrop.variety}
                  onChange={e => setNewCrop({ ...newCrop, variety: e.target.value })}
                  disabled={!newCrop.name}
                >
                  <option value="">{newCrop.name ? t('varietyPlaceholder') : t('cropTypePlaceholder')}</option>
                  {selectedVarieties.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('plantingDate')}</label>
                <input type="date" className="w-full border p-2 rounded" value={newCrop.planting_date} onChange={e => setNewCrop({ ...newCrop, planting_date: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('expHarvestDate')}</label>
                <input type="date" className="w-full border p-2 rounded" value={newCrop.expected_harvest} onChange={e => setNewCrop({ ...newCrop, expected_harvest: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('actualHarvestDate')}</label>
                <input type="date" className="w-full border p-2 rounded" value={newCrop.harvest_date} onChange={e => setNewCrop({ ...newCrop, harvest_date: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('fertUsage')}</label>
                <select
                  className="w-full border p-2 rounded"
                  value={newCrop.fertilizer_usage}
                  onChange={e => setNewCrop({ ...newCrop, fertilizer_usage: e.target.value })}
                >
                  <option value="">{t('fertPlaceholder')}</option>
                  {FERTILIZER_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('prevYield')}</label>
                <input placeholder={t('yieldPlaceholderCrops')} className="w-full border p-2 rounded" value={newCrop.previous_yield} onChange={e => setNewCrop({ ...newCrop, previous_yield: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <button type="submit" disabled={saving} className="bg-green-600 text-white rounded p-2 px-6 hover:bg-green-700 disabled:opacity-50">{t('addCropRecord')}</button>
              </div>
            </form>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <h2 className="text-xl font-bold p-4 border-b">{t('cropHistoryTitle')}</h2>
          {cropHistory.length === 0 ? (
            <p className="text-gray-500 p-6">{t('noCropRecordsHistory')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 font-medium text-gray-700">{t('thFarm')}</th>
                    <th className="px-4 py-3 font-medium text-gray-700">{t('thCrop')}</th>
                    <th className="px-4 py-3 font-medium text-gray-700">{t('thPlanting')}</th>
                    <th className="px-4 py-3 font-medium text-gray-700">{t('thHarvest')}</th>
                    <th className="px-4 py-3 font-medium text-gray-700">{t('thFertilizer')}</th>
                    <th className="px-4 py-3 font-medium text-gray-700">{t('thYield')}</th>
                    <th className="px-4 py-3 font-medium text-gray-700">{t('thActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {cropHistory.map(crop => (
                    <tr key={crop.id} className="border-b border-gray-100 hover:bg-gray-50/50">
                      <td className="px-4 py-3 text-gray-800">{getFarmName(crop.farm_id)}</td>
                      <td className="px-4 py-3 text-gray-800">{crop.name}{crop.variety ? ` (${crop.variety})` : ''}</td>
                      <td className="px-4 py-3 text-gray-600">{formatDate(crop.planting_date)}</td>
                      <td className="px-4 py-3 text-gray-600">{formatDate(crop.harvest_date) !== '—' ? formatDate(crop.harvest_date) : formatDate(crop.expected_harvest)}</td>
                      <td className="px-4 py-3 text-gray-600">{crop.fertilizer_usage || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{crop.previous_yield || '—'}</td>
                      <td className="px-4 py-3">
                        {editingCropId === crop.id ? (
                          <span className="flex gap-2">
                            <button onClick={() => handleUpdateCrop(crop.id)} disabled={saving} className="text-green-600 font-medium">{t('btnSave')}</button>
                            <button onClick={cancelEdit} className="text-gray-600">{t('btnCancel')}</button>
                          </span>
                        ) : (
                          <button onClick={() => startEdit(crop)} className="text-blue-600 font-medium hover:underline">{t('btnEdit')}</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {editingCropId && (
            <div className="p-4 bg-green-50 border-t border-green-100">
              <h3 className="font-semibold mb-3">{t('editTitle')}</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input className="border p-2 rounded" placeholder="Crop type" value={editCrop.name} onChange={e => setEditCrop({ ...editCrop, name: e.target.value })} />
                <input type="date" className="border p-2 rounded" value={editCrop.planting_date} onChange={e => setEditCrop({ ...editCrop, planting_date: e.target.value })} />
                <input type="date" className="border p-2 rounded" value={editCrop.harvest_date} onChange={e => setEditCrop({ ...editCrop, harvest_date: e.target.value })} />
                <input className="border p-2 rounded" placeholder="Fertilizer" value={editCrop.fertilizer_usage} onChange={e => setEditCrop({ ...editCrop, fertilizer_usage: e.target.value })} />
                <input className="border p-2 rounded" placeholder="Previous yield" value={editCrop.previous_yield} onChange={e => setEditCrop({ ...editCrop, previous_yield: e.target.value })} />
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">{t('yieldAnalyticsTitle')}</h2>
          {!analytics ? (
            <p className="text-gray-500">{t('loadingAnalytics')}</p>
          ) : analytics.total_records === 0 ? (
            <p className="text-gray-500">{t('noCropAnalytics')}</p>
          ) : (
            <div className="space-y-6">
              <p className="text-gray-600">{t('totalCropRecords')} <strong>{analytics.total_records}</strong></p>
              <div className="grid gap-4 md:grid-cols-2">
                {analytics.by_crop.map((item, i) => (
                  <div key={i} className="border rounded-lg p-4 bg-gray-50">
                    <h3 className="font-semibold text-lg text-gray-800">{item.crop_name}</h3>
                    <p className="text-sm text-gray-600 mt-1">{t('recordsLabel')} {item.record_count}</p>
                    {item.past_yields?.length > 0 && (
                      <p className="text-sm mt-2"><span className="font-medium">{t('pastYieldsLabel')}</span> {item.past_yields.join(', ')}</p>
                    )}
                    {item.fertilizer_usage_samples?.length > 0 && (
                      <p className="text-sm mt-1"><span className="font-medium">{t('fertSampleLabel')}</span> {item.fertilizer_usage_samples.join(', ')}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
