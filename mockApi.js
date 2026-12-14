/*
 * ВРЕМЕННЫЙ API В БРАУЗЕРЕ (mock).
 * Хранит users / equipment / loans в localStorage, чтобы фронтенд работал
 * без бэкенда. Студент 4 заменит тела этих функций на fetch() к API Студента 2 —
 * имена функций, аргументы и формат ответов уже совпадают с тем, что ждут страницы.
 *
 * Здесь же продублированы бизнес-правила, чтобы интерфейс можно было проверить:
 *  - у одной единицы техники максимум ОДНА активная выдача (requested или issued);
 *  - выдачу и возврат подтверждает только координатор;
 *  - чужие выдачи студент не видит (проверка владельца).
 */

const DB_KEY = 'tagout.db.v1';
const SESSION_KEY = 'tagout.session.v1';
const ACTIVE = ['requested', 'issued'];

export const CATEGORIES = ['Camera', 'Laptop', 'Audio', 'Lighting', 'VR', 'Projector', 'Tripod'];
export const CONDITIONS = ['new', 'good', 'fair', 'worn'];
export const ASSET_TAG_PATTERN = /^[A-Z]{2,5}-\d{3,5}$/;

export class ApiError extends Error {
  constructor(message, status = 400, fields = null) {
    super(message);
    this.status = status;
    this.fields = fields; // { fieldName: 'message' } для ошибок валидации (422)
  }
}

const daysAgo = (d) => new Date(Date.now() - d * 864e5).toISOString();
const uid = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
const delay = (ms = 220) => new Promise((r) => setTimeout(r, ms));

const SEED = {
  users: [
    { id: 'u1', name: 'Alex Kim', email: 'alex@campus.edu', role: 'student' },
    { id: 'u2', name: 'Maria Lopez', email: 'maria@campus.edu', role: 'student' },
    { id: 'u3', name: 'Dana Reyes', email: 'coord@campus.edu', role: 'coordinator' },
  ],
  equipment: [
    { id: 'e1', assetTag: 'CAM-0042', name: 'Sony A7 III', category: 'Camera', location: 'Media Lab · B-104', condition: 'good', description: 'Full-frame mirrorless body, 28–70 mm kit lens, two batteries and a charger.' },
    { id: 'e2', assetTag: 'LAP-1107', name: 'MacBook Pro 14"', category: 'Laptop', location: 'IT Desk · Library', condition: 'good', description: 'M3 Pro, 18 GB RAM. Final Cut Pro and DaVinci Resolve installed.' },
    { id: 'e3', assetTag: 'AUD-0310', name: 'Zoom H6 Recorder', category: 'Audio', location: 'Media Lab · B-104', condition: 'fair', description: 'Six-track field recorder with XY and MS capsules, 32 GB SD card.' },
    { id: 'e4', assetTag: 'LGT-0021', name: 'Aputure 300d LED', category: 'Lighting', location: 'Studio 2', condition: 'new', description: 'Daylight COB light with softbox and light stand.' },
    { id: 'e5', assetTag: 'VR-0007', name: 'Meta Quest 3', category: 'VR', location: 'XR Room · C-210', condition: 'good', description: 'Standalone headset with controllers and charging dock.' },
    { id: 'e6', assetTag: 'PRJ-0450', name: 'Epson EB-FH52', category: 'Projector', location: 'IT Desk · Library', condition: 'worn', description: 'Full HD projector, HDMI cable and carry bag included.' },
    { id: 'e7', assetTag: 'TRP-0133', name: 'Manfrotto 190X Tripod', category: 'Tripod', location: 'Media Lab · B-104', condition: 'good', description: 'Aluminium tripod with ball head, max load 7 kg.' },
    { id: 'e8', assetTag: 'AUD-0311', name: 'Rode Wireless GO II', category: 'Audio', location: 'Media Lab · B-104', condition: 'new', description: 'Dual-channel wireless mic kit with lavaliers.' },
    { id: 'e9', assetTag: 'CAM-0043', name: 'GoPro HERO12', category: 'Camera', location: 'Sports Centre', condition: 'fair', description: 'Action camera with chest mount and waterproof housing.' },
  ],
  loans: [
    { id: 'l1', equipmentId: 'e1', userId: 'u1', status: 'issued', purpose: 'Short film for the Media Production course', requestedAt: daysAgo(5), issuedAt: daysAgo(4), returnedAt: null, note: null },
    { id: 'l2', equipmentId: 'e3', userId: 'u2', status: 'requested', purpose: 'Podcast recording for the debate club', requestedAt: daysAgo(1), issuedAt: null, returnedAt: null, note: null },
    { id: 'l3', equipmentId: 'e2', userId: 'u1', status: 'returned', purpose: 'Editing the semester project', requestedAt: daysAgo(30), issuedAt: daysAgo(29), returnedAt: daysAgo(22), note: 'Returned in good condition.' },
    { id: 'l4', equipmentId: 'e5', userId: 'u1', status: 'rejected', purpose: 'Trying out VR games', requestedAt: daysAgo(12), issuedAt: null, returnedAt: null, note: 'Headsets are reserved for coursework this week.' },
    { id: 'l5', equipmentId: 'e4', userId: 'u2', status: 'requested', purpose: 'Portrait photo session for the art exhibition', requestedAt: daysAgo(0.2), issuedAt: null, returnedAt: null, note: null },
  ],
};

/* ---------- хранилище ---------- */
function load() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* повреждённые данные — пересоздаём */ }
  const fresh = structuredClone(SEED);
  save(fresh);
  return fresh;
}
function save(db) {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* приватный режим */ }
}
export function resetDemoData() {
  try { localStorage.removeItem(DB_KEY); } catch { /* ignore */ }
}

/* ---------- помощники ---------- */
const activeLoanFor = (db, equipmentId) =>
  db.loans.find((l) => l.equipmentId === equipmentId && ACTIVE.includes(l.status));

function statusOf(db, eq) {
  const loan = activeLoanFor(db, eq.id);
  if (!loan) return 'available';
  return loan.status === 'requested' ? 'reserved' : 'on_loan';
}

function sessionUser(db) {
  let id = null;
  try { id = localStorage.getItem(SESSION_KEY); } catch { /* ignore */ }
  return db.users.find((u) => u.id === id) || null;
}
function requireUser(db) {
  const user = sessionUser(db);
  if (!user) throw new ApiError('Please sign in first.', 401);
  return user;
}
function requireCoordinator(db) {
  const user = requireUser(db);
  if (user.role !== 'coordinator') throw new ApiError('Only the coordinator can do this.', 403);
  return user;
}
function decorateLoan(db, loan) {
  const eq = db.equipment.find((e) => e.id === loan.equipmentId);
  const user = db.users.find((u) => u.id === loan.userId);
  return {
    ...loan,
    equipment: eq ? { id: eq.id, name: eq.name, assetTag: eq.assetTag, category: eq.category } : null,
    user: user ? { id: user.id, name: user.name, email: user.email } : null,
  };
}
function findLoan(db, id) {
  const loan = db.loans.find((l) => l.id === id);
  if (!loan) throw new ApiError('Loan not found.', 404);
  return loan;
}

/* ---------- авторизация ---------- */
export function currentUser() {
  return sessionUser(load());
}
export async function login(email) {
  await delay();
  const db = load();
  const user = db.users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());
  if (!user) throw new ApiError('No account with that campus email.', 401, { email: 'No account with that campus email.' });
  localStorage.setItem(SESSION_KEY, user.id);
  return user;
}
export function logout() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}

/* ---------- каталог ---------- */
export async function getStats() {
  await delay(120);
  const db = load();
  const stats = { total: db.equipment.length, available: 0, reserved: 0, on_loan: 0 };
  db.equipment.forEach((e) => { stats[statusOf(db, e)] += 1; });
  return stats;
}

export async function listEquipment({ q = '', category = 'all', status = 'all' } = {}) {
  await delay();
  const db = load();
  requireUser(db);
  const needle = q.trim().toLowerCase();
  return db.equipment
    .map((e) => ({ ...e, status: statusOf(db, e) }))
    .filter((e) => category === 'all' || e.category === category)
    .filter((e) => status === 'all' || e.status === status)
    .filter((e) => !needle || [e.name, e.assetTag, e.location, e.category].some((v) => v.toLowerCase().includes(needle)))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getEquipment(id) {
  await delay();
  const db = load();
  const me = requireUser(db);
  const eq = db.equipment.find((e) => e.id === id);
  if (!eq) throw new ApiError('This item does not exist.', 404);
  const loan = activeLoanFor(db, id);
  let activeLoan = null;
  if (loan) {
    const mine = loan.userId === me.id;
    // Проверка владельца: подробности чужой выдачи видит только координатор
    activeLoan = mine || me.role === 'coordinator'
      ? { ...decorateLoan(db, loan), mine }
      : { status: loan.status, mine: false };
  }
  return { ...eq, status: statusOf(db, eq), activeLoan };
}

function validateEquipment(db, data, id = null) {
  const fields = {};
  const assetTag = String(data.assetTag || '').trim().toUpperCase();
  if (!ASSET_TAG_PATTERN.test(assetTag)) fields.assetTag = 'Use the format ABC-0123.';
  else if (db.equipment.some((e) => e.assetTag === assetTag && e.id !== id)) fields.assetTag = 'This asset tag is already used.';
  if (!String(data.name || '').trim()) fields.name = 'Name is required.';
  if (!CATEGORIES.includes(data.category)) fields.category = 'Choose a category.';
  if (!String(data.location || '').trim()) fields.location = 'Location is required.';
  if (!CONDITIONS.includes(data.condition)) fields.condition = 'Choose a condition.';
  if (Object.keys(fields).length) throw new ApiError('Please fix the highlighted fields.', 422, fields);
  return {
    assetTag,
    name: data.name.trim(),
    category: data.category,
    location: data.location.trim(),
    condition: data.condition,
    description: String(data.description || '').trim(),
  };
}

export async function createEquipment(data) {
  await delay();
  const db = load();
  requireCoordinator(db);
  const item = { id: uid('e'), ...validateEquipment(db, data) };
  db.equipment.push(item);
  save(db);
  return item;
}

export async function updateEquipment(id, data) {
  await delay();
  const db = load();
  requireCoordinator(db);
  const idx = db.equipment.findIndex((e) => e.id === id);
  if (idx === -1) throw new ApiError('This item does not exist.', 404);
  db.equipment[idx] = { ...db.equipment[idx], ...validateEquipment(db, data, id) };
  save(db);
  return db.equipment[idx];
}

export async function deleteEquipment(id) {
  await delay();
  const db = load();
  requireCoordinator(db);
  if (activeLoanFor(db, id)) throw new ApiError('This item has an active loan and cannot be deleted.', 409);
  db.equipment = db.equipment.filter((e) => e.id !== id);
  save(db);
  return { ok: true };
}

/* ---------- выдачи ---------- */
export async function requestLoan(equipmentId, { purpose }) {
  await delay();
  const db = load();
  const me = requireUser(db);
  if (!db.equipment.some((e) => e.id === equipmentId)) throw new ApiError('This item does not exist.', 404);
  if (!purpose || purpose.trim().length < 10) {
    throw new ApiError('Please fix the highlighted fields.', 422, { purpose: 'Tell us a bit more (at least 10 characters).' });
  }
  if (activeLoanFor(db, equipmentId)) throw new ApiError('Someone has already requested or borrowed this item.', 409);
  const loan = { id: uid('l'), equipmentId, userId: me.id, status: 'requested', purpose: purpose.trim(), requestedAt: new Date().toISOString(), issuedAt: null, returnedAt: null, note: null };
  db.loans.push(loan);
  save(db);
  return decorateLoan(db, loan);
}

export async function cancelRequest(loanId) {
  await delay();
  const db = load();
  const me = requireUser(db);
  const loan = findLoan(db, loanId);
  if (loan.userId !== me.id) throw new ApiError('You can only cancel your own requests.', 403);
  if (loan.status !== 'requested') throw new ApiError('Only pending requests can be cancelled.', 409);
  loan.status = 'cancelled';
  save(db);
  return decorateLoan(db, loan);
}

export async function listMyLoans() {
  await delay();
  const db = load();
  const me = requireUser(db);
  return db.loans
    .filter((l) => l.userId === me.id)
    .map((l) => decorateLoan(db, l))
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
}

export async function listLoans({ status = 'all' } = {}) {
  await delay();
  const db = load();
  requireCoordinator(db);
  return db.loans
    .filter((l) => status === 'all' || l.status === status)
    .map((l) => decorateLoan(db, l))
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
}

export async function approveLoan(loanId) {
  await delay();
  const db = load();
  requireCoordinator(db);
  const loan = findLoan(db, loanId);
  if (loan.status !== 'requested') throw new ApiError('Only pending requests can be issued.', 409);
  loan.status = 'issued';
  loan.issuedAt = new Date().toISOString();
  save(db);
  return decorateLoan(db, loan);
}

export async function rejectLoan(loanId, note) {
  await delay();
  const db = load();
  requireCoordinator(db);
  const loan = findLoan(db, loanId);
  if (loan.status !== 'requested') throw new ApiError('Only pending requests can be rejected.', 409);
  loan.status = 'rejected';
  loan.note = note?.trim() || null;
  save(db);
  return decorateLoan(db, loan);
}

export async function returnLoan(loanId, note) {
  await delay();
  const db = load();
  requireCoordinator(db);
  const loan = findLoan(db, loanId);
  if (loan.status !== 'issued') throw new ApiError('Only issued items can be returned.', 409);
  loan.status = 'returned';
  loan.returnedAt = new Date().toISOString();
  loan.note = note?.trim() || null;
  save(db);
  return decorateLoan(db, loan);
}
