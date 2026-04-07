import React, { useState, useEffect } from 'react';
import { Map as MapIcon, Navigation, Clock, Shield, AlertTriangle, Car, User, Bike } from 'lucide-react';
import toast from 'react-hot-toast';
import { getToken } from '../../utils/auth';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons in Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const SafeRoute = () => {
  const [formData, setFormData] = useState({
    startLocation: '',
    endLocation: '',
    transportMode: 'walking'
  });
  const [isLoading, setIsLoading] = useState(false);
  const [routes, setRoutes] = useState([]);
  const [mostUsedRoute, setMostUsedRoute] = useState(null);
  const [selectedRoute, setSelectedRoute] = useState(null);

  const transportModes = [
    { id: 'walking', name: 'Walking', icon: <User className="w-5 h-5" />, time: '25 min' },
    { id: 'bike', name: 'Bicycle', icon: <Bike className="w-5 h-5" />, time: '12 min' },
    { id: 'car', name: 'Car', icon: <Car className="w-5 h-5" />, time: '8 min' }
  ];

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  // On form submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setRoutes([]);
    setMostUsedRoute(null);

    try {
      const response = await fetch(`${API_BASE}/api/navigation/find-routes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          source: formData.startLocation,
          destination: formData.endLocation,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || result.message || 'Failed to fetch routes');
      }

      if (!result.success || !result.data || !Array.isArray(result.data)) {
        throw new Error('Invalid response format from server');
      }

      // Transform Gemini API response to match UI format
      const transformedRoutes = result.data.map((route, index) => {
        // Convert safety_score (1-10) to percentage (10-100%)
        const safetyScore = Math.round((route.safety_score / 10) * 100);
        
        // Determine risk level based on safety score
        let riskLevel = 'High';
        if (safetyScore >= 80) riskLevel = 'Low';
        else if (safetyScore >= 60) riskLevel = 'Medium';

        // Build route steps from coordinates and waypoint information
        const steps = [];
        if (route.source?.name) {
          steps.push(`Start from ${route.source.name} (${route.source.lat?.toFixed(4)}, ${route.source.lng?.toFixed(4)})`);
        }
        if (route.waypoint?.name) {
          steps.push(`Pass through ${route.waypoint.name} (${route.waypoint.lat?.toFixed(4)}, ${route.waypoint.lng?.toFixed(4)})`);
        }
        if (route.destination?.name) {
          steps.push(`Arrive at ${route.destination.name} (${route.destination.lat?.toFixed(4)}, ${route.destination.lng?.toFixed(4)})`);
        }
        // If no waypoint, create a generic step
        if (steps.length === 2) {
          steps.splice(1, 0, 'Follow the main route');
        }

        return {
          id: index + 1,
          name: route.route_name || `Route ${index + 1}`,
          description: route.reason_for_recommendation || 'AI-analyzed safe route',
          duration: route.duration || 'N/A',
          distance: route.distance || 'N/A',
          safetyScore: safetyScore,
          riskLevel: riskLevel,
          color: route.is_recommended ? 'green' : riskLevel === 'Low' ? 'blue' : riskLevel === 'Medium' ? 'yellow' : 'red',
          isRecommended: route.is_recommended || false,
          popularityScore: route.popularity_score || 0,
          steps: steps.length > 0 ? steps : ['Route details available'],
          source: {
            name: route.source?.name || formData.startLocation,
            lat: route.source?.lat || 0,
            lng: route.source?.lng || 0
          },
          waypoint: {
            name: route.waypoint?.name || 'Waypoint',
            lat: route.waypoint?.lat || 0,
            lng: route.waypoint?.lng || 0
          },
          destination: {
            name: route.destination?.name || formData.endLocation,
            lat: route.destination?.lat || 0,
            lng: route.destination?.lng || 0
          },
        };
      });

      // Sort routes: recommended (most used) first, then by popularity, then by safety score
      transformedRoutes.sort((a, b) => {
        if (a.isRecommended && !b.isRecommended) return -1;
        if (!a.isRecommended && b.isRecommended) return 1;
        if (a.popularityScore !== b.popularityScore) return b.popularityScore - a.popularityScore;
        return b.safetyScore - a.safetyScore;
      });

      setRoutes(transformedRoutes);
      
      // Store most used route info
      if (result.most_used_route) {
        setMostUsedRoute(result.most_used_route);
        toast.success(
          `Found ${transformedRoutes.length} route(s)! Most used: ${result.most_used_route.route_name}`,
          { duration: 5000 }
        );
      } else {
        // Fallback: use the recommended route as most used
        const recommended = transformedRoutes.find(r => r.isRecommended);
        if (recommended) {
          setMostUsedRoute({
            source: recommended.source,
            waypoint: recommended.waypoint,
            destination: recommended.destination,
            route_name: recommended.name,
            popularity_score: recommended.popularityScore
          });
        }
        toast.success(`Found ${transformedRoutes.length} route(s)!`);
      }
    } catch (error) {
      console.error('Error fetching routes:', error);
      toast.error(error.message || 'Failed to calculate routes. Please try again.');
      setRoutes([]);
    } finally {
      setIsLoading(false);
    }
  };

  const getSafetyColor = (score) => {
    if (score >= 90) return 'text-green-600 bg-green-50';
    if (score >= 70) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const getRiskColor = (level) => {
    if (level === 'Low') return 'text-green-600';
    if (level === 'Medium') return 'text-yellow-600';
    return 'text-red-600';
  };

  const handleUseRoute = (route) => {
    setSelectedRoute(route);
    toast.success(`Route "${route.name}" is now active on the map!`);
  };

  // Get map center and bounds based on selected route or all routes
  const getMapCenter = () => {
    if (selectedRoute) {
      return [selectedRoute.source.lat, selectedRoute.source.lng];
    }
    if (routes.length > 0 && routes[0].source.lat) {
      return [routes[0].source.lat, routes[0].source.lng];
    }
    return [19.0760, 72.8777]; // Default Mumbai coordinates
  };

  // Get route polyline coordinates
  const getRoutePolyline = (route) => {
    if (!route || !route.source || !route.destination) return [];
    const points = [
      [route.source.lat, route.source.lng]
    ];
    if (route.waypoint && route.waypoint.lat && route.waypoint.lng) {
      points.push([route.waypoint.lat, route.waypoint.lng]);
    }
    points.push([route.destination.lat, route.destination.lng]);
    return points;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Safe Route Navigation</h1>
          <p className="text-gray-600">Find the safest path to your destination with AI-powered risk analysis</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Route Form */}
          <div className="lg:col-span-1">
            <div className="card">
              <h2 className="text-xl font-semibold text-gray-900 mb-6">Plan Your Route</h2>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Starting Point
                  </label>
                  <input
                    type="text"
                    name="startLocation"
                    value={formData.startLocation}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="Enter starting location"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Destination
                  </label>
                  <input
                    type="text"
                    name="endLocation"
                    value={formData.endLocation}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="Enter destination"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Transport Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {transportModes.map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, transportMode: mode.id })}
                        className={`p-3 rounded-lg border-2 transition-colors duration-200 ${
                          formData.transportMode === mode.id
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex flex-col items-center space-y-1">
                          {mode.icon}
                          <span className="text-xs font-medium">{mode.name}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full btn-primary py-3 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Calculating Routes...' : 'Find Safe Route'}
                </button>
              </form>

              {/* Safety Tips */}
              <div className="mt-8 pt-6 border-t border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Safety Tips</h3>
                <div className="space-y-3">
                  <div className="flex items-start space-x-3">
                    <Shield className="w-5 h-5 text-blue-600 mt-0.5" />
                    <p className="text-sm text-gray-600">Stay in well-lit areas when walking at night</p>
                  </div>
                  <div className="flex items-start space-x-3">
                    <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5" />
                    <p className="text-sm text-gray-600">Avoid isolated areas and shortcuts</p>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Navigation className="w-5 h-5 text-green-600 mt-0.5" />
                    <p className="text-sm text-gray-600">Share your route with trusted contacts</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Map and Routes */}
          <div className="lg:col-span-2 space-y-6">
            {/* Interactive Map */}
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <h2 className="text-xl font-semibold text-gray-900">
                    {selectedRoute ? `Route: ${selectedRoute.name}` : 'Safety Map'}
                  </h2>
                  {selectedRoute && (
                    <button
                      onClick={() => {
                        setSelectedRoute(null);
                        toast.info('Showing all routes');
                      }}
                      className="text-xs text-gray-600 hover:text-gray-900 underline"
                    >
                      Show All Routes
                    </button>
                  )}
                </div>
                <div className="flex items-center space-x-4 text-sm">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                    <span>Safe Zone</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                    <span>Medium Risk</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                    <span>High Risk</span>
                  </div>
                </div>
              </div>
              <div className="rounded-lg h-96 overflow-hidden border border-gray-200">
                {routes.length > 0 || selectedRoute ? (
                  <MapContainer
                    center={getMapCenter()}
                    zoom={selectedRoute ? 13 : 12}
                    style={{ height: '100%', width: '100%' }}
                    scrollWheelZoom={true}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    
                    {/* Display selected route or all routes */}
                    {selectedRoute ? (
                      <>
                        {/* Selected Route Markers */}
                        <Marker position={[selectedRoute.source.lat, selectedRoute.source.lng]}>
                          <Popup>
                            <div className="text-sm">
                              <strong>Start:</strong> {selectedRoute.source.name}
                              <br />
                              <span className="text-xs text-gray-600">
                                {selectedRoute.source.lat.toFixed(4)}, {selectedRoute.source.lng.toFixed(4)}
                              </span>
                            </div>
                          </Popup>
                        </Marker>
                        
                        {selectedRoute.waypoint && selectedRoute.waypoint.lat && (
                          <Marker position={[selectedRoute.waypoint.lat, selectedRoute.waypoint.lng]}>
                            <Popup>
                              <div className="text-sm">
                                <strong>Waypoint:</strong> {selectedRoute.waypoint.name}
                                <br />
                                <span className="text-xs text-gray-600">
                                  {selectedRoute.waypoint.lat.toFixed(4)}, {selectedRoute.waypoint.lng.toFixed(4)}
                                </span>
                              </div>
                            </Popup>
                          </Marker>
                        )}
                        
                        <Marker position={[selectedRoute.destination.lat, selectedRoute.destination.lng]}>
                          <Popup>
                            <div className="text-sm">
                              <strong>Destination:</strong> {selectedRoute.destination.name}
                              <br />
                              <span className="text-xs text-gray-600">
                                {selectedRoute.destination.lat.toFixed(4)}, {selectedRoute.destination.lng.toFixed(4)}
                              </span>
                            </div>
                          </Popup>
                        </Marker>
                        
                        {/* Selected Route Polyline */}
                        <Polyline
                          positions={getRoutePolyline(selectedRoute)}
                          color={selectedRoute.isRecommended ? '#10b981' : '#3b82f6'}
                          weight={4}
                          opacity={0.7}
                        />
                      </>
                    ) : (
                      <>
                        {/* Show all routes with different colors */}
                        {routes.map((route, index) => {
                          const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
                          const routeColor = route.isRecommended ? '#10b981' : colors[index % colors.length];
                          
                          return (
                            <React.Fragment key={route.id}>
                              <Marker position={[route.source.lat, route.source.lng]}>
                                <Popup>
                                  <div className="text-sm">
                                    <strong>Start:</strong> {route.source.name}
                                    <br />
                                    <span className="text-xs">{route.name}</span>
                                  </div>
                                </Popup>
                              </Marker>
                              
                              {route.waypoint && route.waypoint.lat && (
                                <Marker position={[route.waypoint.lat, route.waypoint.lng]}>
                                  <Popup>
                                    <div className="text-sm">
                                      <strong>Waypoint:</strong> {route.waypoint.name}
                                      <br />
                                      <span className="text-xs">{route.name}</span>
                                    </div>
                                  </Popup>
                                </Marker>
                              )}
                              
                              <Marker position={[route.destination.lat, route.destination.lng]}>
                                <Popup>
                                  <div className="text-sm">
                                    <strong>Destination:</strong> {route.destination.name}
                                    <br />
                                    <span className="text-xs">{route.name}</span>
                                  </div>
                                </Popup>
                              </Marker>
                              
                              <Polyline
                                positions={getRoutePolyline(route)}
                                color={routeColor}
                                weight={route.isRecommended ? 4 : 3}
                                opacity={route.isRecommended ? 0.8 : 0.5}
                              />
                            </React.Fragment>
                          );
                        })}
                      </>
                    )}
                  </MapContainer>
                ) : (
                  <div className="bg-gray-100 h-full flex items-center justify-center">
                    <div className="text-center">
                      <MapIcon className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600">Interactive safety map with route visualization</p>
                      <p className="text-sm text-gray-500 mt-2">Routes will appear here after calculation</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Most Used Route Highlight */}
            {mostUsedRoute && routes.length > 0 && (
              <div className="card bg-gradient-to-r from-green-50 to-blue-50 border-2 border-green-400">
                <div className="flex items-center space-x-2 mb-3">
                  <Shield className="w-5 h-5 text-green-600" />
                  <h2 className="text-xl font-semibold text-gray-900">Most Frequently Used Route</h2>
                </div>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium text-gray-700">Route:</span> {mostUsedRoute.route_name}
                    {mostUsedRoute.popularity_score && (
                      <span className="ml-2 text-xs text-gray-600">(Popularity: {mostUsedRoute.popularity_score}/10)</span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="font-medium">Source:</span>
                      <div className="text-gray-600">
                        {mostUsedRoute.source?.lat ? `${mostUsedRoute.source.lat.toFixed(4)}, ${mostUsedRoute.source.lng.toFixed(4)}` : 'N/A'}
                      </div>
                    </div>
                    <div>
                      <span className="font-medium">Waypoint:</span>
                      <div className="text-gray-600">
                        {mostUsedRoute.waypoint?.lat ? `${mostUsedRoute.waypoint.lat.toFixed(4)}, ${mostUsedRoute.waypoint.lng.toFixed(4)}` : 'N/A'}
                      </div>
                    </div>
                    <div>
                      <span className="font-medium">Destination:</span>
                      <div className="text-gray-600">
                        {mostUsedRoute.destination?.lat ? `${mostUsedRoute.destination.lat.toFixed(4)}, ${mostUsedRoute.destination.lng.toFixed(4)}` : 'N/A'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Route Results */}
            {routes.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-semibold text-gray-900">All Available Routes</h2>
                {routes.map((route) => (
                  <div 
                    key={route.id} 
                    className={`card hover:shadow-lg transition-shadow duration-200 ${
                      route.isRecommended ? 'border-2 border-green-500 bg-green-50' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-lg font-semibold text-gray-900">
                            {route.name}
                            {route.isRecommended && (
                              <span className="ml-2 px-2 py-1 bg-green-600 text-white text-xs font-medium rounded-full">
                                ⭐ Recommended
                              </span>
                            )}
                          </h3>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getSafetyColor(route.safetyScore)}`}>
                            {route.safetyScore}% Safe
                          </span>
                        </div>
                        <p className="text-gray-600 mb-3">{route.description}</p>
                        
                        <div className="grid grid-cols-3 gap-4 mb-4">
                          <div className="flex items-center space-x-2">
                            <Clock className="w-4 h-4 text-gray-400" />
                            <span className="text-sm text-gray-600">{route.duration}</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Navigation className="w-4 h-4 text-gray-400" />
                            <span className="text-sm text-gray-600">{route.distance}</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Shield className="w-4 h-4 text-gray-400" />
                            <span className={`text-sm font-medium ${getRiskColor(route.riskLevel)}`}>
                              {route.riskLevel} Risk
                            </span>
                          </div>
                        </div>

                        {/* Coordinates Display */}
                        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                          <h4 className="text-xs font-medium text-gray-700 mb-2">Route Coordinates:</h4>
                          <div className="space-y-1 text-xs text-gray-600">
                            <div>
                              <span className="font-medium">Source:</span> {route.source.lat.toFixed(4)}, {route.source.lng.toFixed(4)}
                            </div>
                            <div>
                              <span className="font-medium">Waypoint:</span> {route.waypoint.lat.toFixed(4)}, {route.waypoint.lng.toFixed(4)}
                            </div>
                            <div>
                              <span className="font-medium">Destination:</span> {route.destination.lat.toFixed(4)}, {route.destination.lng.toFixed(4)}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <h4 className="text-sm font-medium text-gray-900">Route Steps:</h4>
                          <ol className="list-decimal list-inside space-y-1 text-sm text-gray-600">
                            {route.steps.map((step, index) => (
                              <li key={index}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    </div>

                    <div className="flex space-x-3">
                      <button 
                        onClick={() => handleUseRoute(route)}
                        className={`btn-primary flex-1 ${
                          selectedRoute?.id === route.id ? 'bg-green-600 hover:bg-green-700' : ''
                        }`}
                      >
                        {selectedRoute?.id === route.id ? '✓ Active Route' : 'Use This Route'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SafeRoute;
