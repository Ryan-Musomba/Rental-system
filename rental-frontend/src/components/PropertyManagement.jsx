import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Slider from 'react-slick';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';

const PropertyManagement = () => {
  const [properties, setProperties] = useState([]);
  const [formData, setFormData] = useState({
    title: '', description: '', address: '', rent_amount: '', number_of_units: 1,
    water_price: 0, trash_price: 0, electricity_price: 0, rules: '',
    image_files: [], other_fees: {}
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showPropertyForm, setShowPropertyForm] = useState(false);
  const [imagePreviews, setImagePreviews] = useState([null, null, null, null]);
  const propertiesPerPage = 6;

  useEffect(() => {
    const fetchProperties = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          setError('Please log in to view properties');
          return;
        }
        const res = await axios.get('http://localhost:8000/api/landlord/properties/', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setProperties(res.data.results || []);
      } catch (err) {
        setError(err.response?.status === 401 ? 'Unauthorized: Please log in again' : 'Failed to fetch properties');
      }
    };
    fetchProperties();

    // Setup lease end notifications
    const checkLeaseEndings = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get('http://localhost:8000/api/landlord/tenants/', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const tenants = res.data.results || [];
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);

        tenants.forEach(tenant => {
          const leaseEnd = new Date(tenant.lease_end);
          if (
            leaseEnd.getFullYear() === tomorrow.getFullYear() &&
            leaseEnd.getMonth() === tomorrow.getMonth() &&
            leaseEnd.getDate() === tomorrow.getDate()
          ) {
            // Send lease end notification
            axios.post('http://localhost:8000/api/landlord/notify-lease-end/', {
              tenant_id: tenant.id,
              property_id: tenant.property.id
            }, {
              headers: { Authorization: `Bearer ${token}` },
            }).catch(err => console.error('Failed to send lease end notification:', err));
          }
        });
      } catch (err) {
        console.error('Failed to check lease endings:', err);
      }
    };

    const interval = setInterval(checkLeaseEndings, 24 * 60 * 60 * 1000); // Check daily
    checkLeaseEndings(); // Initial check

    return () => {
      clearInterval(interval);
      imagePreviews.forEach(preview => {
        if (preview && preview.startsWith('blob:')) {
          URL.revokeObjectURL(preview);
        }
      });
    };
  }, []);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'number' ? parseFloat(value) || 0 : value,
    });
  };

  const handleImageChange = (index, file) => {
    const newImageFiles = [...formData.image_files];
    const newPreviews = [...imagePreviews];

    if (file) {
      newImageFiles[index] = file;
      newPreviews[index] = URL.createObjectURL(file);
    } else {
      newImageFiles[index] = null;
      newPreviews[index] = null;
    }

    setFormData({ ...formData, image_files: newImageFiles.filter(Boolean) });
    setImagePreviews(newPreviews);
  };

  const handlePriceSelect = (field, price) => {
    setFormData({ ...formData, [field]: price });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const token = localStorage.getItem('token');
    if (!token) {
      setError('Please log in to perform this action');
      setLoading(false);
      return;
    }

    const data = new FormData();
    for (const key in formData) {
      if (key === 'image_files') {
        formData.image_files.forEach(file => data.append('image_files', file));
      } else if (key === 'other_fees') {
        data.append(key, JSON.stringify(formData[key]));
      } else {
        data.append(key, formData[key]);
      }
    }

    try {
      const res = await axios.post('http://localhost:8000/api/landlord/properties/', data, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
      });
      setProperties([...properties, res.data]);
      setFormData({
        title: '', description: '', address: '', rent_amount: '', number_of_units: 1,
        water_price: 0, trash_price: 0, electricity_price: 0, rules: '',
        image_files: [], other_fees: {}
      });
      setImagePreviews([null, null, null, null]);
      setShowImageModal(false);
      setShowPropertyForm(false);
    } catch (err) {
      const status = err.response?.status;
      let errorMsg = 'Failed to process property';
      if (status === 404) {
        errorMsg = 'Server route is misconfigured.';
      } else if (status === 401) {
        errorMsg = 'Unauthorized: Please log in again';
      } else if (err.response?.data) {
        errorMsg = Object.values(err.response.data).flat().join(', ') || errorMsg;
      }
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (propertyId, propertyTitle) => {
    if (!window.confirm(`Are you sure you want to delete ${propertyTitle}?`)) return;
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Please log in to perform this action');
        setLoading(false);
        return;
      }
      await axios.delete(`http://localhost:8000/api/landlord/properties/${propertyId}/delete/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setProperties(properties.filter(property => property.id !== propertyId));
    } catch (err) {
      const status = err.response?.status;
      let errorMsg = 'Failed to delete property';
      if (status === 404) {
        errorMsg = 'Property not found. It may have been deleted.';
      } else if (status === 401) {
        errorMsg = 'Unauthorized: Please log in again';
      } else if (err.response?.data?.error) {
        errorMsg = err.response.data.error;
      }
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = async (property) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Please log in to view tenant details');
        return;
      }
      const res = await axios.get(`http://localhost:8000/api/landlord/properties/${property.id}/tenants/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSelectedProperty({ 
        ...property, 
        currentTenants: res.data.current_tenants, 
        previousTenants: res.data.previous_tenants,
        availableUnits: property.number_of_units - res.data.current_tenants.length
      });
      setShowModal(true);
    } catch (err) {
      const status = err.response?.status;
      let errorMsg = 'Failed to fetch tenant details';
      if (status === 401) {
        errorMsg = 'Unauthorized: Please log in again';
      } else if (status === 404) {
        errorMsg = 'Property not found or tenant data unavailable';
      }
      setError(errorMsg);
    }
  };

  const indexOfLastProperty = currentPage * propertiesPerPage;
  const indexOfFirstProperty = indexOfLastProperty - propertiesPerPage;
  const currentProperties = properties.slice(indexOfFirstProperty, indexOfLastProperty);
  const totalPages = Math.ceil(properties.length / propertiesPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  const fixedPrices = [0, 50, 100, 150, 200, 250, 300];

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
  });

  const placeholderImage = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="gray"%3E%3Cpath d="M4 5h16v14H4V5zm8 9a2 2 0 100-4 2 2 0 000 4z"/%3E%3C/svg%3E';

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200">
      <h3 className="text-2xl font-bold mb-6 text-gray-800">Property Management</h3>
      {error && <p className="text-gray-800 bg-gray-100 p-3 rounded-lg mb-4 border border-gray-300">{error}</p>}

      <div className="mb-10">
        <div className="flex justify-between items-center mb-6">
          <h4 className="text-xl font-semibold text-gray-700">Your Properties</h4>
          <button
            onClick={() => setShowPropertyForm(true)}
            className="px-4 py-2 rounded-md bg-gray-200 text-gray-800 hover:bg-gray-300 transition-colors border border-gray-300"
          >
            Add Property
          </button>
        </div>
        {properties.length === 0 ? (
          <div className="text-center py-10 bg-gray-50 rounded-lg">
            <p className="text-gray-500">No properties added yet. Click "Add Property" to start.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {currentProperties.map(property => (
                <div key={property.id} className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:border-gray-300 transition-colors">
                  {property.images.length > 0 ? (
                    <Slider {...sliderSettings(property.images.length)}>
                      {property.images.map(image => (
                        <div key={image.id}>
                          <img
                            src={image.image}
                            alt={property.title}
                            className="w-full h-48 object-cover"
                            onError={(e) => (e.target.src = placeholderImage)}
                          />
                        </div>
                      ))}
                    </Slider>
                  ) : (
                    <div className="w-full h-48 bg-gray-200 flex items-center justify-center">
                      <img src={placeholderImage} alt="No image" className="h-12 w-12" />
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex justify-between items-start">
                      <h5 className="font-bold text-lg text-gray-800">{property.title}</h5>
                      <span className={`px-2 py-1 text-xs rounded-full border ${property.availableUnits > 0 ? 'bg-gray-100 text-gray-800 border-gray-300' : 'bg-gray-100 text-gray-800 border-gray-300'}`}>
                        {property.availableUnits > 0 ? `${property.availableUnits} Units Available` : 'Fully Occupied'}
                      </span>
                    </div>
                    <p className="text-gray-600 text-sm mt-1">{property.address}</p>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <div className="bg-gray-50 p-2 rounded border border-gray-200">
                        <p className="text-xs text-gray-500">Units</p>
                        <p className="font-medium text-gray-800">{property.number_of_units}</p>
                      </div>
                      <div className="bg-gray-50 p-2 rounded border border-gray-200">
                        <p className="text-xs text-gray-500">Rent</p>
                        <p className="font-medium text-gray-800">${property.rent_amount.toFixed(2)}</p>
                      </div>
                      <div className="bg-gray-50 p-2 rounded border border-gray-200">
                        <p className="text-xs text-gray-500">Water</p>
                        <p className="font-medium text-gray-800">${property.water_price.toFixed(2)}</p>
                      </div>
                      <div className="bg-gray-50 p-2 rounded border border-gray-200">
                        <p className="text-xs text-gray-500">Trash</p>
                        <p className="font-medium text-gray-800">${property.trash_price.toFixed(2)}</p>
                      </div>
                      <div className="bg-gray-50 p-2 rounded border border-gray-200">
                        <p className="text-xs text-gray-500">Electricity</p>
                        <p className="font-medium text-gray-800">${property.electricity_price.toFixed(2)}</p>
                      </div>
                    </div>
                    {property.description && (
                      <div className="mt-4">
                        <p className="text-sm text-gray-600 line-clamp-2">{property.description}</p>
                      </div>
                    )}
                  </div>
                  <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
                    <button
                      onClick={() => handleViewDetails(property)}
                      className="px-3 py-1 text-sm rounded bg-gray-200 hover:bg-gray-300 text-gray-800 transition-colors border border-gray-300"
                    >
                      View Details
                    </button>
                    <button
                      onClick={() => handleDelete(property.id, property.title)}
                      disabled={loading}
                      className={`px-3 py-1 text-sm rounded ${loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-gray-200 hover:bg-gray-300'} text-gray-800 transition-colors border border-gray-300`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="flex justify-center mt-8">
                <nav className="flex items-center gap-1">
                  <button
                    onClick={() => paginate(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-3 py-1 rounded border border-gray-300 text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                  >
                    Previous
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                    <button
                      key={page}
                      onClick={() => paginate(page)}
                      className={`px-3 py-1 rounded border ${currentPage === page ? 'bg-gray-400 text-gray-800 border-gray-400' : 'border-gray-300 text-gray-700 hover:bg-gray-100'}`}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    onClick={() => paginate(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 rounded border border-gray-300 text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                  >
                    Next
                  </button>
                </nav>
              </div>
            )}
          </>
        )}
      </div>

      {showPropertyForm && (
        <form onSubmit={handleSubmit} className="p-6 border border-gray-200 rounded-lg bg-white">
          <h4 className="text-xl font-semibold mb-4 text-gray-700">Add New Property</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-gray-700 mb-2 font-medium">Title</label>
              <input
                name="title"
                value={formData.title}
                onChange={handleChange}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-400 focus:border-gray-400"
                required
              />
            </div>
            <div>
              <label className="block text-gray-700 mb-2 font-medium">Address</label>
              <input
                name="address"
                value={formData.address}
                onChange={handleChange}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-400 focus:border-gray-400"
                required
              />
            </div>
            <div>
              <label className="block text-gray-700 mb-2 font-medium">Rent Amount</label>
              <input
                name="rent_amount"
                type="number"
                value={formData.rent_amount}
                onChange={handleChange}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-400 focus:border-gray-400"
                required
                min="0"
                step="0.01"
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {fixedPrices.map(price => (
                  <button
                    key={price}
                    type="button"
                    onClick={() => handlePriceSelect('rent_amount', price)}
                    className={`px-3 py-1 text-sm rounded-full border ${formData.rent_amount === price ? 'bg-gray-400 text-gray-800 border-gray-400' : 'bg-gray-200 text-gray-700 hover:bg-gray-300 border-gray-300'}`}
                  >
                    ${price}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-gray-700 mb-2 font-medium">Number of Units</label>
              <input
                name="number_of_units"
                type="number"
                value={formData.number_of_units}
                onChange={handleChange}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-400 focus:border-gray-400"
                required
                min="1"
              />
            </div>
            <div>
              <label className="block text-gray-700 mb-2 font-medium">Water Price</label>
              <input
                name="water_price"
                type="number"
                value={formData.water_price}
                onChange={handleChange}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-400 focus:border-gray-400"
                min="0"
                step="0.01"
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {fixedPrices.map(price => (
                  <button
                    key={price}
                    type="button"
                    onClick={() => handlePriceSelect('water_price', price)}
                    className={`px-3 py-1 text-sm rounded-full border ${formData.water_price === price ? 'bg-gray-400 text-gray-800 border-gray-400' : 'bg-gray-200 text-gray-700 hover:bg-gray-300 border-gray-300'}`}
                  >
                    ${price}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-gray-700 mb-2 font-medium">Trash Price</label>
              <input
                name="trash_price"
                type="number"
                value={formData.trash_price}
                onChange={handleChange}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-400 focus:border-gray-400"
                min="0"
                step="0.01"
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {fixedPrices.map(price => (
                  <button
                    key={price}
                    type="button"
                    onClick={() => handlePriceSelect('trash_price', price)}
                    className={`px-3 py-1 text-sm rounded-full border ${formData.trash_price === price ? 'bg-gray-400 text-gray-800 border-gray-400' : 'bg-gray-200 text-gray-700 hover:bg-gray-300 border-gray-300'}`}
                  >
                    ${price}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-gray-700 mb-2 font-medium">Electricity Price</label>
              <input
                name="electricity_price"
                type="number"
                value={formData.electricity_price}
                onChange={handleChange}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-400 focus:border-gray-400"
                min="0"
                step="0.01"
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {fixedPrices.map(price => (
                  <button
                    key={price}
                    type="button"
                    onClick={() => handlePriceSelect('electricity_price', price)}
                    className={`px-3 py-1 text-sm rounded-full border ${formData.electricity_price === price ? 'bg-gray-400 text-gray-800 border-gray-400' : 'bg-gray-200 text-gray-700 hover:bg-gray-300 border-gray-300'}`}
                  >
                    ${price}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-gray-700 mb-2 font-medium">Images (Max 4)</label>
              <button
                type="button"
                onClick={() => setShowImageModal(true)}
                className="w-full p-3 border border-gray-300 rounded-md bg-gray-200 text-gray-800 hover:bg-gray-300 transition-colors"
              >
                Add Images
              </button>
              {formData.image_files.length > 0 && (
                <div className="mt-2">
                  <p className="text-sm text-gray-600">Selected: {formData.image_files.length} image(s)</p>
                </div>
              )}
            </div>
            <div className="md:col-span-2">
              <label className="block text-gray-700 mb-2 font-medium">Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-400 focus:border-gray-400"
                rows="3"
                required
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-gray-700 mb-2 font-medium">Rules (optional)</label>
              <textarea
                name="rules"
                value={formData.rules}
                onChange={handleChange}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-400 focus:border-gray-400"
                rows="2"
              />
            </div>
          </div>
          <div className="mt-6 flex gap-4">
            <button
              type="submit"
              disabled={loading}
              className={`px-6 py-3 rounded-md font-medium ${loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-gray-200 hover:bg-gray-300'} text-gray-800 transition-colors border border-gray-300`}
            >
              {loading ? 'Processing...' : 'Add Property'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFormData({
                  title: '', description: '', address: '', rent_amount: '', number_of_units: 1,
                  water_price: 0, trash_price: 0, electricity_price: 0, rules: '',
                  image_files: [], other_fees: {}
                });
                setImagePreviews([null, null, null, null]);
                setShowPropertyForm(false);
              }}
              className="px-6 py-3 rounded-md font-medium bg-gray-200 hover:bg-gray-300 text-gray-800 transition-colors border border-gray-300"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {showImageModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-gray-300 max-w-lg w-full p-6 flex flex-col max-h-[80vh]">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-lg font-semibold text-gray-700">Select Images</h4>
              <button
                onClick={() => setShowImageModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <div className="grid grid-cols-1 gap-4">
                {['Main Image', 'Additional Image 1', 'Additional Image 2', 'Additional Image 3'].map((label, index) => (
                  <div key={index}>
                    <label className="block text-gray-700 mb-2 font-medium">{label}</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageChange(index, e.target.files[0])}
                      className="w-full p-2 border border-gray-300 rounded-md"
                    />
                    {imagePreviews[index] && (
                      <div className="mt-2">
                        <img
                          src={imagePreviews[index]}
                          alt={`${label} Preview`}
                          className="w-32 h-32 object-cover rounded-md border border-gray-300"
                        />
                        <button
                          type="button"
                          onClick={() => handleImageChange(index, null)}
                          className="mt-1 text-sm text-gray-600 hover:text-gray-800"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImageModal(false)}
                className="px-4 py-2 rounded-md bg-gray-200 text-gray-800 hover:bg-gray-300 border border-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setShowImageModal(false)}
                className="px-4 py-2 rounded-md bg-gray-200 text-gray-800 hover:bg-gray-300 border border-gray-300"
              >
                Save Images
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && selectedProperty && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-gray-300 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-gray-800">{selectedProperty.title} Details</h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              {selectedProperty.images.length > 0 ? (
                <div className="mb-6 rounded-lg overflow-hidden border border-gray-300">
                  <Slider {...sliderSettings(selectedProperty.images.length)}>
                    {selectedProperty.images.map(image => (
                      <div key={image.id}>
                        <img
                          src={image.image}
                          alt={selectedProperty.title}
                          className="w-full h-64 object-cover"
                          onError={(e) => (e.target.src = placeholderImage)}
                        />
                      </div>
                    ))}
                  </Slider>
                </div>
              ) : (
                <div className="w-full h-64 bg-gray-200 flex items-center justify-center rounded-lg mb-6 border border-gray-300">
                  <img src={placeholderImage} alt="No image" className="h-12 w-12" />
                </div>
              )}
              <div className="mb-6">
                <h4 className="font-semibold text-gray-700 mb-3">Property Information</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 p-3 rounded border border-gray-200">
                    <p className="text-xs text-gray-500">Address</p>
                    <p className="font-medium text-sm text-gray-800">{selectedProperty.address}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded border border-gray-200">
                    <p className="text-xs text-gray-500">Rent Amount</p>
                    <p className="font-medium text-sm text-gray-800">${selectedProperty.rent_amount.toFixed(2)}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded border border-gray-200">
                    <p className="text-xs text-gray-500">Number of Units</p>
                    <p className="font-medium text-sm text-gray-800">{selectedProperty.number_of_units}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded border border-gray-200">
                    <p className="text-xs text-gray-500">Available Units</p>
                    <p className="font-medium text-sm text-gray-800">{selectedProperty.availableUnits}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded border border-gray-200">
                    <p className="text-xs text-gray-500">Water Price</p>
                    <p className="font-medium text-sm text-gray-800">${selectedProperty.water_price.toFixed(2)}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded border border-gray-200">
                    <p className="text-xs text-gray-500">Trash Price</p>
                    <p className="font-medium text-sm text-gray-800">${selectedProperty.trash_price.toFixed(2)}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded border border-gray-200">
                    <p className="text-xs text-gray-500">Electricity Price</p>
                    <p className="font-medium text-sm text-gray-800">${selectedProperty.electricity_price.toFixed(2)}</p>
                  </div>
                  {selectedProperty.other_fees && typeof selectedProperty.other_fees === 'object' && Object.keys(selectedProperty.other_fees).length > 0 && (
                    <div className="bg-gray-50 p-3 rounded border border-gray-200">
                      <p className="text-xs text-gray-500">Other Fees</p>
                      <p className="font-medium text-sm text-gray-800">
                        {Object.entries(selectedProperty.other_fees).map(([key, value]) => `${key}: $${value.toFixed(2)}`).join(', ')}
                      </p>
                    </div>
                  )}
                </div>
                <div className="mt-3 bg-gray-50 p-3 rounded border border-gray-200">
                  <p className="text-xs text-gray-500">Description</p>
                  <p className="font-medium text-sm text-gray-800">{selectedProperty.description}</p>
                </div>
                {selectedProperty.rules && (
                  <div className="mt-3 bg-gray-50 p-3 rounded border border-gray-200">
                    <p className="text-xs text-gray-500">Rules</p>
                    <p className="font-medium text-sm text-gray-800">{selectedProperty.rules}</p>
                  </div>
                )}
              </div>
              <div className="mb-6">
                <h4 className="font-semibold text-gray-700 mb-3">Current Tenants</h4>
                {selectedProperty.currentTenants.length === 0 ? (
                  <p className="text-gray-500">No current tenants</p>
                ) : (
                  selectedProperty.currentTenants.map(tenant => (
                    <div key={tenant.id} className="bg-gray-50 p-3 rounded border border-gray-200 mb-2">
                      <p className="font-medium text-sm text-gray-800">{tenant.user_name || tenant.user}</p>
                      <p className="text-xs text-gray-500">Email: {tenant.user}</p>
                      <p className="text-xs text-gray-500">Lease Start: {new Date(tenant.lease_start).toLocaleDateString()}</p>
                      <p className="text-xs text-gray-500">Lease End: {new Date(tenant.lease_end).toLocaleDateString()}</p>
                    </div>
                  ))
                )}
              </div>
              <div>
                <h4 className="font-semibold text-gray-700 mb-3">Previous Tenants</h4>
                {selectedProperty.previousTenants.length === 0 ? (
                  <p className="text-gray-500">No previous tenants</p>
                ) : (
                  selectedProperty.previousTenants.map(tenant => (
                    <div key={tenant.id} className="bg-gray-50 p-3 rounded border border-gray-200 mb-2">
                      <p className="font-medium text-sm text-gray-800">{tenant.user_name || tenant.user}</p>
                      <p className="text-xs text-gray-500">Email: {tenant.user}</p>
                      <p className="text-xs text-gray-500">Lease Start: {new Date(tenant.lease_start).toLocaleDateString()}</p>
                      <p className="text-xs text-gray-500">Lease End: {new Date(tenant.lease_end).toLocaleDateString()}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PropertyManagement;