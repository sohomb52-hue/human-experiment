import { getHealthPayload } from '../server/eveService.mjs';
import { createJsonEndpointHandler } from '../server/vercelAdapter.mjs';

export default createJsonEndpointHandler({
  method: 'GET',
  fallbackErrorMessage: 'Health check failed.',
  logLabel: 'api/health',
  handler: () => getHealthPayload(),
});
