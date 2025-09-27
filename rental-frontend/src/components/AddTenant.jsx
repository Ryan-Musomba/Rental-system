import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const AddTenant = () => {
  const [formData, setFormData] = useState({
    email: '',
    name: '',
    phone: '',
    password: '',
    property_id: '',
    lease_start: '',
    lease_end: '',
  });
  const [properties, setProperties] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setError('Please log in to continue');
      setTimeout(() => navigate('/login'), 2000);
      return;
    }

    const fetchProperties = async () => {
      try {
        const res = await axios.get('http://localhost:8000/api/landlord/properties/', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setProperties(res.data.results || []);
      } catch (err) {
        if (err.response?.status === 401) {
          setError('Session expired. Please log in again.');
          localStorage.removeItem('token');
          setTimeout(() => navigate('/login'), 2000);
        } else {
          setError('Failed to fetch properties. Please try again.');
          console.error(err);
        }
      }
    };
    fetchProperties();
  }, [navigate]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    const token = localStorage.getItem('token');
    if (!token) {
      setError('Please log in to continue');
      setLoading(false);
      setTimeout(() => navigate('/login'), 2000);
      return;
    }

    try {
      const res = await axios.post('http://localhost:8000/api/auth/add-tenant/', {
        email: formData.email,
        name: formData.name,
        phone: formData.phone,
        password: formData.password,
        property_id: formData.property_id,
        lease_start: formData.lease_start,
        lease_end: formData.lease_end,
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setSuccess('Tenant added successfully!');
      setTimeout(() => navigate('/landlord-dashboard/tenants'), 2000);
    } catch (err) {
      if (err.response?.status === 401) {
        setError('Session expired. Please log in again.');
        localStorage.removeItem('token');
        setTimeout(() => navigate('/login'), 2000);
      } else {
        const errorMsg = err.response?.data
          ? err.response.data.warning || Object.values(err.response.data).flat().join(', ')
          : 'Failed to add tenant. Please try again.';
        setError(errorMsg);
        console.error(err);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-lg max-w-2xl mx-auto">
      <h3 className="text-xl font-semibold mb-4 text-gray-800">Add New Tenant</h3>
      {error && <div className="text-red-700 bg-red-100 p-3 rounded border border-red-200 mb-4">{error}</div>}
      {success && <div className="text-green-700 bg-green-100 p-3 rounded border border-green-200 mb-4">{success}</div>}
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-gray-700 mb-2 font-medium">Email</label>
            <input
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          <div>
            <label className="block text-gray-700 mb-2 font-medium">Name</label>
            <input
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          <div>
            <label className="block text-gray-700 mb-2 font-medium">Phone (Optional)</label>
            <input
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              placeholder="+2547XXXXXXXX"
            />
          </div>
          <div>
            <label className="block text-gray-700 mb-2 font-medium">Password</label>
            <input
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
              minLength="8"
            />
          </div>
          <div>
            <label className="block text-gray-700 mb-2 font-medium">Property</label>
            <select
              name="property_id"
              value={formData.property_id}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            >
              <option value="">Select Property</option>
              {properties.map(property => (
                <option 
                  key={property.id} 
                  value={property.id}
                  disabled={!property.is_available}
                >
                  {property.title} {property.is_available ? '' : '(Fully Occupied)'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-gray-700 mb-2 font-medium">Lease Start</label>
            <input
              name="lease_start"
              type="date"
              value={formData.lease_start}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          <div>
            <label className="block text-gray-700 mb-2 font-medium">Lease End</label>
            <input
              name="lease_end"
              type="date"
              value={formData.lease_end}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className={`mt-4 p-3 rounded w-full ${
            loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700 text-white'
          } transition-colors`}
        >
          {loading ? 'Adding...' : 'Add Tenant'}
        </button>
      </form>
    </div>
  );
};

export default AddTenant;