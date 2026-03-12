import { Module, ModuleMetadata } from '@nestjs/common';
import { BullModule, BullRootModuleOptions } from '@nestjs/bull';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { QUEUES } from '../../common/constants/queue.constant';
import { QueueService } from './queue.service';
import { BitcoinPriceProcessor } from './processors/bitcoin-price.processor';
import { BitcoinModule } from '../bitcoin/bitcoin.module';

const imports: ModuleMetadata['imports'] = [
  ConfigModule,
  BullModule.forRootAsync({
    imports: [ConfigModule],
    useFactory: (configService: ConfigService): BullRootModuleOptions => ({
      redis: {
        host: configService.get<string>('redis.host'),
        port: configService.get<number>('redis.port'),
        password: configService.get<string>('redis.password'),
      },
      defaultJobOptions: {
        removeOnComplete: true,
        removeOnFail: false,
      },
    }),
    inject: [ConfigService],
  }),
  BullModule.registerQueue({
    name: QUEUES.BITCOIN_PRICE,
  }),
  BitcoinModule,
];

@Module({
  imports,
  providers: [QueueService, BitcoinPriceProcessor],
  exports: [QueueService],
})
export class QueueModule {}
