import { useEffect, useState } from 'react';

import { LogoMark } from '@/components/logo-ma';
import { useLocale } from '@/contexts/locale-context';

/* Preloader timing, in milliseconds. The counter eases from 0 to 100 over
   COUNTER_DURATION_MS; the overlay must stay visible for at least
   MIN_VISIBLE_MS after it appears; ASSET_CAP_MS is the slow-asset safety
   valve — if the window `load` event has not fired by then, the preloader
   dismisses anyway. The fade-out is capped at FADE_MS. */
const MIN_VISIBLE_MS = 1200;
const ASSET_CAP_MS = 4000;
const COUNTER_DURATION_MS = 1800;
const FADE_MS = 450;

/* Without JS the dismiss effect never runs, so a noscript fallback hides
   the overlay and leaves the SSR-rendered content underneath usable. */
const NO_SCRIPT_HIDE = '<style>#app-preloader{display:none}</style>';

export function PreloaderShell() {
	return (
		<div id="app-preloader" aria-hidden="true">
			<noscript dangerouslySetInnerHTML={{ __html: NO_SCRIPT_HIDE }} />
			<LogoMark className="h-10 w-auto text-brand" />
			<PreloaderMeta />
		</div>
	);
}

/* Counter and caption render client-side only: the locale is resolved from
   the cookie in the browser, and the opaque overlay means nothing behind
   shifts when they appear. The meta block is positioned absolutely below
   the monogram, so its arrival never reflows the mark. */
function PreloaderMeta() {
	const { t } = useLocale();
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
	}, []);

	if (!mounted) return null;

	return (
		<div
			id="app-preloader-meta"
			className="absolute inset-x-0 top-[calc(50%_+_2rem)] flex flex-col items-center gap-2"
		>
			<span className="font-mono text-xs tracking-[0.05em] text-muted-foreground">
				{t('components.preloader.caption')}
			</span>
			<span
				id="app-preloader-counter"
				className="font-mono text-xs tracking-[0.05em] text-muted-foreground"
			/>
		</div>
	);
}

export function PreloaderDismiss() {
	useEffect(() => {
		const overlay = document.getElementById('app-preloader');
		if (!overlay) return;

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		/* Effect time is the hydration tick — the moment the overlay becomes
		   interactive; first paint is at most a few hundred ms earlier. */
		const startedAt = performance.now();
		let assetsLoaded = document.readyState === 'complete';
		let capped = false;
		let frame = 0;
		let capTimer = 0;
		let fadeTimer = 0;
		let counter: HTMLElement | null = null;

		const onLoaded = () => {
			assetsLoaded = true;
		};
		if (!assetsLoaded) window.addEventListener('load', onLoaded, { once: true });

		const dismiss = () => {
			if (reducedMotion) {
				overlay.remove();
				return;
			}
			/* Snap the counter to 100, fade the overlay out, then remove it. */
			if (counter) counter.textContent = '100%';
			overlay.style.opacity = '0';
			fadeTimer = window.setTimeout(() => overlay.remove(), FADE_MS + 50);
		};

		if (reducedMotion) {
			/* No counter animation, no fade: dismiss as soon as assets are
			   ready — the minimum visible time collapses to zero. */
			const waitReady = () => {
				if (assetsLoaded || capped) {
					dismiss();
					return;
				}
				frame = requestAnimationFrame(waitReady);
			};
			frame = requestAnimationFrame(waitReady);
		} else {
			const tick = (now: number) => {
				const elapsed = now - startedAt;
				/* The counter element appears with the meta block, one render
				   after this effect runs — re-query until it exists. */
				if (!counter) counter = document.getElementById('app-preloader-counter');
				if (counter) {
					const progress = Math.min(1, elapsed / COUNTER_DURATION_MS);
					const eased = 1 - (1 - progress) ** 3;
					counter.textContent = `${Math.round(eased * 100)}%`;
				}
				if ((assetsLoaded || capped) && elapsed >= MIN_VISIBLE_MS) {
					dismiss();
					return;
				}
				frame = requestAnimationFrame(tick);
			};
			frame = requestAnimationFrame(tick);
		}

		capTimer = window.setTimeout(() => {
			capped = true;
		}, ASSET_CAP_MS);

		return () => {
			cancelAnimationFrame(frame);
			clearTimeout(capTimer);
			clearTimeout(fadeTimer);
			window.removeEventListener('load', onLoaded);
		};
	}, []);

	return null;
}
