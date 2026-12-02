import { runInterrogateTurn } from '../../server/eveService.mjs';
import { createJsonEndpointHandler } from '../../server/vercelAdapter.mjs';

export default createJsonEndpointHandler({
  method: 'POST',
  fallbackErrorMessage: 'E.V.E. interrogation failed.',
  logLabel: 'api/experiment/interrogate',
  handler: (body) => runInterrogateTurn(body),
});
