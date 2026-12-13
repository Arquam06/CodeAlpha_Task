const state = {
  urls: [],
  summary: { totalLinks: 0, totalClicks: 0, customLinks: 0 },
  filter: 'all',
  sort: 'newest',
  search: '',
  latestResult: null,
  modalRecord: null,
  pendingDeleteCode: null,
  isInitialLoad: true,
};

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const elements = {
  mobileMenuBtn: document.getElementById('mobileMenuBtn'),
  mobileNavDrawer: document.getElementById('mobileNavDrawer'),
  healthBadge: document.getElementById('healthBadge'),
  healthText: document.getElementById('healthText'),
  refreshBtn: document.getElementById('refreshBtn'),
  exportJsonBtn: document.getElementById('exportJsonBtn'),

  totalLinksStat: document.getElementById('totalLinksStat'),
  totalClicksStat: document.getElementById('totalClicksStat'),
  customLinksStat: document.getElementById('customLinksStat'),
  avgClicksStat: document.getElementById('avgClicksStat'),

  shortenForm: document.getElementById('shortenForm'),
  originalUrlInput: document.getElementById('originalUrl'),
  customAliasInput: document.getElementById('customAlias'),
  urlValidationHint: document.getElementById('urlValidationHint'),
  aliasValidationHint: document.getElementById('aliasValidationHint'),
  hostPrefix: document.getElementById('hostPrefix'),
  submitBtn: document.getElementById('submitBtn'),
  clearFormBtn: document.getElementById('clearFormBtn'),

  resultPanel: document.getElementById('resultPanel'),
  resultBadge: document.getElementById('resultBadge'),
  resultOriginal: document.getElementById('resultOriginal'),
  resultShortLink: document.getElementById('resultShortLink'),
  copyResultBtn: document.getElementById('copyResultBtn'),
  visitResultBtn: document.getElementById('visitResultBtn'),

  topLinksChart: document.getElementById('topLinksChart'),
  customRatioBar: document.getElementById('customRatioBar'),
  autoRatioBar: document.getElementById('autoRatioBar'),
  customLegendText: document.getElementById('customLegendText'),
  autoLegendText: document.getElementById('autoLegendText'),
  recentActivityList: document.getElementById('recentActivityList'),

  filterTabs: document.querySelectorAll('.filter-tab'),
  sortSelect: document.getElementById('sortSelect'),
  searchInput: document.getElementById('searchInput'),
  tableSkeleton: document.getElementById('tableSkeleton'),
  emptyState: document.getElementById('emptyState'),
  emptyTitle: document.getElementById('emptyTitle'),
  emptyDesc: document.getElementById('emptyDesc'),
  tableWrap: document.getElementById('tableWrap'),
  linksTableBody: document.getElementById('linksTableBody'),

  detailsModal: document.getElementById('detailsModal'),
  modalBody: document.getElementById('modalBody'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  modalCopyBtn: document.getElementById('modalCopyBtn'),
  modalOpenBtn: document.getElementById('modalOpenBtn'),

  confirmDeleteModal: document.getElementById('confirmDeleteModal'),
  confirmDeleteCode: document.getElementById('confirmDeleteCode'),
  closeConfirmBtn: document.getElementById('closeConfirmBtn'),
  cancelDeleteBtn: document.getElementById('cancelDeleteBtn'),
  confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),

  toastContainer: document.getElementById('toastContainer'),
};

function createSvgIcon(paths, size = 14) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = paths;
  return svg;
}

const ICONS = {
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />',
  stats: '<line x1="12" x2="12" y1="20" y2="10" /><line x1="18" x2="18" y1="20" y2="4" /><line x1="6" x2="6" y1="20" y2="16" />',
  trash: '<path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />',
  successCircle: '<circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" />',
  infoCircle: '<circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />',
  alertCircle: '<circle cx="12" cy="12" r="10" /><line x1="12" x2="12" y1="8" y2="12" /><line x1="12" x2="12.01" y1="16" y2="16" />',
};

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  const body = document.createElement('div');
  body.className = 'toast-body';

  const iconKey =
    type === 'success' ? 'successCircle' : type === 'error' ? 'alertCircle' : 'infoCircle';
  const icon = createSvgIcon(ICONS[iconKey], 16);
  icon.style.flexShrink = '0';
  icon.style.color =
    type === 'success' ? '#166534' : type === 'error' ? '#B42318' : '#4647A8';

  const text = document.createElement('span');
  text.textContent = message;

  body.append(icon, text);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => toast.remove());

  toast.append(body, closeBtn);
  elements.toastContainer.appendChild(toast);

  window.setTimeout(() => toast.remove(), 4200);
}

async function copyText(value) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

function flashCopyFeedback(button, originalLabel = 'Copy') {
  if (!button) return;
  const labelSpan = button.querySelector('span') || button;
  const prevText = labelSpan.textContent;
  labelSpan.textContent = 'Copied!';
  button.disabled = true;
  window.setTimeout(() => {
    labelSpan.textContent = prevText || originalLabel;
    button.disabled = false;
  }, 1400);
}

function formatDate(isoString) {
  if (!isoString) return 'Never';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

function animateCounter(el, targetValue, decimals = 0) {
  if (!el) return;
  const current = Number.parseFloat(el.dataset.value || '0') || 0;
  el.dataset.value = String(targetValue);

  if (prefersReducedMotion || Math.abs(targetValue - current) < 0.01) {
    el.textContent = decimals > 0 ? targetValue.toFixed(decimals) : String(Math.round(targetValue));
    return;
  }

  const duration = 420;
  const start = performance.now();

  function step(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const val = current + (targetValue - current) * eased;
    el.textContent = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }

  requestAnimationFrame(step);
}

async function checkHealth() {
  try {
    const response = await fetch('/api/health');
    const data = await response.json();
    if (!response.ok || data.status !== 'ok') {
      throw new Error('Health check failed');
    }
    elements.healthBadge.className = 'status-pill status-online';
    elements.healthText.textContent = 'API & SQLite Online';
  } catch {
    elements.healthBadge.className = 'status-pill status-offline';
    elements.healthText.textContent = 'API Offline';
  }
}

async function loadUrls({ silent = false } = {}) {
  try {
    const response = await fetch('/api/urls');
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to load URLs.');
    }

    state.urls = data.urls || [];
    state.summary = data.summary || {
      totalLinks: state.urls.length,
      totalClicks: 0,
      customLinks: 0,
    };

    updateStats(state.summary);
    renderAnalytics();
    renderTable();
  } catch (err) {
    if (!silent) {
      showToast(err.message || 'Unable to load URL history.', 'error');
    }
  } finally {
    if (state.isInitialLoad) {
      state.isInitialLoad = false;
      elements.tableSkeleton.classList.add('hidden');
    }
  }
}

function updateStats(summary = {}) {
  const totalLinks = Number(summary.totalLinks ?? state.urls.length) || 0;
  const totalClicks = Number(summary.totalClicks ?? 0) || 0;
  const customLinks = Number(summary.customLinks ?? 0) || 0;
  const avgClicks = totalLinks > 0 ? totalClicks / totalLinks : 0;

  animateCounter(elements.totalLinksStat, totalLinks, 0);
  animateCounter(elements.totalClicksStat, totalClicks, 0);
  animateCounter(elements.customLinksStat, customLinks, 0);
  animateCounter(elements.avgClicksStat, avgClicks, 1);
}

function renderAnalytics() {
  elements.topLinksChart.innerHTML = '';
  if (state.urls.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'chart-empty';
    empty.textContent = 'Create short links above to visualize real click traffic.';
    elements.topLinksChart.appendChild(empty);
  } else {
    const topFive = [...state.urls]
      .sort((a, b) => b.clicks - a.clicks || new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5);
    const maxClicks = Math.max(1, ...topFive.map((u) => u.clicks));

    for (const item of topFive) {
      const row = document.createElement('div');
      row.className = 'bar-row';

      const meta = document.createElement('div');
      meta.className = 'bar-row-meta';

      const label = document.createElement('span');
      label.className = 'bar-row-label';
      label.textContent = `/${item.shortCode}`;
      label.title = item.originalUrl;

      const count = document.createElement('span');
      count.className = 'bar-row-count';
      count.textContent = `${item.clicks} ${item.clicks === 1 ? 'click' : 'clicks'}`;

      meta.append(label, count);

      const track = document.createElement('div');
      track.className = 'bar-track';

      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      const pct = item.clicks === 0 ? 4 : Math.max(8, Math.round((item.clicks / maxClicks) * 100));
      fill.style.width = `${pct}%`;

      track.appendChild(fill);
      row.append(meta, track);
      elements.topLinksChart.appendChild(row);
    }
  }

  const total = state.summary.totalLinks || state.urls.length;
  const customCount = state.summary.customLinks || 0;
  const autoCount = Math.max(0, total - customCount);

  if (total === 0) {
    elements.customRatioBar.style.width = '50%';
    elements.autoRatioBar.style.width = '50%';
  } else {
    const customPct = Math.round((customCount / total) * 100);
    elements.customRatioBar.style.width = `${customPct}%`;
    elements.autoRatioBar.style.width = `${100 - customPct}%`;
  }
  elements.customLegendText.textContent = `${customCount} Custom`;
  elements.autoLegendText.textContent = `${autoCount} Auto`;

  elements.recentActivityList.innerHTML = '';
  const events = [];
  for (const item of state.urls) {
    events.push({
      type: 'create',
      timestamp: item.createdAt,
      label: `Created /${item.shortCode}`,
    });
    if (item.lastAccessedAt) {
      events.push({
        type: 'click',
        timestamp: item.lastAccessedAt,
        label: `Visited /${item.shortCode} (${item.clicks} total)`,
      });
    }
  }

  events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const recentFour = events.slice(0, 4);

  if (recentFour.length === 0) {
    const li = document.createElement('li');
    li.className = 'activity-item';
    li.innerHTML = '<span class="activity-text" style="color: var(--text-muted); font-weight: 500;">No link activity recorded yet.</span>';
    elements.recentActivityList.appendChild(li);
  } else {
    for (const ev of recentFour) {
      const li = document.createElement('li');
      li.className = 'activity-item';

      const main = document.createElement('div');
      main.className = 'activity-item-main';

      const dot = document.createElement('span');
      dot.className = `activity-dot ${ev.type === 'click' ? 'activity-dot-click' : ''}`;

      const text = document.createElement('span');
      text.className = 'activity-text';
      text.textContent = ev.label;

      main.append(dot, text);

      const time = document.createElement('span');
      time.className = 'activity-time';
      time.textContent = formatRelativeTime(ev.timestamp);

      li.append(main, time);
      elements.recentActivityList.appendChild(li);
    }
  }
}

function getFilteredUrls() {
  const query = state.search.trim().toLowerCase();
  const filtered = state.urls.filter((item) => {
    if (state.filter === 'custom' && !item.isCustom) return false;
    if (state.filter === 'auto' && item.isCustom) return false;
    if (!query) return true;
    return (
      item.shortCode.toLowerCase().includes(query) ||
      item.originalUrl.toLowerCase().includes(query) ||
      item.shortUrl.toLowerCase().includes(query)
    );
  });

  if (state.sort === 'clicks') {
    filtered.sort((a, b) => b.clicks - a.clicks || new Date(b.createdAt) - new Date(a.createdAt));
  } else if (state.sort === 'accessed') {
    filtered.sort((a, b) => {
      const ta = a.lastAccessedAt ? new Date(a.lastAccessedAt).getTime() : 0;
      const tb = b.lastAccessedAt ? new Date(b.lastAccessedAt).getTime() : 0;
      return tb - ta || new Date(b.createdAt) - new Date(a.createdAt);
    });
  }

  return filtered;
}

function renderTable() {
  const rows = getFilteredUrls();
  elements.linksTableBody.innerHTML = '';

  if (rows.length === 0) {
    elements.tableWrap.classList.add('hidden');
    elements.emptyState.classList.remove('hidden');
    if (state.urls.length > 0) {
      elements.emptyTitle.textContent = 'No matching links found';
      elements.emptyDesc.textContent = 'Try clearing your search query or switching the filter tab.';
    } else {
      elements.emptyTitle.textContent = 'No shortened URLs yet';
      elements.emptyDesc.textContent = 'Paste a long URL in the hero bar above to create your first short link.';
    }
    return;
  }

  elements.emptyState.classList.add('hidden');
  elements.tableWrap.classList.remove('hidden');

  for (const item of rows) {
    const tr = document.createElement('tr');

    const shortTd = document.createElement('td');
    const shortCell = document.createElement('div');
    shortCell.className = 'short-cell';

    const linkAnchor = document.createElement('a');
    linkAnchor.className = 'short-link-anchor';
    linkAnchor.href = item.shortUrl;
    linkAnchor.target = '_blank';
    linkAnchor.rel = 'noopener noreferrer';
    linkAnchor.textContent = `/${item.shortCode}`;
    linkAnchor.addEventListener('click', () => {
      window.setTimeout(() => loadUrls({ silent: true }), 700);
    });

    const typeBadge = document.createElement('span');
    typeBadge.className = `badge ${item.isCustom ? 'badge-lavender' : 'badge-neutral'}`;
    typeBadge.textContent = item.isCustom ? 'Custom alias' : 'Auto code';
    typeBadge.style.width = 'fit-content';

    shortCell.append(linkAnchor, typeBadge);
    shortTd.appendChild(shortCell);

    const destTd = document.createElement('td');
    destTd.className = 'destination-cell';
    const destText = document.createElement('span');
    destText.className = 'destination-text';
    destText.title = item.originalUrl;
    destText.textContent = item.originalUrl;
    destTd.appendChild(destText);

    const clicksTd = document.createElement('td');
    const clickPill = document.createElement('span');
    clickPill.className = 'click-pill';
    clickPill.textContent = `${item.clicks} ${item.clicks === 1 ? 'click' : 'clicks'}`;
    clicksTd.appendChild(clickPill);

    const dateTd = document.createElement('td');
    const dateSpan = document.createElement('span');
    dateSpan.className = 'date-text';
    dateSpan.textContent = formatDate(item.createdAt);
    dateTd.appendChild(dateSpan);

    const actionsTd = document.createElement('td');
    actionsTd.className = 'col-actions';
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'row-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-secondary btn-sm';
    copyBtn.append(createSvgIcon(ICONS.copy, 13));
    const copyLabel = document.createElement('span');
    copyLabel.textContent = 'Copy';
    copyBtn.append(copyLabel);
    copyBtn.addEventListener('click', async () => {
      try {
        await copyText(item.shortUrl);
        flashCopyFeedback(copyBtn, 'Copy');
        showToast(`Copied ${item.shortUrl}`, 'success');
      } catch {
        showToast('Unable to copy to clipboard.', 'error');
      }
    });

    const statsBtn = document.createElement('button');
    statsBtn.type = 'button';
    statsBtn.className = 'btn btn-ghost btn-sm';
    statsBtn.append(createSvgIcon(ICONS.stats, 13));
    const statsLabel = document.createElement('span');
    statsLabel.textContent = 'Stats';
    statsBtn.append(statsLabel);
    statsBtn.addEventListener('click', () => openDetailsModal(item.shortCode));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-danger-ghost btn-sm';
    deleteBtn.append(createSvgIcon(ICONS.trash, 13));
    const delLabel = document.createElement('span');
    delLabel.textContent = 'Delete';
    deleteBtn.append(delLabel);
    deleteBtn.addEventListener('click', () => openDeleteConfirm(item.shortCode));

    actionsWrap.append(copyBtn, statsBtn, deleteBtn);
    actionsTd.appendChild(actionsWrap);

    tr.append(shortTd, destTd, clicksTd, dateTd, actionsTd);
    elements.linksTableBody.appendChild(tr);
  }
}

function renderResultPanel(data) {
  state.latestResult = data;
  elements.resultPanel.classList.remove('hidden');

  if (data.reused) {
    elements.resultBadge.className = 'badge badge-info';
    elements.resultBadge.textContent = 'Duplicate URL reused';
  } else {
    elements.resultBadge.className = 'badge badge-success';
    elements.resultBadge.textContent = data.isCustom ? 'Custom alias created' : 'New link created';
  }

  elements.resultOriginal.textContent = data.originalUrl;
  elements.resultOriginal.title = data.originalUrl;
  elements.resultShortLink.href = data.shortUrl;
  elements.resultShortLink.textContent = data.shortUrl;
  elements.visitResultBtn.href = data.shortUrl;
}

function validateUrlFieldLive() {
  const value = elements.originalUrlInput.value.trim();
  if (!value) {
    elements.originalUrlInput.classList.remove('input-invalid');
    elements.urlValidationHint.className = 'field-hint';
    elements.urlValidationHint.textContent = 'Paste any valid http:// or https:// URL';
    return;
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Protocol must be http:// or https://');
    }
    elements.originalUrlInput.classList.remove('input-invalid');
    elements.urlValidationHint.className = 'field-hint hint-ok';
    elements.urlValidationHint.textContent = `Valid destination host: ${parsed.hostname}`;
  } catch {
    elements.originalUrlInput.classList.add('input-invalid');
    elements.urlValidationHint.className = 'field-hint hint-error';
    elements.urlValidationHint.textContent = 'Include a valid http:// or https:// URL';
  }
}

function validateAliasFieldLive() {
  const value = elements.customAliasInput.value.trim();
  if (!value) {
    elements.customAliasInput.classList.remove('input-invalid');
    elements.aliasValidationHint.className = 'field-hint';
    elements.aliasValidationHint.textContent = '3–32 chars (letters, numbers, -, _)';
    return;
  }

  if (/^[a-zA-Z0-9_-]{3,32}$/.test(value)) {
    elements.customAliasInput.classList.remove('input-invalid');
    elements.aliasValidationHint.className = 'field-hint hint-ok';
    elements.aliasValidationHint.textContent = `Preview: /${value}`;
  } else {
    elements.customAliasInput.classList.add('input-invalid');
    elements.aliasValidationHint.className = 'field-hint hint-error';
    elements.aliasValidationHint.textContent = 'Must be 3–32 characters (letters, numbers, -, _)';
  }
}

async function handleFormSubmit(event) {
  event.preventDefault();

  const originalUrl = elements.originalUrlInput.value.trim();
  const customAlias = elements.customAliasInput.value.trim();

  if (!originalUrl) {
    showToast('Please enter a destination URL.', 'error');
    elements.originalUrlInput.focus();
    return;
  }

  const spinner = elements.submitBtn.querySelector('.btn-spinner');
  const icon = elements.submitBtn.querySelector('.btn-icon-default');
  const label = elements.submitBtn.querySelector('.btn-label');

  elements.submitBtn.disabled = true;
  spinner?.classList.remove('hidden');
  icon?.classList.add('hidden');
  label.textContent = 'Shortening...';

  try {
    const response = await fetch('/api/urls', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originalUrl,
        customAlias: customAlias || undefined,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Could not shorten URL.');
    }

    renderResultPanel(data);
    await loadUrls({ silent: true });

    if (data.reused) {
      showToast('Existing short URL reused for this destination.', 'info');
    } else {
      showToast('Short URL created successfully!', 'success');
    }
  } catch (err) {
    showToast(err.message || 'Failed to shorten URL.', 'error');
  } finally {
    elements.submitBtn.disabled = false;
    spinner?.classList.add('hidden');
    icon?.classList.remove('hidden');
    label.textContent = 'Shorten URL';
  }
}

function openDeleteConfirm(shortCode) {
  state.pendingDeleteCode = shortCode;
  elements.confirmDeleteCode.textContent = `/${shortCode}`;
  elements.confirmDeleteModal.classList.remove('hidden');
}

function closeDeleteConfirm() {
  state.pendingDeleteCode = null;
  elements.confirmDeleteModal.classList.add('hidden');
}

async function executeDelete() {
  const shortCode = state.pendingDeleteCode;
  if (!shortCode) return;

  const spinner = elements.confirmDeleteBtn.querySelector('.btn-spinner');
  const label = elements.confirmDeleteBtn.querySelector('.btn-label');
  elements.confirmDeleteBtn.disabled = true;
  spinner?.classList.remove('hidden');
  label.textContent = 'Deleting...';

  try {
    const response = await fetch(`/api/urls/${encodeURIComponent(shortCode)}`, {
      method: 'DELETE',
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to delete short URL.');
    }

    if (state.latestResult?.shortCode === shortCode) {
      elements.resultPanel.classList.add('hidden');
      state.latestResult = null;
    }

    closeDeleteConfirm();
    showToast(`Deleted /${shortCode}`, 'success');
    await loadUrls({ silent: true });
  } catch (err) {
    showToast(err.message || 'Delete failed.', 'error');
  } finally {
    elements.confirmDeleteBtn.disabled = false;
    spinner?.classList.add('hidden');
    label.textContent = 'Delete Link';
  }
}

async function openDetailsModal(shortCode) {
  try {
    const response = await fetch(`/api/urls/${encodeURIComponent(shortCode)}`);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to load link analytics.');
    }

    state.modalRecord = data;
    elements.modalBody.innerHTML = '';

    const totalClicks = Math.max(1, state.summary.totalClicks || 0);
    const clickShare = state.summary.totalClicks > 0
      ? `${Math.round((data.clicks / totalClicks) * 100)}% of workspace clicks`
      : 'No clicks recorded yet';

    const fields = [
      { label: 'Short URL', value: data.shortUrl, isLink: true },
      { label: 'Destination URL', value: data.originalUrl, isLink: true },
      { label: 'Alias Type', value: data.isCustom ? 'Custom Alias' : 'Auto-Generated Short Code' },
      { label: 'Total Clicks', value: `${data.clicks} (${clickShare})` },
      { label: 'Created At', value: formatDate(data.createdAt) },
      { label: 'Last Accessed', value: formatDate(data.lastAccessedAt) },
    ];

    for (const field of fields) {
      const box = document.createElement('div');
      box.className = 'detail-item';

      const label = document.createElement('span');
      label.textContent = field.label;

      let content;
      if (field.isLink) {
        content = document.createElement('a');
        content.href = field.value;
        content.target = '_blank';
        content.rel = 'noopener noreferrer';
        content.textContent = field.value;
      } else {
        content = document.createElement('strong');
        content.textContent = field.value;
      }

      box.append(label, content);
      elements.modalBody.appendChild(box);
    }

    elements.modalOpenBtn.href = data.shortUrl;
    elements.detailsModal.classList.remove('hidden');
  } catch (err) {
    showToast(err.message || 'Unable to fetch link details.', 'error');
  }
}

function closeDetailsModal() {
  elements.detailsModal.classList.add('hidden');
  state.modalRecord = null;
}

function exportLinksAsJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    summary: state.summary,
    urls: state.urls,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sniplink-export-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast('Exported links to JSON.', 'success');
}

function initEventListeners() {
  elements.hostPrefix.textContent = `${window.location.host}/`;
  elements.hostPrefix.title = `${window.location.origin}/`;

  elements.mobileMenuBtn.addEventListener('click', () => {
    const isHidden = elements.mobileNavDrawer.classList.toggle('hidden');
    elements.mobileMenuBtn.setAttribute('aria-expanded', String(!isHidden));
  });

  document.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      elements.mobileNavDrawer.classList.add('hidden');
      elements.mobileMenuBtn.setAttribute('aria-expanded', 'false');
    });
  });

  elements.originalUrlInput.addEventListener('input', validateUrlFieldLive);
  elements.customAliasInput.addEventListener('input', validateAliasFieldLive);
  elements.shortenForm.addEventListener('submit', handleFormSubmit);

  elements.clearFormBtn.addEventListener('click', () => {
    elements.shortenForm.reset();
    validateUrlFieldLive();
    validateAliasFieldLive();
    elements.originalUrlInput.focus();
  });

  elements.copyResultBtn.addEventListener('click', async () => {
    if (!state.latestResult) return;
    try {
      await copyText(state.latestResult.shortUrl);
      flashCopyFeedback(elements.copyResultBtn, 'Copy URL');
      showToast(`Copied ${state.latestResult.shortUrl}`, 'success');
    } catch {
      showToast('Unable to copy to clipboard.', 'error');
    }
  });

  elements.visitResultBtn.addEventListener('click', () => {
    window.setTimeout(() => loadUrls({ silent: true }), 700);
  });

  elements.resultShortLink.addEventListener('click', () => {
    window.setTimeout(() => loadUrls({ silent: true }), 700);
  });

  elements.refreshBtn.addEventListener('click', async () => {
    await Promise.all([checkHealth(), loadUrls()]);
    showToast('Dashboard refreshed.', 'info');
  });

  elements.exportJsonBtn.addEventListener('click', exportLinksAsJson);

  elements.filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      elements.filterTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      state.filter = tab.dataset.filter || 'all';
      renderTable();
    });
  });

  elements.sortSelect.addEventListener('change', (event) => {
    state.sort = event.target.value;
    renderTable();
  });

  elements.searchInput.addEventListener('input', (event) => {
    state.search = event.target.value;
    renderTable();
  });

  elements.closeModalBtn.addEventListener('click', closeDetailsModal);
  elements.detailsModal.addEventListener('click', (event) => {
    if (event.target === elements.detailsModal) {
      closeDetailsModal();
    }
  });

  elements.closeConfirmBtn.addEventListener('click', closeDeleteConfirm);
  elements.cancelDeleteBtn.addEventListener('click', closeDeleteConfirm);
  elements.confirmDeleteBtn.addEventListener('click', executeDelete);
  elements.confirmDeleteModal.addEventListener('click', (event) => {
    if (event.target === elements.confirmDeleteModal) {
      closeDeleteConfirm();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!elements.detailsModal.classList.contains('hidden')) closeDetailsModal();
      if (!elements.confirmDeleteModal.classList.contains('hidden')) closeDeleteConfirm();
    }
  });

  elements.modalCopyBtn.addEventListener('click', async () => {
    if (!state.modalRecord) return;
    try {
      await copyText(state.modalRecord.shortUrl);
      flashCopyFeedback(elements.modalCopyBtn, 'Copy Short URL');
      showToast(`Copied ${state.modalRecord.shortUrl}`, 'success');
    } catch {
      showToast('Unable to copy to clipboard.', 'error');
    }
  });

  elements.modalOpenBtn.addEventListener('click', () => {
    window.setTimeout(() => {
      loadUrls({ silent: true });
      if (state.modalRecord) {
        openDetailsModal(state.modalRecord.shortCode);
      }
    }, 700);
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  initEventListeners();
  await Promise.all([checkHealth(), loadUrls({ silent: true })]);
});
