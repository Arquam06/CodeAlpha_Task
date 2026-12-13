const express = require('express');
const { requireAdminAuth } = require('../middleware/auth');
const { verifyAdminCsrf } = require('../middleware/csrf');

function createAdminRoutes(adminController, { loginLimiter }) {
  const router = express.Router();

  router.post('/login', loginLimiter, adminController.login);
  router.get('/me', adminController.me);

  router.use(requireAdminAuth);
  router.use(verifyAdminCsrf);

  router.post('/logout', adminController.logout);
  router.get('/dashboard', adminController.getDashboard);

  router.get('/events', adminController.listEvents);
  router.post('/events', adminController.createEvent);
  router.get('/events/:id', adminController.getEventById);
  router.put('/events/:id', adminController.updateEvent);
  router.delete('/events/:id', adminController.deleteEvent);

  router.get('/registrations', adminController.listRegistrations);
  router.get('/registrations/export', adminController.exportRegistrationsCsv);
  router.get('/registrations/:id', adminController.getRegistrationById);
  router.patch('/registrations/:id/cancel', adminController.cancelRegistration);

  return router;
}

module.exports = { createAdminRoutes };
