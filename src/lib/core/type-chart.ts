import type { ArmorType, BulletType } from './types';

/**
 * Hệ số sát thương theo hệ tấn công × loại giáp.
 * Nguồn: TypeEffectiveness trong https://schaledb.com/data/config.min.json (10000 = 100%).
 */
export const TYPE_CHART: Readonly<Record<BulletType, Readonly<Record<ArmorType, number>>>> = {
	Explosion: { LightArmor: 2, HeavyArmor: 1, Unarmed: 0.5, ElasticArmor: 0.5, CompositeArmor: 1 },
	Pierce: { LightArmor: 0.5, HeavyArmor: 2, Unarmed: 1, ElasticArmor: 1, CompositeArmor: 1 },
	Mystic: { LightArmor: 1, HeavyArmor: 0.5, Unarmed: 2, ElasticArmor: 1, CompositeArmor: 0.5 },
	Sonic: { LightArmor: 1, HeavyArmor: 0.5, Unarmed: 1.5, ElasticArmor: 2, CompositeArmor: 0.5 }
};

export const ARMOR_ORDER: readonly ArmorType[] = [
	'LightArmor',
	'HeavyArmor',
	'Unarmed',
	'ElasticArmor',
	'CompositeArmor'
];

export const BULLET_ORDER: readonly BulletType[] = ['Explosion', 'Pierce', 'Mystic', 'Sonic'];
