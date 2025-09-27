import React, { useState, useEffect } from 'react';
import axios from 'axios';

const PaymentTracking = () => {
  const [payments, setPayments] = useState([]);
  const [properties, setProperties] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    property_id: '',
    payment_type: '',
    page: 1,
    page_size: 9,
  });
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const fetchProperties = async () => {
      try {
        const res = await axios.get('http://localhost:8000/api/landlord/properties/', {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        setProperties(res.data.results || []);
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to fetch properties');
      }
    };

    const fetchPayments = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: filters.page,
          page_size: filters.page_size,
          ...(filters.property_id && { property_id: filters.property_id }),
          ...(filters.payment_type && { payment_type: filters.payment_type }),
        });
        const res = await axios.get(`http://localhost:8000/api/landlord/payments/?${params.toString()}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        setPayments(res.data.results || []);
        setTotalPages(Math.ceil((res.data.count || 0) / filters.page_size));
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to fetch payments');
      } finally {
        setLoading(false);
      }
    };

    fetchProperties();
    fetchPayments();
  }, [filters]);

  const handleFilterChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value,
      page: 1,
    });
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setFilters({ ...filters, page: newPage });
    }
  };

  const getPaymentTypeDisplay = (payment) => {
    if (payment.payment_type === 'other' && payment.payment_type_detail) {
      return `${payment.payment_type.charAt(0).toUpperCase() + payment.payment_type.slice(1)} - ${payment.payment_type_detail}`;
    }
    return payment.payment_type.charAt(0).toUpperCase() + payment.payment_type.slice(1);
  };

  const renderPagination = () => {
    const maxButtons = 5;
    let startPage = Math.max(1, filters.page - Math.floor(maxButtons / 2));
    let endPage = Math.min(totalPages, startPage + maxButtons - 1);

    if (endPage - startPage + 1 < maxButtons) {
      startPage = Math.max(1, endPage - maxButtons + 1);
    }

    const pages = [];
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    return (
      <div className="flex justify-center items-center mt-8 gap-2">
        <button
          onClick={() => handlePageChange(filters.page - 1)}
          disabled={filters.page === 1 || loading}
          className={`px-4 py-2 text-sm font-medium rounded ${
            filters.page === 1 || loading ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-teal-600 hover:bg-teal-700 text-white'
          } transition-colors`}
        >
          Previous
        </button>
        {pages.map(pageNum => (
          <button
            key={pageNum}
            onClick={() => handlePageChange(pageNum)}
            className={`px-4 py-2 text-sm font-medium rounded ${
              pageNum === filters.page
                ? 'bg-teal-600 text-white'
                : 'bg-gray-200 border border-gray-300 text-gray-700 hover:bg-gray-300'
            } transition-colors`}
          >
            {pageNum}
        </button>
        ))}
        <button
          onClick={() => handlePageChange(filters.page + 1)}
          disabled={filters.page === totalPages || loading}
          className={`px-4 py-2 text-sm font-medium rounded ${
            filters.page === totalPages || loading ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-teal-600 hover:bg-teal-700 text-white'
          } transition-colors`}
        >
          Next
        </button>
      </div>
    );
  };

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-lg">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">Payment Tracking</h3>
      {error && (
        <div className="text-red-700 bg-red-100 p-3 rounded border border-red-200 mb-6">{error}</div>
      )}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-gray-700 mb-2 font-medium">Filter by Property</label>
          <select
            name="property_id"
            value={filters.property_id}
            onChange={handleFilterChange}
            className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="">All Properties</option>
            {properties.map(property => (
              <option key={property.id} value={property.id}>
                {property.title} {property.is_available ? '' : '(Fully Occupied)'}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-gray-700 mb-2 font-medium">Filter by Payment Type</label>
          <select
            name="payment_type"
            value={filters.payment_type}
            onChange={handleFilterChange}
            className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="">All Types</option>
            <option value="rent">Rent</option>
            <option value="water">Water</option>
            <option value="trash">Trash</option>
            <option value="electricity">Electricity</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>
      {loading && (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400"></div>
          <p className="mt-2 text-gray-600">Loading payments...</p>
        </div>
      )}
      {payments.length === 0 && !loading ? (
        <div className="text-center py-8 bg-gray-50 rounded-lg">
          <p className="text-gray-500">No payments found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {payments.map(payment => (
            <div
              key={payment.id}
              className="bg-white p-4 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
            >
              <div className="flex justify-between items-center mb-3">
                <h4 className="text-md font-semibold text-gray-800 truncate">{payment.property_title}</h4>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full border ${
                    payment.is_paid ? 'bg-green-100 text-green-800 border-green-300' : 'bg-red-100 text-red-800 border-red-300'
                  }`}
                >
                  {payment.is_paid ? 'Paid' : 'Pending'}
                </span>
              </div>
              <p className="text-sm text-gray-600 mb-2"><strong>Tenant:</strong> {payment.tenant_name}</p>
              <p className="text-sm text-gray-600 mb-2"><strong>Type:</strong> {getPaymentTypeDisplay(payment)}</p>
              <p className="text-sm text-gray-600 mb-2"><strong>Amount:</strong> ${payment.amount.toFixed(2)}</p>
              <p className="text-sm text-gray-600 mb-2"><strong>Due Date:</strong> {payment.due_date}</p>
              <p className="text-sm text-gray-600 mb-2"><strong>Period:</strong> {payment.payment_period || 'N/A'}</p>
              {payment.paid_date && (
                <p className="text-sm text-gray-600 mb-2"><strong>Paid Date:</strong> {payment.paid_date}</p>
              )}
            </div>
          ))}
        </div>
      )}
      {totalPages > 1 && renderPagination()}
    </div>
  );
};

export default PaymentTracking;