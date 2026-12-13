(function initErsShared() {
  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const text = document.createElement('span');
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.append(text, closeBtn);
    container.appendChild(toast);

    window.setTimeout(() => toast.remove(), 4500);
  }

  function formatDate(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(`${dateStr}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  }

  function formatTimestamp(isoStr) {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  }

  function statusBadgeClass(status) {
    switch ((status || '').toLowerCase()) {
      case 'open':
      case 'confirmed':
        return 'badge-open';
      case 'full':
      case 'closed':
      case 'cancelled':
        return 'badge-full';
      case 'completed':
        return 'badge-completed';
      default:
        return 'badge-info';
    }
  }

  function createEventCard(event) {
    const card = document.createElement('article');
    card.className = 'event-card';

    const banner = document.createElement('div');
    const catSlug = (event.category || 'other').toLowerCase().replace(/[^a-z]/g, '');
    banner.className = `event-banner cat-${catSlug}`;

    const catBadge = document.createElement('span');
    catBadge.className = 'badge badge-glass';
    catBadge.textContent = event.category;

    const statusBadge = document.createElement('span');
    statusBadge.className = `badge ${statusBadgeClass(event.registrationStatus)}`;
    statusBadge.textContent = event.registrationStatus;

    const dateLabel = document.createElement('div');
    dateLabel.className = 'event-banner-date';
    dateLabel.textContent = `${formatDate(event.eventDate)} · ${event.startTime}`;

    banner.append(catBadge, statusBadge, dateLabel);

    const body = document.createElement('div');
    body.className = 'event-body';

    const title = document.createElement('h3');
    title.className = 'event-title';
    title.textContent = event.title;

    const desc = document.createElement('p');
    desc.className = 'event-desc';
    desc.textContent = event.description;

    const meta = document.createElement('div');
    meta.className = 'event-meta';

    const venueRow = document.createElement('div');
    venueRow.className = 'event-meta-row';
    const venueLabel = document.createElement('span');
    venueLabel.textContent = 'Venue';
    const venueVal = document.createElement('strong');
    venueVal.textContent = event.venue;
    venueRow.append(venueLabel, venueVal);

    const seatsRow = document.createElement('div');
    seatsRow.className = 'event-meta-row';
    const seatsLabel = document.createElement('span');
    seatsLabel.textContent = 'Seats Available';
    const seatsVal = document.createElement('strong');
    seatsVal.textContent = `${event.availableSeats} / ${event.capacity}`;
    seatsRow.append(seatsLabel, seatsVal);

    meta.append(venueRow, seatsRow);
    body.append(title, desc, meta);

    const footer = document.createElement('div');
    footer.className = 'event-footer';

    const detailsLink = document.createElement('a');
    detailsLink.className = 'btn btn-secondary btn-sm';
    detailsLink.href = `/event-details.html?id=${encodeURIComponent(event.id)}`;
    detailsLink.textContent = 'View Details';

    footer.appendChild(detailsLink);

    if (event.registrationStatus === 'Open') {
      const registerLink = document.createElement('a');
      registerLink.className = 'btn btn-primary btn-sm';
      registerLink.href = `/register.html?eventId=${encodeURIComponent(event.id)}`;
      registerLink.textContent = 'Register';
      footer.appendChild(registerLink);
    }

    card.append(banner, body, footer);
    return card;
  }

  function renderEmptyBox(container, message) {
    container.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'empty-box';
    box.style.gridColumn = '1 / -1';
    const p = document.createElement('p');
    p.style.margin = '0';
    p.textContent = message;
    box.appendChild(p);
    container.appendChild(box);
  }

  async function initHomePage() {
    const featuredGrid = document.getElementById('featuredEventsGrid');
    const upcomingGrid = document.getElementById('upcomingEventsGrid');
    const categoriesGrid = document.getElementById('categoriesGrid');
    const searchForm = document.getElementById('homeSearchForm');

    if (searchForm) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = document.getElementById('homeSearchQuery').value.trim();
        const cat = document.getElementById('homeSearchCategory').value;
        const params = new URLSearchParams();
        if (q) params.set('search', q);
        if (cat && cat !== 'all') params.set('category', cat);
        window.location.href = `/events.html?${params.toString()}`;
      });
    }

    try {
      const res = await fetch('/api/events?status=upcoming&sort=date_asc&limit=20');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load events.');

      const upcoming = data.events || [];
      const featured = upcoming.filter((e) => e.registrationStatus === 'Open').slice(0, 3);

      featuredGrid.innerHTML = '';
      if (featured.length === 0) {
        renderEmptyBox(featuredGrid, 'No featured open events at the moment. Check the full catalog.');
      } else {
        featured.forEach((ev) => featuredGrid.appendChild(createEventCard(ev)));
      }

      upcomingGrid.innerHTML = '';
      const upcomingSlice = upcoming.slice(0, 6);
      if (upcomingSlice.length === 0) {
        renderEmptyBox(upcomingGrid, 'No upcoming events scheduled right now.');
      } else {
        upcomingSlice.forEach((ev) => upcomingGrid.appendChild(createEventCard(ev)));
      }

      categoriesGrid.innerHTML = '';
      const categories = data.categories || [];
      if (categories.length === 0) {
        renderEmptyBox(categoriesGrid, 'Categories will appear once events are published.');
      } else {
        categories.forEach((cat) => {
          const card = document.createElement('a');
          card.className = 'category-card';
          card.href = `/events.html?category=${encodeURIComponent(cat.category)}`;

          const name = document.createElement('strong');
          name.textContent = cat.category;

          const count = document.createElement('span');
          count.textContent = `${cat.count} ${cat.count === 1 ? 'event' : 'events'}`;

          card.append(name, count);
          categoriesGrid.appendChild(card);
        });
      }
    } catch (err) {
      showToast(err.message || 'Unable to load events.', 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');
    if (navToggle && navMenu) {
      navToggle.addEventListener('click', () => {
        const isOpen = navMenu.classList.toggle('open');
        navToggle.setAttribute('aria-expanded', String(isOpen));
      });
    }

    if (document.body.dataset.page === 'home') {
      initHomePage();
    }
  });

  window.ERS = {
    showToast,
    formatDate,
    formatTimestamp,
    statusBadgeClass,
    createEventCard,
    renderEmptyBox,
  };
})();
