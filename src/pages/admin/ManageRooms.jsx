import { useEffect, useState } from 'react';
import { fetchAdminRooms, createAdminRoom, updateAdminRoom, deleteAdminRoom } from '../../utils/api';
import { Loader2, Plus, Pencil, Trash2, X, Save } from 'lucide-react';

const emptyRoom = {
  name: '', category: 'Single', price: 0, currency: 'KES', image: '',
  description: '', amenities: [], maxGuests: 1, status: 'available', location: '', rating: 0, reviews: 0,
};

export default function ManageRooms() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyRoom);
  const [amenities, setAmenities] = useState('');

  const load = () => {
    setLoading(true);
    fetchAdminRooms().then(response => setRooms(response.data || [])).finally(() => setLoading(false));
  };

  useEffect(load, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyRoom);
    setAmenities('');
    setModalOpen(true);
  };

  const openEdit = (room) => {
    setEditing(room);
    setForm({ ...emptyRoom, ...room });
    setAmenities((room.amenities || []).join(', '));
    setModalOpen(true);
  };

  const save = async (event) => {
    event.preventEvent?.();
    event.preventDefault();
    const payload = {
      ...form,
      price: Number(form.price),
      maxGuests: Number(form.maxGuests),
      rating: Number(form.rating),
      reviews: Number(form.reviews),
      amenities: amenities.split(',').map(item => item.trim()).filter(Boolean),
    };
    if (editing) await updateAdminRoom(editing.id, payload);
    else await createAdminRoom(payload);
    setModalOpen(false);
    load();
  };

  const remove = async (room) => {
    if (!window.confirm(`Delete ${room.name}?`)) return;
    await deleteAdminRoom(room.id);
    load();
  };

  const toggleAvailability = async (room) => {
    await updateAdminRoom(room.id, { status: room.status === 'available' ? 'unavailable' : 'available' });
    load();
  };

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-7 w-7 animate-spin text-primary-600" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-primary-600">Inventory</p><h1 className="mt-1 text-3xl font-bold text-slate-950">Manage rooms</h1></div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2"><Plus className="h-5 w-5" /> Add Room</button>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {rooms.map(room => (
          <article key={room.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <img src={room.image || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800'} alt={room.name} className="h-44 w-full object-cover" />
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-xs font-bold uppercase text-primary-600">{room.category}</p><h2 className="mt-1 text-lg font-bold text-slate-950">{room.name}</h2></div>
                <button onClick={() => toggleAvailability(room)} className={`badge ${room.status === 'available' ? 'badge-success' : 'badge-danger'}`}>{room.status}</button>
              </div>
              <p className="mt-3 text-sm text-slate-500">{room.location}</p>
              <p className="mt-4 text-xl font-bold text-slate-950">KES {Number(room.price || 0).toLocaleString()} <span className="text-xs font-normal text-slate-400">/ night</span></p>
              <div className="mt-4 flex flex-wrap gap-2">{(room.amenities || []).slice(0, 4).map(item => <span key={item} className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600">{item}</span>)}</div>
              <div className="mt-5 flex gap-2 border-t border-slate-100 pt-4">
                <button onClick={() => openEdit(room)} className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Pencil className="h-4 w-4" /> Edit</button>
                <button onClick={() => remove(room)} className="flex items-center justify-center rounded-lg border border-red-200 px-3 py-2 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {!rooms.length && <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-500">No rooms have been added.</div>}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-5">
              <h2 className="text-xl font-bold">{editing ? 'Edit room' : 'Add room'}</h2>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-2 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={save} className="grid gap-4 p-6 sm:grid-cols-2">
              <label className="sm:col-span-2 text-sm font-semibold">Room name<input className="input-field mt-2" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
              <label className="text-sm font-semibold">Category<select className="input-field mt-2" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}><option>Single</option><option>Double</option><option>Suite</option></select></label>
              <label className="text-sm font-semibold">Nightly price (KES)<input type="number" min="0" className="input-field mt-2" required value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></label>
              <label className="text-sm font-semibold">Location<input className="input-field mt-2" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} /></label>
              <label className="text-sm font-semibold">Max guests<input type="number" min="1" className="input-field mt-2" value={form.maxGuests} onChange={e => setForm({ ...form, maxGuests: e.target.value })} /></label>
              <label className="sm:col-span-2 text-sm font-semibold">Image URL<input type="url" className="input-field mt-2" value={form.image} onChange={e => setForm({ ...form, image: e.target.value })} /></label>
              <label className="sm:col-span-2 text-sm font-semibold">Amenities (comma separated)<input className="input-field mt-2" value={amenities} onChange={e => setAmenities(e.target.value)} placeholder="WiFi, TV, AC" /></label>
              <label className="sm:col-span-2 text-sm font-semibold">Description<textarea className="input-field mt-2 min-h-24" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
              <div className="sm:col-span-2 flex justify-end gap-3 pt-2"><button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary flex items-center gap-2"><Save className="h-4 w-4" /> Save Room</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
