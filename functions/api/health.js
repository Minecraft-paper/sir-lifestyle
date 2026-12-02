import config from '../../dist/public-config.json';
import {healthHandler} from '../_lib/health.js';
export const onRequestGet=healthHandler(config);
