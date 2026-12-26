export type ThemeMode = 'light' | 'dark';

/** Toàn trang dùng bầu trời đêm (class `dark` đặt sẵn trong app.html). Cảnh 3D của Cafe đọc giá trị này. */
export const themeStore: { readonly mode: ThemeMode } = { mode: 'dark' };
