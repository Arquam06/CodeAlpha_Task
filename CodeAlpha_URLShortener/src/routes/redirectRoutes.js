import { Router } from 'express';

/**
 * Registers the root-level short code redirect route.
 * @param {ReturnType<import('../controllers/urlController.js').createUrlController>} controller
 */
export function createRedirectRouter(controller) {
  const router = Router();

  router.get('/:code', controller.redirectToOriginalUrl);

  return router;
}
