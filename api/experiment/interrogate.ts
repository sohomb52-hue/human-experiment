import { runInterrogateTurn } from '../../server/eveService.ts';
import { createJsonEndpointHandler } from '../../server/vercelAdapter.ts';

export default createJsonEndpointHandler({
  method: 'POST',
  fallbackErrorMessage: 'E.V.E. interrogation failed.',
  logLabel: 'api/experiment/interrogate',
  handler: (body) => runInterrogateTurn(body),
});
