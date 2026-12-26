<script lang="ts">
	import type { Snippet } from 'svelte';
	import { reveal } from '#lib/actions/reveal';
	import { specular } from '#lib/actions/specular';
	import { cn } from '#lib/utils';

	interface Props {
		variant?: 'glass' | 'thick' | 'clear' | 'inset';
		animateReveal?: boolean;
		revealDelay?: number;
		class?: string;
		children: Snippet;
	}

	let {
		variant = 'thick',
		animateReveal = false,
		revealDelay = 0,
		class: className = '',
		children
	}: Props = $props();

	const glassClasses = $derived(
		variant === 'inset'
			? 'lg-glass--inset rounded-[20px]'
			: variant === 'clear'
				? 'lg-glass lg-glass--clear rounded-[28px]'
				: variant === 'glass'
					? 'lg-glass rounded-[28px]'
					: 'lg-glass lg-glass--thick rounded-[28px]'
	);
</script>

{#if variant === 'inset'}
	<div class={cn(glassClasses, className)}>
		{@render children()}
	</div>
{:else if animateReveal}
	<div use:specular use:reveal={{ delay: revealDelay }} class={cn(glassClasses, className)}>
		<div class="relative z-10">
			{@render children()}
		</div>
	</div>
{:else}
	<div use:specular class={cn(glassClasses, className)}>
		<div class="relative z-10">
			{@render children()}
		</div>
	</div>
{/if}
