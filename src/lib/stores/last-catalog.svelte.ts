const KEY = 'danh-ba-gan-nhat';

/** Danh bạ lần xem gần nhất, để nút "Danh bạ" ở trang học sinh đưa về đúng danh sách và chỗ đang cuộn. */
export const lastCatalog = $state({ search: '', scrollY: 0 });

export function rememberCatalog(search: string, scrollY: number): void {
	Object.assign(lastCatalog, { search, scrollY });
	try {
		sessionStorage.setItem(KEY, JSON.stringify(lastCatalog));
	} catch {
		// Trình duyệt chặn lưu trữ thì chỉ nhớ tới khi làm mới trang
	}
}

/** Gọi sau khi trang đã chạy, vì server không biết giá trị này. */
export function recallCatalog(): void {
	try {
		const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
		if (typeof saved?.search === 'string' && typeof saved.scrollY === 'number') Object.assign(lastCatalog, saved);
	} catch {
		// Dữ liệu hỏng thì về danh bạ mặc định
	}
}
