import { createClient } from '@supabase/supabase-js';
import config from './public-config.json';
export const supabase = createClient(config.supabaseUrl, config.supabaseAnonKey);
