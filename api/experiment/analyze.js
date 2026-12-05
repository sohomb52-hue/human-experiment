import { runAnalyzeExperiment } from '../../server/eveService.mjs';
import { createJsonEndpointHandler } from '../../server/vercelAdapter.mjs';

export default createJsonEndpointHandler({
  method: 'POST',
  requireAuth: true,
  routeKey: 'analyze',
  fallbackErrorMessage: 'Failed to generate decision analysis.',
  logLabel: 'api/experiment/analyze',
  handler: (body) => runAnalyzeExperiment(body),
});
