const { parsePositiveId } = require('../validators/eventValidator');
const {
  validateRegistrationPayload,
  validateLookupPayload,
} = require('../validators/registrationValidator');

function createPublicController({ db, eventService, registrationService }) {
  return {
    healthCheck(_req, res) {
      const row = db.prepare('SELECT 1 AS ok').get();
      res.status(200).json({
        status: 'ok',
        database: row?.ok === 1 ? 'connected' : 'unavailable',
        timestamp: new Date().toISOString(),
      });
    },

    listEvents(req, res) {
      const result = eventService.listPublicEvents(req.query);
      res.status(200).json(result);
    },

    getEventById(req, res) {
      const eventId = parsePositiveId(req.params.id, 'event ID');
      const event = eventService.getPublicEventById(eventId);
      res.status(200).json({ event });
    },

    registerForEvent(req, res) {
      const eventId = parsePositiveId(req.params.id, 'event ID');
      const payload = validateRegistrationPayload(req.body);
      const result = registrationService.registerForEvent(eventId, payload);
      res.status(201).json({
        message: 'Registration confirmed successfully.',
        ...result,
      });
    },

    lookupRegistration(req, res) {
      const payload = validateLookupPayload(req.body);
      const registration = registrationService.lookupRegistration(payload);
      res.status(200).json({ registration });
    },

    cancelRegistration(req, res) {
      const payload = validateLookupPayload(req.body, req.params.code);
      const result = registrationService.cancelRegistrationByUser(payload);
      res.status(200).json({
        message: 'Registration cancelled successfully.',
        ...result,
      });
    },
  };
}

module.exports = { createPublicController };
