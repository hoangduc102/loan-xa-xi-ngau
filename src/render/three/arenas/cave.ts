// Hang kem: the ice cream cave. Platforms and landscape of map 6 (see game/maps.ts).

import type { Piece } from '../kit.ts';
import { createBlocks } from './blocks.ts';

export const create = (): Piece => createBlocks(6);
