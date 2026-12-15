import { adapt } from '../../cf/adapt.js';
import handler from '../../api/save-sessions.js';
export const onRequest = adapt(handler);
