import React, { useEffect, useState } from 'react';
import { Building2, Flag, Search } from 'lucide-react';
import { api } from '../api/client';
import type { PropertyDoc, PropertySearchParams } from '../api/types';
import { GeoRadiusMap } from '../components/GeoRadiusMap';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

const AMENITY_OPTIONS = ['parking', 'laundry', 'gym', 'elevator', 'wifi', 'dishwasher', 'garden', 'balcony', 'pet_friendly', 'security'];

export function SearchPage() {
  const [params, setParams] = useState<PropertySearchParams>({
    q: '',
    lat: 37.7749,
    lng: -122.4194,
    radius: 6,
    minRent: '',
    maxRent: '',
    propertyType: '',
    furnishing: '',
    amenities: [],
    sortBy: 'newest',
    page: 1,
    limit: 12,
  });

  const [results, setResults] = useState<PropertyDoc[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<PropertyDoc | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [notice, setNotice] = useState('');

  const runSearch = async (nextParams = params) => {
    setLoading(true);
    try {
      const res = await api.searchProperties(nextParams);
      setResults(res.data);
      setTotal(res.pagination.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch(params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleAmenity = (amenity: string) => {
    const current = params.amenities || [];
    const next = current.includes(amenity) ? current.filter((a) => a !== amenity) : [...current, amenity];
    const updated = { ...params, amenities: next, page: 1 };
    setParams(updated);
    runSearch(updated);
  };

  const handleRecenter = (lat: number, lng: number) => {
    const updated = { ...params, lat, lng, page: 1 };
    setParams(updated);
    runSearch(updated);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    await api.createReport({
      targetType: 'property',
      targetId: reportTarget._id,
      reason: reportReason,
      details: reportDetails,
    });
    setNotice(`Report filed for "${reportTarget.title}". Visible in Reports and Database Explorer.`);
    setReportTarget(null);
    setReportReason('');
    setReportDetails('');
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="px-4 py-2.5 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-emerald-700 hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Compact single-surface search filter panel */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(params);
        }}
        className="bg-white border border-slate-200 rounded-md p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="search-q">
              Keyword / neighborhood
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                id="search-q"
                type="text"
                value={params.q || ''}
                onChange={(e) => setParams({ ...params, q: e.target.value })}
                placeholder="SoMa, loft, Fillmore..."
                className="w-full h-9 pl-8 pr-3 text-sm bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="search-type">
              Property type
            </label>
            <select
              id="search-type"
              value={params.propertyType || ''}
              onChange={(e) => setParams({ ...params, propertyType: e.target.value })}
              className="w-full h-9 px-2.5 text-sm bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
            >
              <option value="">All types</option>
              <option value="apartment">Apartment</option>
              <option value="loft">Loft</option>
              <option value="studio">Studio</option>
              <option value="townhouse">Townhouse</option>
              <option value="house">House</option>
              <option value="commercial">Commercial</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="search-furnishing">
              Furnishing
            </label>
            <select
              id="search-furnishing"
              value={params.furnishing || ''}
              onChange={(e) => setParams({ ...params, furnishing: e.target.value })}
              className="w-full h-9 px-2.5 text-sm bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
            >
              <option value="">Any</option>
              <option value="furnished">Furnished</option>
              <option value="semi-furnished">Semi-furnished</option>
              <option value="unfurnished">Unfurnished</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="search-min">
              Min / Max rent
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="search-min"
                type="number"
                min={0}
                placeholder="Min"
                value={params.minRent ?? ''}
                onChange={(e) => setParams({ ...params, minRent: e.target.value === '' ? '' : Number(e.target.value) })}
                className="w-1/2 h-9 px-2 text-sm font-mono tabular-nums border border-slate-200 rounded focus:outline-none focus:border-slate-900"
              />
              <input
                aria-label="Max rent"
                type="number"
                min={0}
                placeholder="Max"
                value={params.maxRent ?? ''}
                onChange={(e) => setParams({ ...params, maxRent: e.target.value === '' ? '' : Number(e.target.value) })}
                className="w-1/2 h-9 px-2 text-sm font-mono tabular-nums border border-slate-200 rounded focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="search-sort">
              Sort by
            </label>
            <select
              id="search-sort"
              value={params.sortBy || 'newest'}
              onChange={(e) => {
                const updated = { ...params, sortBy: e.target.value };
                setParams(updated);
                runSearch(updated);
              }}
              className="w-full h-9 px-2.5 text-sm bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
            >
              <option value="newest">Newest verified</option>
              <option value="rent_asc">Rent: low to high</option>
              <option value="rent_desc">Rent: high to low</option>
              <option value="area_desc">Largest area</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-100 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="search-lat">
              Latitude
            </label>
            <input
              id="search-lat"
              type="number"
              step="0.0001"
              value={params.lat ?? ''}
              onChange={(e) => setParams({ ...params, lat: e.target.value === '' ? '' : Number(e.target.value) })}
              className="w-full h-9 px-2.5 text-xs font-mono tabular-nums border border-slate-200 rounded"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="search-lng">
              Longitude
            </label>
            <input
              id="search-lng"
              type="number"
              step="0.0001"
              value={params.lng ?? ''}
              onChange={(e) => setParams({ ...params, lng: e.target.value === '' ? '' : Number(e.target.value) })}
              className="w-full h-9 px-2.5 text-xs font-mono tabular-nums border border-slate-200 rounded"
            />
          </div>
          <div className="md:col-span-4">
            <label className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1" htmlFor="search-radius">
              <span>Search radius</span>
              <span className="font-mono tabular-nums text-slate-900">{params.radius} km</span>
            </label>
            <input
              id="search-radius"
              type="range"
              min={1}
              max={25}
              step={0.5}
              value={params.radius || 6}
              onChange={(e) => {
                const updated = { ...params, radius: Number(e.target.value) };
                setParams(updated);
                runSearch(updated);
              }}
              className="w-full accent-slate-900"
            />
          </div>
          <div className="md:col-span-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                const reset: PropertySearchParams = {
                  q: '',
                  lat: 37.7749,
                  lng: -122.4194,
                  radius: 10,
                  minRent: '',
                  maxRent: '',
                  propertyType: '',
                  furnishing: '',
                  amenities: [],
                  sortBy: 'newest',
                  page: 1,
                  limit: 12,
                };
                setParams(reset);
                runSearch(reset);
              }}
              className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              Reset
            </button>
            <button
              type="submit"
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
            >
              Apply filters
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-xs text-slate-500 mr-1">Amenities:</span>
          {AMENITY_OPTIONS.map((amenity) => {
            const active = (params.amenities || []).includes(amenity);
            return (
              <button
                key={amenity}
                type="button"
                onClick={() => toggleAmenity(amenity)}
                className={`px-2.5 py-1 text-xs rounded border transition-colors cursor-pointer capitalize ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {amenity.replace('_', ' ')}
              </button>
            );
          })}
        </div>
      </form>

      <GeoRadiusMap
        centerLat={Number(params.lat) || 37.7749}
        centerLng={Number(params.lng) || -122.4194}
        radiusKm={Number(params.radius) || 6}
        properties={results}
        selectedId={selectedId}
        onSelectProperty={setSelectedId}
        onRecenter={handleRecenter}
      />

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing <strong className="font-mono tabular-nums text-slate-900">{total}</strong> verified &amp; available listing{total === 1 ? '' : 's'}
        </span>
        <span className="font-mono">isVerified: true · isAvailable: true</span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 bg-white border border-slate-200 rounded-md animate-pulse" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No verified properties match this radius and filter set.</p>
          <p className="text-xs text-slate-500">Increase the search radius or clear amenity filters to see more listings.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {results.map((prop) => {
            const active = selectedId === prop._id;
            return (
              <article
                key={prop._id}
                onClick={() => setSelectedId(prop._id)}
                className={`bg-white border rounded-md overflow-hidden flex flex-col transition-colors cursor-pointer ${
                  active ? 'border-slate-900' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative flex items-center justify-center">
                  {prop.images?.[0] ? (
                    <img
                      src={prop.images[0]}
                      alt={prop.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Building2 className="w-8 h-8 text-slate-300" />
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 leading-snug">{prop.title}</h3>
                      <span className="text-sm font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                        ${prop.rent.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {prop.address.street}, {prop.address.neighborhood || prop.address.city}
                    </p>
                    <p className="text-xs text-slate-600">
                      {prop.propertyType.charAt(0).toUpperCase() + prop.propertyType.slice(1)} · {prop.furnishing} ·{' '}
                      <span className="font-mono tabular-nums">
                        {prop.bedrooms} bd / {prop.bathrooms} ba / {prop.areaSqFt} sqft
                      </span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge value="verified" />
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {prop.location.coordinates[1].toFixed(3)}, {prop.location.coordinates[0].toFixed(3)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setReportTarget(prop);
                      }}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                    >
                      <Flag className="w-3 h-3" />
                      Report
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(reportTarget)} title="Report listing issue" onClose={() => setReportTarget(null)}>
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <p className="text-xs text-slate-600">
            Target: <strong className="text-slate-900">{reportTarget?.title}</strong>
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="rpt-reason">
              Reason
            </label>
            <input
              id="rpt-reason"
              type="text"
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Misrepresented rent or floor area"
              className="w-full h-9 px-3 text-sm border border-slate-200 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="rpt-details">
              Details
            </label>
            <textarea
              id="rpt-details"
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Provide supporting facts for admin review..."
              className="w-full p-3 text-sm border border-slate-200 rounded"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportTarget(null)}
              className="h-9 px-4 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
            >
              Submit report
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
