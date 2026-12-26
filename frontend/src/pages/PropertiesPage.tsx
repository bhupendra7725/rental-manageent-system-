import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../api/client';
import type { FurnishingType, PropertyDoc, PropertyType } from '../api/types';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface PropertiesPageProps {
  createSignal: number;
  onDataChanged: () => void;
}

export function PropertiesPage({ createSignal, onDataChanged }: PropertiesPageProps) {
  const [items, setItems] = useState<PropertyDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    street: '',
    neighborhood: '',
    city: 'San Francisco',
    state: 'CA',
    postalCode: '94107',
    lat: '37.7755',
    lng: '-122.4112',
    propertyType: 'apartment' as PropertyType,
    furnishing: 'unfurnished' as FurnishingType,
    rent: '3200',
    deposit: '3200',
    bedrooms: '1',
    bathrooms: '1',
    areaSqFt: '780',
    amenities: 'parking, laundry, wifi',
  });

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.getMyProperties();
      setItems(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (createSignal > 0) setModalOpen(true);
  }, [createSignal]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const created = await api.createProperty({
        title: form.title,
        description: form.description,
        street: form.street,
        neighborhood: form.neighborhood,
        city: form.city,
        state: form.state,
        postalCode: form.postalCode,
        lat: Number(form.lat),
        lng: Number(form.lng),
        propertyType: form.propertyType,
        furnishing: form.furnishing,
        rent: Number(form.rent),
        deposit: Number(form.deposit),
        bedrooms: Number(form.bedrooms),
        bathrooms: Number(form.bathrooms),
        areaSqFt: Number(form.areaSqFt),
        amenities: form.amenities.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setModalOpen(false);
      setNotice(`Submitted "${created.title}" with isVerified: false. Admin can review it in Verification & Users.`);
      setForm({ ...form, title: '', description: '', street: '', neighborhood: '' });
      await load();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create property.');
    }
  };

  const handleToggle = async (prop: PropertyDoc) => {
    await api.togglePropertyAvailability(prop._id, prop.isAvailable);
    await load();
    onDataChanged();
  };

  const handleDelete = async (prop: PropertyDoc) => {
    await api.deleteProperty(prop._id);
    await load();
    onDataChanged();
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-2.5 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Property</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Coordinates</th>
                <th className="py-2.5 px-4 text-right">Rent</th>
                <th className="py-2.5 px-4">Verification</th>
                <th className="py-2.5 px-4">Availability</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-xs text-slate-400">
                    Loading properties...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    No properties listed yet. Click "Add property" to submit your first unit.
                  </td>
                </tr>
              ) : (
                items.map((prop) => (
                  <tr key={prop._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{prop.title}</p>
                      <p className="text-xs text-slate-500">
                        {prop.address.street}, {prop.address.city}
                      </p>
                      {prop.verificationNote && prop.verificationStatus === 'rejected' && (
                        <p className="text-xs text-red-700 mt-0.5">Note: {prop.verificationNote}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 capitalize">{prop.propertyType}</td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500">
                      {prop.location.coordinates[1].toFixed(4)}, {prop.location.coordinates[0].toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      ${prop.rent.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={prop.verificationStatus} />
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggle(prop)}
                        className="cursor-pointer"
                        title="Toggle availability"
                      >
                        <StatusBadge value={prop.isAvailable ? 'available' : 'terminated'} label={prop.isAvailable ? 'Available' : 'Occupied'} />
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(prop)}
                        aria-label={`Delete ${prop.title}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Submit property listing" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          {error && <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded">{error}</div>}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Rincon Hill Corner One-Bed"
              className="w-full h-9 px-3 text-sm border border-slate-200 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Street address</label>
            <input
              required
              value={form.street}
              onChange={(e) => setForm({ ...form, street: e.target.value })}
              placeholder="455 Main St #8C"
              className="w-full h-9 px-3 text-sm border border-slate-200 rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Neighborhood</label>
              <input
                value={form.neighborhood}
                onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                placeholder="Rincon Hill"
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Latitude</label>
              <input
                required
                type="number"
                step="0.0001"
                value={form.lat}
                onChange={(e) => setForm({ ...form, lat: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Longitude</label>
              <input
                required
                type="number"
                step="0.0001"
                value={form.lng}
                onChange={(e) => setForm({ ...form, lng: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Property type</label>
              <select
                value={form.propertyType}
                onChange={(e) => setForm({ ...form, propertyType: e.target.value as PropertyType })}
                className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
              >
                <option value="apartment">Apartment</option>
                <option value="loft">Loft</option>
                <option value="studio">Studio</option>
                <option value="townhouse">Townhouse</option>
                <option value="house">House</option>
                <option value="commercial">Commercial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Furnishing</label>
              <select
                value={form.furnishing}
                onChange={(e) => setForm({ ...form, furnishing: e.target.value as FurnishingType })}
                className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
              >
                <option value="furnished">Furnished</option>
                <option value="semi-furnished">Semi-furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rent ($)</label>
              <input
                required
                type="number"
                min={1}
                value={form.rent}
                onChange={(e) => setForm({ ...form, rent: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Deposit ($)</label>
              <input
                type="number"
                min={0}
                value={form.deposit}
                onChange={(e) => setForm({ ...form, deposit: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Area (sqft)</label>
              <input
                type="number"
                min={50}
                value={form.areaSqFt}
                onChange={(e) => setForm({ ...form, areaSqFt: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Amenities (CSV)</label>
            <input
              value={form.amenities}
              onChange={(e) => setForm({ ...form, amenities: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-slate-200 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-2.5 text-sm border border-slate-200 rounded"
            />
          </div>
          <p className="text-xs text-slate-500">
            New submissions always save with <span className="font-mono">isVerified: false</span> and require admin approval before appearing in public search.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-9 px-4 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
            >
              Submit for verification
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
