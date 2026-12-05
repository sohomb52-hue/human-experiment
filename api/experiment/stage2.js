import { runGenerateStage2 } from '../../server/eveService.mjs';
import { createJsonEndpointHandler } from '../../server/vercelAdapter.mjs';

export default createJsonEndpointHandler({
  method: 'POST',
  requireAuth: true,
  routeKey: 'stage2',
  fallbackErrorMessage: 'Failed to generate new information stage.',
  logLabel: 'api/experiment/stage2',
  handler: (body) => runGenerateStage2(body),
});
