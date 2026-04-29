import { useState } from 'react';
import { useData, useToast, API } from '../App';
import { Plus, X } from 'lucide-react';

function AddUserModal({ onClose, onSaved }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const submit = async e => {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.target);
    try {
      const res = await fetch(`${API}/users`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(fd))
      }).then(r => r.json());
      if (res.status === 'success') { toast('User added', 'success'); onSaved(); onClose(); }
      else toast(res.message, 'error');
    } catch { toast('Failed', 'error'); }
    setSaving(false);
  };
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Add User</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-grid-2">
              <div className="form-group"><label className="form-label">Full Name</label><input name="name" className="form-input" required placeholder="John Doe"/></div>
              <div className="form-group"><label className="form-label">Email</label><input name="email" type="email" className="form-input" required placeholder="john@example.com"/></div>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Role</label>
                <select name="role_id" className="form-select">
                  <option value="1">Admin</option>
                  <option value="2">Analyst</option>
                  <option value="3" selected>Viewer</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">User Type</label>
                <select name="user_type" className="form-select">
                  <option value="new">New</option>
                  <option value="returning">Returning</option>
                  <option value="premium">Premium</option>
                </select>
              </div>
            </div>
            <div className="form-group"><label className="form-label">Location</label><input name="location" className="form-input" placeholder="Mumbai"/></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Add User'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

const roleBadge = { admin: 'badge-red', analyst: 'badge-amber', viewer: 'badge-muted' };
const typeBadge = { premium: 'badge-purple', returning: 'badge-blue', new: 'badge-green' };

export default function UsersView() {
  const { users, refresh } = useData();
  const [showAdd, setShowAdd] = useState(false);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left"><h2>Users</h2><p>{users.length} registered users</p></div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus size={15}/> Add User</button>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th><th>Name</th><th>Email</th><th>Role</th><th>Type</th><th>Location</th><th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.user_id}>
                  <td className="td-muted">#{u.user_id}</td>
                  <td className="td-bold">{u.name}</td>
                  <td className="td-muted">{u.email}</td>
                  <td><span className={`badge ${roleBadge[u.role_name] || 'badge-muted'}`}>{u.role_name}</span></td>
                  <td><span className={`badge ${typeBadge[u.user_type] || 'badge-muted'}`}>{u.user_type}</span></td>
                  <td className="td-muted">{u.location}</td>
                  <td className="td-muted">{new Date(u.created_at).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={7}><div className="empty-state"><p>No users found.</p></div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && <AddUserModal onClose={() => setShowAdd(false)} onSaved={refresh}/>}
    </div>
  );
}
