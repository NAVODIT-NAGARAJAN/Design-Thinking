import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Register from './pages/Register';
import FarmerProfile from './pages/FarmerProfile';
import FarmCropData from './pages/FarmCropData';
import SoilHealth from './pages/SoilHealth';
import Weather from './pages/Weather';
import PredictionResult from './pages/PredictionResult';
import Recommendations from './pages/Recommendations';
import Notifications from './pages/Notifications';
import Analytics from './pages/Analytics';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { NotificationProvider } from './context/NotificationContext';

// Protect routes that require login
function ProtectedRoute({ children }) {
  const { farmer, loading } = useAuth();
  
  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  if (!farmer) return <Navigate to="/login" replace />;
  
  return children;
}

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <NotificationProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                
                <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><FarmerProfile /></ProtectedRoute>} />
                <Route path="/farm-crop" element={<ProtectedRoute><FarmCropData /></ProtectedRoute>} />
                <Route path="/soil-health" element={<ProtectedRoute><SoilHealth /></ProtectedRoute>} />
                <Route path="/weather" element={<ProtectedRoute><Weather /></ProtectedRoute>} />
                <Route path="/predict" element={<ProtectedRoute><PredictionResult /></ProtectedRoute>} />
                <Route path="/recommendations" element={<ProtectedRoute><Recommendations /></ProtectedRoute>} />
                <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
                <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
              </Route>
            </Routes>
          </BrowserRouter>
        </NotificationProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
