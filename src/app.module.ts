import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { validationSchema } from './config/validation.schema';
import { RedisModule } from './modules/redis/redis.module';
import { MailModule } from './modules/mail/mail.module';
import { AlertModule } from './modules/alert/alert.module';
import { BitcoinModule } from './modules/bitcoin/bitcoin.module';
import { QueueModule } from './modules/queue/queue.module';
import { SimulationModule } from './modules/simulation/simulation.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema,
      validationOptions: {
        allowUnknown: true,
        abortEarly: false,
      },
    }),
    RedisModule,
    MailModule,
    AlertModule,
    BitcoinModule,
    QueueModule,
    SimulationModule,
  ],
})
export class AppModule {}
