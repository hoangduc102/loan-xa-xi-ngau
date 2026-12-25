import type { CharId } from '../../game/types.ts';
import type { CharArt } from '../contracts.ts';
import { li } from './li.ts';
import { na } from './na.ts';
import { meo } from './meo.ts';
import { vit } from './vit.ts';
import { mon } from './mon.ts';
import { bot } from './bot.ts';
import { ma } from './ma.ts';
import { mi } from './mi.ts';

export type { CharId };
export const CHARS: Record<CharId, CharArt> = { li, na, meo, vit, mon, bot, ma, mi };
