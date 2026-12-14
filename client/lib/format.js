const TZ = 'Africa/Johannesburg';

export const rand = (cents) => {
  const [whole, dec] = (cents / 100).toFixed(2).split('.');
  return `R${whole.replace(/\B(?=(\d{3})+$)/g, ' ')}${dec === '00' ? '' : `.${dec}`}`;
};
export const toCents = (value) => Math.round(Number(value) * 100);

export const day = (d) => new Date(d).toLocaleDateString('en-ZA', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
export const time = (d) => new Date(d).toLocaleTimeString('en-ZA', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });

// South Africa is UTC+2 all year, so admin inputs are read as Joburg time wherever the device is.
export const fromJoburgInput = (value) => `${value}:00+02:00`;
export const tomorrow = () => new Date(Date.now() + 86400000).toLocaleDateString('en-CA', { timeZone: TZ });

export const REFUND = {
  refund_due: 'Refund being arranged',
  refund_pending: 'Refund on its way',
  refunded: 'Refunded',
};

export const STATUS = {
  awaiting_payment: 'Awaiting payment',
  received: 'Received',
  preparing: 'Cooking',
  ready: 'Ready to collect',
  on_the_way: 'On the way',
  completed: 'Done',
  cancelled: 'Cancelled',
  new: 'Awaiting quote',
  quoted: 'Quoted',
  confirmed: 'Confirmed',
  declined: 'Declined',
};
