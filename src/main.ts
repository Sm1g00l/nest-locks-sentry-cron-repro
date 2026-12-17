import 'reflect-metadata';
import { Injectable, Module, SetMetadata } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { LocksModule, OnOneInstance } from '@nestjs/locks';
import { Cron, CronExpression, ScheduleModule } from '@nestjs/schedule';

const runs = { lockAboveCron: 0, lockBelowCron: 0 };

@Injectable()
class Jobs {
  @OnOneInstance({ key: 'repro:lock-above-cron' })
  @Cron(CronExpression.EVERY_SECOND)
  lockAboveCron(): void {
    runs.lockAboveCron++;
  }

  // The order used in the NestJS docs (task-scheduling page, Supabase recipe).
  @Cron(CronExpression.EVERY_SECOND)
  @OnOneInstance({ key: 'repro:lock-below-cron' })
  lockBelowCron(): void {
    runs.lockBelowCron++;
  }

  // No @nestjs/locks involved: plain reflect-metadata set below @Cron.
  @Cron(CronExpression.EVERY_SECOND)
  @SetMetadata('repro:marker', 'set below @Cron')
  markedBelowCron(): void {}
}

@Module({
  imports: [
    ScheduleModule.forRoot(),
    LocksModule.forRoot({ allowInMemoryStorage: true }),
  ],
  providers: [Jobs],
})
class AppModule {}

const app = await NestFactory.createApplicationContext(AppModule);
await new Promise((resolve) => setTimeout(resolve, 3500));

const jobs = app.get(Jobs);
console.log('\n--- result after 3.5 s of every-second ticks');
console.table({
  '@OnOneInstance above @Cron': { runs: runs.lockAboveCron },
  '@Cron above @OnOneInstance': { runs: runs.lockBelowCron },
});
console.log(
  "Reflect.getMetadata('repro:marker', jobs.markedBelowCron) =",
  Reflect.getMetadata('repro:marker', jobs.markedBelowCron),
);
await app.close();
process.exit(0);
