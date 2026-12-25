// Mái nhà phố: old town roofs. Platforms and landscape of map 4 (see game/maps.ts).

import type { Piece } from '../kit.ts';
import { createBlocks } from './blocks.ts';

export const create = (): Piece => createBlocks(4);
