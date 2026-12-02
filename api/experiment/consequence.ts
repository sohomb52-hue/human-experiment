import { runGenerateConsequence } from '../../server/eveService.ts';
import { createJsonEndpointHandler } from '../../server/vercelAdapter.ts';

export default createJsonEndpointHandler({
  method: 'POST',
  fallbackErrorMessage: 'Failed to compute consequences.',
  logLabel: 'api/experiment/consequence',
  handler: (body) => runGenerateConsequence(body),
});
