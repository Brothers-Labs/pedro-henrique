import type { Currency, Reward, Wallet } from '../models/harbor.model';

export function addReward(wallet: Wallet, reward: Reward): Wallet {
  return { ...wallet, [reward.currency]: wallet[reward.currency] + reward.amount };
}

export function addRewards(wallet: Wallet, rewards: readonly Reward[]): Wallet {
  return rewards.reduce(addReward, wallet);
}

/** Desconta o valor, ou devolve `null` quando não há o bastante. */
export function spend(wallet: Wallet, currency: Currency, amount: number): Wallet | null {
  if (wallet[currency] < amount) {
    return null;
  }

  return { ...wallet, [currency]: wallet[currency] - amount };
}
