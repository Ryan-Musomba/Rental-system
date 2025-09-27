import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { FaEnvelope, FaLock, FaKey, FaBuilding, FaEye, FaEyeSlash } from 'react-icons/fa';

const Login = () => {
  const [formData, setFormData] = useState({ email_or_phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await axios.post('http://localhost:8000/api/auth/login/', formData);
      localStorage.setItem('token', res.data.access);
      localStorage.setItem('role', res.data.role);
      if (res.data.role === 'landlord') {
        navigate('/landlord-dashboard');
      } else if (res.data.role === 'tenant') {
        navigate('/tenant-dashboard');
      }
    } catch (err) {
      const errorMsg = err.response?.data?.error || Object.values(err.response?.data || {})[0] || 'Login failed';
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
          <h2 className="text-2xl font-semibold mb-6 text-center text-gray-800">Sign In</h2>
          {error && <div className="text-red-700 bg-red-100 p-3 rounded border border-red-200 mb-4 text-center">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <div className="flex items-center border border-gray-300 rounded p-3">
                <FaEnvelope className="text-gray-500 mr-3" />
                <input
                  name="email_or_phone"
                  onChange={handleChange}
                  placeholder="Email or Phone Number"
                  className="w-full bg-transparent border-none outline-none placeholder-gray-500 focus:ring-0"
                  required
                />
              </div>
            </div>

            <div className="mb-6">
              <div className="flex items-center border border-gray-300 rounded p-3">
                <FaLock className="text-gray-500 mr-3" />
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  onChange={handleChange}
                  placeholder="Password"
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
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 rounded font-semibold text-white ${
                loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700'
              } transition-colors`}
            >
              {loading ? 'Signing In...' : 'Login'}
            </button>
          </form>
          <p className="mt-4 text-center">
            <a href="/forgot-password" className="text-teal-600 hover:text-teal-700 font-medium transition-colors text-sm">
              Forgot Password?
            </a>
          </p>
          <p className="mt-6 text-center text-gray-600">
            Don't have an account?{' '}
            <a href="/register" className="text-teal-600 hover:text-teal-700 font-medium transition-colors">
              Register Now
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;