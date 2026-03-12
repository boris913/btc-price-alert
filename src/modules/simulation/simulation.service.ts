import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SimulationService {
  private readonly logger = new Logger(SimulationService.name);
  private simulatedPrice: number;
  private enabled: boolean;

  constructor(private configService: ConfigService) {
    this.enabled = this.configService.get<boolean>('simulation.enabled', false);
    this.simulatedPrice = this.configService.get<number>('simulation.price', 50000);
    if (this.enabled) {
      this.logger.warn(`🔧 SIMULATION MODE ENABLED – using fixed price: $${this.simulatedPrice}`);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getSimulatedPrice(): number {
    return this.simulatedPrice;
  }

  setSimulatedPrice(price: number): void {
    this.simulatedPrice = price;
    this.logger.log(`Simulated price updated to $${price}`);
  }
}