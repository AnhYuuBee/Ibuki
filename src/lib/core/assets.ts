const SCHALE_IMG = 'https://schaledb.com/images';

/**
 * Danh sách trường có file PNG thực trên SchaleDB (phân biệt chữ hoa/thường).
 * Các trường chưa có icon riêng (ví dụ Sakugawa) tự động dự phòng về ETC.png.
 */
const VALID_SCHOOL_ICONS = new Set([
	'Abydos',
	'Arius',
	'ETC',
	'Gehenna',
	'Highlander',
	'Hyakkiyako',
	'Millennium',
	'Odyssey',
	'RedWinter',
	'SRT',
	'Shanhaijing',
	'Tokiwadai',
	'Trinity',
	'Valkyrie',
	'WildHunt'
]);

export function getStudentPortraitUrl(id: number): string {
	return `${SCHALE_IMG}/student/portrait/${id}.webp`;
}

export function getStudentCollectionUrl(id: number): string {
	return `${SCHALE_IMG}/student/collection/${id}.webp`;
}

export function getStudentLobbyUrl(id: number): string {
	return `${SCHALE_IMG}/student/lobby/${id}.webp`;
}

export function getStudentIconUrl(id: number): string {
	return `${SCHALE_IMG}/student/icon/${id}.webp`;
}

/** Ảnh quái và boss của Cờ Kivotos, chụp từ chính mô hình trong static/co. */
export function getNpcIconUrl(id: number): string {
	return `/npc/${id}.webp`;
}

export function getSchoolIconUrl(school: string): string {
	const safeName = VALID_SCHOOL_ICONS.has(school) ? school : 'ETC';
	return `${SCHALE_IMG}/schoolicon/${safeName}.png`;
}

export function getSkillIconUrl(icon: string): string {
	return `${SCHALE_IMG}/skill/${icon}.webp`;
}

export function getWeaponIconUrl(weaponImg: string): string {
	return `${SCHALE_IMG}/weapon/${weaponImg}.webp`;
}

export function getEquipmentIconUrl(equipType: string, tier = 9): string {
	return `${SCHALE_IMG}/equipment/icon/equipment_icon_${equipType.toLowerCase()}_tier${tier}.webp`;
}

export function getGearIconUrl(studentId: number): string {
	return `${SCHALE_IMG}/gear/icon/${studentId}.webp`;
}

export function getGiftIconUrl(icon: string): string {
	return `${SCHALE_IMG}/item/icon/${icon}.webp`;
}

export function getFurnitureIconUrl(icon: string): string {
	return `${SCHALE_IMG}/furniture/icon/${icon}.webp`;
}

export function getCollectionBgUrl(bgName: string): string {
	return `${SCHALE_IMG}/background/${bgName}.jpg`;
}
