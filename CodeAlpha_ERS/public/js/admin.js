(function initAdminModule() {
  let csrfToken = null;
  let currentAdmin = null;

  async function adminFetch(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) {
      headers.set('X-CSRF-Token', csrfToken);
    }

    const res = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'same-origin',
    });

    if (res.status === 401 && document.body.dataset.adminPage !== 'login') {
      window.location.href = '/admin-login.html';
      throw new Error('Session expired. Redirecting to login...');
    }

    return res;
  }

  async function ensureAuthenticatedSession() {
    const res = await fetch('/api/admin/me', { credentials: 'same-origin' });
    const data = await res.json();
    if (!data.authenticated) {
      window.location.href = '/admin-login.html';
      return false;
    }
    currentAdmin = data.admin;
    csrfToken = data.csrfToken;
    const label = document.getElementById('adminUsernameLabel');
    if (label && currentAdmin) {
      label.textContent = `Signed in as ${currentAdmin.username}`;
    }
    return true;
  }

  function setupCommonAdminChrome() {
    const toggleBtn = document.getElementById('sidebarToggleBtn');
    const sidebar = document.getElementById('adminSidebar');
    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener('click', () => sidebar.classList.toggle('open'));
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        try {
          await adminFetch('/api/admin/logout', { method: 'POST' });
          window.location.href = '/admin-login.html';
        } catch (err) {
          window.ERS.showToast(err.message || 'Logout failed.', 'error');
        }
      });
    }
  }

  async function initLoginPage() {
    try {
      const meRes = await fetch('/api/admin/me', { credentials: 'same-origin' });
      const meData = await meRes.json();
      if (meData.authenticated) {
        window.location.href = '/admin-dashboard.html';
        return;
      }
    } catch {
      // Proceed to show login form
    }

    const form = document.getElementById('adminLoginForm');
    const errBox = document.getElementById('loginError');
    const submitBtn = document.getElementById('loginSubmitBtn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.classList.add('hidden');

      const username = document.getElementById('adminUsername').value.trim();
      const password = document.getElementById('adminPassword').value;

      if (!username || !password) {
        errBox.textContent = 'Username and password are required.';
        errBox.classList.remove('hidden');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';

      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Invalid credentials.');

        csrfToken = data.csrfToken;
        window.location.href = '/admin-dashboard.html';
      } catch (err) {
        errBox.textContent = err.message || 'Sign in failed.';
        errBox.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In to Dashboard';
      }
    });
  }

  async function initDashboardPage() {
    const ok = await ensureAuthenticatedSession();
    if (!ok) return;
    setupCommonAdminChrome();

    const { formatDate, statusBadgeClass, showToast } = window.ERS;

    try {
      const res = await adminFetch('/api/admin/dashboard');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load dashboard.');

      const s = data.stats;
      document.getElementById('kpiTotalEvents').textContent = String(s.totalEvents);
      document.getElementById('kpiUpcomingEvents').textContent = String(s.upcomingEvents);
      document.getElementById('kpiCompletedEvents').textContent = String(s.completedEvents);
      document.getElementById('kpiTotalRegs').textContent = String(s.totalRegistrations);
      document.getElementById('kpiAvailableSeats').textContent = String(s.availableSeats);
      document.getElementById('kpiCancelledRegs').textContent = String(s.cancelledRegistrations);

      // Registration trends chart
      const trendsChart = document.getElementById('trendsChart');
      trendsChart.innerHTML = '';
      const trends = data.registrationTrends || [];
      if (trends.length === 0) {
        const empty = document.createElement('p');
        empty.style.color = 'var(--text-muted)';
        empty.textContent = 'No registrations recorded yet.';
        trendsChart.appendChild(empty);
      } else {
        const maxVal = Math.max(1, ...trends.map((t) => t.total));
        trends.forEach((t) => {
          const col = document.createElement('div');
          col.className = 'trend-col';

          const count = document.createElement('div');
          count.className = 'trend-count';
          count.textContent = String(t.total);

          const wrap = document.createElement('div');
          wrap.className = 'trend-bar-wrap';

          const bar = document.createElement('div');
          bar.className = 'trend-bar';
          bar.style.height = `${Math.max(8, Math.round((t.total / maxVal) * 124))}px`;
          bar.title = `${t.date}: ${t.confirmed} confirmed, ${t.cancelled} cancelled`;
          wrap.appendChild(bar);

          const dateLbl = document.createElement('div');
          dateLbl.className = 'trend-date';
          dateLbl.textContent = t.date.slice(5);

          col.append(count, wrap, dateLbl);
          trendsChart.appendChild(col);
        });
      }

      // Category summary
      const catList = document.getElementById('categorySummaryList');
      catList.innerHTML = '';
      const categories = data.categorySummary || [];
      if (categories.length === 0) {
        const empty = document.createElement('p');
        empty.style.color = 'var(--text-muted)';
        empty.textContent = 'No event categories found.';
        catList.appendChild(empty);
      } else {
        const maxCap = Math.max(1, ...categories.map((c) => c.totalCapacity));
        categories.forEach((cat) => {
          const item = document.createElement('div');
          item.className = 'cat-bar-item';

          const head = document.createElement('div');
          head.className = 'cat-bar-head';

          const name = document.createElement('strong');
          name.textContent = `${cat.category} (${cat.eventCount})`;

          const detail = document.createElement('span');
          detail.style.color = 'var(--text-secondary)';
          detail.textContent = `${cat.confirmedRegistrations} / ${cat.totalCapacity} seats`;

          head.append(name, detail);

          const track = document.createElement('div');
          track.className = 'cat-progress-track';
          const fill = document.createElement('div');
          fill.className = 'cat-progress-fill';
          const pct = Math.min(100, Math.round((cat.confirmedRegistrations / Math.max(1, cat.totalCapacity)) * 100));
          fill.style.width = `${pct || Math.round((cat.totalCapacity / maxCap) * 15)}%`;
          track.appendChild(fill);

          item.append(head, track);
          catList.appendChild(item);
        });
      }

      // Recent registrations
      const recentBody = document.getElementById('recentRegsBody');
      recentBody.innerHTML = '';
      const recent = data.recentRegistrations || [];
      if (recent.length === 0) {
        recentBody.innerHTML = '<tr><td colspan="4" style="color: var(--text-muted);">No registrations yet.</td></tr>';
      } else {
        recent.forEach((r) => {
          const tr = document.createElement('tr');
          const tdCode = document.createElement('td');
          tdCode.textContent = r.registrationCode;
          const tdName = document.createElement('td');
          tdName.textContent = r.fullName;
          const tdEv = document.createElement('td');
          tdEv.textContent = r.eventTitle;
          const tdStatus = document.createElement('td');
          const badge = document.createElement('span');
          badge.className = `badge ${statusBadgeClass(r.status)}`;
          badge.textContent = r.status;
          tdStatus.appendChild(badge);
          tr.append(tdCode, tdName, tdEv, tdStatus);
          recentBody.appendChild(tr);
        });
      }

      // Upcoming events
      const upcomingBody = document.getElementById('upcomingEventsBody');
      upcomingBody.innerHTML = '';
      const upcoming = data.upcomingEvents || [];
      if (upcoming.length === 0) {
        upcomingBody.innerHTML = '<tr><td colspan="3" style="color: var(--text-muted);">No upcoming events.</td></tr>';
      } else {
        upcoming.forEach((ev) => {
          const tr = document.createElement('tr');
          const tdTitle = document.createElement('td');
          tdTitle.textContent = ev.title;
          const tdDate = document.createElement('td');
          tdDate.textContent = `${formatDate(ev.eventDate)} · ${ev.startTime}`;
          const tdSeats = document.createElement('td');
          tdSeats.textContent = `${ev.availableSeats} / ${ev.capacity}`;
          tr.append(tdTitle, tdDate, tdSeats);
          upcomingBody.appendChild(tr);
        });
      }
    } catch (err) {
      showToast(err.message || 'Unable to load dashboard analytics.', 'error');
    }
  }

  async function initAdminEventsPage() {
    const ok = await ensureAuthenticatedSession();
    if (!ok) return;
    setupCommonAdminChrome();

    const { formatDate, showToast } = window.ERS;

    const tableBody = document.getElementById('adminEventsTableBody');
    const searchInput = document.getElementById('adminEventSearch');
    const statusFilter = document.getElementById('adminEventStatusFilter');
    const openCreateBtn = document.getElementById('openCreateEventBtn');

    const formModal = document.getElementById('eventFormModal');
    const formTitle = document.getElementById('eventModalTitle');
    const eventForm = document.getElementById('adminEventForm');
    const formError = document.getElementById('eventFormError');
    const closeModalBtn = document.getElementById('closeEventModalBtn');
    const saveEventBtn = document.getElementById('saveEventBtn');

    const detailsModal = document.getElementById('eventDetailsModal');
    const detailBody = document.getElementById('evDetailModalBody');
    const closeDetailBtn = document.getElementById('closeEventDetailBtn');

    const deleteModal = document.getElementById('deleteEventModal');
    const deleteWarning = document.getElementById('deleteEventWarning');
    const cancelDeleteBtn = document.getElementById('cancelDeleteEventBtn');
    const confirmDeleteBtn = document.getElementById('confirmDeleteEventBtn');

    let pendingDeleteId = null;

    function openFormModal(eventObj = null) {
      formError.classList.add('hidden');
      eventForm.reset();

      if (eventObj) {
        formTitle.textContent = 'Edit Event';
        document.getElementById('evId').value = String(eventObj.id);
        document.getElementById('evTitle').value = eventObj.title;
        document.getElementById('evDescription').value = eventObj.description;
        document.getElementById('evCategory').value = eventObj.category;
        document.getElementById('evCapacity').value = String(eventObj.capacity);
        document.getElementById('evDate').value = eventObj.eventDate;
        document.getElementById('evTime').value = eventObj.startTime;
        document.getElementById('evDeadline').value = eventObj.registrationDeadline;
        document.getElementById('evOrganizer').value = eventObj.organizer;
        document.getElementById('evVenue').value = eventObj.venue;
        document.getElementById('evPublished').checked = Boolean(eventObj.isPublished);
      } else {
        formTitle.textContent = 'Create New Event';
        document.getElementById('evId').value = '';
        document.getElementById('evPublished').checked = true;
      }

      formModal.classList.remove('hidden');
    }

    async function loadEvents() {
      const params = new URLSearchParams();
      if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
      if (statusFilter.value && statusFilter.value !== 'all') {
        params.set('status', statusFilter.value);
      }

      try {
        const res = await adminFetch(`/api/admin/events?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load events.');

        const events = data.events || [];
        tableBody.innerHTML = '';

        if (events.length === 0) {
          tableBody.innerHTML = '<tr><td colspan="6" style="color: var(--text-muted);">No events match your filters.</td></tr>';
          return;
        }

        events.forEach((ev) => {
          const tr = document.createElement('tr');

          const tdTitle = document.createElement('td');
          const titleStrong = document.createElement('strong');
          titleStrong.textContent = ev.title;
          const venueSmall = document.createElement('div');
          venueSmall.style.fontSize = '12px';
          venueSmall.style.color = 'var(--text-muted)';
          venueSmall.textContent = ev.venue;
          tdTitle.append(titleStrong, venueSmall);

          const tdCat = document.createElement('td');
          tdCat.textContent = ev.category;

          const tdDate = document.createElement('td');
          tdDate.textContent = `${formatDate(ev.eventDate)} · ${ev.startTime}`;

          const tdSeats = document.createElement('td');
          tdSeats.textContent = `${ev.confirmedCount} / ${ev.capacity} (${ev.availableSeats} left)`;

          const tdVis = document.createElement('td');
          const visBadge = document.createElement('span');
          visBadge.className = `badge ${ev.isPublished ? 'badge-open' : 'badge-warning'}`;
          visBadge.textContent = ev.isPublished ? 'Published' : 'Draft';
          tdVis.appendChild(visBadge);

          const tdAct = document.createElement('td');
          const actWrap = document.createElement('div');
          actWrap.style.display = 'flex';
          actWrap.style.gap = '6px';
          actWrap.style.flexWrap = 'wrap';

          const viewBtn = document.createElement('button');
          viewBtn.type = 'button';
          viewBtn.className = 'btn btn-secondary btn-sm';
          viewBtn.textContent = 'View';
          viewBtn.addEventListener('click', () => showEventDetails(ev.id));

          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn btn-secondary btn-sm';
          editBtn.textContent = 'Edit';
          editBtn.addEventListener('click', () => openFormModal(ev));

          const toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'btn btn-secondary btn-sm';
          toggleBtn.textContent = ev.isPublished ? 'Unpublish' : 'Publish';
          toggleBtn.addEventListener('click', () => togglePublish(ev));

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-danger btn-sm';
          delBtn.textContent = 'Delete';
          delBtn.addEventListener('click', () => {
            pendingDeleteId = ev.id;
            deleteWarning.textContent =
              ev.confirmedCount > 0
                ? `"${ev.title}" currently has ${ev.confirmedCount} active registration(s). Deleting it will permanently remove the event and all associated registration records.`
                : `Are you sure you want to permanently delete "${ev.title}"?`;
            deleteModal.classList.remove('hidden');
          });

          actWrap.append(viewBtn, editBtn, toggleBtn, delBtn);
          tdAct.appendChild(actWrap);

          tr.append(tdTitle, tdCat, tdDate, tdSeats, tdVis, tdAct);
          tableBody.appendChild(tr);
        });
      } catch (err) {
        showToast(err.message || 'Unable to load events.', 'error');
      }
    }

    async function showEventDetails(id) {
      try {
        const res = await adminFetch(`/api/admin/events/${encodeURIComponent(id)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load event details.');

        const ev = data.event;
        detailBody.innerHTML = '';

        const list = document.createElement('div');
        list.className = 'info-list';

        const rows = [
          ['Title', ev.title],
          ['Category', ev.category],
          ['Status', `${ev.registrationStatus} (${ev.isPublished ? 'Published' : 'Draft'})`],
          ['Date & Time', `${formatDate(ev.eventDate)} · ${ev.startTime}`],
          ['Registration Deadline', formatDate(ev.registrationDeadline)],
          ['Venue', ev.venue],
          ['Organizer', ev.organizer],
          ['Capacity', `${ev.confirmedCount} confirmed / ${ev.capacity} total (${ev.cancelledCount} cancelled)`],
          ['Description', ev.description],
        ];

        rows.forEach(([k, v]) => {
          const r = document.createElement('div');
          r.className = 'info-row';
          const lbl = document.createElement('span');
          lbl.textContent = k;
          const val = document.createElement('strong');
          val.textContent = v;
          r.append(lbl, val);
          list.appendChild(r);
        });

        detailBody.appendChild(list);
        detailsModal.classList.remove('hidden');
      } catch (err) {
        showToast(err.message || 'Unable to fetch event details.', 'error');
      }
    }

    async function togglePublish(ev) {
      try {
        const res = await adminFetch(`/api/admin/events/${encodeURIComponent(ev.id)}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: ev.title,
            description: ev.description,
            category: ev.category,
            eventDate: ev.eventDate,
            startTime: ev.startTime,
            venue: ev.venue,
            organizer: ev.organizer,
            capacity: ev.capacity,
            registrationDeadline: ev.registrationDeadline,
            isPublished: !ev.isPublished,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Update failed.');

        showToast(
          data.event.isPublished ? 'Event published to public portal.' : 'Event moved to draft.',
          'success'
        );
        await loadEvents();
      } catch (err) {
        showToast(err.message || 'Failed to update visibility.', 'error');
      }
    }

    openCreateBtn.addEventListener('click', () => openFormModal(null));
    closeModalBtn.addEventListener('click', () => formModal.classList.add('hidden'));
    closeDetailBtn.addEventListener('click', () => detailsModal.classList.add('hidden'));
    cancelDeleteBtn.addEventListener('click', () => {
      pendingDeleteId = null;
      deleteModal.classList.add('hidden');
    });

    confirmDeleteBtn.addEventListener('click', async () => {
      if (!pendingDeleteId) return;
      confirmDeleteBtn.disabled = true;
      try {
        const res = await adminFetch(`/api/admin/events/${encodeURIComponent(pendingDeleteId)}`, {
          method: 'DELETE',
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Delete failed.');

        deleteModal.classList.add('hidden');
        pendingDeleteId = null;
        showToast('Event deleted successfully.', 'success');
        await loadEvents();
      } catch (err) {
        showToast(err.message || 'Failed to delete event.', 'error');
      } finally {
        confirmDeleteBtn.disabled = false;
      }
    });

    eventForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      formError.classList.add('hidden');

      const id = document.getElementById('evId').value;
      const payload = {
        title: document.getElementById('evTitle').value.trim(),
        description: document.getElementById('evDescription').value.trim(),
        category: document.getElementById('evCategory').value,
        capacity: Number(document.getElementById('evCapacity').value),
        eventDate: document.getElementById('evDate').value,
        startTime: document.getElementById('evTime').value,
        registrationDeadline: document.getElementById('evDeadline').value,
        organizer: document.getElementById('evOrganizer').value.trim(),
        venue: document.getElementById('evVenue').value.trim(),
        isPublished: document.getElementById('evPublished').checked,
      };

      saveEventBtn.disabled = true;
      saveEventBtn.textContent = 'Saving...';

      try {
        const url = id ? `/api/admin/events/${encodeURIComponent(id)}` : '/api/admin/events';
        const method = id ? 'PUT' : 'POST';
        const res = await adminFetch(url, {
          method,
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not save event.');

        formModal.classList.add('hidden');
        showToast(id ? 'Event updated successfully.' : 'Event created successfully.', 'success');
        await loadEvents();
      } catch (err) {
        formError.textContent = err.message || 'Validation error.';
        formError.classList.remove('hidden');
      } finally {
        saveEventBtn.disabled = false;
        saveEventBtn.textContent = 'Save Event';
      }
    });

    let searchTimer;
    searchInput.addEventListener('input', () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(loadEvents, 220);
    });
    statusFilter.addEventListener('change', loadEvents);

    await loadEvents();
  }

  async function initAdminRegistrationsPage() {
    const ok = await ensureAuthenticatedSession();
    if (!ok) return;
    setupCommonAdminChrome();

    const { formatTimestamp, statusBadgeClass, showToast } = window.ERS;

    const searchInput = document.getElementById('regSearchInput');
    const eventFilter = document.getElementById('regEventFilter');
    const statusFilter = document.getElementById('regStatusFilter');
    const tableBody = document.getElementById('adminRegsTableBody');
    const exportCsvBtn = document.getElementById('exportCsvBtn');

    const detailModal = document.getElementById('regDetailModal');
    const detailBody = document.getElementById('regDetailModalBody');
    const closeDetailBtn = document.getElementById('closeRegDetailBtn');

    const cancelModal = document.getElementById('adminCancelRegModal');
    const cancelDesc = document.getElementById('adminCancelDesc');
    const dismissCancelBtn = document.getElementById('dismissAdminCancelBtn');
    const confirmCancelBtn = document.getElementById('confirmAdminCancelBtn');

    let pendingCancelRegId = null;

    function buildFilterQuery() {
      const params = new URLSearchParams();
      if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
      if (eventFilter.value) params.set('eventId', eventFilter.value);
      if (statusFilter.value && statusFilter.value !== 'all') {
        params.set('status', statusFilter.value);
      }
      return params;
    }

    async function loadEventFilterOptions() {
      const res = await adminFetch('/api/admin/events?limit=100');
      const data = await res.json();
      if (!res.ok) return;
      (data.events || []).forEach((ev) => {
        const opt = document.createElement('option');
        opt.value = String(ev.id);
        opt.textContent = ev.title;
        eventFilter.appendChild(opt);
      });
    }

    async function loadRegistrations() {
      const params = buildFilterQuery();
      params.set('limit', '100');

      try {
        const res = await adminFetch(`/api/admin/registrations?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load registrations.');

        const regs = data.registrations || [];
        tableBody.innerHTML = '';

        if (regs.length === 0) {
          tableBody.innerHTML = '<tr><td colspan="8" style="color: var(--text-muted);">No matching registrations found.</td></tr>';
          return;
        }

        regs.forEach((r) => {
          const tr = document.createElement('tr');

          const tdCode = document.createElement('td');
          tdCode.style.fontFamily = 'ui-monospace, monospace';
          tdCode.style.fontWeight = '700';
          tdCode.textContent = r.registrationCode;

          const tdName = document.createElement('td');
          tdName.textContent = r.fullName;

          const tdEmail = document.createElement('td');
          tdEmail.textContent = r.email;

          const tdPhone = document.createElement('td');
          tdPhone.textContent = r.phone;

          const tdEvent = document.createElement('td');
          tdEvent.textContent = r.event.title;

          const tdDate = document.createElement('td');
          tdDate.textContent = formatTimestamp(r.createdAt);

          const tdStatus = document.createElement('td');
          const badge = document.createElement('span');
          badge.className = `badge ${statusBadgeClass(r.status)}`;
          badge.textContent = r.status;
          tdStatus.appendChild(badge);

          const tdAct = document.createElement('td');
          const actWrap = document.createElement('div');
          actWrap.style.display = 'flex';
          actWrap.style.gap = '6px';

          const viewBtn = document.createElement('button');
          viewBtn.type = 'button';
          viewBtn.className = 'btn btn-secondary btn-sm';
          viewBtn.textContent = 'View';
          viewBtn.addEventListener('click', () => viewRegistration(r.id));

          actWrap.appendChild(viewBtn);

          if (r.status === 'confirmed') {
            const cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'btn btn-danger btn-sm';
            cancelBtn.textContent = 'Cancel';
            cancelBtn.addEventListener('click', () => {
              pendingCancelRegId = r.id;
              cancelDesc.textContent = `Cancel registration ${r.registrationCode} for ${r.fullName} (${r.event.title})?`;
              cancelModal.classList.remove('hidden');
            });
            actWrap.appendChild(cancelBtn);
          }

          tdAct.appendChild(actWrap);
          tr.append(tdCode, tdName, tdEmail, tdPhone, tdEvent, tdDate, tdStatus, tdAct);
          tableBody.appendChild(tr);
        });
      } catch (err) {
        showToast(err.message || 'Unable to load registrations.', 'error');
      }
    }

    async function viewRegistration(id) {
      try {
        const res = await adminFetch(`/api/admin/registrations/${encodeURIComponent(id)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to fetch registration.');

        const r = data.registration;
        detailBody.innerHTML = '';
        const list = document.createElement('div');
        list.className = 'info-list';

        const rows = [
          ['Registration ID', r.registrationCode],
          ['Status', r.status.toUpperCase()],
          ['Full Name', r.fullName],
          ['Email', r.email],
          ['Phone', r.phone],
          ['Institution', r.institution],
          ['Student ID', r.studentId || 'Not provided'],
          ['Event', r.event.title],
          ['Event Date', `${r.event.eventDate} · ${r.event.startTime}`],
          ['Registered At', formatTimestamp(r.createdAt)],
        ];

        rows.forEach(([k, v]) => {
          const row = document.createElement('div');
          row.className = 'info-row';
          const lbl = document.createElement('span');
          lbl.textContent = k;
          const val = document.createElement('strong');
          val.textContent = v;
          row.append(lbl, val);
          list.appendChild(row);
        });

        detailBody.appendChild(list);
        detailModal.classList.remove('hidden');
      } catch (err) {
        showToast(err.message || 'Unable to load registration details.', 'error');
      }
    }

    closeDetailBtn.addEventListener('click', () => detailModal.classList.add('hidden'));
    dismissCancelBtn.addEventListener('click', () => {
      pendingCancelRegId = null;
      cancelModal.classList.add('hidden');
    });

    confirmCancelBtn.addEventListener('click', async () => {
      if (!pendingCancelRegId) return;
      confirmCancelBtn.disabled = true;
      try {
        const res = await adminFetch(
          `/api/admin/registrations/${encodeURIComponent(pendingCancelRegId)}/cancel`,
          { method: 'PATCH' }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Cancellation failed.');

        cancelModal.classList.add('hidden');
        pendingCancelRegId = null;
        showToast('Registration cancelled.', 'info');
        await loadRegistrations();
      } catch (err) {
        showToast(err.message || 'Could not cancel registration.', 'error');
      } finally {
        confirmCancelBtn.disabled = false;
      }
    });

    exportCsvBtn.addEventListener('click', () => {
      const params = buildFilterQuery();
      window.location.href = `/api/admin/registrations/export?${params.toString()}`;
    });

    let searchTimer;
    searchInput.addEventListener('input', () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(loadRegistrations, 220);
    });
    eventFilter.addEventListener('change', loadRegistrations);
    statusFilter.addEventListener('change', loadRegistrations);

    await loadEventFilterOptions();
    await loadRegistrations();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.dataset.adminPage;
    if (page === 'login') initLoginPage();
    else if (page === 'dashboard') initDashboardPage();
    else if (page === 'events') initAdminEventsPage();
    else if (page === 'registrations') initAdminRegistrationsPage();
  });
})();
