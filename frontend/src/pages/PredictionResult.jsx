import { useState } from 'react';
import authApi from '../api/authApi';
import { useLanguage } from '../context/LanguageContext';

export default function PredictionResult() {
  const [cropName, setCropName] = useState('');
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { t } = useLanguage();

  const handlePredict = async (e) => {
    e.preventDefault();
    if (!cropName.trim()) return;
    
    setLoading(true);
    setError(null);
    setPrediction(null);
    
    try {
      const res = await authApi.post('/predict', { crop_name: cropName, predicted_yield: '0', confidence_score: '0' });
      setPrediction(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || t('predictionFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white p-8 rounded-lg shadow text-center">
        <h2 className="text-3xl font-bold text-gray-800 mb-2">{t('yieldPredictionAI')}</h2>
        <p className="text-gray-500 mb-8">{t('yieldEstimateInfo')}</p>
        
        <form onSubmit={handlePredict} className="max-w-md mx-auto flex flex-col gap-4">
          <input
            type="text"
            placeholder={t('cropPlaceholder')}
            className="border-2 border-green-200 p-3 rounded-lg focus:border-green-500 focus:outline-none w-full text-lg"
            value={cropName}
            onChange={(e) => setCropName(e.target.value)}
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-green-600 text-white font-bold text-lg py-3 rounded-lg hover:bg-green-700 transition disabled:opacity-50 shadow-md hover:shadow-lg"
          >
            {loading ? t('analyzingFarmData') : t('predictYieldBtn')}
          </button>
        </form>
        
        {error && <p className="mt-6 text-red-600 bg-red-50 p-3 rounded">{error}</p>}
      </div>

      {prediction && (
        <div className="bg-gradient-to-br from-green-50 to-green-100 p-8 rounded-lg shadow border border-green-200 overflow-hidden relative">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 bg-green-200 w-24 h-24 rounded-full opacity-50"></div>
          
          <h3 className="text-xl font-bold text-green-800 mb-6 border-b border-green-200 pb-2">{t('predictionResultsFor')} {prediction.crop_name}</h3>
          
          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-lg shadow-sm border border-green-50 text-center">
              <p className="text-gray-500 text-sm font-semibold uppercase tracking-wider mb-1">{t('expectedYield')}</p>
              <p className="text-4xl font-extrabold text-green-600">{prediction.predicted_yield}</p>
            </div>
            
            <div className="bg-white p-6 rounded-lg shadow-sm border border-green-50 text-center">
              <p className="text-gray-500 text-sm font-semibold uppercase tracking-wider mb-1">{t('aiConfidence')}</p>
              <p className="text-4xl font-extrabold text-blue-600">{prediction.confidence_score}</p>
            </div>
          </div>
          
          <div className="mt-8 bg-white p-4 rounded text-sm text-gray-600 italic border-l-4 border-yellow-400">
            {t('aiNote')}
          </div>
        </div>
      )}
    </div>
  );
}
