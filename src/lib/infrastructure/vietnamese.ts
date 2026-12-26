/**
 * Bản dịch tiếng Việt của dữ liệu gốc tiếng Nhật.
 *
 * Câu chữ nằm trong data/vi/*.json và sửa trực tiếp ở đó; tệp này chỉ tra cứu.
 * Mục nào chưa có bản dịch thì trả về nguyên văn tiếng Nhật.
 */
import glossaryJson from './data/vi/glossary.json';
import itemsJson from './data/vi/items.json';
import skillsJson from './data/vi/skills.json';
import studentsJson from './data/vi/students.json';

type Dict = Readonly<Record<string, string>>;

export interface StudentText {
	readonly intro?: string;
	readonly quote?: string;
	readonly hobby?: string;
	readonly weaponName?: string;
	readonly weaponDesc?: string;
	readonly gearName?: string;
	readonly gearDesc?: string;
}

interface ItemText {
	readonly name: string;
	readonly desc: string;
}

export const glossary = glossaryJson as Readonly<
	Record<'School' | 'SchoolLong' | 'Club' | 'Variant' | 'Label' | 'BuffName' | 'Stat', Dict>
>;
const skills = skillsJson as { readonly names: Dict; readonly lines: Dict; readonly params: Dict };
const students = studentsJson as Readonly<Record<string, StudentText>>;
const items = itemsJson as Readonly<Record<'gifts' | 'furniture', Readonly<Record<string, ItemText>>>>;

export const studentText = (pathName: string): StudentText => students[pathName] ?? {};
export const giftText = (id: number): ItemText | undefined => items.gifts[id];
export const furnitureText = (id: number): ItemText | undefined => items.furniture[id];

const capitalize = (s: string) => s.replace(/^("?)(\p{Ll})/u, (_, quote: string, c: string) => quote + c.toUpperCase());

const PLACEHOLDER = /<(?:\?\d+|kb:\d+|[bdcs]:[^>]+)>|\d+(?:\.\d+)?/g;

/** Rút số và thẻ ra khỏi câu tiếng Nhật, tra khung câu, rồi điền lại vào khung tiếng Việt. */
function fill(source: string, dict: Dict): string | null {
	const values: string[] = [];
	const key = source.replace(/&times;/g, '×').replace(PLACEHOLDER, (m) => `{${values.push(m)}}`);
	const template = dict[key];
	return template?.replace(/\{(\d+)\}/g, (_, n: string) => values[Number(n) - 1] ?? '') ?? null;
}

const stripPrefix = (key: string) => key.replace(/^(Buff|Debuff|CC|Special)_/, '');

/** Dịch nhãn ghi sẵn trong thẻ, và viết hoa tên hiệu ứng khi nó đứng đầu câu. */
function fixLabels(line: string): string {
	return line
		.replace(/<([bdcs]):([^>=]+)='([^'>]+)'>/g, (_, type, key, label: string) => `<${type}:${key}='${glossary.Label[label] ?? label}'>`)
		.replace(/(^|\. )<([bdcs]):([^>=]+)(?:='([^'>]+)')?>/g, (whole, lead, type, key: string, explicit?: string) => {
			const label = explicit ?? glossary.BuffName[stripPrefix(key)];
			return label ? `${lead}<${type}:${key}='${capitalize(label)}'>` : whole;
		});
}

export function skillName(name: string): string {
	const [, base, plus] = name.match(/^(.*?)([+＋]*)$/s) ?? [];
	const found = skills.names[base];
	return found ? found + plus.replace(/＋/g, '+') : name;
}

/** Số thập phân tiếng Việt dùng dấu phẩy; dấu chấm trên trang này là phân cách hàng nghìn. */
const decimals = (s: string) => s.replace(/(\d)\.(\d)/g, '$1,$2');

export function skillDesc(desc: string): string {
	return decimals(desc
		.split('\n')
		.map((raw) => {
			const line = raw.trim().replace(/\s*\/$/, '');
			const found = fill(line, skills.lines);
			return found === null ? line : fixLabels(capitalize(found.replace(/^\//, '')));
		})
		.join('\n'));
}

/** Giá trị theo cấp: phần lớn là số, vài kỹ năng nhét cả một vế câu vào đây. */
export function skillParam(value: string): string {
	return decimals(fill(value.replace(/\n/g, ' ').trim(), skills.params) ?? value);
}

export function buffNames(ja: Dict): Dict {
	return Object.fromEntries(
		Object.entries(ja).map(([key, label]) => [key, glossary.BuffName[stripPrefix(key)] ?? label])
	);
}

/** "Azusa (Swimsuit)" + "アズサ（水着）" → { base: "Azusa", variant: "Đồ bơi" } */
export function splitName(latin: string, ja: string): { base: string; variant: string } {
	const jaVariant = ja.match(/[（(](.+)[）)]$/)?.[1] ?? '';
	return {
		base: latin.replace(/\s*\(.*\)$/, ''),
		variant: jaVariant && (glossary.Variant[jaVariant] ?? jaVariant)
	};
}

const YEARS: Dict = { 停学中: 'Đang bị đình chỉ học', 中退: 'Đã thôi học', 極秘: 'Tuyệt mật' };

export const schoolYear = (ja: string) => YEARS[ja] ?? ja.replace(/^(\d)年生$/, 'Năm $1');
export const age = (ja: string) => YEARS[ja] ?? ja.replace(/^(\d+|\?+)歳$/, '$1 tuổi');
export const height = (ja: string) => (ja === '未測定' ? 'Chưa đo' : ja);
