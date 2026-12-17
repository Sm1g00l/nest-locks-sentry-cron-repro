import * as Sentry from '@sentry/nestjs';

// Any DSN turns the SDK (and its @nestjs/schedule instrumentation) on.
// The transport sends nothing anywhere.
Sentry.init({
  dsn: 'https://public@o0.ingest.sentry.io/0',
  transport: () => ({
    send: () => Promise.resolve({}),
    flush: () => Promise.resolve(true),
  }),
});
