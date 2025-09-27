import React, { useState, useEffect } from 'react';
import { useNavigate, Routes, Route, NavLink } from 'react-router-dom';
import axios from 'axios';
import { FaBuilding, FaUsers, FaMoneyCheckAlt, FaUserPlus, FaChartBar, FaSignOutAlt, FaEnvelope } from 'react-icons/fa';
import PropertyManagement from '../PropertyManagement';
import TenantManagement from '../TenantManagement';
import PaymentTracking from '../PaymentTracking';
import AddTenant from '../AddTenant';
import Analytics from '../Analytics';
import LandlordMessages from './LandlordMessages';

const LandlordDashboard = () => {
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = localStorage.getItem('token');
        const storedRole = localStorage.getItem('role');
        if (!token) {
          setError('No authentication token found');
          navigate('/login');
          return;
        }

        const source = axios.CancelToken.source();
        const timeout = setTimeout(() => {
          source.cancel('Request timed out');
          setError('Request to fetch user data timed out');
          setIsLoading(false);
          navigate('/login');
        }, 5000);

        const res = await axios.get('http://localhost:8000/api/auth/me/', {
          headers: { Authorization: `Bearer ${token}` },
          cancelToken: source.token,
        });

        clearTimeout(timeout);
        if (res.data.role !== 'landlord') {
          navigate('/tenant-dashboard');
          return;
        }

        setUser(res.data);
        if (storedRole !== res.data.role) {
          localStorage.setItem('role', res.data.role);
        }
      } catch (err) {
        setError(err.response?.data?.error || err.message || 'Failed to fetch user data');
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        navigate('/login');
      } finally {
        setIsLoading(false);
      }
    };
    fetchUser();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    navigate('/login');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400"></div>
          <p className="mt-2 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-red-700 bg-red-100 p-3 rounded-md border border-red-200">{error || 'Unable to load user data'}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <div className="w-64 border-r border-gray-600 h-screen p-6 flex flex-col justify-between fixed left-0 top-0 bottom-0 overflow-y-auto" style={{ backgroundColor: 'rgba(61, 65, 63, 1)' }}>
        <div>
          <h2 className="text-xl font-bold mb-8 text-center text-white">Landlord Dashboard</h2>
          <nav className="flex flex-col space-y-2">
            <NavLink
              to="/landlord-dashboard/properties"
              className={({ isActive }) =>
                `flex items-center p-3 rounded border transition-colors ${
                  isActive 
                    ? 'bg-teal-600 border-teal-400 text-white' 
                    : 'border-gray-500 hover:bg-gray-600 text-gray-200'
                }`
              }
            >
              <FaBuilding className="mr-3" />
              Property Management
            </NavLink>
            <NavLink
              to="/landlord-dashboard/tenants"
              className={({ isActive }) =>
                `flex items-center p-3 rounded border transition-colors ${
                  isActive 
                    ? 'bg-teal-600 border-teal-400 text-white' 
                    : 'border-gray-500 hover:bg-gray-600 text-gray-200'
                }`
              }
            >
              <FaUsers className="mr-3" />
              Tenant Management
            </NavLink>
            <NavLink
              to="/landlord-dashboard/payments"
              className={({ isActive }) =>
                `flex items-center p-3 rounded border transition-colors ${
                  isActive 
                    ? 'bg-teal-600 border-teal-400 text-white' 
                    : 'border-gray-500 hover:bg-gray-600 text-gray-200'
                }`
              }
            >
              <FaMoneyCheckAlt className="mr-3" />
              Payment Tracking
            </NavLink>
            <NavLink
              to="/landlord-dashboard/add-tenant"
              className={({ isActive }) =>
                `flex items-center p-3 rounded border transition-colors ${
                  isActive 
                    ? 'bg-teal-600 border-teal-400 text-white' 
                    : 'border-gray-500 hover:bg-gray-600 text-gray-200'
                }`
              }
            >
              <FaUserPlus className="mr-3" />
              Add Tenant
            </NavLink>
            <NavLink
              to="/landlord-dashboard/analytics"
              className={({ isActive }) =>
                `flex items-center p-3 rounded border transition-colors ${
                  isActive 
                    ? 'bg-teal-600 border-teal-400 text-white' 
                    : 'border-gray-500 hover:bg-gray-600 text-gray-200'
                }`
              }
            >
              <FaChartBar className="mr-3" />
              Analytics
            </NavLink>
            <NavLink
              to="/landlord-dashboard/messages"
              className={({ isActive }) =>
                `flex items-center p-3 rounded border transition-colors ${
                  isActive 
                    ? 'bg-teal-600 border-teal-400 text-white' 
                    : 'border-gray-500 hover:bg-gray-600 text-gray-200'
                }`
              }
            >
              <FaEnvelope className="mr-3" />
              Messages
            </NavLink>
          </nav>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center p-3 rounded border border-red-500 bg-red-700 hover:bg-red-600 text-white transition-colors"
        >
          <FaSignOutAlt className="mr-3" />
          Logout
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-6 ml-64">
        <h2 className="text-xl font-bold mb-4 text-gray-800">Welcome, {user.name}</h2>
        {error && (
          <div className="text-red-700 bg-red-100 p-3 rounded border border-red-200 mb-4">{error}</div>
        )}
        <Routes>
          <Route path="properties" element={<PropertyManagement />} />
          <Route path="tenants" element={<TenantManagement />} />
          <Route path="payments" element={<PaymentTracking />} />
          <Route path="add-tenant" element={<AddTenant />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="messages" element={<LandlordMessages />} />
          <Route path="/" element={<PropertyManagement />} />
        </Routes>
      </div>
    </div>
  );
};

export default LandlordDashboard;