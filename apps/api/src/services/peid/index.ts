import { config } from '../../config';
import { HttpPeidAdapter } from './http';
import { MockPeidAdapter } from './mock';
import type { PeidAdapter } from './types';

export * from './types';

export const peid: PeidAdapter =
  config.peid.baseUrl && config.peid.apiKey
    ? new HttpPeidAdapter(config.peid.baseUrl, config.peid.apiKey)
    : new MockPeidAdapter(config.peid.completeUrl);
