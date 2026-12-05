import type { BuildTask, HarborArea } from '../models/harbor.model';

/** As áreas do porto, na ordem em que são reformadas: cada uma abre quando a anterior fica pronta. */
export const HARBOR_AREAS: readonly HarborArea[] = [
  {
    id: 'cais',
    name: 'Cais',
    emoji: '🛶',
    description: 'Onde os barcos chegam com os peixes do dia.',
    tasks: [
      { id: 'cais-tabuas', name: 'Consertar as tábuas', emoji: '🪵', costInCoins: 30 },
      { id: 'cais-cordas', name: 'Trocar as cordas', emoji: '🪢', costInCoins: 40 },
      { id: 'cais-barco', name: 'Pintar o barquinho', emoji: '🚣', costInCoins: 60 },
      { id: 'cais-lampioes', name: 'Acender os lampiões', emoji: '🏮', costInCoins: 80 },
    ],
  },
  {
    id: 'mercado',
    name: 'Mercado do Peixe',
    emoji: '🏪',
    description: 'As bancas onde o porto inteiro faz compras.',
    tasks: [
      { id: 'mercado-banca', name: 'Montar a banca', emoji: '🧺', costInCoins: 100 },
      { id: 'mercado-toldo', name: 'Pôr o toldo listrado', emoji: '⛺', costInCoins: 130 },
      { id: 'mercado-placa', name: 'Pintar a placa', emoji: '🪧', costInCoins: 160 },
      { id: 'mercado-balanca', name: 'Trazer a balança', emoji: '⚖️', costInCoins: 200 },
    ],
  },
  {
    id: 'praia',
    name: 'Praia',
    emoji: '🏖️',
    description: 'Areia, sol e um quiosque de sucos.',
    tasks: [
      { id: 'praia-castelo', name: 'Fazer um castelo de areia', emoji: '🏰', costInCoins: 240 },
      { id: 'praia-coqueiros', name: 'Plantar coqueiros', emoji: '🌴', costInCoins: 280 },
      { id: 'praia-boias', name: 'Espalhar boias coloridas', emoji: '🛟', costInCoins: 320 },
      { id: 'praia-guarda-sol', name: 'Abrir os guarda-sóis', emoji: '⛱️', costInCoins: 360 },
    ],
  },
  {
    id: 'farol',
    name: 'Farol do Pedro',
    emoji: '💡',
    description: 'A luz que guia todos os barcos de volta para casa.',
    tasks: [
      { id: 'farol-escada', name: 'Arrumar a escada', emoji: '🪜', costInCoins: 400 },
      { id: 'farol-janelas', name: 'Limpar as janelas', emoji: '🪟', costInCoins: 450 },
      { id: 'farol-luz', name: 'Ligar a luz', emoji: '💡', costInCoins: 500 },
      { id: 'farol-bandeira', name: 'Hastear a bandeira', emoji: '🚩', costInCoins: 600 },
    ],
  },
];

export interface LocatedBuildTask {
  readonly task: BuildTask;
  readonly areaIndex: number;
}

const TASKS_BY_ID: ReadonlyMap<string, LocatedBuildTask> = new Map(
  HARBOR_AREAS.flatMap((area, areaIndex) => area.tasks.map((task) => [task.id, { task, areaIndex }] as const)),
);

export function findBuildTask(taskId: string): LocatedBuildTask | undefined {
  return TASKS_BY_ID.get(taskId);
}
