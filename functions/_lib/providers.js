import * as bkash from './bkash.js';
import * as nagad from './nagad.js';
import { supabaseReady } from './config.js';

// key = the lower-case payment method name used on the site
export const providers = { bkash, nagad };

// Which online methods are switched on (all their variables are set in Cloudflare)
export const enabledProviders = (env) =>
  Object.fromEntries(Object.entries(providers).map(([k, p]) => [k, supabaseReady(env) && p.isConfigured(env)]));
