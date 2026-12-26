import type { LayoutServerLoad } from './$types';
import { getStarMapData } from '#lib/infrastructure/star-map-data';

export const load: LayoutServerLoad = () => getStarMapData('vi');
