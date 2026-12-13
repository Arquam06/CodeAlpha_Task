const { ensureCsrfToken } = require('../middleware/csrf');
const { parsePositiveId, validateEventPayload } = require('../validators/eventValidator');

function createAdminController({ adminService, eventService, registrationService }) {
  return {
    async login(req, res, next) {
      try {
        const { username, password } = req.body || {};
        const admin = await adminService.authenticate(username, password);

        req.session.regenerate((regenErr) => {
          if (regenErr) return next(regenErr);

          req.session.admin = admin;
          const csrfToken = ensureCsrfToken(req);

          return req.session.save((saveErr) => {
            if (saveErr) return next(saveErr);
            return res.status(200).json({
              message: 'Logged in successfully.',
              admin,
              csrfToken,
            });
          });
        });
      } catch (err) {
        next(err);
      }
    },

    logout(req, res, next) {
      req.session.destroy((err) => {
        if (err) return next(err);
        res.clearCookie('ers.sid');
        return res.status(200).json({ message: 'Logged out successfully.' });
      });
    },

    me(req, res) {
      if (!req.session || !req.session.admin) {
        return res.status(200).json({ authenticated: false, admin: null });
      }
      const csrfToken = ensureCsrfToken(req);
      return res.status(200).json({
        authenticated: true,
        admin: req.session.admin,
        csrfToken,
      });
    },

    getDashboard(_req, res) {
      const analytics = adminService.getDashboardAnalytics();
      res.status(200).json(analytics);
    },

    listEvents(req, res) {
      const result = eventService.listAdminEvents(req.query);
      res.status(200).json(result);
    },

    getEventById(req, res) {
      const eventId = parsePositiveId(req.params.id, 'event ID');
      const event = eventService.getAdminEventById(eventId);
      res.status(200).json({ event });
    },

    createEvent(req, res) {
      const data = validateEventPayload(req.body);
      const event = eventService.createEvent(data);
      res.status(201).json({
        message: 'Event created successfully.',
        event,
      });
    },

    updateEvent(req, res) {
      const eventId = parsePositiveId(req.params.id, 'event ID');
      const data = validateEventPayload(req.body);
      const event = eventService.updateEvent(eventId, data);
      res.status(200).json({
        message: 'Event updated successfully.',
        event,
      });
    },

    deleteEvent(req, res) {
      const eventId = parsePositiveId(req.params.id, 'event ID');
      const result = eventService.deleteEvent(eventId);
      res.status(200).json({
        message: 'Event deleted successfully.',
        ...result,
      });
    },

    listRegistrations(req, res) {
      const result = registrationService.listAdminRegistrations(req.query);
      res.status(200).json(result);
    },

    getRegistrationById(req, res) {
      const regId = parsePositiveId(req.params.id, 'registration ID');
      const registration = registrationService.getAdminRegistrationById(regId);
      res.status(200).json({ registration });
    },

    cancelRegistration(req, res) {
      const regId = parsePositiveId(req.params.id, 'registration ID');
      const registration = registrationService.cancelRegistrationByAdmin(regId);
      res.status(200).json({
        message: 'Registration cancelled by admin.',
        registration,
      });
    },

    exportRegistrationsCsv(req, res) {
      const csv = registrationService.exportRegistrationsCsv(req.query);
      const dateStamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="event-registrations-${dateStamp}.csv"`
      );
      res.status(200).send(csv);
    },
  };
}

module.exports = { createAdminController };
