const express = require('express');

function createPublicRoutes(publicController, { registrationLimiter }) {
  const router = express.Router();

  router.get('/health', publicController.healthCheck);
  router.get('/events', publicController.listEvents);
  router.get('/events/:id', publicController.getEventById);
  router.post('/events/:id/register', registrationLimiter, publicController.registerForEvent);
  router.post('/registrations/lookup', registrationLimiter, publicController.lookupRegistration);
  router.post('/registrations/:code/cancel', registrationLimiter, publicController.cancelRegistration);

  return router;
}

module.exports = { createPublicRoutes };
