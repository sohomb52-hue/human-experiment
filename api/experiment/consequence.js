import { runGenerateConsequence } from '../../server/eveService.mjs';
import { createJsonEndpointHandler } from '../../server/vercelAdapter.mjs';

export default createJsonEndpointHandler({
  method: 'POST',
  requireAuth: true,
  routeKey: 'consequence',
  fallbackErrorMessage: 'Failed to compute consequences.',
  logLabel: 'api/experiment/consequence',
  handler: (body) => runGenerateConsequence(body),
});
