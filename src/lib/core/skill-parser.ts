import type { SkillData, SkillToken } from './types';

function formatFallbackTag(rawKey: string): string {
	return rawKey
		.replace(/^(Buff|Debuff|CC|Special)_/i, '')
		.replace(/([a-z])([A-Z])/g, '$1 $2')
		.replace(/_/g, ' ')
		.trim();
}

function lookupBuffLabel(
	prefix: 'Buff' | 'Debuff' | 'CC' | 'Special',
	key: string,
	buffNames: Readonly<Record<string, string>>
): string {
	return (
		buffNames[`${prefix}_${key}`] ??
		buffNames[`Buff_${key}`] ??
		buffNames[`Debuff_${key}`] ??
		buffNames[`CC_${key}`] ??
		buffNames[`Special_${key}`] ??
		formatFallbackTag(key)
	);
}

/** Màu chữ SchaleDB gắn cho tên hệ và giáp nằm trong câu. */
const BOLD_TONES: Readonly<Record<string, 'mystic' | 'explosive' | 'piercing' | undefined>> = {
	mystic: 'mystic',
	explosion: 'explosive',
	pierce: 'piercing'
};

/**
 * Phân tích mô tả kỹ năng SchaleDB thành danh sách token có cấu trúc,
 * giúp render an toàn hoàn toàn trong Svelte mà KHÔNG dùng {@html}.
 */
export function parseSkillDescription(
	skill: SkillData,
	level: number,
	buffNames: Readonly<Record<string, string>>
): SkillToken[] {
	const raw = skill.desc.replace(/&times;/g, '×');
	const tokens: SkillToken[] = [];
	const lines = raw.split('\n');

	const tokenRegex =
		/(<\?(\d+)>|<kb:(\d+)>|<([bdcs]):([^>]+)>|<b(?: class='ba-col-(\w+)')?>([\s\S]*?)<\/b>|<i>([\s\S]*?)<\/i>)/g;

	lines.forEach((line, lineIdx) => {
		if (lineIdx > 0) {
			tokens.push({ kind: 'newline' });
		}

		let cursor = 0;
		for (const match of line.matchAll(tokenRegex)) {
			const matchIndex = match.index ?? 0;
			if (matchIndex > cursor) {
				tokens.push({ kind: 'text', value: line.slice(cursor, matchIndex) });
			}

			const [, , paramNum, kbNum, tagType, tagPayload, boldTone, boldText, italicText] = match;

			if (paramNum) {
				const paramIdx = Number(paramNum) - 1;
				const paramArr = skill.parameters[paramIdx];
				const levelIdx = Math.max(0, Math.min((paramArr?.length ?? 1) - 1, level - 1));
				const val = (paramArr?.[levelIdx] ?? '?').replace(/&times;/g, '×');
				if (val.includes('<') || /^[\s/.,。、]/.test(val)) {
					// Có tham số là cả một đoạn câu, bên trong lại có thẻ (ví dụ EX của Hoshino)
					tokens.push(...parseSkillDescription({ ...skill, desc: val }, level, buffNames));
				} else if (val) {
					tokens.push({ kind: 'param', value: val });
				}
			} else if (kbNum) {
				const kbIdx = Number(kbNum) - 1;
				const kbVal = skill.knockbacks?.[kbIdx];
				tokens.push({
					kind: 'param',
					value: kbVal ? `${kbVal}` : '?'
				});
			} else if (tagType && tagPayload) {
				// Hỗ trợ dạng <s:CH0347_Ex_03='Friends'>
				const customLabelMatch = tagPayload.match(/^([^=]+)=['"](.+?)['"]$/);
				const key = customLabelMatch ? customLabelMatch[1] : tagPayload;
				const explicitLabel = customLabelMatch ? customLabelMatch[2] : null;

				if (tagType === 'b') {
					tokens.push({
						kind: 'buff',
						value: explicitLabel ?? lookupBuffLabel('Buff', key, buffNames)
					});
				} else if (tagType === 'd') {
					tokens.push({
						kind: 'debuff',
						value: explicitLabel ?? lookupBuffLabel('Debuff', key, buffNames)
					});
				} else if (tagType === 'c') {
					tokens.push({
						kind: 'cc',
						value: explicitLabel ?? lookupBuffLabel('CC', key, buffNames)
					});
				} else {
					tokens.push({
						kind: 'special',
						value: explicitLabel ?? lookupBuffLabel('Special', key, buffNames)
					});
				}
			} else if (boldText !== undefined) {
				tokens.push({ kind: 'bold', value: boldText, tone: BOLD_TONES[boldTone] });
			} else if (italicText !== undefined) {
				tokens.push({ kind: 'italic', value: italicText });
			}

			cursor = matchIndex + match[0].length;
		}

		if (cursor < line.length) {
			tokens.push({ kind: 'text', value: line.slice(cursor) });
		}
	});

	return tokens;
}
