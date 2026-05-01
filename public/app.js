/* ═══════════════════════════════════════════════════════════
   Sniplink – Frontend Logic
   ═══════════════════════════════════════════════════════════ */

// ── Section Navigation ────────────────────────────────────
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => {
    s.classList.remove('active');
    s.hidden = true;
  });
  const target = document.getElementById(`section-${name}`);
  if (target) {
    target.hidden = false;
    // Force reflow for animation
    void target.offsetWidth;
    target.classList.add('active');
  }
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const navLink = document.getElementById(`nav-${name}`);
  if (navLink) navLink.classList.add('active');

  if (name === 'history') loadHistory();
}

// ── Shorten Form ──────────────────────────────────────────
const form = document.getElementById('shorten-form');
const urlInput = document.getElementById('url-input');
const shortenBtn = document.getElementById('shorten-btn');
const btnText = shortenBtn.querySelector('.btn-text');
const btnLoader = shortenBtn.querySelector('.btn-loader');
const errorMsg = document.getElementById('error-msg');
const result = document.getElementById('result');
const resultLink = document.getElementById('result-link');
const resultOriginal = document.getElementById('result-original');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = urlInput.value.trim();
  if (!url) return;

  // Show loading
  btnText.hidden = true;
  btnLoader.hidden = false;
  shortenBtn.disabled = true;
  errorMsg.hidden = true;
  result.hidden = true;

  try {
    const res = await fetch('/api/shorten', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Something went wrong');
    }

    // Show result
    resultLink.href = data.shortUrl;
    resultLink.textContent = data.shortUrl;
    resultOriginal.textContent = `→ ${data.originalUrl}`;
    result.hidden = false;

    // Reset copy button
    const copyBtn = document.getElementById('copy-btn');
    copyBtn.classList.remove('copied');
    copyBtn.querySelector('span').textContent = 'Copy';

    // Update stats
    loadStats();

  } catch (err) {
    errorMsg.textContent = `⚠ ${err.message}`;
    errorMsg.hidden = false;
  } finally {
    btnText.hidden = false;
    btnLoader.hidden = true;
    shortenBtn.disabled = false;
  }
});

// ── Copy to Clipboard ─────────────────────────────────────
async function copyResult() {
  const text = resultLink.textContent;
  try {
    await navigator.clipboard.writeText(text);
    const copyBtn = document.getElementById('copy-btn');
    copyBtn.classList.add('copied');
    copyBtn.querySelector('span').textContent = 'Copied!';
    showToast('Copied to clipboard!');
    setTimeout(() => {
      copyBtn.classList.remove('copied');
      copyBtn.querySelector('span').textContent = 'Copy';
    }, 2000);
  } catch (err) {
    showToast('Failed to copy');
  }
}

// ── Load Stats ────────────────────────────────────────────
async function loadStats() {
  try {
    const res = await fetch('/api/urls');
    const data = await res.json();
    const totalLinks = data.length;
    const totalClicks = data.reduce((acc, u) => acc + (u.clicks || 0), 0);

    animateCounter('stat-links', totalLinks);
    animateCounter('stat-clicks', totalClicks);
  } catch (err) {
    // Silently fail
  }
}

function animateCounter(id, target) {
  const el = document.getElementById(id);
  const current = parseInt(el.textContent) || 0;
  if (current === target) return;

  const duration = 600;
  const start = performance.now();

  function step(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out cubic
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(current + (target - current) * eased);
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

// ── Load History ──────────────────────────────────────────
async function loadHistory() {
  const list = document.getElementById('history-list');
  const empty = document.getElementById('empty-state');

  try {
    const res = await fetch('/api/urls');
    const data = await res.json();

    if (data.length === 0) {
      list.innerHTML = '';
      list.appendChild(createEmptyState());
      return;
    }

    list.innerHTML = data.map(item => {
      const date = new Date(item.createdAt).toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric'
      });

      return `
        <div class="history-item" id="item-${item.shortCode}">
          <div class="history-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
            </svg>
          </div>
          <div class="history-info">
            <a href="${item.shortUrl}" target="_blank" class="history-short">${item.shortUrl}</a>
            <div class="history-original">${item.originalUrl}</div>
          </div>
          <div class="history-meta">
            <div class="history-clicks">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              ${item.clicks}
            </div>
            <div class="history-date">${date}</div>
          </div>
          <div class="history-actions">
            <button class="btn btn-danger" onclick="deleteUrl('${item.shortCode}')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14H7L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
            </button>
          </div>
        </div>`;
    }).join('');

  } catch (err) {
    list.innerHTML = '<p style="color: var(--red); text-align: center; padding: 20px;">Failed to load links</p>';
  }
}

function createEmptyState() {
  const div = document.createElement('div');
  div.className = 'empty-state';
  div.innerHTML = `
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.3"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
    <p>No links yet. Shorten one to get started!</p>`;
  return div;
}

// ── Delete URL ────────────────────────────────────────────
async function deleteUrl(code) {
  try {
    const res = await fetch(`/api/urls/${code}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Delete failed');

    // Animate removal
    const item = document.getElementById(`item-${code}`);
    if (item) {
      item.style.transition = 'all 0.3s ease';
      item.style.opacity = '0';
      item.style.transform = 'translateX(20px)';
      setTimeout(() => {
        item.remove();
        // Check if list is empty
        const list = document.getElementById('history-list');
        if (!list.querySelector('.history-item')) {
          list.appendChild(createEmptyState());
        }
      }, 300);
    }

    showToast('Link deleted');
    loadStats();
  } catch (err) {
    showToast('Failed to delete');
  }
}

// ── Toast ─────────────────────────────────────────────────
let toastTimeout;
function showToast(msg) {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toast-msg');
  toastMsg.textContent = msg;
  toast.hidden = false;

  // Force reflow
  void toast.offsetWidth;
  toast.classList.add('show');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => { toast.hidden = true; }, 300);
  }, 2500);
}

// ── Init ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadStats();
});
