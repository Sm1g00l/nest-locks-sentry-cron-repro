# @nestjs/locks + @sentry/nestjs: `@OnOneInstance()` below `@Cron()` never runs

Minimal reproduction. With `@sentry/nestjs` initialised, a job written in the order the NestJS docs use,

```ts
@Cron(CronExpression.EVERY_SECOND)
@OnOneInstance({ key: 'repro:lock-below-cron' })
lockBelowCron() {}
```

never runs: every tick throws `... is decorated with @OnOneInstance(), but LocksModule doesn't know this instance`.
The same job with `@OnOneInstance()` above `@Cron()` runs. Without Sentry both run.

The same run also shows that plain `reflect-metadata` set by a decorator below `@Cron()` is gone once Sentry is on.

## Versions

| Package | Version |
|---|---|
| `@nestjs/locks` | 1.0.0 |
| `@nestjs/schedule` | 12.0.4 |
| `@nestjs/core`, `@nestjs/common` | 12.7.2 |
| `@sentry/nestjs` | 11.28.0 |
| Node.js | 22.23.5 |

## Run

```bash
npm install
npm run build
npm start             # node --import ./dist/instrument.js dist/main.js
npm run start:no-sentry
```

No network is needed at run time: the Sentry transport in `src/instrument.ts` sends nothing.

## Output with Sentry (`npm start`)

```
ERROR [Scheduler] Error: Jobs.lockBelowCron is decorated with @OnOneInstance(), but LocksModule doesn't know
this instance, so it can't tell whether this call may run. Import LocksModule in the application, and provide
Jobs as a singleton provider (not request-scoped or transient, not created with `new`).
    at Jobs.lockBelowCron (node_modules/@nestjs/locks/dist/utils/job-decorator.util.js:54:19)
    at node_modules/@sentry/nestjs/build/esm/integrations/wrap-handlers.js:34:22
    ...
    at Jobs.lockBelowCron (node_modules/@sentry/nestjs/build/esm/integrations/wrap-handlers.js:58:40)
    at CronJob.<anonymous> (node_modules/@nestjs/schedule/dist/schedule.explorer.js:132:29)

--- result after 3.5 s of every-second ticks
┌────────────────────────────┬──────┐
│ (index)                    │ runs │
├────────────────────────────┼──────┤
│ @OnOneInstance above @Cron │ 3    │
│ @Cron above @OnOneInstance │ 0    │
└────────────────────────────┴──────┘
Reflect.getMetadata('repro:marker', jobs.markedBelowCron) = undefined
```

## Output without Sentry (`npm run start:no-sentry`)

```
┌────────────────────────────┬──────┐
│ (index)                    │ runs │
├────────────────────────────┼──────┤
│ @OnOneInstance above @Cron │ 3    │
│ @Cron above @OnOneInstance │ 3    │
└────────────────────────────┴──────┘
Reflect.getMetadata('repro:marker', jobs.markedBelowCron) = set below @Cron
```

## Why

`@sentry/nestjs` instruments `@Cron()`, `@Interval()` and `@Timeout()` by replacing `descriptor.value` with its own
function before the original decorator runs (`patchMethodDescriptor` in `integrations/wrap-handlers.js`). Only the
function name is carried over.

`@OnOneInstance()` keeps the job definition as a symbol property on the function it returns, and `LocksModule`
finds jobs by reading that property from `instance[methodName]`. Below `@Cron()`, that function is the one Sentry
replaced, so the module registers nothing, and the inner wrapper, still called on every tick, throws.
