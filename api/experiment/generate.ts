import { runGenerateExperiment } from '../../server/eveService.ts';
import { createJsonEndpointHandler } from '../../server/vercelAdapter.ts';

export default createJsonEndpointHandler({
  method: 'POST',
  fallbackErrorMessage: 'Failed to generate experiment.',
  logLabel: 'api/experiment/generate',
  handler: (body) => runGenerateExperiment(body),
});
