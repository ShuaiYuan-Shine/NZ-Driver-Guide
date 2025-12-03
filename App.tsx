
import React, { useState, useEffect } from 'react';
import { MapPin, Wind, Droplets, ChevronDown, ChevronUp, Loader2, Calendar, Clock, Plus, Search, X, RefreshCw, Sunset, FileText } from 'lucide-react';
import { NZ_CITIES } from './constants';
import { fetchWeatherData, searchCity } from './services/weatherService';
import { WeatherData, City } from './types';
import { WeatherIcon } from './components/WeatherIcon';
import { SwipeableCityCard } from './components/SwipeableCityCard';

const App: React.FC = () => {
  // State for Cities (Persisted)
  const [cities, setCities] = useState<City[]>(() => {
    const saved = localStorage.getItem('kiwicast_cities');
    return saved ? JSON.parse(saved) : NZ_CITIES;
  });

  const [weatherMap, setWeatherMap] = useState<Record<string, WeatherData>>({});
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const [expandedCityId, setExpandedCityId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'hourly' | 'daily'>('hourly');
  
  // Refresh State
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Add City Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Import Itinerary State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Persistence Effect
  useEffect(() => {
    localStorage.setItem('kiwicast_cities', JSON.stringify(cities));
  }, [cities]);

  // Initial Fetch Weather Effect (Loads missing data on mount or when cities change)
  useEffect(() => {
    const loadMissingWeatherData = async () => {
      // Identify cities that don't have weather data yet
      const citiesToFetch = cities.filter(city => !weatherMap[city.id] && !loadingMap[city.id]);
      
      if (citiesToFetch.length === 0) return;

      // Mark as loading
      setLoadingMap(prev => {
        const next = { ...prev };
        citiesToFetch.forEach(c => next[c.id] = true);
        return next;
      });

      // Fetch
      citiesToFetch.forEach(async (city) => {
        try {
          const data = await fetchWeatherData(city.latitude, city.longitude);
          setWeatherMap(prev => ({ ...prev, [city.id]: data }));
        } catch (error) {
          console.error(`Failed to load data for ${city.name}`, error);
        } finally {
          setLoadingMap(prev => {
            const next = { ...prev };
            delete next[city.id];
            return next;
          });
          setLastUpdated(new Date());
        }
      });
    };

    loadMissingWeatherData();
  }, [cities, weatherMap, loadingMap]);

  const handleManualRefresh = async () => {
    if (cities.length === 0) return;
    
    setIsRefreshing(true);
    
    try {
      // Create an array of promises to fetch all cities in parallel
      const promises = cities.map(async (city) => {
        try {
          const data = await fetchWeatherData(city.latitude, city.longitude);
          return { id: city.id, data };
        } catch (error) {
          console.error(`Refresh failed for ${city.name}`, error);
          return null;
        }
      });

      const results = await Promise.all(promises);
      
      // Update state with new data
      setWeatherMap(prev => {
        const next = { ...prev };
        results.forEach(result => {
          if (result) {
            next[result.id] = result.data;
          }
        });
        return next;
      });
      
      setLastUpdated(new Date());
      
    } catch (error) {
      console.error("Global refresh failed", error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const toggleCity = (cityId: string) => {
    if (expandedCityId === cityId) {
      setExpandedCityId(null);
    } else {
      setExpandedCityId(cityId);
      setActiveTab('hourly');
    }
  };

  const handleAddCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setSearchError(null);

    try {
      const city = await searchCity(searchQuery);
      if (city) {
        // Check for duplicates
        if (cities.some(c => c.id === city.id)) {
          setSearchError('City already added');
        } else {
          setCities(prev => [...prev, city]);
          setShowAddModal(false);
          setSearchQuery('');
        }
      } else {
        setSearchError('City not found. Try a major nearby town.');
      }
    } catch (error) {
      setSearchError('Failed to search. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

  // --- Itinerary Parsing Logic ---
  const extractDate = (line: string): string | undefined => {
    // Matches: 2024-05-20, 2024/05/20, 20/05/2024
    const isoDateRegex = /\d{4}[-./]\d{1,2}[-./]\d{1,2}/;
    const shortDateRegex = /\d{1,2}[-./]\d{1,2}[-./]\d{2,4}/;
    // Matches: Feb 5, February 5th, 5 Feb
    const textDateRegex = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s\d{1,2}(st|nd|rd|th)?\b/i;
    const textDateRegex2 = /\b\d{1,2}(st|nd|rd|th)?\s(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/i;

    const match = line.match(isoDateRegex) || line.match(shortDateRegex) || line.match(textDateRegex) || line.match(textDateRegex2);
    return match ? match[0] : undefined;
  };

  const cleanCityName = (line: string, dateStr?: string) => {
    let clean = line;
    if (dateStr) {
      clean = clean.replace(dateStr, '');
    }
    // Remove common travel noise
    const noise = ['flight to', 'drive to', 'arrive in', 'stay in', 'depart', 'train to', 'ferry to', '->', '-', ':'];
    noise.forEach(n => {
      const re = new RegExp(n, 'gi');
      clean = clean.replace(re, ' ');
    });
    return clean.trim();
  };

  const handleProcessItinerary = async () => {
    if (!importText.trim()) return;
    
    setIsImporting(true);
    setImportError(null);
    
    const lines = importText.split('\n').filter(l => l.trim().length > 0);
    const newCities: City[] = [];
    const seenCityIds = new Set<string>();

    try {
      for (const line of lines) {
        // 1. Extract Date
        const dateStr = extractDate(line);
        
        // 2. Extract City Name
        const possibleName = cleanCityName(line, dateStr);
        if (possibleName.length < 2) continue; // Skip if too short

        // 3. Resolve Coordinates
        // Check if we already have it in current list or NZ defaults to save API calls
        let foundCity: City | null = null;
        const allKnownCities = [...cities, ...NZ_CITIES];
        
        const existing = allKnownCities.find(c => c.name.toLowerCase().includes(possibleName.toLowerCase()));
        
        if (existing) {
          foundCity = { ...existing };
        } else {
          // Fetch from API
          foundCity = await searchCity(possibleName);
        }

        if (foundCity) {
          // 4. Deduplication & Badge assignment
          // We only add the city if it hasn't been added to this itinerary yet (First occurrence wins)
          if (!seenCityIds.has(foundCity.id)) {
            seenCityIds.add(foundCity.id);
            newCities.push({
              ...foundCity,
              arrivalDate: dateStr // Attach the parsed date
            });
          }
        }
      }

      if (newCities.length > 0) {
        setCities(newCities);
        setShowImportModal(false);
        setImportText('');
        // This will trigger the effect to fetch weather for new cities
      } else {
        setImportError("Could not identify any valid cities. Please check the format.");
      }

    } catch (e) {
      console.error(e);
      setImportError("Error processing itinerary.");
    } finally {
      setIsImporting(false);
    }
  };

  const handleDeleteCity = (cityId: string) => {
    setCities(prev => prev.filter(c => c.id !== cityId));
    if (expandedCityId === cityId) {
      setExpandedCityId(null);
    }
  };

  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-NZ', {
      hour: 'numeric',
      hour12: true,
    }).format(date);
  };

  const extractTime = (isoString: string) => {
    // Extracts HH:MM from ISO string
    if (!isoString) return "--:--";
    return isoString.split('T')[1];
  };

  const formatLastUpdatedTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-NZ', {
      hour: 'numeric',
      minute: 'numeric',
      hour12: true,
    }).format(date);
  };

  const formatDay = (isoDateString: string, index: number) => {
    if (index === 0) return 'Today';
    if (index === 1) return 'Tomorrow';
    const date = new Date(isoDateString);
    return new Intl.DateTimeFormat('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
  };

  const isRainy = (prob: number) => prob > 30;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12 font-sans overflow-x-hidden">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-sm transition-all">
        <div className="max-w-md mx-auto px-4 py-4 flex items-center justify-between relative">
          <h1 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <span className="bg-teal-600 text-white p-1 rounded">NZ</span> 
            Trip Weather
          </h1>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleManualRefresh}
              disabled={isRefreshing || cities.length === 0}
              className={`p-2 bg-slate-100 text-slate-600 rounded-full hover:bg-slate-200 transition-colors ${isRefreshing ? 'opacity-70 cursor-wait' : ''}`}
              title="Refresh Weather"
            >
              <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={() => setShowImportModal(true)}
              className="p-2 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100 transition-colors"
              title="Import Itinerary"
            >
              <FileText size={20} />
            </button>
            <button 
              onClick={() => setShowAddModal(true)}
              className="p-2 bg-teal-50 text-teal-600 rounded-full hover:bg-teal-100 transition-colors"
              title="Add City"
            >
              <Plus size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-md mx-auto px-4 py-6">
        
        {cities.length === 0 && (
          <div className="text-center py-12 text-slate-400">
             <p>No cities added.</p>
             <div className="flex gap-4 justify-center mt-6">
                <button 
                  onClick={() => setShowAddModal(true)}
                  className="px-4 py-2 bg-teal-50 text-teal-700 rounded-lg font-medium text-sm"
                >
                  Add City
                </button>
                <button 
                   onClick={() => setShowImportModal(true)}
                   className="px-4 py-2 bg-indigo-50 text-indigo-700 rounded-lg font-medium text-sm"
                 >
                   Import Itinerary
                 </button>
             </div>
          </div>
        )}

        {cities.map((city) => {
          const weather = weatherMap[city.id];
          const isLoading = loadingMap[city.id] || !weather;
          const isExpanded = expandedCityId === city.id;
          
          // Data for collapsed card
          const current = weather?.hourly[0];
          const todayDaily = weather?.daily[0];
          const sunsetTime = todayDaily ? extractTime(todayDaily.sunset) : '--:--';
          
          // Drone logic
          const windSpeed = current ? Math.round(current.windSpeed) : 0;
          const isGoodFly = windSpeed < 30;

          return (
            <SwipeableCityCard 
              key={city.id} 
              onDelete={() => handleDeleteCity(city.id)}
              onClick={() => toggleCity(city.id)}
              isExpanded={isExpanded}
            >
              <div 
                className={`
                  bg-white rounded-xl shadow-sm transition-all duration-300
                  ${isExpanded ? 'ring-2 ring-teal-500 shadow-md' : 'hover:bg-slate-50'}
                `}
              >
                {/* Card Header / Summary */}
                <div 
                  className="w-full px-5 py-4 flex flex-col gap-3"
                >
                  {/* Top Row: City + Temp/Icon */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className={`p-2 rounded-lg shrink-0 ${isExpanded ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-600'}`}>
                        <MapPin size={20} />
                      </div>
                      <div className="flex flex-col overflow-hidden">
                        <span className="text-lg font-bold text-slate-800 truncate">{city.name}</span>
                        {city.arrivalDate && (
                          <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded w-fit">
                            Arr: {city.arrivalDate}
                          </span>
                        )}
                      </div>
                    </div>

                    {isLoading ? (
                      <Loader2 className="animate-spin text-teal-500 w-5 h-5" />
                    ) : (
                      <div className="flex items-center gap-3 shrink-0">
                         <div className="text-2xl font-bold leading-none">{Math.round(current!.temperature)}°</div>
                         <div className="w-8 h-8 text-slate-600">
                            <WeatherIcon code={current!.weatherCode} className="w-full h-full" />
                         </div>
                         {isExpanded ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
                      </div>
                    )}
                  </div>

                  {/* Bottom Row: Sunset + Drone Info */}
                  {!isLoading && (
                    <div className="flex items-center justify-between pt-1 border-t border-slate-50 mt-1">
                      {/* Left: Sunset */}
                      <div className="flex items-center gap-1.5 text-sm text-slate-500">
                        <Sunset size={16} className="text-orange-400" />
                        <span className="font-medium">Sunset {sunsetTime}</span>
                      </div>

                      {/* Right: Drone Status */}
                      <div className="flex items-center gap-2 text-sm">
                         <div className="flex items-center gap-1 text-slate-500">
                            <Wind size={14} />
                            <span>{windSpeed} km/h</span>
                         </div>
                         <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                           isGoodFly 
                             ? 'bg-green-100 text-green-700 border border-green-200' 
                             : 'bg-red-100 text-red-700 border border-red-200'
                         }`}>
                           {isGoodFly ? 'GOOD FLY' : 'NOT FLY'}
                         </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Expanded Content */}
                {isExpanded && weather && (
                  <div className="border-t border-slate-100 bg-slate-50">
                    {/* Tab Navigation */}
                    <div className="flex border-b border-slate-200">
                      <button
                        onClick={(e) => { e.stopPropagation(); setActiveTab('hourly'); }}
                        className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
                          activeTab === 'hourly' 
                            ? 'text-teal-700 border-b-2 border-teal-600 bg-teal-50/50' 
                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Clock size={16} />
                        Next 24 Hours
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setActiveTab('daily'); }}
                        className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
                          activeTab === 'daily' 
                            ? 'text-teal-700 border-b-2 border-teal-600 bg-teal-50/50' 
                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Calendar size={16} />
                        Next 7 Days
                      </button>
                    </div>

                    {/* Tab Content: Hourly */}
                    {activeTab === 'hourly' && (
                      <div className="animate-in fade-in duration-300">
                        <div className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider flex justify-between">
                          <span>Hourly Breakdown</span>
                          <span className="text-rose-500 flex items-center gap-1">
                            <Droplets size={12} /> High Rain {'>'} 30%
                          </span>
                        </div>
                        
                        <div className="divide-y divide-slate-100">
                          {weather.hourly.map((hour, idx) => {
                            const rainAlert = isRainy(hour.rainProbability);
                            return (
                              <div 
                                key={idx} 
                                className={`
                                  flex items-center justify-between px-5 py-3 
                                  ${rainAlert ? 'bg-rose-50' : ''}
                                `}
                              >
                                <div className="w-16 text-sm font-medium text-slate-600">
                                  {idx === 0 ? 'Now' : formatTime(hour.time)}
                                </div>
                                
                                <div className="flex-1 flex items-center gap-3">
                                  <WeatherIcon code={hour.weatherCode} className="w-5 h-5 text-slate-500" />
                                  <span className="text-sm font-bold text-slate-800 w-8 text-center">
                                    {Math.round(hour.temperature)}°
                                  </span>
                                </div>

                                <div className="flex items-center gap-4 text-sm">
                                  <div className={`flex items-center gap-1 w-16 justify-end ${rainAlert ? 'text-rose-600 font-bold' : 'text-slate-400'}`}>
                                    <Droplets size={14} />
                                    <span>{hour.rainProbability}%</span>
                                  </div>
                                  <div className="flex items-center gap-1 w-16 justify-end text-slate-400">
                                    <Wind size={14} />
                                    <span>{Math.round(hour.windSpeed)}</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Tab Content: Daily */}
                    {activeTab === 'daily' && (
                      <div className="animate-in fade-in duration-300">
                        <div className="divide-y divide-slate-100">
                          {weather.daily.map((day, idx) => (
                            <div key={idx} className="flex items-center justify-between px-5 py-4 hover:bg-slate-100 transition-colors">
                              <div className="w-32">
                                <div className="text-sm font-bold text-slate-700">
                                  {formatDay(day.date, idx)}
                                </div>
                              </div>

                              <div className="flex items-center justify-center w-10">
                                <WeatherIcon code={day.weatherCode} className="w-6 h-6 text-slate-600" />
                              </div>

                              <div className="flex items-center gap-1 w-16 justify-end text-slate-500 text-sm">
                                <Droplets size={14} className={day.rainProbabilityMax > 50 ? 'text-blue-500' : 'text-slate-300'} />
                                <span className={day.rainProbabilityMax > 50 ? 'font-bold text-blue-600' : ''}>{day.rainProbabilityMax}%</span>
                              </div>

                              <div className="flex gap-2 w-24 justify-end text-sm">
                                <span className="font-bold text-slate-800">{Math.round(day.maxTemp)}°</span>
                                <span className="text-slate-400">/</span>
                                <span className="text-slate-500">{Math.round(day.minTemp)}°</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </SwipeableCityCard>
          );
        })}

        <div className="text-center pt-8 pb-4">
           <p className="text-xs text-slate-400">
             Last updated: {formatLastUpdatedTime(lastUpdated)}<br/>
             Safe travels! Data via Open-Meteo
           </p>
        </div>
      </main>

      {/* Add City Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-xl overflow-hidden animate-in slide-in-from-bottom duration-300">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-slate-800">Add Destination</h3>
                <button 
                  onClick={() => setShowAddModal(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X size={24} />
                </button>
              </div>
              
              <form onSubmit={handleAddCity}>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-3 text-slate-400" size={20} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="E.g. Rotorua, Napier..."
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-slate-800 placeholder-slate-400"
                    autoFocus
                  />
                </div>
                
                {searchError && (
                  <p className="text-rose-500 text-sm mb-3 px-1">{searchError}</p>
                )}

                <button
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="w-full bg-teal-600 text-white py-3 rounded-xl font-bold hover:bg-teal-700 active:bg-teal-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSearching ? <Loader2 className="animate-spin" /> : 'Search & Add'}
                </button>
              </form>
            </div>
            <div className="bg-slate-50 px-6 py-4 text-xs text-slate-500 border-t border-slate-100">
              Tips: Use specific names. This searches global data, so adding "NZ" might help (e.g. "Nelson NZ").
            </div>
          </div>
        </div>
      )}

      {/* Import Itinerary Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-xl overflow-hidden animate-in slide-in-from-bottom duration-300">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-slate-800">Import Itinerary</h3>
                <button 
                  onClick={() => setShowImportModal(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X size={24} />
                </button>
              </div>
              
              <div className="mb-4">
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Paste itinerary here...&#10;2026/2/3 Auckland&#10;Feb 5 Queenstown&#10;Feb 7 Wanaka"
                  className="w-full h-32 p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm text-slate-800 placeholder-slate-400 resize-none"
                />
              </div>
              
              {importError && (
                <p className="text-rose-500 text-sm mb-3 px-1">{importError}</p>
              )}

              <button
                onClick={handleProcessItinerary}
                disabled={isImporting || !importText.trim()}
                className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 active:bg-indigo-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isImporting ? <Loader2 className="animate-spin" /> : 'Process & Import'}
              </button>
            </div>
            <div className="bg-slate-50 px-6 py-4 text-xs text-slate-500 border-t border-slate-100">
              Paste your schedule. We'll automatically detect dates and city names to sort your dashboard.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
