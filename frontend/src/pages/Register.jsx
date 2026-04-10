import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '../api/authApi';
import { useLanguage } from '../context/LanguageContext';

export default function Register() {
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    password: '',
    preferred_language: 'en',
    region: ''
  });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { t } = useLanguage();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (!formData.email && !formData.phone_number) {
        throw new Error(t('emailOrPhoneRequiredError'));
      }
      
      const payload = { ...formData };
      if (!payload.email) delete payload.email;
      if (!payload.phone_number) delete payload.phone_number;

      await authApi.register(payload);
      
      // Navigate to login
      navigate('/login');
    } catch (err) {
      if (err.message === 'Network Error') {
         setError('Network Error: Please ensure your backend server (Uvicorn) is running.');
      } else {
         setError(err.response?.data?.detail || err.message || t('registrationFailedError'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto bg-white rounded-lg shadow-md p-8 my-8">
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-green-700">{t('createAccount')}</h2>
        <p className="text-gray-500 mt-2">{t('joinPlatform')}</p>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 p-3 rounded mb-4 text-sm text-center">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('fullName')} *</label>
          <input
            type="text"
            name="full_name"
            required
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
            value={formData.full_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {t('emailOrPhoneBelow')}
          </label>
          <input
            type="email"
            name="email"
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
            value={formData.email}
            onChange={handleChange}
          />
        </div>

        <div>
           <label className="block text-sm font-medium text-gray-700 mb-1">
             {t('phoneOrEmailAbove')}
           </label>
           <input
             type="text"
             name="phone_number"
             className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
             value={formData.phone_number}
             onChange={handleChange}
           />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('password')} *</label>
          <input
            type="password"
            name="password"
            required
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
            value={formData.password}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('region')}</label>
          <input
            type="text"
            name="region"
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
            value={formData.region}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('language')}</label>
          <select
            name="preferred_language"
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
            value={formData.preferred_language}
            onChange={handleChange}
          >
            <option value="en">English</option>
            <option value="ta">Tamil</option>
            <option value="hi">Hindi</option>
            <option value="te">Telugu</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-green-600 text-white font-semibold py-2 px-4 rounded hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition mt-4 disabled:opacity-50"
        >
          {loading ? '...' : t('register')}
        </button>
      </form>

      <div className="mt-6 text-center text-sm">
        <p className="text-gray-600">
          {t('haveAccount')}{' '}
          <Link to="/login" className="text-green-600 font-medium hover:text-green-500">
            {t('loginHere')}
          </Link>
        </p>
      </div>
    </div>
  );
}
