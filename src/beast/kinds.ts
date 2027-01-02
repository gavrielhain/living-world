import type { Species } from './species';
import { ANKY } from './anky';
import { EDMO } from './edmo';
import { QUETZ } from './quetz';
import { REX } from './rex';
import { TRIKE } from './trike';
export const KINDS: Record<string, Species> = { trike: TRIKE, rex: REX, edmo: EDMO, anky: ANKY, quetz: QUETZ };
