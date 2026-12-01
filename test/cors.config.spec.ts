import { corsOriginCallback } from '../src/common/config/cors.config';

describe('corsOriginCallback', () => {
  const originalOrigins = process.env.CORS_ORIGINS;

  afterEach(() => {
    if (originalOrigins === undefined) {
      delete process.env.CORS_ORIGINS;
    } else {
      process.env.CORS_ORIGINS = originalOrigins;
    }
  });

  it('reads the allowed origins when the callback runs', () => {
    process.env.CORS_ORIGINS = 'https://app.example, https://admin.example';
    const originCallback = corsOriginCallback();
    const callback = jest.fn();

    originCallback('https://admin.example', callback);
    originCallback('https://untrusted.example', callback);

    expect(callback).toHaveBeenNthCalledWith(1, null, true);
    expect(callback).toHaveBeenNthCalledWith(2, null, false);
  });
});
