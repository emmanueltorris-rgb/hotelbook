import { useEffect, useMemo, useState } from 'react';
import { fetchAdminUsers, updateAdminUserRole } from '../../utils/api';
import { useAuth } from '../../hooks/useAuth';
import { Loader2, Search, ShieldCheck, UserRound } from 'lucide-react';

export default function ManageUsers() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetchAdminUsers().then(response => setUsers(response.data || [])).finally(() => setLoading(false));
  };

  useEffect(load, []);

  const filtered = useMemo(() => users.filter(user => {
    const text = `${user.displayName || ''} ${user.email || ''}`.toLowerCase();
    return text.includes(search.toLowerCase());
  }), [users, search]);

  const changeRole = async (user, role) => {
    if (user.uid === currentUser?.uid || user.id === currentUser?.uid) return;
    await updateAdminUserRole(user.uid || user.id, role);
    load();
  };

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-7 w-7 animate-spin text-primary-600" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-primary-600">Access control</p>
        <h1 className="text-3xl font-bold text-slate-950">Manage users</h1>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input className="input-field pl-10" placeholder="Search name or email" value={search} onChange={event => setSearch(event.target.value)} />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-4">User</th><th>Email</th><th>Role</th><th className="px-5">Action</th></tr></thead>
            <tbody>
              {filtered.map(user => {
                const isCurrent = user.uid === currentUser?.uid || user.id === currentUser?.uid;
                return (
                  <tr key={user.uid || user.id} className="border-t border-slate-100">
                    <td className="px-5 py-4"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">{user.role === 'admin' ? <ShieldCheck className="h-5 w-5 text-primary-600" /> : <UserRound className="h-5 w-5 text-slate-500" />}</div><span className="font-bold text-slate-900">{user.displayName || 'User'}</span></div></td>
                    <td className="text-slate-600">{user.email || '—'}</td>
                    <td><span className={`badge ${user.role === 'admin' ? 'badge-primary' : 'badge-success'}`}>{user.role || 'guest'}</span></td>
                    <td className="px-5">
                      <select
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100"
                        value={user.role || 'guest'}
                        disabled={isCurrent}
                        onChange={event => changeRole(user, event.target.value)}
                        title={isCurrent ? 'You cannot demote your own account' : 'Change role'}
                      >
                        <option value="guest">Guest</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p className="py-12 text-center text-slate-500">No users found.</p>}
      </div>
    </div>
  );
}
