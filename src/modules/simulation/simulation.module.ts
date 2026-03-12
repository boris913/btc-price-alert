import { Module, forwardRef } from '@nestjs/common';
import { SimulationService } from './simulation.service';
import { SimulationController } from './simulation.controller';
import { BitcoinModule } from '../bitcoin/bitcoin.module'; // pour injecter BitcoinService

@Module({
  imports: [forwardRef(() => BitcoinModule)], // nécessaire pour utiliser BitcoinService dans le contrôleur
  providers: [SimulationService],
  controllers: [SimulationController],
  exports: [SimulationService],
})
export class SimulationModule {}