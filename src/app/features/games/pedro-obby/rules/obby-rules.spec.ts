import { FINISH_REWARD, OBBY_COURSE } from '../data/obby-course.data';
import { DEFAULT_LOOK, WARDROBE } from '../data/obby-wardrobe.data';
import type { AvatarLook, ObbyResult, ObbyState } from '../models/obby.model';
import { avatarParts } from './avatar-parts';
import { createCharacter, deleteCharacter, MAX_CHARACTERS, normalizeCharacterName, selectCharacter } from './characters';
import { activeBubble, appendChatMessage, CHAT_BUBBLE_MS, CHAT_LOG_SIZE, CHAT_MAX_LENGTH, type ChatKey, initialDraft, opensChat, sanitizeChatText } from './chat';
import { formatRunTime } from './format';
import {
  currentStageIndex,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  platformRectAt,
  type RunControls,
  type RunEvent,
  type RunState,
  startRun,
  stepRun,
} from './obby-run';
import { createInitialState, DEFAULT_CHARACTER_ID, parseObbyState } from './obby-state';
import { earnCoins, finishCourse } from './rewards';
import { buyItem } from './shop';

const NO_INPUT: RunControls = { left: false, right: false, jump: false };
const RIGHT: RunControls = { left: false, right: true, jump: false };

function expectState(result: ObbyResult): ObbyState {
  if (!result.ok) {
    throw new Error(`Era para dar certo, mas falhou: ${result.reason}`);
  }

  return result.state;
}

function platformRect(id: string, time: number): ReturnType<typeof platformRectAt> {
  const platform = OBBY_COURSE.platforms.find((candidate) => candidate.id === id);

  if (!platform) {
    throw new Error(`Peça desconhecida: ${id}`);
  }

  return platformRectAt(platform, time);
}

/** O boneco parado em cima da peça, na posição pedida. */
function standingOn(id: string, x: number, overrides: Partial<RunState> = {}): RunState {
  const rect = platformRect(id, 0);

  return { ...startRun(OBBY_COURSE), x, y: rect.y - PLAYER_HEIGHT, groundId: id, groundedAt: 0, ...overrides };
}

function simulate(run: RunState, controls: RunControls, steps: number): { run: RunState; events: RunEvent[] } {
  const events: RunEvent[] = [];
  let current = run;

  for (let step = 0; step < steps; step += 1) {
    const result = stepRun(current, controls, OBBY_COURSE);
    current = result.run;
    events.push(...result.events);
  }

  return { run: current, events };
}

function key(value: string, modifiers: Partial<ChatKey> = {}): ChatKey {
  return { key: value, ctrlKey: false, altKey: false, metaKey: false, ...modifiers };
}

describe('Pedro Obby — regras', () => {
  describe('estado guardado', () => {
    it('começa com o Pedro escolhido, sem moedas e sem compras', () => {
      const state = createInitialState();

      expect(state.characters.map((character) => character.name)).toEqual(['Pedro']);
      expect(state.selectedCharacterId).toBe(DEFAULT_CHARACTER_ID);
      expect(state.coins).toBe(0);
      expect(state.ownedItemIds).toEqual([]);
    });

    it('volta ao começo com JSON quebrado ou de outra versão', () => {
      expect(parseObbyState('{ quebrado')).toEqual(createInitialState());
      expect(parseObbyState(JSON.stringify({ version: 99, coins: 50 }))).toEqual(createInitialState());
      expect(parseObbyState(null)).toEqual(createInitialState());
    });

    it('aproveita as partes boas e descarta as ruins, uma a uma', () => {
      const raw = JSON.stringify({
        version: 1,
        coins: -5,
        characters: [
          { id: 'ana', name: '  Ana  Clara ', look: { ...DEFAULT_LOOK, hat: 'hat-crown', shirt: 'pants-blue' } },
          { id: 'ana', name: 'Repetida', look: DEFAULT_LOOK },
          { id: 'sem-nome', name: '<script>', look: DEFAULT_LOOK },
          'lixo',
        ],
        selectedCharacterId: 'não-existe',
        ownedItemIds: ['hat-crown', 'hat-crown', 'skin-peach', 'item-inventado', 7],
        bestTimeMs: 'rápido',
        finishes: 3,
      });

      const state = parseObbyState(raw);

      expect(state.coins).toBe(0);
      expect(state.characters).toEqual([
        { id: 'ana', name: 'Ana Clara', look: { ...DEFAULT_LOOK, hat: 'hat-crown', shirt: DEFAULT_LOOK.shirt } },
      ]);
      expect(state.selectedCharacterId).toBe('ana');
      expect(state.ownedItemIds).toEqual(['hat-crown']);
      expect(state.bestTimeMs).toBeNull();
      expect(state.finishes).toBe(3);
    });
  });

  describe('personagens', () => {
    const look: AvatarLook = { ...DEFAULT_LOOK, shirt: 'shirt-green' };

    it('limpa o nome e recusa o que não serve para aparecer em cima do boneco', () => {
      expect(normalizeCharacterName('  João   Pedro ')).toBe('João Pedro');
      expect(normalizeCharacterName('   ')).toBeNull();
      expect(normalizeCharacterName('a'.repeat(17))).toBeNull();
      expect(normalizeCharacterName('<b>oi</b>')).toBeNull();
    });

    it('cria o personagem e já deixa ele escolhido', () => {
      const state = expectState(createCharacter(createInitialState(), 'Lia', look, 'lia'));

      expect(state.characters.at(-1)).toEqual({ id: 'lia', name: 'Lia', look });
      expect(state.selectedCharacterId).toBe('lia');
    });

    it('não deixa usar item que ainda não foi comprado', () => {
      expect(createCharacter(createInitialState(), 'Rei', { ...look, hat: 'hat-crown' }, 'rei')).toEqual({
        ok: false,
        reason: 'item-locked',
      });
    });

    it('recusa item de outra parte do corpo e passa do limite de personagens', () => {
      expect(createCharacter(createInitialState(), 'Lia', { ...look, hat: 'shirt-red' }, 'lia')).toEqual({
        ok: false,
        reason: 'item-locked',
      });

      let state = createInitialState();

      for (let index = 1; index < MAX_CHARACTERS; index += 1) {
        state = expectState(createCharacter(state, `Boneco ${index}`, look, `boneco-${index}`));
      }

      expect(createCharacter(state, 'Sobra', look, 'sobra')).toEqual({ ok: false, reason: 'too-many-characters' });
    });

    it('escolhe e apaga, mas sempre deixa um personagem', () => {
      const withTwo = expectState(createCharacter(createInitialState(), 'Lia', look, 'lia'));
      const backToPedro = expectState(selectCharacter(withTwo, DEFAULT_CHARACTER_ID));

      expect(backToPedro.selectedCharacterId).toBe(DEFAULT_CHARACTER_ID);
      expect(selectCharacter(withTwo, 'fantasma')).toEqual({ ok: false, reason: 'unknown-character' });

      const withoutLia = expectState(deleteCharacter(withTwo, 'lia'));

      expect(withoutLia.selectedCharacterId).toBe(DEFAULT_CHARACTER_ID);
      expect(deleteCharacter(withoutLia, DEFAULT_CHARACTER_ID)).toEqual({ ok: false, reason: 'last-character' });
    });
  });

  describe('loja e Pedrocoins', () => {
    it('compra com Pedrocoins e libera o item no Criar personagem', () => {
      const rich = earnCoins(createInitialState(), 100);
      const state = expectState(buyItem(rich, 'hat-crown'));

      expect(state.coins).toBe(40);
      expect(state.ownedItemIds).toEqual(['hat-crown']);
      expect(createCharacter(state, 'Rei', { ...DEFAULT_LOOK, hat: 'hat-crown' }, 'rei').ok).toBeTrue();
    });

    it('explica por que a compra não aconteceu', () => {
      const state = createInitialState();

      expect(buyItem(state, 'hat-crown')).toEqual({ ok: false, reason: 'not-enough-coins' });
      expect(buyItem(state, 'skin-peach')).toEqual({ ok: false, reason: 'already-owned' });
      expect(buyItem(state, 'item-inventado')).toEqual({ ok: false, reason: 'unknown-item' });
    });

    it('ignora quantidades estranhas de moedas', () => {
      const state = createInitialState();

      expect(earnCoins(state, 0)).toBe(state);
      expect(earnCoins(state, -3)).toBe(state);
      expect(earnCoins(state, 1.5)).toBe(state);
    });

    it('paga a chegada e guarda só o melhor tempo', () => {
      const first = finishCourse(createInitialState(), 65_400);
      const slower = finishCourse(first, 90_000);

      expect(first.coins).toBe(FINISH_REWARD);
      expect(slower.bestTimeMs).toBe(65_400);
      expect(slower.finishes).toBe(2);
      expect(formatRunTime(65_400)).toBe('1:05');
    });

    it('tem itens de graça em todas as partes e preços positivos no resto', () => {
      const slots = new Set(WARDROBE.filter((item) => item.price === 0).map((item) => item.slot));

      expect(slots.size).toBe(5);
      expect(WARDROBE.every((item) => Number.isInteger(item.price) && item.price >= 0)).toBeTrue();
      expect(new Set(WARDROBE.map((item) => item.id)).size).toBe(WARDROBE.length);
    });
  });

  describe('chat (responder)', () => {
    it('abre com as letras de Q a W e com o Enter, mas não com setas, espaço ou atalhos', () => {
      expect(opensChat(key('q'))).toBeTrue();
      expect(opensChat(key('W'))).toBeTrue();
      expect(opensChat(key('ç'))).toBeTrue();
      expect(opensChat(key('Enter'))).toBeTrue();
      expect(opensChat(key('ArrowLeft'))).toBeFalse();
      expect(opensChat(key(' '))).toBeFalse();
      expect(opensChat(key('c', { ctrlKey: true }))).toBeFalse();
      expect(initialDraft(key('q'))).toBe('q');
      expect(initialDraft(key('Enter'))).toBe('');
    });

    it('limpa a fala e corta no tamanho máximo', () => {
      expect(sanitizeChatText('  oi\n\n  tudo bem? ')).toBe('oi tudo bem?');
      expect(sanitizeChatText('   ')).toBeNull();
      expect(sanitizeChatText('a'.repeat(CHAT_MAX_LENGTH + 10))?.length).toBe(CHAT_MAX_LENGTH);
    });

    it('mostra o balão só por alguns segundos e guarda as últimas falas', () => {
      let log = appendChatMessage([], { id: 1, author: 'Pedro', text: 'oi', sentAt: 1000 });

      expect(activeBubble(log, 1000 + CHAT_BUBBLE_MS - 1)?.text).toBe('oi');
      expect(activeBubble(log, 1000 + CHAT_BUBBLE_MS)).toBeNull();

      for (let id = 2; id <= CHAT_LOG_SIZE + 3; id += 1) {
        log = appendChatMessage(log, { id, author: 'Pedro', text: `fala ${id}`, sentAt: 1000 + id });
      }

      expect(log.length).toBe(CHAT_LOG_SIZE);
      expect(log.at(-1)?.text).toBe(`fala ${CHAT_LOG_SIZE + 3}`);
    });
  });

  describe('boneco', () => {
    it('monta o mesmo corpo para qualquer visual e acrescenta chapéu e cabelo', () => {
      const bald = avatarParts({ ...DEFAULT_LOOK, hair: 'hair-none', hat: 'hat-none' });
      const crowned = avatarParts({ ...DEFAULT_LOOK, hair: 'hair-none', hat: 'hat-crown' });

      expect(bald.length).toBe(9);
      expect(crowned.length).toBeGreaterThan(bald.length);
      expect(crowned.some((part) => part.color === '#f2b705')).toBeTrue();
    });

    it('troca item desconhecido pela cor padrão', () => {
      const parts = avatarParts({ ...DEFAULT_LOOK, shirt: 'não-existe' });

      expect(parts.some((part) => part.color === '#e8473d')).toBeTrue();
    });
  });

  describe('física do obby', () => {
    it('fica parado no chão e anda para a direita', () => {
      const still = simulate(startRun(OBBY_COURSE), NO_INPUT, 30).run;

      expect(still.groundId).toBe('start');
      expect(still.y).toBeCloseTo(10 - PLAYER_HEIGHT, 5);

      const walked = simulate(still, RIGHT, 30).run;

      expect(walked.x).toBeCloseTo(still.x + 3.5, 1);
    });

    it('volta para o começo ao cair do percurso', () => {
      const falling: RunState = { ...startRun(OBBY_COURSE), x: 9.5, y: 15 };
      const { run, events } = simulate(falling, NO_INPUT, 20);

      expect(events).toContain('fall');
      expect(run.x).toBe(OBBY_COURSE.spawn.x);
      expect(run.falls).toBe(1);
    });

    it('marca a bandeira e, ao encostar na lava, volta para ela', () => {
      const onCheckpoint = simulate(standingOn('checkpoint-1', 27, { groundId: null }), NO_INPUT, 5);

      expect(onCheckpoint.events).toContain('checkpoint');
      expect(currentStageIndex(onCheckpoint.run, OBBY_COURSE)).toBe(1);

      const inLava: RunState = { ...onCheckpoint.run, x: 46.8, y: 8.5 - PLAYER_HEIGHT + 0.3, groundId: null };
      const { run, events } = simulate(inLava, NO_INPUT, 1);

      expect(events).toEqual(['lava']);
      expect(run.x).toBeCloseTo(27.5, 5);
      expect(run.checkpointId).toBe('checkpoint-1');
    });

    it('não volta para uma bandeira anterior', () => {
      const later = standingOn('checkpoint-1', 27, { checkpointId: 'checkpoint-2', groundId: null });
      const { run, events } = simulate(later, NO_INPUT, 5);

      expect(events).not.toContain('checkpoint');
      expect(run.checkpointId).toBe('checkpoint-2');
    });

    it('leva o boneco junto com a balsa', () => {
      const onFerry = standingOn('ferry', 60);
      const { run } = simulate(onFerry, NO_INPUT, 120);

      expect(run.groundId).toBe('ferry');
      expect(run.x).toBeCloseTo(64, 1);
    });

    it('pega cada moeda uma vez só', () => {
      const underCoin: RunState = { ...standingOn('step-1', 12), collectedCoinIds: [] };
      const jump = simulate(underCoin, { left: false, right: false, jump: true }, 40);

      expect(jump.events.filter((event) => event === 'coin').length).toBe(1);
      expect(jump.run.collectedCoinIds).toEqual(['coin-1']);
    });

    it('pode ser terminado do começo ao fim, passando por todas as etapas', () => {
      const result = playWholeCourse();

      expect(result.events).not.toContain('lava');
      expect(result.events).not.toContain('fall');
      expect(result.events.filter((event) => event === 'checkpoint').length).toBe(3);
      expect(result.events).toContain('bounce');
      expect(result.events).toContain('finish');
      expect(result.run.finishedAt).not.toBeNull();
    });
  });
});

/* ------------------------------------------------------------------ */
/* Piloto automático: joga o obby como uma criança que já conhece o caminho. */
/* ------------------------------------------------------------------ */

interface Hop {
  readonly to: string;
  /** `false` quando o caminho é andando (ou pelo pula-pula). */
  readonly jump?: boolean;
  /** Onde pular; por padrão, na beirada da peça em que está. */
  readonly jumpAtX?: number;
  /** Onde soltar a seta no ar; por padrão, no meio da peça de destino. */
  readonly landX?: number;
  /** Esperar a peça que mexe chegar a um bom lugar antes de pular. */
  readonly waitFor?: (run: RunState) => boolean;
}

const HOPS: readonly Hop[] = [
  { to: 'step-1' },
  { to: 'step-2' },
  { to: 'step-3' },
  { to: 'checkpoint-1' },
  { to: 'rock-1' },
  { to: 'rock-2' },
  { to: 'rock-3' },
  { to: 'bridge', landX: 45 },
  { to: 'bridge', jumpAtX: 45.3, landX: 49.5 },
  { to: 'checkpoint-2' },
  { to: 'ferry', waitFor: (run) => platformRect('ferry', run.timeSeconds).x < 59.3 },
  {
    to: 'elevator',
    waitFor: (run) => platformRect('ferry', run.timeSeconds).x > 62.7 && platformRect('elevator', run.timeSeconds).y > 6.5,
  },
  { to: 'ledge' },
  { to: 'checkpoint-3' },
  { to: 'yard-left', jump: false },
  { to: 'tower', jump: false, landX: 93 },
  { to: 'stair-1' },
  { to: 'stair-2' },
  { to: 'finish' },
];

const HOP_STEP_LIMIT = 60 * 20;

function playWholeCourse(): { run: RunState; events: RunEvent[] } {
  let run = simulate(startRun(OBBY_COURSE), NO_INPUT, 10).run;
  const events: RunEvent[] = [];

  for (const hop of HOPS) {
    const result = playHop(run, hop);
    run = result.run;
    events.push(...result.events);

    if (result.events.includes('lava') || result.events.includes('fall')) {
      throw new Error(`O piloto caiu no caminho para ${hop.to}.`);
    }
  }

  return { run, events };
}

function playHop(start: RunState, hop: Hop): { run: RunState; events: RunEvent[] } {
  const events: RunEvent[] = [];
  let run = start;
  let phase: 'walk' | 'wait' | 'air' = hop.jump === false ? 'air' : 'walk';
  let hasLeftGround = false;

  for (let step = 0; step < HOP_STEP_LIMIT; step += 1) {
    const target = platformRect(hop.to, run.timeSeconds);
    const landX = hop.landX ?? target.x + target.width / 2;
    let controls = NO_INPUT;

    if (phase === 'walk') {
      const ground = run.groundId ? platformRect(run.groundId, run.timeSeconds) : null;
      const jumpAtX = hop.jumpAtX ?? (ground ? ground.x + ground.width - PLAYER_WIDTH - 0.15 : run.x);

      if (run.x < jumpAtX) {
        controls = RIGHT;
      } else {
        phase = 'wait';
      }
    }

    if (phase === 'wait' && run.groundId !== null && (hop.waitFor?.(run) ?? true)) {
      controls = { left: false, right: true, jump: true };
      phase = 'air';
    } else if (phase === 'air') {
      controls = { left: false, right: run.x + PLAYER_WIDTH / 2 < landX, jump: false };
    }

    const result = stepRun(run, controls, OBBY_COURSE);
    run = result.run;
    events.push(...result.events);
    hasLeftGround ||= run.groundId === null;

    const hasFallen = result.events.includes('lava') || result.events.includes('fall');

    if (hasFallen || (phase === 'air' && hasLeftGround && run.groundId === hop.to)) {
      return { run, events };
    }
  }

  throw new Error(`O piloto não chegou em ${hop.to} a tempo.`);
}
