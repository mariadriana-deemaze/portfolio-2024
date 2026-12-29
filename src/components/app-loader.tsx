import { useEffect } from 'react';

import { LogoMark } from '@/components/logo-ma';
import { useLocale } from '@/contexts/locale-context';

/* Preloader timing, in milliseconds. The counter steps 0 → 100 in tens;
   MIN_VISIBLE_MS is the floor the overlay stays up; ASSET_CAP_MS is the
   slow-asset safety valve. BLINDS_MS covers the split panels finishing. */
const MIN_VISIBLE_MS = 1200;
const ASSET_CAP_MS = 4000;
const STEP_MS = 280;
const DIGIT_MS = 260;
const COUNT_HOLD_MS = 220;
const BLINDS_MS = 520;
const LETTER_STAGGER_MS = 48;

/* Without JS the dismiss effect never runs, so a noscript fallback hides
   the overlay and leaves the SSR-rendered content underneath usable. */
const NO_SCRIPT_HIDE = '<style>#app-preloader{display:none}</style>';

function setDigit(col: HTMLElement, next: string) {
	const current = col.querySelector('[data-current]');
	if (!(current instanceof HTMLElement)) return;
	if (current.textContent === next && !col.querySelector('[data-incoming]')) return;

	col.querySelectorAll('[data-incoming]').forEach((node) => node.remove());
	current.removeAttribute('data-outgoing');
	if (current.textContent === next) return;

	const incoming = document.createElement('span');
	incoming.dataset.incoming = '';
	incoming.textContent = next;
	current.dataset.outgoing = '';
	col.appendChild(incoming);

	window.setTimeout(() => {
		if (!incoming.isConnected) return;
		current.textContent = next;
		current.removeAttribute('data-outgoing');
		incoming.remove();
	}, DIGIT_MS);
}

export function PreloaderShell() {
	const { t } = useLocale();

	return (
		<div id="app-preloader" aria-hidden="true">
			<noscript dangerouslySetInnerHTML={{ __html: NO_SCRIPT_HIDE }} />
			<div id="app-preloader-blinds">
				<span className="top" />
				<span className="bottom" />
			</div>
			<div id="app-preloader-sheet">
				<span id="app-preloader-cross">
					<span className="tl" />
					<span className="tr" />
					<span className="bl" />
					<span className="br" />
				</span>
				<div id="app-preloader-brand">
					<LogoMark className="h-[clamp(64px,11vw,132px)] w-auto text-foreground [&_path]:[stroke-width:0.32]" />
					<div id="app-preloader-caption-clip">
						<p id="app-preloader-caption">
							{[...t('components.preloader.caption')].map((ch, i) => (
								<span
									key={`${ch}-${i}`}
									style={{ animationDelay: `${70 + i * LETTER_STAGGER_MS}ms` }}
								>
									{ch === ' ' ? '\u00a0' : ch}
								</span>
							))}
						</p>
					</div>
					<span id="app-preloader-counter">
						<span className="digit" data-place="h">
							<span data-current="true">0</span>
						</span>
						<span className="digit" data-place="t">
							<span data-current="true">0</span>
						</span>
						<span className="digit" data-place="o">
							<span data-current="true">0</span>
						</span>
						<span className="unit">%</span>
					</span>
				</div>
			</div>
			<span id="app-preloader-rule" />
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
		let shown = -1;
		let frame = 0;
		let capTimer = 0;
		let fadeTimer = 0;
		const hundreds = overlay.querySelector<HTMLElement>('.digit[data-place="h"]');
		const tens = overlay.querySelector<HTMLElement>('.digit[data-place="t"]');
		const ones = overlay.querySelector<HTMLElement>('.digit[data-place="o"]');
		const rule = document.getElementById('app-preloader-rule');

		const paint = (n: number) => {
			const value = Math.min(100, Math.max(0, Math.round(n / 10) * 10));
			const digits = String(value).padStart(3, '0');
			if (hundreds) {
				setDigit(hundreds, digits[0] ?? '0');
				hundreds.classList.toggle('is-on', digits[0] !== '0');
			}
			if (tens) setDigit(tens, digits[1] ?? '0');
			if (ones) setDigit(ones, digits[2] ?? '0');
			if (rule) rule.style.transform = `scaleX(${value / 100})`;
		};

		const onLoaded = () => {
			assetsLoaded = true;
		};
		if (!assetsLoaded) window.addEventListener('load', onLoaded, { once: true });

		const dismiss = () => {
			if (reducedMotion) {
				overlay.remove();
				return;
			}
			paint(100);
			overlay.classList.add('is-leaving');
			fadeTimer = window.setTimeout(() => overlay.remove(), BLINDS_MS);
		};

		if (reducedMotion) {
			/* No counter animation, no blinds: dismiss as soon as assets are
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
				const stepped = Math.min(100, Math.floor(elapsed / STEP_MS) * 10);
				if (stepped !== shown) {
					shown = stepped;
					paint(stepped);
				}
				if (
					(assetsLoaded || capped) &&
					elapsed >= MIN_VISIBLE_MS &&
					shown >= 100 &&
					elapsed >= 10 * STEP_MS + COUNT_HOLD_MS
				) {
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
