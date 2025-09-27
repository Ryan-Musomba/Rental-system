import React, { useState, useEffect } from 'react';
import axios from 'axios';

const TenantManagement = () => {
  const [tenants, setTenants] = useState([]);
  const [properties, setProperties] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [filterProperty, setFilterProperty] = useState('');
  const [changePropertyData, setChangePropertyData] = useState({
    property_id: '',
    lease_start: '',
    lease_end: ''
  });

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [tenantsRes, propertiesRes] = await Promise.all([
          axios.get(`http://localhost:8000/api/landlord/tenants/?page=${page}&property_id=${filterProperty}`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
          }),
          axios.get('http://localhost:8000/api/landlord/properties/', {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
          })
        ]);
        setTenants(prev => page === 1 ? tenantsRes.data.results || [] : [...prev, ...(tenantsRes.data.results || [])]);
        setHasNextPage(!!tenantsRes.data.next);
        setProperties(propertiesRes.data.results || []);
      } catch (err) {
        setError('Failed to fetch tenants or properties');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [page, filterProperty]);

  const loadMoreTenants = () => {
    if (hasNextPage) {
      setPage(prev => prev + 1);
    }
  };

  const handleViewTenant = (tenant) => {
    setSelectedTenant(tenant);
    setShowModal(true);
    setChangePropertyData({
      property_id: tenant.property.id,
      lease_start: tenant.lease_start,
      lease_end: tenant.lease_end
    });
  };

  const handleRemoveTenant = async (tenantId) => {
    if (!window.confirm('Are you sure you want to remove this tenant from the property?')) return;
    setLoading(true);
    setError('');
    try {
      await axios.delete(`http://localhost:8000/api/landlord/tenants/${tenantId}/remove/`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      setTenants(tenants.filter(t => t.id !== tenantId));
      setShowModal(false);
    } catch (err) {
      setError('Failed to remove tenant');
    } finally {
      setLoading(false);
    }
  };

  const handleChangeProperty = async (tenantId) => {
    setLoading(true);
    setError('');
    try {
      await axios.put(`http://localhost:8000/api/landlord/tenants/${tenantId}/change-property/`, changePropertyData, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const updatedTenants = await axios.get(`http://localhost:8000/api/landlord/tenants/?page=1&property_id=${filterProperty}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      setTenants(updatedTenants.data.results || []);
      setPage(1);
      setShowModal(false);
    } catch (err) {
      setError('Failed to change tenant property');
    } finally {
      setLoading(false);
    }
  };

  const handlePropertyFilterChange = (e) => {
    setFilterProperty(e.target.value);
    setPage(1);
    setTenants([]);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  const getDaysUntilLeaseEnd = (leaseEnd) => {
    const today = new Date();
    const endDate = new Date(leaseEnd);
    const diffTime = endDate - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-lg">
      <h3 className="text-xl font-semibold mb-6 text-gray-800">Tenant Management</h3>
      {error && <div className="text-red-700 bg-red-100 p-3 rounded border border-red-200 mb-4">{error}</div>}
      
      <div className="mb-6">
        <label className="block text-gray-700 mb-2 font-medium">Filter by Property</label>
        <select
          value={filterProperty}
          onChange={handlePropertyFilterChange}
          className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="">All Properties</option>
          {properties.map(property => (
            <option key={property.id} value={property.id}>{property.title}</option>
          ))}
        </select>
      </div>

      {loading && page === 1 && (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400"></div>
          <p className="mt-2 text-gray-600">Loading tenants...</p>
        </div>
      )}
      
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {tenants.length === 0 && !loading ? (
          <div className="col-span-full text-center py-8 bg-gray-50 rounded-lg">
            <p className="text-gray-500">No tenants found.</p>
          </div>
        ) : (
          tenants.map(tenant => {
            const daysUntilEnd = getDaysUntilLeaseEnd(tenant.lease_end);
            const isActive = daysUntilEnd > 0;
            
            return (
              <div key={tenant.id} className="bg-white border border-gray-200 rounded-lg p-6 hover:border-gray-300 transition-colors">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-teal-100 rounded-full flex items-center justify-center text-teal-600 font-semibold text-lg">
                    {tenant.user.charAt(0)}
                  </div>
                  <span className={`text-sm px-3 py-1 rounded-full ${
                    isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {isActive ? 'Active' : 'Expired'}
                  </span>
                </div>
                
                <h4 className="font-semibold text-lg text-gray-800 truncate">{tenant.user}</h4>
                <p className="text-sm text-gray-600 truncate mb-2">{tenant.property_title}</p>
                
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="flex justify-between items-center text-sm text-gray-600">
                    <span>Until {formatDate(tenant.lease_end)}</span>
                    <span>{isActive ? `${daysUntilEnd} days` : 'Ended'}</span>
                  </div>
                </div>
                
                <button
                  onClick={() => handleViewTenant(tenant)}
                  className="w-full mt-4 py-2 text-sm bg-gray-200 hover:bg-gray-300 text-gray-700 rounded transition-colors"
                >
                  View Details
                </button>
              </div>
            );
          })
        )}
      </div>
      
      {hasNextPage && (
        <div className="mt-6 flex justify-center">
          <button
            onClick={loadMoreTenants}
            disabled={loading}
            className={`px-4 py-2 text-sm rounded font-medium ${
              loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700 text-white'
            } transition-colors`}
          >
            {loading ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}
      
      {showModal && selectedTenant && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-semibold text-gray-800">Tenant Details</h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="flex items-center mb-4">
                <div className="w-12 h-12 bg-teal-100 rounded-full flex items-center justify-center text-teal-600 font-semibold text-lg mr-3">
                  {selectedTenant.user.charAt(0)}
                </div>
                <div>
                  <h4 className="font-semibold text-gray-800">{selectedTenant.user}</h4>
                  <p className="text-sm text-gray-600">{selectedTenant.user}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-600">Property</p>
                  <p className="font-semibold text-sm text-gray-800">{selectedTenant.property_title}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-600">Lease End</p>
                  <p className="font-semibold text-sm text-gray-800">{new Date(selectedTenant.lease_end).toLocaleDateString()}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-600">Lease Start</p>
                  <p className="font-semibold text-sm text-gray-800">{new Date(selectedTenant.lease_start).toLocaleDateString()}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-600">Status</p>
                  <p className="font-semibold text-sm text-gray-800">
                    {new Date(selectedTenant.lease_end) > new Date() ? 'Active' : 'Expired'}
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <h4 className="font-semibold text-gray-800 mb-3">Change Property</h4>
                <div className="grid grid-cols-1 gap-3">
                  <select
                    value={changePropertyData.property_id}
                    onChange={(e) => setChangePropertyData({ ...changePropertyData, property_id: e.target.value })}
                    className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="">Select Property</option>
                    {properties.map(property => (
                      <option key={property.id} value={property.id}>{property.title}</option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={changePropertyData.lease_start}
                    onChange={(e) => setChangePropertyData({ ...changePropertyData, lease_start: e.target.value })}
                    className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                    placeholder="Lease Start"
                  />
                  <input
                    type="date"
                    value={changePropertyData.lease_end}
                    onChange={(e) => setChangePropertyData({ ...changePropertyData, lease_end: e.target.value })}
                    className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                    placeholder="Lease End"
                  />
                  <button
                    onClick={() => handleChangeProperty(selectedTenant.id)}
                    disabled={loading || !changePropertyData.property_id}
                    className={`w-full mt-3 py-2 text-sm rounded ${
                      loading || !changePropertyData.property_id ? 'bg-gray-300 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700 text-white'
                    } transition-colors`}
                  >
                    {loading ? 'Processing...' : 'Change Property'}
                  </button>
                </div>
              </div>

              <button
                onClick={() => handleRemoveTenant(selectedTenant.id)}
                disabled={loading}
                className={`w-full mt-3 py-2 text-sm rounded ${
                  loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-red-600 hover:bg-red-700 text-white'
                } transition-colors`}
              >
                {loading ? 'Processing...' : 'Remove from Property'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TenantManagement;