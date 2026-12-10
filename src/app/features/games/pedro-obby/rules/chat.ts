/** O chat do Pedro Obby é só do próprio jogador: nada sai do aparelho. */

export const CHAT_MAX_LENGTH = 60;

/** Quanto tempo o balão fica em cima do nome. */
export const CHAT_BUBBLE_MS = 6000;

/** Quantas falas a janela de conversa mostra. */
export const CHAT_LOG_SIZE = 6;

export interface ChatMessage {
  readonly id: number;
  readonly author: string;
  readonly text: string;
  readonly sentAt: number;
}

/** Só o que importa da tecla para decidir se ela abre o chat. */
export interface ChatKey {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
}

const LETTER = /^\p{L}$/u;

/**
 * As letras do teclado, do Q ao W e todas as outras, abrem o chat já com a
 * letra escrita, como o Pedro pediu: "clique de Q a W pra falar qualquer
 * coisa". Por isso o boneco anda com as setas e pula com o espaço.
 *
 * Atalhos com Ctrl, Alt ou Cmd continuam sendo do navegador.
 */
export function opensChat(key: ChatKey): boolean {
  if (key.ctrlKey || key.altKey || key.metaKey) {
    return false;
  }

  return key.key === 'Enter' || LETTER.test(key.key);
}

/** A letra que já entra escrita no chat; o Enter abre o chat vazio. */
export function initialDraft(key: ChatKey): string {
  return LETTER.test(key.key) ? key.key : '';
}

/** A fala limpa (sem espaços sobrando e sem caracteres de controle), ou `null` se ficou vazia. */
export function sanitizeChatText(raw: string): string | null {
  const text = raw
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT_MAX_LENGTH)
    .trim();

  return text.length > 0 ? text : null;
}

/** Acrescenta a fala no fim da conversa, mantendo só as últimas. */
export function appendChatMessage(log: readonly ChatMessage[], message: ChatMessage): readonly ChatMessage[] {
  return [...log, message].slice(-CHAT_LOG_SIZE);
}

/** A fala que ainda aparece no balão naquele instante, se houver. */
export function activeBubble(log: readonly ChatMessage[], now: number): ChatMessage | null {
  const last = log.at(-1);

  return last && now - last.sentAt < CHAT_BUBBLE_MS ? last : null;
}
