import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const Analytics = () => {
  const [analytics, setAnalytics] = useState(null);
  const [paymentData, setPaymentData] = useState(null);
  const [timeRange, setTimeRange] = useState('monthly');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const [analyticsRes, paymentsRes] = await Promise.all([
          axios.get('http://localhost:8000/api/landlord/analytics/', {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
          }),
          axios.get('http://localhost:8000/api/landlord/payments/?is_paid=true', {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
          })
        ]);
        
        setAnalytics(analyticsRes.data);
        setPaymentData(paymentsRes.data.results || []);
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to fetch analytics');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  const processChartData = () => {
    if (!paymentData) return null;

    const paymentsByType = paymentData.reduce((acc, payment) => {
      const type = payment.payment_type;
      const amount = parseFloat(payment.amount);
      acc[type] = (acc[type] || 0) + amount;
      return acc;
    }, {});

    const paymentsByMonth = paymentData.reduce((acc, payment) => {
      const date = new Date(payment.paid_date);
      const monthYear = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
      const amount = parseFloat(payment.amount);
      acc[monthYear] = (acc[monthYear] || 0) + amount;
      return acc;
    }, {});

    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`);
    }

    const monthlyData = months.map(month => paymentsByMonth[month] || 0);

    return {
      byType: {
        labels: Object.keys(paymentsByType).map(type => 
          type.charAt(0).toUpperCase() + type.slice(1)
        ),
        datasets: [
          {
            label: 'Revenue by Type',
            data: Object.values(paymentsByType),
            backgroundColor: [
              'rgba(45, 212, 191, 0.8)', // Teal
              'rgba(75, 192, 192, 0.8)',
              'rgba(255, 206, 86, 0.8)',
              'rgba(153, 102, 255, 0.8)',
              'rgba(255, 159, 64, 0.8)',
            ],
            borderColor: [
              'rgba(45, 212, 191, 1)',
              'rgba(75, 192, 192, 1)',
              'rgba(255, 206, 86, 1)',
              'rgba(153, 102, 255, 1)',
              'rgba(255, 159, 64, 1)',
            ],
            borderWidth: 1,
          },
        ],
      },
      byMonth: {
        labels: months.map(month => {
          const [year, monthNum] = month.split('-');
          return new Date(year, monthNum - 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        }),
        datasets: [
          {
            label: 'Monthly Revenue',
            data: monthlyData,
            backgroundColor: 'rgba(45, 212, 191, 0.8)',
            borderColor: 'rgba(45, 212, 191, 1)',
            borderWidth: 1,
          },
        ],
      },
    };
  };

  const chartData = processChartData();
  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: 'Revenue Analytics',
      },
    },
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400"></div>
          <p className="mt-2 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-red-700 bg-red-100 p-3 rounded border border-red-200 m-6">{error}</div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-lg">
      <h3 className="text-xl font-semibold mb-6 text-gray-800">Analytics Dashboard</h3>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-teal-100 rounded-full mr-3">
              <span className="text-teal-600 text-lg">🏢</span>
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Properties</p>
              <p className="text-xl font-bold text-gray-800">{analytics.total_properties}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-teal-100 rounded-full mr-3">
              <span className="text-teal-600 text-lg">👥</span>
            </div>
            <div>
              <p className="text-sm text-gray-600">Occupied</p>
              <p className="text-xl font-bold text-gray-800">{analytics.occupied_properties}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-teal-100 rounded-full mr-3">
              <span className="text-teal-600 text-lg">🏠</span>
            </div>
            <div>
              <p className="text-sm text-gray-600">Vacant</p>
              <p className="text-xl font-bold text-gray-800">{analytics.vacant_properties}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-teal-100 rounded-full mr-3">
              <span className="text-teal-600 text-lg">💰</span>
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Revenue</p>
              <p className="text-xl font-bold text-gray-800">
                ${analytics.total_income.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-teal-100 rounded-full mr-3">
              <span className="text-teal-600 text-lg">⏰</span>
            </div>
            <div>
              <p className="text-sm text-gray-600">Overdue</p>
              <p className="text-xl font-bold text-gray-800">{analytics.overdue_payments}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h4 className="font-semibold text-gray-800 mb-4">Monthly Revenue Trend</h4>
          {chartData ? (
            <Bar data={chartData.byMonth} options={chartOptions} />
          ) : (
            <div className="text-center py-8 text-gray-500">
              No payment data available
            </div>
          )}
        </div>

        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h4 className="font-semibold text-gray-800 mb-4">Revenue by Payment Type</h4>
          {chartData ? (
            <Doughnut data={chartData.byType} options={chartOptions} />
          ) : (
            <div className="text-center py-8 text-gray-500">
              No payment data available
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h4 className="font-semibold text-gray-800 mb-4">Occupancy Rate</h4>
          <div className="w-full bg-gray-200 rounded-full h-4 mb-2">
            <div 
              className="bg-teal-600 h-4 rounded-full" 
              style={{ 
                width: `${(analytics.occupied_properties / analytics.total_properties) * 100}%` 
              }}
            ></div>
          </div>
          <p className="text-sm text-gray-600">
            {((analytics.occupied_properties / analytics.total_properties) * 100).toFixed(1)}% occupied
          </p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h4 className="font-semibold text-gray-800 mb-4">Average Revenue per Property</h4>
          <p className="text-2xl font-bold text-gray-800">
            ${(analytics.total_income / analytics.total_properties).toLocaleString('en-US', { 
              minimumFractionDigits: 2, 
              maximumFractionDigits: 2 
            })}
          </p>
          <p className="text-sm text-gray-600">
            Total revenue divided by number of properties
          </p>
        </div>
      </div>
    </div>
  );
};

export default Analytics;