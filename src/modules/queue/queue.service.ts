import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';
import { Queue, JobCounts } from 'bull';
import { QUEUES, JOBS } from '../../common/constants/queue.constant';

@Injectable()
export class QueueService implements OnApplicationBootstrap {
  private readonly logger = new Logger(QueueService.name);
  private readonly intervalMs: number;

  constructor(
    @InjectQueue(QUEUES.BITCOIN_PRICE) private readonly btcQueue: Queue,
    private readonly configService: ConfigService,
  ) {
    this.intervalMs = this.configService.get<number>('priceCheck.intervalMs');
  }

  /**
   * Register the repeatable job once the application has fully started.
   * Removes any stale repeatable jobs before registering to avoid duplicates
   * after restarts or config changes.
   */
  async onApplicationBootstrap(): Promise<void> {
    await this.clearStaleRepeatableJobs();
    await this.registerPriceCheckJob();
    this.logQueueStats();
  }

  // ─── Private helpers ────────────────────────────────────────────────────────

  private async registerPriceCheckJob(): Promise<void> {
    await this.btcQueue.add(
      JOBS.CHECK_BITCOIN_PRICE,
      {},
      {
        repeat: { every: this.intervalMs },
        removeOnComplete: true,
        removeOnFail: false,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5_000,
        },
      },
    );

    this.logger.log(
      `Repeatable job "${JOBS.CHECK_BITCOIN_PRICE}" registered ` +
        `(every ${this.intervalMs / 1000}s)`,
    );
  }

  /**
   * Remove all existing repeatable jobs for this queue to avoid ghost jobs
   * after an interval change or service restart.
   */
  private async clearStaleRepeatableJobs(): Promise<void> {
    const repeatableJobs = await this.btcQueue.getRepeatableJobs();
    for (const job of repeatableJobs) {
      await this.btcQueue.removeRepeatableByKey(job.key);
      this.logger.debug(`Removed stale repeatable job: ${job.key}`);
    }
  }

  private async logQueueStats(): Promise<void> {
    const counts: JobCounts = await this.btcQueue.getJobCounts();
    this.logger.log(
      `Queue "${QUEUES.BITCOIN_PRICE}" — ` +
        `active: ${counts.active}, waiting: ${counts.waiting}, ` +
        `completed: ${counts.completed}, failed: ${counts.failed}`,
    );
  }
}
