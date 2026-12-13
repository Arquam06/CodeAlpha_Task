document.addEventListener('DOMContentLoaded', () => {
  const { formatDate, statusBadgeClass, showToast } = window.ERS;

  const lookupForm = document.getElementById('lookupForm');
  const codeInput = document.getElementById('lookupCode');
  const emailInput = document.getElementById('lookupEmail');
  const lookupAlert = document.getElementById('lookupAlert');
  const lookupSubmitBtn = document.getElementById('lookupSubmitBtn');
  const resultPanel = document.getElementById('lookupResultPanel');
  const printBtn = document.getElementById('printLookupBtn');
  const openCancelBtn = document.getElementById('openCancelModalBtn');
  const cancelNote = document.getElementById('lookupCancelNote');

  const cancelModal = document.getElementById('cancelConfirmModal');
  const cancelTargetCode = document.getElementById('cancelTargetCode');
  const dismissCancelBtn = document.getElementById('dismissCancelModalBtn');
  const confirmCancelBtn = document.getElementById('confirmCancelBtn');

  let activeVerification = null;

  function showAlert(message, type = 'error') {
    lookupAlert.className = `alert alert-${type}`;
    lookupAlert.textContent = message;
    lookupAlert.classList.remove('hidden');
  }

  function renderRegistration(reg) {
    const statusBadge = document.getElementById('lookupStatusBadge');
    statusBadge.className = `badge ${statusBadgeClass(reg.status)}`;
    statusBadge.textContent = reg.status.toUpperCase();

    document.getElementById('resCode').textContent = reg.registrationCode;
    document.getElementById('resEventTitle').textContent = reg.event.title;
    document.getElementById('resSchedule').textContent = `${formatDate(reg.event.eventDate)} · ${reg.event.startTime}`;
    document.getElementById('resVenue').textContent = reg.event.venue;
    document.getElementById('resFullName').textContent = reg.fullName;
    document.getElementById('resEmail').textContent = reg.email;
    document.getElementById('resPhone').textContent = reg.phone;
    document.getElementById('resInstitution').textContent = reg.institution;
    document.getElementById('resStudentId').textContent = reg.studentId || 'Not provided';

    if (reg.canCancel) {
      openCancelBtn.classList.remove('hidden');
      cancelNote.classList.add('hidden');
    } else {
      openCancelBtn.classList.add('hidden');
      cancelNote.classList.remove('hidden');
      cancelNote.textContent =
        reg.status === 'cancelled'
          ? 'This registration has already been cancelled.'
          : 'Past event registrations can no longer be cancelled.';
    }

    resultPanel.classList.remove('hidden');
  }

  lookupForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    lookupAlert.classList.add('hidden');

    const registrationCode = codeInput.value.trim().toUpperCase();
    const email = emailInput.value.trim();

    if (!registrationCode || !email) {
      showAlert('Please enter both your Registration ID and registered email address.');
      return;
    }

    lookupSubmitBtn.disabled = true;
    lookupSubmitBtn.textContent = 'Verifying...';

    try {
      const res = await fetch('/api/registrations/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrationCode, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration lookup failed.');

      activeVerification = { registrationCode, email };
      renderRegistration(data.registration);
      showToast('Registration verified.', 'success');
    } catch (err) {
      resultPanel.classList.add('hidden');
      activeVerification = null;
      showAlert(err.message || 'No matching registration found.');
    } finally {
      lookupSubmitBtn.disabled = false;
      lookupSubmitBtn.textContent = 'Find Registration';
    }
  });

  printBtn.addEventListener('click', () => window.print());

  openCancelBtn.addEventListener('click', () => {
    if (!activeVerification) return;
    cancelTargetCode.textContent = activeVerification.registrationCode;
    cancelModal.classList.remove('hidden');
  });

  dismissCancelBtn.addEventListener('click', () => {
    cancelModal.classList.add('hidden');
  });

  confirmCancelBtn.addEventListener('click', async () => {
    if (!activeVerification) return;
    confirmCancelBtn.disabled = true;
    confirmCancelBtn.textContent = 'Cancelling...';

    try {
      const res = await fetch(
        `/api/registrations/${encodeURIComponent(activeVerification.registrationCode)}/cancel`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: activeVerification.email }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not cancel registration.');

      renderRegistration(data.registration);
      cancelModal.classList.add('hidden');
      showAlert(
        `Registration cancelled. Event seats updated (${data.availableSeats} seats now available).`,
        'info'
      );
      showToast('Registration cancelled successfully.', 'info');
    } catch (err) {
      cancelModal.classList.add('hidden');
      showAlert(err.message || 'Cancellation failed.');
      showToast(err.message || 'Cancellation failed.', 'error');
    } finally {
      confirmCancelBtn.disabled = false;
      confirmCancelBtn.textContent = 'Yes, Cancel Registration';
    }
  });
});
