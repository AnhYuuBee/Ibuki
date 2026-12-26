import { z } from 'zod';

export const studentSlugSchema = z
	.string()
	.trim()
	.min(1)
	.max(80)
	.regex(/^[a-zA-Z0-9_()\-]+$/);
