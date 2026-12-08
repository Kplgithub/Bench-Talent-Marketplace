import { api, currentUser } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { StatusBadge } from '@/components/ui';
import { AdminUsers } from './manager';

export default async function AdminAdmins() {
  const [d, me] = await Promise.all([api<any>('/api/admin/admins'), currentUser()]);
  return (
    <>
      <div className="page-head"><div><h1>Admin users</h1><p>Give each team member only the sections they need. "All" grants every section.</p></div></div>
      <AdminUsers admins={d.admins} all={d.allPermissions} meId={me!.id} />
    </>
  );
}
