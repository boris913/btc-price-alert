import {
  Processor,
  Process,
  OnQueueFailed,
  OnQueueCompleted,
} from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { QUEUES, JOBS } from '../../../common/constants/queue.constant';
import { BitcoinService } from '../../bitcoin/bitcoin.service';

@Processor(QUEUES.BITCOIN_PRICE)
export class BitcoinPriceProcessor {
  private readonly logger = new Logger(BitcoinPriceProcessor.name);

  constructor(private readonly bitcoinService: BitcoinService) {}

  @Process(JOBS.CHECK_BITCOIN_PRICE)
  async handlePriceCheck(job: Job): Promise<void> {
    this.logger.debug(
      `Processing job #${job.id} — ${JOBS.CHECK_BITCOIN_PRICE}`,
    );
    await this.bitcoinService.checkPrice();
  }

  @OnQueueCompleted()
  onCompleted(job: Job): void {
    this.logger.debug(`Job #${job.id} completed`);
  }

  @OnQueueFailed()
  onFailed(job: Job, error: Error): void {
    this.logger.error(
      `Job #${job.id} failed (attempt ${job.attemptsMade}): ${error.message}`,
      error.stack,
    );
  }
}
