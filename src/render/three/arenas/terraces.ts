// Ruộng bậc thang: rice terraces. Platforms and landscape of map 5 (see game/maps.ts).

import type { Piece } from '../kit.ts';
import { createBlocks } from './blocks.ts';

export const create = (): Piece => createBlocks(5);
