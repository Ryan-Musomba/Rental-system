import React, { useState, useEffect } from 'react';
import axios from 'axios';

const PaymentHistory = () => {
  const [payments, setPayments] = useState([]);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const res = await axios.get(
        `http://localhost:8000/api/landlord/tenant/payments/?page=${page}&page_size=9&is_paid=true`,
        {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        }
      );
      setPayments(res.data.results);
      setCount(res.data.count || 0);
      setTotalPages(Math.ceil((res.data.count || 0) / 9));
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch payment history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [page]);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage);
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
    let startPage = Math.max(1, page - Math.floor(maxButtons / 2));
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
          onClick={() => handlePageChange(page - 1)}
          disabled={page === 1 || loading}
          className={`px-4 py-2 text-sm font-medium rounded-lg ${
            page === 1 || loading ? 'bg-gray-200 cursor-not-allowed text-gray-500' : 'bg-gray-300 hover:bg-gray-400'
          } text-gray-800 transition-colors`}
        >
          Previous
        </button>
        {pages.map(pageNum => (
          <button
            key={pageNum}
            onClick={() => handlePageChange(pageNum)}
            className={`px-4 py-2 text-sm font-medium rounded-lg ${
              pageNum === page
                ? 'bg-gray-400 text-gray-800'
                : 'bg-gray-200 border border-gray-300 text-gray-700 hover:bg-gray-300'
            } transition-colors`}
          >
            {pageNum}
          </button>
        ))}
        <button
          onClick={() => handlePageChange(page + 1)}
          disabled={page === totalPages || loading}
          className={`px-4 py-2 text-sm font-medium rounded-lg ${
            page === totalPages || loading ? 'bg-gray-200 cursor-not-allowed text-gray-500' : 'bg-gray-300 hover:bg-gray-400'
          } text-gray-800 transition-colors`}
        >
          Next
        </button>
      </div>
    );
  };

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">Payment History</h3>
      {error && (
        <div className="text-gray-800 bg-gray-100 p-4 rounded-lg mb-6 border border-gray-300">{error}</div>
      )}
      {loading && (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400"></div>
          <p className="mt-2 text-gray-600">Loading payments...</p>
        </div>
      )}
      <p className="text-sm text-gray-600 mb-4"><strong>Total Paid Payments:</strong> {count}</p>
      {payments.length === 0 && !loading ? (
        <div className="text-center py-8 bg-gray-50 rounded-lg">
          <p className="text-gray-500">No paid payments found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {payments.map(payment => (
            <div
              key={payment.id}
              className="bg-white p-4 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
            >
              <div className="flex justify-between items-center mb-3">
                <h4 className="text-md font-medium text-gray-800 truncate">{payment.property_title}</h4>
                <span className="text-xs px-2.5 py-0.5 rounded-full border bg-green-100 text-green-800 border-green-300">
                  Paid
                </span>
              </div>
              <p className="text-sm text-gray-600 mb-2"><strong>Type:</strong> {getPaymentTypeDisplay(payment)}</p>
              <p className="text-sm text-gray-600 mb-2"><strong>Amount:</strong> ${payment.amount}</p>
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

export default PaymentHistory;