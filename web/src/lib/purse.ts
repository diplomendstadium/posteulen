/**
 * v1.3.1: what a player can spend (SPEC 9.1.6, 9.1.7): privileged players have unlimited gold,
 * and owl biscuits, treats and (v1.5.1) mealworms from the pouch make feeding free.
 */
import { account } from './auth.svelte.ts';
import { fill, goldText, t } from './i18n.svelte.ts';

/** The special status set by the admin is running. */
export function privileged(): boolean {
  const privilege = account.profile?.privileged;
  if (!privilege) return false;
  return privilege.until === null || privilege.until > Date.now();
}

/** The gold that may be spent now – unlimited with the special status. */
export function spendableGold(): number {
  return privileged() ? Number.POSITIVE_INFINITY : (account.profile?.gold ?? 0);
}

export type BagKind = 'biscuits' | 'treats' | 'mealworms';

/** The pouch: owl biscuits, treats and mealworms. */
export function bag(): { biscuits: number; treats: number; mealworms: number } {
  const pouch = account.profile?.bag;
  return {
    biscuits: pouch?.biscuits ?? 0,
    treats: pouch?.treats ?? 0,
    mealworms: pouch?.mealworms ?? 0,
  };
}

/** "3 Eulenkekse", "1 Mehlwurm" … for the pouch notice and a redeemed voucher. */
export function bagItem(kind: BagKind, count: number): string {
  const one = {
    biscuits: t.bag.biscuitsOne,
    treats: t.bag.treatsOne,
    mealworms: t.bag.mealwormsOne,
  };
  const many = { biscuits: t.bag.biscuits, treats: t.bag.treats, mealworms: t.bag.mealworms };
  return count === 1 ? one[kind] : fill(many[kind], { count });
}

/** A paid kind of feeding: owl biscuit, treat, or a chick's mealworm. */
export type CareKind = 'feed' | 'snack' | 'mealworm';

const BAG_OF: Record<CareKind, BagKind> = {
  feed: 'biscuits',
  snack: 'treats',
  mealworm: 'mealworms',
};

/** v1.5.1: this feeding would cost gold right now (no special status, nothing in the pouch). */
export function costsGold(kind: CareKind): boolean {
  return !privileged() && bag()[BAG_OF[kind]] === 0;
}

/**
 * v1.5.1: a feeding is offered – unless the player hides feeding that costs gold right now
 * (setting „Kostenpflichtige Fütterungen ausblenden“, SPEC 8.5, 8.10). `free` for feedings that
 * cost nothing anyway (bot owls).
 */
export function careOffered(kind: CareKind, free = false): boolean {
  return free || account.profile?.hidePaidCare !== true || !costsGold(kind);
}

/**
 * What a biscuit, a snack or a mealworm costs right now, as the text in brackets on the button:
 * free with the special status, from the pouch while it holds some, otherwise the price.
 */
export function careCost(kind: CareKind, price: number): string {
  if (privileged()) return t.owls.free;
  if (bag()[BAG_OF[kind]] > 0) return t.owls.fromBag;
  return goldText(price);
}
