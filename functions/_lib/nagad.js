// Online Nagad is intentionally unavailable until its merchant protocol and sandbox
// have been verified. Environment credentials alone cannot enable it.
export const label = 'Nagad';
export const isConfigured = () => false;
export async function createPayment(){throw new Error('Nagad online payments are not available.');}
export async function verifyPayment(){return {ok:false,reason:'gateway_not_verified'};}
