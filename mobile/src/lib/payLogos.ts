import type { PaymentMethodKey } from './siteExtras';

/** The brands' own logos (small, transparent), for the payment method marks. */
export const PAY_LOGOS: Partial<Record<PaymentMethodKey, number>> = {
  bkash: require('../../assets/pay/bkash.png'),
  nagad: require('../../assets/pay/nagad.png'),
  rocket: require('../../assets/pay/rocket.png'),
  bank: require('../../assets/pay/bank.png'),
};
