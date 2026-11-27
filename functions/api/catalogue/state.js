import config from '../../../dist/public-config.json';
import {catalogueStateHandlers} from '../../_lib/catalogue-state.js';

const handlers=catalogueStateHandlers(config);
export const onRequestGet=handlers.get;
export const onRequestPost=handlers.post;
