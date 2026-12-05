import { runGenerateExperiment } from '../../server/eveService.mjs';
import { createJsonEndpointHandler } from '../../server/vercelAdapter.mjs';

export default createJsonEndpointHandler({
  method: 'POST',
  requireAuth: true,
  routeKey: 'generate',
  fallbackErrorMessage: 'Failed to generate experiment.',
  logLabel: 'api/experiment/generate',
  handler: (body) => runGenerateExperiment(body),
});
