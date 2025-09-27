// src/components/TenantDashboard.js
import React, { useState, useEffect } from 'react';
import { useNavigate, Routes, Route, NavLink } from 'react-router-dom';
import axios from 'axios';
import { FaBuilding, FaMoneyCheckAlt, FaCalendarAlt, FaEnvelope, FaSignOutAlt } from 'react-icons/fa';
import PropertyView from './tenantDashboard/PropertyView';
import PaymentHistory from './tenantDashboard/PaymentHistory';
import RentDue from './tenantDashboard/RentDue';
import Messages from './tenantDashboard/Messages';

const TenantDashboard = () => {
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          navigate('/login');
          return;
        }
        const res = await axios.get('http://localhost:8000/api/auth/me/', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data.role !== 'tenant') {
          navigate('/landlord-dashboard');
          return;
        }
        setUser(res.data);
      } catch (err) {
        setError('Failed to fetch user data');
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        navigate('/login');
      }
    };
    fetchUser();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    navigate('/login');
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400"></div>
          <p className="mt-2 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <div className="w-64 border-r border-gray-600 h-screen p-6 flex flex-col justify-between fixed left-0 top-0 bottom-0 overflow-y-auto" style={{ backgroundColor: 'rgba(61, 65, 63, 1)' }}>
        <div>
          <h2 className="text-xl font-bold mb-8 text-center text-white">Tenant Dashboard</h2>
          <nav className="flex flex-col space-y-2">
            <NavLink
              to="/tenant-dashboard/property"
              className={({ isActive }) =>
                `flex items-center p-3 rounded border transition-colors ${
                  isActive 
                    ? 'bg-teal-600 border-teal-400 text-white' 
                    : 'border-gray-500 hover:bg-gray-600 text-gray-200'
                }`
              }
            >
              <FaBuilding className="mr-3" />
              My Property
            </NavLink>
            <NavLink
              to="/tenant-dashboard/payments"
              className={({ isActive }) =>
                `flex items-center p-3 rounded border transition-colors ${
                  isActive 
                    ? 'bg-teal-600 border-teal-400 text-white' 
                    : 'border-gray-500 hover:bg-gray-600 text-gray-200'
                }`
              }
            >
              <FaMoneyCheckAlt className="mr-3" />
              Payment History
            </NavLink>
            <NavLink
              to="/tenant-dashboard/rent-due"
              className={({ isActive }) =>
                `flex items-center p-3 rounded border transition-colors ${
                  isActive 
                    ? 'bg-teal-600 border-teal-400 text-white' 
                    : 'border-gray-500 hover:bg-gray-600 text-gray-200'
                }`
              }
            >
              <FaCalendarAlt className="mr-3" />
              Rent Due
            </NavLink>
            <NavLink
              to="/tenant-dashboard/messages"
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
          <Route path="property" element={<PropertyView />} />
          <Route path="payments" element={<PaymentHistory />} />
          <Route path="rent-due" element={<RentDue />} />
          <Route path="messages" element={<Messages />} />
          <Route path="/" element={<PropertyView />} />
        </Routes>
      </div>
    </div>
  );
};

export default TenantDashboard;