import { Router } from 'express';

/**
 * Registers JSON API routes under /api.
 * @param {ReturnType<import('../controllers/urlController.js').createUrlController>} controller
 */
export function createApiRouter(controller) {
  const router = Router();

  router.get('/health', controller.healthCheck);
  router.post('/urls', controller.shortenUrl);
  router.get('/urls', controller.listUrls);
  router.get('/urls/:code', controller.getUrlStats);
  router.delete('/urls/:code', controller.deleteUrl);

  return router;
}
