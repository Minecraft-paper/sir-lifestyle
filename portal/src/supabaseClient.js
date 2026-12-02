import { createClient } from '@supabase/supabase-js';
import config from './public-config.json';
import {fetchWithTimeout} from '../../dist/requests.js';
export const supabase = createClient(config.supabaseUrl, config.supabaseAnonKey, {global:{fetch:fetchWithTimeout}});
