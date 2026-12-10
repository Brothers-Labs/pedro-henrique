import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Porta de entrada do Pedro Obby na página de jogos.
 *
 * O mesmo desenho dos cartões do Pedro Maker e do Pedro Harbor. É estático:
 * a página de jogos sai pronta do build, e o que está guardado só é lido
 * dentro do jogo.
 */
@Component({
  selector: 'app-obby-launcher-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <article class="launcher">
      <div class="launcher__art launcher__art--obby" aria-hidden="true">
        <span class="launcher__block launcher__block--one"></span>
        <span class="launcher__block launcher__block--two"></span>
        <span class="launcher__block launcher__block--three"></span>
        <span class="launcher__trophy">🏆</span>
        <span class="launcher__chat">oi!</span>
        <span class="launcher__lava"></span>
      </div>

      <div class="launcher__body">
        <h2 class="launcher__title launcher__title--obby">PEDRO OBBY</h2>
        <p class="launcher__subtitle">Crie, pule e fale no chat!</p>
        <ul class="launcher__features">
          <li>🧑‍🎨 Crie personagens de blocos com o seu nome</li>
          <li>🌋 Obby com lava, balsa, elevador e pula-pula</li>
          <li>🚩 Bandeiras: caiu, volta para a última</li>
          <li>💬 Fale no chat e veja o balão em cima do nome</li>
          <li>🪙 Ganhe Pedrocoins e compre roupas na loja</li>
        </ul>
        <div class="launcher__actions">
          <a class="button button--primary" routerLink="/jogos/pedro-obby">
            <span aria-hidden="true">▶</span> Jogar agora
          </a>
          <a class="button button--secondary" routerLink="/jogos/pedro-obby/criar">Criar personagem</a>
        </div>
      </div>
    </article>
  `,
  styleUrls: ['../../../pedro-maker/components/maker-launcher-card/maker-launcher-card.scss', './obby-launcher-card.scss'],
})
export class ObbyLauncherCard {}
