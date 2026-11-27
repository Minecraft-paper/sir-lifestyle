import { json } from '../../_lib/config.js';
import { enabledProviders } from '../../_lib/providers.js';

// The site asks which online payment methods are switched on, e.g. { bkash: true, nagad: false }
export const onRequestGet = ({ env }) => json(enabledProviders(env));
