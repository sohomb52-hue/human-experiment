export interface ServerlessRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  [Symbol.asyncIterator]?: () => AsyncIterator<Buffer | string>;
}

export interface ServerlessResponse {
  statusCode?: number;
  setHeader: (name: string, value: string) => void;
  status?: (code: number) => ServerlessResponse;
  json?: (payload: unknown) => void;
  end: (chunk?: string) => void;
}

export function createJsonEndpointHandler(options: {
  method: 'GET' | 'POST';
  fallbackErrorMessage: string;
  logLabel: string;
  handler: (body: unknown) => Promise<unknown> | unknown;
}): (req: ServerlessRequest, res: ServerlessResponse) => Promise<void>;
