import { Controller, Post, Body, Get, Logger, HttpCode, HttpStatus } from '@nestjs/common';
import { SimulationService } from './simulation.service';
import { BitcoinService } from '../bitcoin/bitcoin.service';

@Controller('simulation')
export class SimulationController {
  private readonly logger = new Logger(SimulationController.name);

  constructor(
    private readonly simulationService: SimulationService,
    private readonly bitcoinService: BitcoinService,
  ) {}

  /**
   * GET /simulation/status
   * Retourne l'état actuel de la simulation.
   */
  @Get('status')
  getStatus() {
    return {
      enabled: this.simulationService.isEnabled(),
      simulatedPrice: this.simulationService.getSimulatedPrice(),
    };
  }

  /**
   * POST /simulation/price
   * Met à jour le prix simulé.
   */
  @Post('price')
  @HttpCode(HttpStatus.OK)
  setSimulatedPrice(@Body('price') price: number) {
    if (typeof price !== 'number' || price <= 0) {
      return { error: 'Le prix doit être un nombre positif.' };
    }
    this.simulationService.setSimulatedPrice(price);
    return { message: `Prix simulé mis à jour : $${price}` };
  }

  /**
   * POST /simulation/trigger
   * Déclenche manuellement une vérification de prix (utile pour tester immédiatement).
   */
  @Post('trigger')
  @HttpCode(HttpStatus.OK)
  async triggerCheck() {
    this.logger.log('Déclenchement manuel de la vérification de prix');
    await this.bitcoinService.checkPrice();
    return { message: 'Vérification effectuée' };
  }

  /**
   * POST /simulation/sequence
   * Simule une séquence de prix (ex: [60000, 62000, 61800]) pour tester des variations.
   * Attention : cette endpoint est basique, elle met à jour le prix et déclenche un check à chaque appel.
   * Pour une séquence automatique, il faudrait un mécanisme plus avancé.
   */
  @Post('sequence')
  @HttpCode(HttpStatus.OK)
  async runSequence(@Body('prices') prices: number[]) {
    if (!Array.isArray(prices) || prices.length === 0) {
      return { error: 'Fournissez un tableau de prix.' };
    }
    const results = [];
    for (const price of prices) {
      this.simulationService.setSimulatedPrice(price);
      await this.bitcoinService.checkPrice();
      results.push({ price, checked: true });
      // Attendre un peu entre chaque check pour simuler le temps réel ?
      // await new Promise(resolve => setTimeout(resolve, 1000));
    }
    return { message: 'Séquence exécutée', results };
  }
}
