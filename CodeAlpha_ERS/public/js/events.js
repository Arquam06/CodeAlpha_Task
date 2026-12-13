document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'events') {
    initEventsCatalogPage();
  } else if (page === 'event-details') {
    initEventDetailsPage();
  }
});

function initEventsCatalogPage() {
  const { createEventCard, renderEmptyBox, showToast } = window.ERS;
  const params = new URLSearchParams(window.location.search);

  const searchInput = document.getElementById('filterSearch');
  const categorySelect = document.getElementById('filterCategory');
  const dateInput = document.getElementById('filterDate');
  const sortSelect = document.getElementById('filterSort');
  const resetBtn = document.getElementById('resetFiltersBtn');
  const tabBtns = document.querySelectorAll('.tab-btn');
  const grid = document.getElementById('eventsListGrid');
  const resultMeta = document.getElementById('eventsResultMeta');

  let currentStatus = params.get('status') || 'upcoming';
  if (!['upcoming', 'completed', 'all'].includes(currentStatus)) {
    currentStatus = 'upcoming';
  }

  searchInput.value = params.get('search') || '';
  categorySelect.value = params.get('category') || 'all';
  dateInput.value = params.get('date') || '';
  sortSelect.value = params.get('sort') || (currentStatus === 'completed' ? 'date_desc' : 'date_asc');

  function syncTabButtons() {
    tabBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.status === currentStatus);
    });
  }

  async function fetchAndRender() {
    const query = new URLSearchParams();
    query.set('status', currentStatus);
    if (searchInput.value.trim()) query.set('search', searchInput.value.trim());
    if (categorySelect.value && categorySelect.value !== 'all') {
      query.set('category', categorySelect.value);
    }
    if (dateInput.value) query.set('date', dateInput.value);
    query.set('sort', sortSelect.value);

    try {
      const res = await fetch(`/api/events?${query.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch events.');

      const events = data.events || [];
      resultMeta.textContent = `Showing ${events.length} ${currentStatus === 'all' ? '' : `${currentStatus} `}event${events.length === 1 ? '' : 's'}.`;

      grid.innerHTML = '';
      if (events.length === 0) {
        renderEmptyBox(grid, 'No events match your current filters.');
        return;
      }

      events.forEach((ev) => grid.appendChild(createEventCard(ev)));
    } catch (err) {
      showToast(err.message || 'Unable to load events.', 'error');
    }
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      currentStatus = btn.dataset.status;
      if (currentStatus === 'completed') {
        sortSelect.value = 'date_desc';
      } else if (currentStatus === 'upcoming') {
        sortSelect.value = 'date_asc';
      }
      syncTabButtons();
      fetchAndRender();
    });
  });

  let searchTimer;
  searchInput.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(fetchAndRender, 220);
  });

  categorySelect.addEventListener('change', fetchAndRender);
  dateInput.addEventListener('change', fetchAndRender);
  sortSelect.addEventListener('change', fetchAndRender);

  resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    categorySelect.value = 'all';
    dateInput.value = '';
    currentStatus = 'upcoming';
    sortSelect.value = 'date_asc';
    syncTabButtons();
    fetchAndRender();
  });

  syncTabButtons();
  fetchAndRender();
}

async function initEventDetailsPage() {
  const { formatDate, statusBadgeClass, showToast } = window.ERS;
  const params = new URLSearchParams(window.location.search);
  const eventId = params.get('id');

  const errorBox = document.getElementById('detailError');
  const content = document.getElementById('detailContent');

  if (!eventId) {
    errorBox.textContent = 'No event ID was provided.';
    errorBox.classList.remove('hidden');
    return;
  }

  try {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Event not found.');

    const ev = data.event;
    document.title = `${ev.title} — EventFlow`;
    document.getElementById('detailTitle').textContent = ev.title;
    document.getElementById('detailSubtitle').textContent = `${ev.category} · Hosted by ${ev.organizer}`;
    document.getElementById('detailCategoryBadge').textContent = ev.category;

    const statusBadge = document.getElementById('detailStatusBadge');
    statusBadge.className = `badge ${statusBadgeClass(ev.registrationStatus)}`;
    statusBadge.textContent = ev.registrationStatus;

    document.getElementById('detailDescription').textContent = ev.description;
    document.getElementById('detailDate').textContent = formatDate(ev.eventDate);
    document.getElementById('detailTime').textContent = ev.startTime;
    document.getElementById('detailVenue').textContent = ev.venue;
    document.getElementById('detailOrganizer').textContent = ev.organizer;
    document.getElementById('detailCapacity').textContent = String(ev.capacity);
    document.getElementById('detailAvailableSeats').textContent = `${ev.availableSeats} remaining`;
    document.getElementById('detailDeadline').textContent = formatDate(ev.registrationDeadline);

    const registerBtn = document.getElementById('detailRegisterBtn');
    const closedNote = document.getElementById('detailClosedNote');

    if (ev.registrationStatus === 'Open') {
      registerBtn.href = `/register.html?eventId=${encodeURIComponent(ev.id)}`;
    } else {
      registerBtn.classList.add('hidden');
      closedNote.classList.remove('hidden');
      if (ev.registrationStatus === 'Completed') {
        closedNote.textContent = 'This event has already been completed.';
      } else if (ev.registrationStatus === 'Full') {
        closedNote.textContent = 'All seats for this event have been filled.';
      } else {
        closedNote.textContent = 'Registration deadline for this event has passed.';
      }
    }

    content.classList.remove('hidden');
  } catch (err) {
    errorBox.textContent = err.message || 'Unable to load event details.';
    errorBox.classList.remove('hidden');
    showToast(err.message || 'Unable to load event details.', 'error');
  }
}
