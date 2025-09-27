import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Slider from 'react-slick';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';

const PropertyView = () => {
  const [property, setProperty] = useState(null);
  const [leaseTerms, setLeaseTerms] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchProperty = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          setError('Please log in to view property details');
          return;
        }
        const res = await axios.get('http://localhost:8000/api/landlord/tenant/property/', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setProperty(res.data.property);
        setLeaseTerms(res.data.lease_terms);
      } catch (err) {
        setError(err.response?.status === 401 ? 'Unauthorized: Please log in again' : 'Failed to fetch property details');
      }
    };
    fetchProperty();
  }, []);

  const sliderSettings = (imageCount) => ({
    dots: true,
    infinite: imageCount > 1,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    arrows: true,
    autoplay: imageCount > 1,
    autoplaySpeed: 3000,
    adaptiveHeight: true,
    fade: true,
    cssEase: 'linear'
  });

  const placeholderImage = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="gray"%3E%3Cpath d="M4 5h16v14H4V5zm8 9a2 2 0 100-4 2 2 0 000 4z"/%3E%3C/svg%3E';

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-red-600 bg-white p-8 rounded-lg border border-gray-300 text-center max-w-md w-full">
          <h3 className="text-xl font-semibold mb-2">Access Error</h3>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-gray-400 border-t-transparent"></div>
          <p className="mt-6 text-gray-600">Loading property details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg border border-gray-300 mb-8">
          <div className="p-6">
            <h1 className="text-2xl font-bold mb-2">My Property</h1>
            <p className="text-gray-600">Complete property details and lease information</p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="xl:col-span-2 space-y-6">
            {/* Image Slider */}
            <div className="bg-white rounded-lg border border-gray-300">
              <div className="p-1">
                {property.images.length > 0 ? (
                  <Slider {...sliderSettings(property.images.length)}>
                    {property.images.map((image, index) => (
                      <div key={image.id || index} className="w-full">
                        <img
                          src={image.image}
                          alt={`${property.title} - Image ${index + 1}`}
                          className="w-full h-80 object-cover"
                          onError={(e) => (e.target.src = placeholderImage)}
                        />
                      </div>
                    ))}
                  </Slider>
                ) : (
                  <div className="w-full h-80 bg-gray-200 flex flex-col items-center justify-center">
                    <img src={placeholderImage} alt="No image available" className="h-20 w-20 opacity-40 mb-4" />
                    <span className="text-gray-500">No images available</span>
                  </div>
                )}
              </div>
            </div>

            {/* Property Details */}
            <div className="bg-white rounded-lg border border-gray-300">
              <div className="p-6">
                <h2 className="text-xl font-bold mb-4">Property Details</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-4">
                    <div className="p-4 rounded-lg border border-gray-300">
                      <p className="text-sm text-gray-600 mb-2">Address</p>
                      <p className="font-medium">{property.address}</p>
                    </div>
                    
                    <div className="p-4 rounded-lg border border-gray-300">
                      <p className="text-sm text-gray-600 mb-2">Rent Amount</p>
                      <p className="text-xl font-bold">${property.rent_amount?.toFixed(2)}</p>
                    </div>
                    
                    <div className="p-4 rounded-lg border border-gray-300">
                      <p className="text-sm text-gray-600 mb-2">Number of Units</p>
                      <p className="text-xl font-bold">{property.number_of_units}</p>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="p-4 rounded-lg border border-gray-300">
                      <p className="text-sm text-gray-600 mb-2">Description</p>
                      <p className="text-gray-700">{property.description}</p>
                    </div>
                    
                    <div className={`p-4 rounded-lg border ${
                      property.is_available ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'
                    }`}>
                      <p className="text-sm text-gray-600 mb-2">Availability Status</p>
                      <p className={`font-bold ${
                        property.is_available ? 'text-green-800' : 'text-red-800'
                      }`}>
                        {property.is_available ? 'Available' : 'Fully Occupied'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Additional Fees */}
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-3">Additional Fees</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded border border-gray-300">
                      <p className="text-xs text-gray-600">Water</p>
                      <p className="font-bold">${property.water_price?.toFixed(2)}</p>
                    </div>
                    
                    <div className="p-3 rounded border border-gray-300">
                      <p className="text-xs text-gray-600">Trash</p>
                      <p className="font-bold">${property.trash_price?.toFixed(2)}</p>
                    </div>
                    
                    <div className="p-3 rounded border border-gray-300">
                      <p className="text-xs text-gray-600">Electricity</p>
                      <p className="font-bold">${property.electricity_price?.toFixed(2)}</p>
                    </div>
                    
                    <div className="p-3 rounded border border-gray-300">
                      <p className="text-xs text-gray-600">Other Fees</p>
                      <p className="font-bold">
                        {property.other_fees && Object.keys(property.other_fees).length > 0 
                          ? Object.keys(property.other_fees).length 
                          : '0'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Rules Section */}
                {property.rules && (
                  <div className="mt-6 p-4 rounded-lg border border-gray-300">
                    <h3 className="text-lg font-semibold mb-2">Property Rules</h3>
                    <p className="text-gray-700">{property.rules}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Lease Terms Sidebar */}
          <div className="xl:col-span-1">
            <div className="bg-white rounded-lg border border-gray-300 sticky top-8">
              <div className="p-4 border-b border-gray-300">
                <h2 className="text-xl font-bold">Lease Terms</h2>
                <p className="text-gray-600">Your rental agreement details</p>
              </div>
              
              <div className="p-4">
                {leaseTerms ? (
                  <div className="space-y-4">
                    <div className="text-center p-4 border border-gray-300 rounded-lg">
                      <p className="text-sm text-gray-600">Lease Period</p>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="p-3 rounded border border-gray-300">
                        <p className="text-xs text-gray-600">Lease Start</p>
                        <p className="font-bold">
                          {new Date(leaseTerms.lease_start).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </p>
                      </div>
                      
                      <div className="p-3 rounded border border-gray-300">
                        <p className="text-xs text-gray-600">Lease End</p>
                        <p className="font-bold">
                          {new Date(leaseTerms.lease_end).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </p>
                      </div>
                      
                      <div className="p-3 rounded border border-gray-300">
                        <p className="text-xs text-gray-600">Monthly Rent</p>
                        <p className="text-xl font-bold">${leaseTerms.rent_amount?.toFixed(2)}</p>
                      </div>
                      
                      <div className="p-3 rounded border border-gray-300">
                        <p className="text-xs text-gray-600">Landlord</p>
                        <p className="font-semibold">{leaseTerms.landlord_name}</p>
                        <p className="text-sm text-gray-600 truncate">{leaseTerms.landlord_email}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <h3 className="text-lg font-semibold mb-2">No Active Lease</h3>
                    <p className="text-gray-600">Lease terms are not currently available</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PropertyView;