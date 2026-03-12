import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BitcoinService } from './bitcoin.service';
import { BitcoinController } from './bitcoin.controller';
import { AlertModule } from '../alert/alert.module';
import { SimulationModule } from '../simulation/simulation.module';

@Module({
  imports: [ConfigModule, AlertModule, forwardRef(() => SimulationModule), ],
  controllers: [BitcoinController],
  providers: [BitcoinService],
  exports: [BitcoinService],
})
export class BitcoinModule {}
