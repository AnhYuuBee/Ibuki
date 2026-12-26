import type { GiftAffinity } from './types';

export interface RawGiftItem {
	readonly Id: number;
	readonly Name: string;
	readonly Desc: string;
	readonly Rarity: string;
	readonly Icon: string;
	readonly ExpValue: number;
	readonly Tags: readonly string[];
}

/**
 * Ghép các quà tặng yêu thích của học sinh theo cơ chế FavorItemTags của Blue Archive:
 * - Khớp tag độc nhất (FavorItemUniqueTags) hoặc >= 3 tag chung -> Adored (Rất thích / XL)
 * - Khớp 2 tag chung -> Loved (Yêu thích / L)
 * - Khớp 1 tag chung -> Liked (Thích / M)
 */
export function matchFavoriteGifts(
	favorTags: readonly string[],
	uniqueTags: readonly string[],
	allGifts: readonly RawGiftItem[]
): GiftAffinity[] {
	const favorSet = new Set(favorTags);
	const uniqueSet = new Set(uniqueTags);
	const matches: GiftAffinity[] = [];

	for (const gift of allGifts) {
		let normalMatches = 0;
		let hasUnique = false;

		for (const tag of gift.Tags) {
			if (uniqueSet.has(tag)) hasUnique = true;
			if (favorSet.has(tag)) normalMatches += 1;
		}

		const isSsr = gift.Rarity === 'SSR';
		if (!hasUnique && normalMatches === 0) continue;

		let tier: GiftAffinity['tier'];
		let expBonus: number;

		if (hasUnique || normalMatches >= 3) {
			tier = 'adored';
			expBonus = isSsr ? 240 : 80;
		} else if (normalMatches === 2) {
			tier = 'loved';
			expBonus = isSsr ? 180 : 60;
		} else {
			tier = 'liked';
			expBonus = isSsr ? 120 : 40;
		}

		matches.push({
			id: gift.Id,
			name: gift.Name,
			desc: gift.Desc,
			rarity: isSsr ? 'SSR' : 'SR',
			icon: gift.Icon,
			tier,
			expBonus
		});
	}

	const tierWeight: Record<GiftAffinity['tier'], number> = {
		adored: 3,
		loved: 2,
		liked: 1
	};

	return matches.sort((a, b) => {
		const diffTier = tierWeight[b.tier] - tierWeight[a.tier];
		if (diffTier !== 0) return diffTier;
		if (b.expBonus !== a.expBonus) return b.expBonus - a.expBonus;
		return a.id - b.id;
	});
}
