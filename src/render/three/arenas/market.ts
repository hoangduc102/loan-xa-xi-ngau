// Chợ nổi: the floating market. Platforms and landscape of map 3 (see game/maps.ts).

import type { Piece } from '../kit.ts';
import { createBlocks } from './blocks.ts';

export const create = (): Piece => createBlocks(3);
