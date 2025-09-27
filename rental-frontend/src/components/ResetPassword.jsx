import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import { FaLock, FaKey, FaBuilding, FaEye, FaEyeSlash } from 'react-icons/fa';

const ResetPassword = () => {
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const { uidb64, token } = useParams();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await axios.post('http://localhost:8000/api/auth/reset-password/', { password, token, uidb64 });
      setMessage(res.data.message);
      setTimeout(() => navigate('/login'), 3000);
    } catch (err) {
      const errorMsg = err.response?.data?.error || Object.values(err.response?.data || {})[0] || 'Failed to reset password';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-gray-50 text-gray-800">
      <div className="hidden lg:flex lg:w-1/2 relative">
        <div 
          className="w-full h-full bg-cover bg-center"
          style={{ backgroundImage: `url(https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?ixlib=rb-4.0.3&auto=format&fit=crop&w=870&q=80)` }}
        >
          <div className="absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-gray-50 to-transparent"></div>
        </div>
      </div>

      <div className="w-full lg:w-1/2 flex items-center justify-center px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-md p-8 bg-white rounded-lg shadow-lg">
          <div className="text-center mb-6">
            <FaBuilding className="text-4xl text-teal-600 mb-4 mx-auto" />
            <h1 className="text-2xl font-semibold text-gray-800">Rental Management System</h1>
            <p className="text-sm text-gray-600">Manage your properties with ease</p>
          </div>
          <div className="flex justify-center mb-6">
            <FaKey className="text-3xl text-teal-600" />
          </div>
          <h2 className="text-2xl font-semibold mb-6 text-center text-gray-800">Set New Password</h2>
          {message && <div className="text-green-700 bg-green-100 p-3 rounded border border-green-200 mb-4 text-center">{message}</div>}
          {error && <div className="text-red-700 bg-red-100 p-3 rounded border border-red-200 mb-4 text-center">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <div className="flex items-center border border-gray-300 rounded p-3">
                <FaLock className="text-gray-500 mr-3" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full bg-transparent border-none outline-none placeholder-gray-500 focus:ring-0"
                  required
                />
                <button 
                  type="button" 
                  className="text-gray-500 hover:text-gray-700 transition-colors"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
              <p className="text-sm text-gray-600 mt-2">Password must be 8+ characters with uppercase, lowercase, digit, and special character.</p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 rounded font-semibold text-white ${
                loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700'
              } transition-colors`}
            >
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>
          <p className="mt-6 text-center text-gray-600">
            Back to{' '}
            <a href="/login" className="text-teal-600 hover:text-teal-700 font-medium transition-colors">
              Login
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;