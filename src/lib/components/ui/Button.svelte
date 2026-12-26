<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import { tv, type VariantProps } from 'tailwind-variants';
	import { cn } from '#lib/utils';

	const buttonVariants = tv({
		base: 'lg-press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none',
		variants: {
			variant: {
				default:
					'bg-gradient-to-b from-primary to-primary-hover text-primary-foreground shadow-[0_10px_24px_-8px_rgba(219,55,123,0.55),inset_0_1px_0_rgba(255,255,255,0.4)] hover:brightness-105',
				soft: 'lg-glass--inset text-primary hover:bg-accent',
				glass: 'lg-glass lg-glass--clear text-foreground hover:text-primary',
				outline:
					'border border-border bg-card/60 text-foreground hover:border-primary/40 hover:text-primary',
				ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
				secondary: 'bg-secondary text-secondary-foreground hover:bg-accent'
			},
			size: {
				sm: 'min-h-9 px-3.5 text-xs',
				default: 'min-h-11 px-5 py-2.5',
				lg: 'min-h-12 px-6 text-sm',
				icon: 'h-11 w-11 p-0'
			}
		},
		defaultVariants: {
			variant: 'default',
			size: 'default'
		}
	});

	type Variants = VariantProps<typeof buttonVariants>;

	interface Props {
		variant?: Variants['variant'];
		size?: Variants['size'];
		href?: string;
		class?: string;
		children: Snippet;
		onclick?: HTMLButtonAttributes['onclick'];
		type?: HTMLButtonAttributes['type'];
		disabled?: boolean;
		'aria-label'?: string;
		title?: string;
		target?: HTMLAnchorAttributes['target'];
		rel?: HTMLAnchorAttributes['rel'];
	}

	let {
		variant = 'default',
		size = 'default',
		href,
		class: className = '',
		children,
		onclick,
		type = 'button',
		disabled,
		'aria-label': ariaLabel,
		title,
		target,
		rel
	}: Props = $props();
</script>

{#if href}
	<a
		{href}
		{target}
		{rel}
		aria-label={ariaLabel}
		{title}
		class={cn(buttonVariants({ variant, size }), className)}
	>
		{@render children()}
	</a>
{:else}
	<button
		{type}
		{disabled}
		{onclick}
		aria-label={ariaLabel}
		{title}
		class={cn(buttonVariants({ variant, size }), className)}
	>
		{@render children()}
	</button>
{/if}
