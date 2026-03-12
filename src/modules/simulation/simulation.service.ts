import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SimulationService {
  private readonly logger = new Logger(SimulationService.name);
  private simulatedPrice: number;
  private enabled: boolean;

  constructor(private configService: ConfigService) {
    const enabledRaw = this.configService.get('SIMULATION_ENABLED');
    
    this.enabled = enabledRaw === 'true' || enabledRaw === true;
  
    this.simulatedPrice = this.configService.get<number>('SIMULATION_PRICE', 50000);
  
    if (this.enabled) {
      this.logger.warn(`🔧 MODE SIMULATION ACTIF (via .env) – Prix fixé à : $${this.simulatedPrice}`);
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