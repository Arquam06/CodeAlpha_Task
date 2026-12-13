document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'register') {
    initRegistrationPage();
  } else if (page === 'confirmation') {
    initConfirmationPage();
  }
});

async function initRegistrationPage() {
  const { formatDate, showToast } = window.ERS;
  const params = new URLSearchParams(window.location.search);
  const eventId = params.get('eventId');

  const errorBanner = document.getElementById('regErrorBanner');
  const regLayout = document.getElementById('regLayout');
  const backLink = document.getElementById('backToEventLink');
  const form = document.getElementById('registrationForm');
  const submitBtn = document.getElementById('submitRegBtn');

  function showFormError(msg) {
    errorBanner.textContent = msg;
    errorBanner.classList.remove('hidden');
  }

  if (!eventId) {
    showFormError('Missing event ID. Please select an event first.');
    return;
  }

  backLink.href = `/event-details.html?id=${encodeURIComponent(eventId)}`;

  try {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Event not found.');

    const ev = data.event;
    document.getElementById('regEventTitle').textContent = ev.title;
    document.getElementById('regEventCategory').textContent = ev.category;
    document.getElementById('regEventDate').textContent = formatDate(ev.eventDate);
    document.getElementById('regEventTime').textContent = ev.startTime;
    document.getElementById('regEventVenue').textContent = ev.venue;
    document.getElementById('regEventSeats').textContent = `${ev.availableSeats} / ${ev.capacity}`;
    document.getElementById('regEventStatus').textContent = ev.registrationStatus;

    regLayout.classList.remove('hidden');

    if (ev.registrationStatus !== 'Open') {
      submitBtn.disabled = true;
      showFormError(`Registration is currently ${ev.registrationStatus.toLowerCase()} for this event.`);
    }
  } catch (err) {
    showFormError(err.message || 'Unable to load event details.');
    return;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBanner.classList.add('hidden');

    const payload = {
      fullName: document.getElementById('fullName').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      institution: document.getElementById('institution').value.trim(),
      studentId: document.getElementById('studentId').value.trim() || undefined,
    };

    if (!payload.fullName || !payload.email || !payload.phone || !payload.institution) {
      showFormError('Please fill in all required fields.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    try {
      const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Registration failed.');
      }

      sessionStorage.setItem('ers_last_confirmation', JSON.stringify(data.registration));
      window.location.href = `/confirmation.html?code=${encodeURIComponent(data.registration.registrationCode)}`;
    } catch (err) {
      showFormError(err.message || 'Registration failed.');
      showToast(err.message || 'Registration failed.', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Confirm Registration';
    }
  });
}

function initConfirmationPage() {
  const { formatDate } = window.ERS;
  const missingAlert = document.getElementById('confirmMissingAlert');
  const passCard = document.getElementById('confirmPassCard');
  const printBtn = document.getElementById('printConfirmBtn');

  let record = null;
  try {
    const raw = sessionStorage.getItem('ers_last_confirmation');
    if (raw) {
      record = JSON.parse(raw);
    }
  } catch {
    record = null;
  }

  if (!record || !record.registrationCode) {
    missingAlert.classList.remove('hidden');
    return;
  }

  document.getElementById('confEventTitle').textContent = record.event.title;
  document.getElementById('confCode').textContent = record.registrationCode;
  document.getElementById('confFullName').textContent = record.fullName;
  document.getElementById('confEmail').textContent = record.email;
  document.getElementById('confPhone').textContent = record.phone;
  document.getElementById('confInstitution').textContent = record.institution;
  document.getElementById('confStudentId').textContent = record.studentId || 'Not provided';
  document.getElementById('confStatus').textContent = record.status.toUpperCase();
  document.getElementById('confSchedule').textContent = `${formatDate(record.event.eventDate)} · ${record.event.startTime}`;
  document.getElementById('confVenue').textContent = `${record.event.venue} (${record.event.organizer})`;

  passCard.classList.remove('hidden');

  if (printBtn) {
    printBtn.addEventListener('click', () => window.print());
  }
}
