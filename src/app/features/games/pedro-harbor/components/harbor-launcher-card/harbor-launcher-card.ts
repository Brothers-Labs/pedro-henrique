import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Porta de entrada do Pedro Harbor na página de jogos.
 *
 * O mesmo desenho dos cartões do Pedro Maker e do Pedro Sprunks. É estático:
 * a página de jogos sai pronta do build, e o porto guardado só é lido dentro
 * do jogo.
 */
@Component({
  selector: 'app-harbor-launcher-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <article class="launcher">
      <div class="launcher__art launcher__art--harbor" aria-hidden="true">
        <span class="launcher__lighthouse">💡</span>
        <span class="launcher__boat">⛵</span>
        <span class="launcher__fish">🐠</span>
        <span class="launcher__sea"></span>
      </div>

      <div class="launcher__body">
        <h2 class="launcher__title launcher__title--harbor">PEDRO HARBOR</h2>
        <p class="launcher__subtitle">Junte, cozinhe e reforme o porto!</p>
        <ul class="launcher__features">
          <li>🎣 Geradores que soltam peixes, plantas e frutas</li>
          <li>✨ Junte dois itens iguais para fazer um melhor</li>
          <li>🍲 Cozinha com pedidos dos clientes do porto</li>
          <li>🔨 Reforme o cais, o mercado, a praia e o farol</li>
          <li>⛵ Eventos da semana, perfil e loja</li>
        </ul>
        <div class="launcher__actions">
          <a class="button button--primary" routerLink="/jogos/pedro-harbor">
            <span aria-hidden="true">▶</span> Jogar agora
          </a>
        </div>
      </div>
    </article>
  `,
  styleUrls: ['../../../pedro-maker/components/maker-launcher-card/maker-launcher-card.scss', './harbor-launcher-card.scss'],
})
export class HarborLauncherCard {}
