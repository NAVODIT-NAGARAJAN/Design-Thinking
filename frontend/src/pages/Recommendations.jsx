import { useState, useEffect } from 'react';
import authApi from '../api/authApi';
import { useLanguage } from '../context/LanguageContext';

export default function Recommendations() {
  const [farms, setFarms] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const { t, lang } = useLanguage();

  useEffect(() => {
    const fetchFarms = async () => {
      try {
        const res = await authApi.get('/farms');
        setFarms(res.data);
      } catch (e) {
        console.error('Failed to fetch farms');
      }
    };
    fetchFarms();
  }, [lang]);

  useEffect(() => {
    if (!selectedFarmId) return;
    loadRecommendations();
  }, [selectedFarmId, lang]);

  const loadRecommendations = async () => {
    if (!selectedFarmId) return;
    setLoading(true);
    try {
      const res = await authApi.get(`/recommendations/${selectedFarmId}`);
      setRecommendations(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-2xl font-bold mb-4 text-gray-800">{t('smartCropRecommendations')}</h2>
        
        {farms.length === 0 ? (
          <p className="text-yellow-600">{t('addFarmForRecs')}</p>
        ) : (
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('selectYourFarm')}</label>
              <select
                value={selectedFarmId}
                onChange={(e) => setSelectedFarmId(e.target.value)}
                className="w-full border p-2 rounded focus:ring-green-500 focus:border-green-500"
              >
                <option value="">{t('chooseFarm')}</option>
                {farms.map(f => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <button
              onClick={loadRecommendations}
              disabled={!selectedFarmId}
              className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 disabled:opacity-50"
            >
              {t('getInsights')}
            </button>
          </div>
        )}
      </div>

      {loading && <p className="text-center text-gray-500">{t('analyzingFarmData')}</p>}

      {recommendations.length > 0 && !loading && (
        <div className="space-y-4">
          <h3 className="text-xl font-semibold text-gray-800 px-1">{t('yourActionPlan')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.map((rec) => (
              <div key={rec.id} className="bg-white border-l-4 border-indigo-500 p-5 rounded shadow hover:shadow-md transition">
                <span className="inline-block px-2 py-1 bg-indigo-100 text-indigo-800 text-xs font-bold rounded capitalize mb-3">
                  {rec.type}
                </span>
                <p className="text-gray-700">{rec.content}</p>
                <p className="text-xs text-gray-400 mt-4 border-t pt-2">{t('generatedOn')} {new Date(rec.created_at).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {recommendations.length === 0 && selectedFarmId && !loading && (
        <div className="bg-gray-50 p-8 rounded text-center border border-dashed">
          <p className="text-gray-500">{t('clickGetInsights')}</p>
        </div>
      )}
    </div>
  );
}
