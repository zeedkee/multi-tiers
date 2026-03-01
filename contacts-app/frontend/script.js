/* ============================================================
   Contacts App – Vanilla JS
   API_URL is injected at build time via /env.js (see nginx config)
   and falls back to a default for local dev.
   ============================================================ */

const API_URL = (window.__env && window.__env.API_URL) || 'http://localhost:8000';

// ── DOM refs ────────────────────────────────────────────────
const form        = document.getElementById('contact-form');
const formTitle   = document.getElementById('form-title');
const idInput     = document.getElementById('contact-id');
const nomInput    = document.getElementById('nom');
const emailInput  = document.getElementById('email');
const telInput    = document.getElementById('telephone');
const submitBtn   = document.getElementById('submit-btn');
const cancelBtn   = document.getElementById('cancel-btn');
const formError   = document.getElementById('form-error');
const contactList = document.getElementById('contact-list');
const loadingEl   = document.getElementById('loading');
const emptyEl     = document.getElementById('empty');
const counter     = document.getElementById('counter');
const searchInput = document.getElementById('search');
const toast       = document.getElementById('toast');
const modalOverlay   = document.getElementById('modal-overlay');
const modalMsg       = document.getElementById('modal-msg');
const modalConfirm   = document.getElementById('modal-confirm');
const modalCancel    = document.getElementById('modal-cancel');

// ── State ───────────────────────────────────────────────────
let allContacts  = [];
let toastTimeout = null;
let pendingDeleteId = null;

// ── Toast ────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  toast.textContent = msg;
  toast.className   = `toast ${type}`;
  toast.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.add('hidden'), 3000);
}

// ── Modal ────────────────────────────────────────────────────
function openModal(contactId, contactName) {
  pendingDeleteId = contactId;
  modalMsg.textContent = `Supprimer le contact « ${contactName} » ?`;
  modalOverlay.classList.remove('hidden');
}
function closeModal() {
  pendingDeleteId = null;
  modalOverlay.classList.add('hidden');
}
modalCancel.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });

// ── API helpers ─────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.detail || `Erreur ${res.status}`);
  return data;
}

// ── Render ───────────────────────────────────────────────────
function initials(nom) {
  return nom.trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('');
}

function renderContacts(contacts) {
  contactList.innerHTML = '';

  if (contacts.length === 0) {
    contactList.classList.add('hidden');
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');
  contactList.classList.remove('hidden');

  contacts.forEach(c => {
    const card = document.createElement('div');
    card.className = 'contact-card';
    card.dataset.id = c.id;
    card.innerHTML = `
      <div class="avatar">${initials(c.nom)}</div>
      <div class="c-nom">${escHtml(c.nom)}</div>
      <div class="c-email">✉️ ${escHtml(c.email)}</div>
      <div class="c-tel">📞 ${escHtml(c.telephone)}</div>
      <div class="card-actions">
        <button class="btn btn-sm btn-secondary edit-btn"  data-id="${c.id}">✏️ Modifier</button>
        <button class="btn btn-sm btn-danger   delete-btn" data-id="${c.id}" data-nom="${escHtml(c.nom)}">🗑️ Supprimer</button>
      </div>`;
    contactList.appendChild(card);
  });

  contactList.querySelectorAll('.edit-btn').forEach(btn =>
    btn.addEventListener('click', () => startEdit(+btn.dataset.id)));

  contactList.querySelectorAll('.delete-btn').forEach(btn =>
    btn.addEventListener('click', () => openModal(+btn.dataset.id, btn.dataset.nom)));
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Load contacts ────────────────────────────────────────────
async function loadContacts() {
  loadingEl.classList.remove('hidden');
  contactList.classList.add('hidden');
  emptyEl.classList.add('hidden');
  try {
    allContacts = await apiFetch('/api/contacts');
    counter.textContent = `${allContacts.length} contact(s)`;
    applySearch();
  } catch (err) {
    showToast(`Impossible de charger les contacts : ${err.message}`, 'error');
    loadingEl.textContent = '⚠️ Erreur de chargement.';
  } finally {
    loadingEl.classList.add('hidden');
  }
}

// ── Search / filter ──────────────────────────────────────────
function applySearch() {
  const q = searchInput.value.trim().toLowerCase();
  const filtered = q
    ? allContacts.filter(c =>
        c.nom.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.telephone.includes(q))
    : allContacts;
  renderContacts(filtered);
}
searchInput.addEventListener('input', applySearch);

// ── Form helpers ─────────────────────────────────────────────
function resetForm() {
  form.reset();
  idInput.value  = '';
  formTitle.textContent  = '➕ Ajouter un contact';
  submitBtn.textContent  = 'Ajouter';
  cancelBtn.classList.add('hidden');
  formError.classList.add('hidden');
}

function startEdit(id) {
  const c = allContacts.find(x => x.id === id);
  if (!c) return;
  idInput.value       = c.id;
  nomInput.value      = c.nom;
  emailInput.value    = c.email;
  telInput.value      = c.telephone;
  formTitle.textContent  = '✏️ Modifier le contact';
  submitBtn.textContent  = 'Enregistrer';
  cancelBtn.classList.remove('hidden');
  nomInput.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

cancelBtn.addEventListener('click', resetForm);

function showFormError(msg) {
  formError.textContent = msg;
  formError.classList.remove('hidden');
}

// ── Submit (create / update) ─────────────────────────────────
form.addEventListener('submit', async e => {
  e.preventDefault();
  formError.classList.add('hidden');

  const nom       = nomInput.value.trim();
  const email     = emailInput.value.trim();
  const telephone = telInput.value.trim();

  if (!nom || !email || !telephone) {
    return showFormError('Tous les champs sont obligatoires.');
  }

  const payload = { nom, email, telephone };
  const id      = idInput.value;

  submitBtn.disabled   = true;
  submitBtn.textContent = id ? 'Enregistrement…' : 'Ajout…';

  try {
    if (id) {
      await apiFetch(`/api/contacts/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Contact mis à jour ✅');
    } else {
      await apiFetch('/api/contacts', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Contact ajouté ✅');
    }
    resetForm();
    await loadContacts();
  } catch (err) {
    showFormError(err.message);
    showToast(err.message, 'error');
  } finally {
    submitBtn.disabled    = false;
    submitBtn.textContent = id ? 'Enregistrer' : 'Ajouter';
  }
});

// ── Delete ────────────────────────────────────────────────────
modalConfirm.addEventListener('click', async () => {
  if (!pendingDeleteId) return;
  const id = pendingDeleteId;
  closeModal();
  try {
    await apiFetch(`/api/contacts/${id}`, { method: 'DELETE' });
    showToast('Contact supprimé 🗑️');
    await loadContacts();
    // Reset form if we were editing the deleted contact
    if (idInput.value == id) resetForm();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// ── Init ──────────────────────────────────────────────────────
loadContacts();
