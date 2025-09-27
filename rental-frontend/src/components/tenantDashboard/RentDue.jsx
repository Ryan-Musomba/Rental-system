import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FaPhone } from 'react-icons/fa';

const RentDue = () => {
  const [payments, setPayments] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [phoneNumber, setPhoneNumber] = useState('');

  useEffect(() => {
    const fetchPayments = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`http://localhost:8000/api/landlord/tenant/payments/?page=${page}&page_size=9`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        setPayments(res.data.results);
        setTotalPages(Math.ceil((res.data.count || 0) / 9));
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to fetch payment history');
      } finally {
        setLoading(false);
      }
    };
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

  const openPaymentModal = (payment) => {
    setSelectedPayment(payment);
    setPhoneNumber(localStorage.getItem('phone') || '');
    setShowModal(true);
  };

  const handlePayNow = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    if (!phoneNumber) {
      setError('Phone number is required for M-Pesa payment');
      setLoading(false);
      return;
    }

    try {
      let transactionDesc = `Payment for ${selectedPayment.payment_type}`;
      if (selectedPayment.payment_type_detail) {
        transactionDesc += ` - ${selectedPayment.payment_type_detail}`;
      }
      transactionDesc = transactionDesc.slice(0, 20);

      await axios.post('http://localhost:8000/api/mpesa/stk-push/', {
        payment: selectedPayment.id,
        phone_number: phoneNumber,
        amount: selectedPayment.amount,
        account_reference: `Payment-${selectedPayment.id}`.slice(0, 24),
        transaction_desc: transactionDesc
      }, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });

      setSuccess('M-Pesa STK push initiated. Please check your phone to complete the payment.');
      localStorage.setItem('phone', phoneNumber);
      setTimeout(() => setShowModal(false), 3000);

      const resPayments = await axios.get('http://localhost:8000/api/landlord/tenant/payments/?page=1&page_size=9', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      setPayments(resPayments.data.results);
      setTotalPages(Math.ceil((resPayments.data.count || 0) / 9));
      setPage(1);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to initiate M-Pesa payment');
    } finally {
      setLoading(false);
    }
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
          className={`px-4 py-2 text-sm font-medium rounded ${
            page === 1 || loading ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-teal-600 hover:bg-teal-700 text-white'
          } transition-colors`}
        >
          Previous
        </button>
        {pages.map(pageNum => (
          <button
            key={pageNum}
            onClick={() => handlePageChange(pageNum)}
            className={`px-4 py-2 text-sm font-medium rounded ${
              pageNum === page
                ? 'bg-teal-600 text-white'
                : 'bg-gray-200 border border-gray-300 text-gray-700 hover:bg-gray-300'
            } transition-colors`}
          >
            {pageNum}
          </button>
        ))}
        <button
          onClick={() => handlePageChange(page + 1)}
          disabled={page === totalPages || loading}
          className={`px-4 py-2 text-sm font-medium rounded ${
            page === totalPages || loading ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-teal-600 hover:bg-teal-700 text-white'
          } transition-colors`}
        >
          Next
        </button>
      </div>
    );
  };

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-lg">
      <h3 className="text-xl font-semibold text-gray-800 mb-6">Payment History</h3>
      {error && (
        <div className="text-red-700 bg-red-100 p-3 rounded border border-red-200 mb-4">{error}</div>
      )}
      {success && (
        <div className="text-green-700 bg-green-100 p-3 rounded border border-green-200 mb-4">{success}</div>
      )}
      {loading && (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400"></div>
          <p className="mt-2 text-gray-600">Loading payments...</p>
        </div>
      )}
      {payments.length === 0 && !loading ? (
        <div className="text-center py-8 bg-gray-50 rounded-lg">
          <p className="text-gray-600">No payments found.</p>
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
                    payment.is_paid
                      ? 'bg-green-100 text-green-800 border-green-200'
                      : new Date(payment.due_date) < new Date()
                      ? 'bg-red-100 text-red-800 border-red-200'
                      : 'bg-yellow-100 text-yellow-800 border-yellow-200'
                  }`}
                >
                  {payment.is_paid
                    ? 'Paid'
                    : new Date(payment.due_date) < new Date()
                    ? 'Overdue'
                    : 'Upcoming'}
                </span>
              </div>
              <p className="text-sm text-gray-600 mb-2"><strong>Type:</strong> {getPaymentTypeDisplay(payment)}</p>
              <p className="text-sm text-gray-600 mb-2"><strong>Amount:</strong> ${payment.amount.toFixed(2)}</p>
              <p className="text-sm text-gray-600 mb-2"><strong>Due Date:</strong> {payment.due_date}</p>
              <p className="text-sm text-gray-600 mb-2"><strong>Period:</strong> {payment.payment_period || 'N/A'}</p>
              {payment.paid_date && (
                <p className="text-sm text-gray-600 mb-2"><strong>Paid Date:</strong> {payment.paid_date}</p>
              )}
              {!payment.is_paid && (
                <button
                  onClick={() => openPaymentModal(payment)}
                  disabled={loading}
                  className={`w-full mt-3 p-2 rounded text-sm font-medium ${
                    loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700 text-white'
                  } transition-colors`}
                >
                  {loading ? 'Processing...' : 'Pay Now via M-Pesa'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {totalPages > 1 && renderPagination()}
      {showModal && selectedPayment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-800">M-Pesa Payment</h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handlePayNow}>
              <div className="mb-4">
                <label className="block text-gray-700 mb-2 font-medium">M-Pesa Phone Number</label>
                <div className="flex items-center border border-gray-300 rounded p-3">
                  <FaPhone className="text-gray-500 mr-3" />
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="e.g., +254708374149"
                    className="w-full bg-transparent border-none outline-none placeholder-gray-500 focus:ring-0"
                    required
                  />
                </div>
              </div>
              <p className="text-sm text-gray-600 mb-4">
                Amount: ${selectedPayment.amount.toFixed(2)} | Type: {getPaymentTypeDisplay(selectedPayment)}
              </p>
              <button
                type="submit"
                disabled={loading}
                className={`w-full py-2 rounded font-semibold text-white ${
                  loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700'
                } transition-colors`}
              >
                {loading ? 'Processing...' : 'Confirm Payment'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RentDue;