import { getHealthPayload } from '../server/eveService.ts';
import { createJsonEndpointHandler } from '../server/vercelAdapter.ts';

export default createJsonEndpointHandler({
  method: 'GET',
  fallbackErrorMessage: 'Health check failed.',
  logLabel: 'api/health',
  handler: () => getHealthPayload(),
});
