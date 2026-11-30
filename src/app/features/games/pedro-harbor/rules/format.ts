import { CURRENCY_EMOJI } from '../data/harbor-items.data';
import type { Currency, Reward } from '../models/harbor.model';

const NUMBER_FORMAT = new Intl.NumberFormat('pt-BR');

const CURRENCY_NAMES: Readonly<Record<Currency, { readonly one: string; readonly many: string }>> = {
  coins: { one: 'moeda', many: 'moedas' },
  energy: { one: 'de energia', many: 'de energia' },
  gems: { one: 'joia', many: 'joias' },
};

export function formatNumber(value: number): string {
  return NUMBER_FORMAT.format(value);
}

/** "1 joia", "30 moedas", "25 de energia". */
export function describeReward(reward: Reward): string {
  const names = CURRENCY_NAMES[reward.currency];

  return `${formatNumber(reward.amount)} ${reward.amount === 1 ? names.one : names.many}`;
}

/** O mesmo, com o desenho do recurso na frente, para botões e listas. */
export function describeRewardWithEmoji(reward: Reward): string {
  return `${CURRENCY_EMOJI[reward.currency]} ${describeReward(reward)}`;
}

/** "2 dias", "5 horas", "12 minutos": o que falta para o evento acabar. */
export function describeRemainingTime(milliseconds: number): string {
  const minutes = Math.max(1, Math.ceil(milliseconds / 60_000));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days >= 1) {
    return days === 1 ? '1 dia' : `${days} dias`;
  }

  if (hours >= 1) {
    return hours === 1 ? '1 hora' : `${hours} horas`;
  }

  return minutes === 1 ? '1 minuto' : `${minutes} minutos`;
}
