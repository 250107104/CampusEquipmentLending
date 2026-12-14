/* Real FastAPI client. The database, permissions and loan transitions live on the server. */
(function () {
  const BASE = 'https://campus-equipment-api.onrender.com';// Replace with deployed backend URL when deploying.
  const TOKEN_KEY = 'sdu.jwt.v1';
  let user = null;
  class ApiError extends Error {
    constructor(message, status = 0, fields = null) {
      super(message); this.status = status; this.fields = fields;
    }
  }
  const token = () => sessionStorage.getItem(TOKEN_KEY);
  function logout() { sessionStorage.removeItem(TOKEN_KEY); user = null; }
  const currentUser = () => user;
  function loginPage() {
    const here = location.pathname.split('/').pop() + location.search;
    if (!['index.html', 'register.html', ''].includes(location.pathname.split('/').pop())) {
      location.replace(`index.html?next=${encodeURIComponent(here)}`);
    }
  }
  async function request(path, { method = 'GET', data, form, auth = true } = {}) {
    const headers = { Accept: 'application/json' };
    if (auth && token()) headers.Authorization = `Bearer ${token()}`;
    let body;
    if (form) { headers['Content-Type'] = 'application/x-www-form-urlencoded'; body = new URLSearchParams(form); }
    else if (data !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(data); }
    let response;
    try { response = await fetch(BASE + path, { method, headers, body }); }
    catch { throw new ApiError('Cannot connect to the server. Check your connection and try again.'); }
    if (response.status === 204) return null;
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && auth) { logout(); loginPage(); }
      const detail = payload?.detail;
      const fields = Array.isArray(detail) ? Object.fromEntries(detail.map(e => [({inventory_code:'assetTag',full_name:'fullName',image_url:'imageUrl'})[e.loc?.at(-1)] || e.loc?.at(-1), e.msg])) : null;
      throw new ApiError(typeof detail === 'string' ? detail : fields ? Object.values(fields).join('; ') : `Request failed (${response.status}).`, response.status, fields);
    }
    return payload;
  }
  function mapUser(u) { return { id: String(u.id), name: u.full_name, email: u.email || '', role: u.role }; }
  async function restoreSession() {
    if (!token()) return null;
    try { user = mapUser(await request('/users/me')); return user; }
    catch (err) { if (err.status === 401) return null; throw err; }
  }
  async function login(email, password) {
    logout();
    const result = await request('/auth/token', { method: 'POST', form: { username: email, password }, auth: false });
    sessionStorage.setItem(TOKEN_KEY, result.access_token);
    try { return await restoreSession(); } catch (err) { logout(); throw err; }
  }
  async function register(email, fullName, password) {
    return request('/auth/register', { method: 'POST', auth: false, data: { email, full_name: fullName, password } });
  }
  const idPath = id => encodeURIComponent(String(id));
  function mapEquipment(e) {
    return { id: String(e.id), assetTag: e.inventory_code, name: e.name, category: e.category, description: e.description || '', imageUrl: e.image_url || '', status: !e.is_active ? 'retired' : e.available ? 'available' : 'on_loan', isActive: e.is_active };
  }
  function mapLoan(l) {
    return { id: String(l.id), equipmentId: String(l.equipment.id), userId: String(l.borrower.id), status: l.status, requestedAt: l.requested_at,
      issuedAt: ['issued','returned'].includes(l.status) ? l.decided_at : null, returnedAt: l.returned_at, equipment: { id: String(l.equipment.id), name: l.equipment.name, assetTag: l.equipment.inventory_code }, user: mapUser(l.borrower) };
  }
  const aliases = { Camera:['camera','cameras'], Laptop:['laptop','laptops'], Audio:['audio'], Lighting:['lighting','tripods and lighting'], VR:['vr'], Projector:['projector','projectors'], Tripod:['tripod','tripods','tripods and lighting'] };
  function categoryMatches(actual, filter) { return filter === 'all' || (aliases[filter] || [filter.toLowerCase()]).includes(actual.toLowerCase()); }
  async function listEquipment({ q = '', category = 'all', status = 'all' } = {}) {
    const needle = q.trim().toLowerCase();
    return (await request('/equipment')).map(mapEquipment)
      .filter(e => categoryMatches(e.category, category) && (status === 'all' || e.status === status))
      .filter(e => !needle || [e.name,e.assetTag,e.category].some(v => v.toLowerCase().includes(needle)));
  }
  async function getStats() {
    const items = await listEquipment();
    return { total: items.length, available: items.filter(e => e.status === 'available').length, on_loan: items.filter(e => e.status === 'on_loan').length };
  }
  async function listMyLoans() { return (await request('/loans/me')).map(mapLoan); }
  async function listLoans({ status = 'all' } = {}) { return (await request('/loans' + (status === 'all' ? '' : '?status=' + encodeURIComponent(status)))).map(mapLoan); }
  async function getEquipment(id) {
    const item = mapEquipment(await request('/equipment/' + idPath(id)));
    const loans = user?.role === 'coordinator' ? await listLoans() : await listMyLoans();
    const relevant = loans.filter(l => l.equipmentId === item.id && ['requested','issued'].includes(l.status));
    const active = relevant.find(l => l.status === 'issued') || relevant.find(l => l.userId === user?.id);
    const mine = relevant.find(l => l.userId === user?.id);
    return { ...item, activeLoan: active ? { ...active, mine: active.userId === user?.id } : item.status === 'on_loan' ? {status:'issued',mine:false} : null, myLoan: mine || null };
  }
  function equipmentData(v) { return { name: v.name.trim(), inventory_code: v.assetTag.trim(), category: v.category.trim(), description: v.description.trim(), image_url: v.imageUrl?.trim() || null }; }
  async function createEquipment(v) { return mapEquipment(await request('/equipment', {method:'POST',data:equipmentData(v)})); }
  async function updateEquipment(id,v) { return mapEquipment(await request('/equipment/'+idPath(id), {method:'PATCH',data:equipmentData(v)})); }
  async function deleteEquipment(id) { return request('/equipment/'+idPath(id), {method:'DELETE'}); }
  async function requestLoan(id) { return mapLoan(await request('/loans',{method:'POST',data:{equipment_id:Number(id)}})); }
  async function transition(id, action) { const result = await request('/loans/'+idPath(id)+'/'+action,{method:'POST'}); return result ? mapLoan(result) : null; }
  window.API = { ApiError, currentUser, restoreSession, login, logout, register, categoryMatches, listEquipment, getStats, getEquipment, createEquipment, updateEquipment, deleteEquipment, requestLoan, listMyLoans, listLoans, approveLoan:id=>transition(id,'issue'), rejectLoan:id=>transition(id,'reject'), returnLoan:id=>transition(id,'return'), cancelRequest:id=>transition(id,'cancel') };
})();
