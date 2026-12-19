import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestInfo {
  requestId: string;
  ip: string;
  userAgent: string;
}

const storage = new AsyncLocalStorage<RequestInfo>();
const background: RequestInfo = { requestId: 'background', ip: '', userAgent: '' };

export const requestContext = {
  run: <T>(info: RequestInfo, fn: () => T): T => storage.run(info, fn),
  get: (): RequestInfo => storage.getStore() ?? background,
};
