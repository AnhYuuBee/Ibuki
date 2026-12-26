<script lang="ts">
	import type { Snippet } from 'svelte';
	import { tv, type VariantProps } from 'tailwind-variants';
	import { cn } from '#lib/utils';

	const badgeVariants = tv({
		base: 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight transition-colors',
		variants: {
			variant: {
				default: 'border-transparent bg-primary text-primary-foreground',
				soft: 'border-primary/20 bg-primary-soft text-primary',
				secondary: 'border-border bg-secondary text-secondary-foreground',
				outline: 'border-border bg-card text-foreground',
				muted: 'border-transparent bg-muted text-muted-foreground'
			}
		},
		defaultVariants: {
			variant: 'soft'
		}
	});

	type Variants = VariantProps<typeof badgeVariants>;

	interface Props {
		variant?: Variants['variant'];
		class?: string;
		children: Snippet;
	}

	let { variant = 'soft', class: className = '', children }: Props = $props();
</script>

<span class={cn(badgeVariants({ variant }), className)}>
	{@render children()}
</span>
