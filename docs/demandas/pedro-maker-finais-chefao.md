# Demanda — Pedro Maker: Flor Estrela Azul sorteia o chefão e fases com 1 ou 2 finais

## Pedido original (Pedro, 2026-12-06)

> quero novas ideias no pedro maker e no pedro craft
> faz a flor estrela azul fazer o final misturar chefão - pedro maker
> faz os botões de colocar 1 ou 2 objetos finais - pedro maker
>
> não esqueça da mensagem

O item do Pedro Craft (o pistão que puxa o slime com a alavanca) é tratado em outra branch.

## Decisões confirmadas com o Pedro

- **Flor Estrela Azul — "sorteia um chefão":** quem pega a flor faz o fim da fase virar um dos
  seis chefões dos mundos do Pedro Maker (Rei Slime, Rei Cacto, Gelatão, Magmão, Cometa Rei e
  Rei Abóbora). O sorteio é feito de novo a cada partida: jogando a mesma fase outra vez, pode
  sair outro chefão. O texto na tela e o
  mascote dizem o nome do chefão sorteado.
- **Botões "1 final" e "2 finais" — "precisa dos dois":** nas abas Portais e Bandeiras do
  editor. Com dois finais, a fase só termina depois que o herói passa pelos dois, em qualquer
  ordem. O primeiro final alcançado fica marcado como passado: o redemoinho fecha (ou a
  bandeira desce), aparece "✅ FALTA 1 FINAL!" e o mascote avisa que falta o outro. O segundo
  termina a fase.

## Decisões de implementação

- **Nada novo no formato da fase salva.** A quantidade de finais é a quantidade de portais
  (arco, castelo ou bandeira) na fase. Fases antigas têm um portal e continuam com um final.
  O editor guarda só a escolha "2 finais" (`finalCount`) enquanto o segundo final ainda não
  foi colocado, também no rascunho automático.
- **Com dois finais,** o segundo portal colocado fica junto do primeiro; um terceiro substitui
  o mais antigo, do mesmo jeito que o início e o portal único já funcionavam.
- **Voltar de 2 para 1 final** deixa só o final colocado por último e tira o outro da fase.
  É um passo só, que dá para desfazer.
- **Conferência da fase:** aceita um ou dois finais; com três, avisa "A fase pode ter no máximo
  2 finais.". O validador de alcance só aprova quando todos os finais podem ser alcançados.
- **Flor Estrela Azul com dois finais:** vira chefão o final que ainda falta; faltando os dois,
  o mais longe do herói. Enquanto o chefão não cai, os finais que faltam ficam fechados; o já
  passado continua passado. Vencido o chefão, o baú abre os finais fechados.
- **Comemoração:** segue o desenho do final que terminou a fase (bandeira: desce o mastro;
  portal ou castelo: gira e entra).
- O minimapa e a miniatura da fase já desenham cada portal pela cor do tipo, então mostram os
  dois finais sem mudança.

## Checklist

- [x] RO01 — Flor Estrela Azul sorteia um dos seis chefões dos mundos, com o sorteio da partida.
- [x] RO02 — Texto na tela e mascote com o nome do chefão sorteado.
- [x] RO03 — Botões "1 final" e "2 finais" nas abas Portais e Bandeiras do editor.
- [x] RO04 — Com dois finais, a fase só termina depois de passar pelos dois, em qualquer ordem.
- [x] RO05 — Final passado: redemoinho fecha ou bandeira desce, "FALTA 1 FINAL!" e fala do mascote.
- [x] RO06 — Voltar para um final tira o mais antigo, num passo que dá para desfazer.
- [x] RO07 — Conferência (até 2 finais) e validador de alcance (todos os finais alcançáveis).
- [x] RO08 — Fases e rascunhos antigos continuam abrindo com um final.
- [x] RO09 — Testes unitários do sorteio, dos dois finais, do editor, do rascunho e do alcance.
