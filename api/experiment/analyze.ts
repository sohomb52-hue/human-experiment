import { runAnalyzeExperiment } from '../../server/eveService.ts';
import { createJsonEndpointHandler } from '../../server/vercelAdapter.ts';

export default createJsonEndpointHandler({
  method: 'POST',
  fallbackErrorMessage: 'Failed to generate decision analysis.',
  logLabel: 'api/experiment/analyze',
  handler: (body) => runAnalyzeExperiment(body),
});
