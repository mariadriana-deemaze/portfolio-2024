import { useEffect } from 'react';

import { LogoMark } from '@/components/logo-ma';
import { useLocale } from '@/contexts/locale-context';

/* Preloader timing, in milliseconds. The counter steps 0 → 100 in tens;
   the spine shrinks over the same window; at 95% the Identity lockup
   unmasks, then sits before the exit. MIN_VISIBLE_MS is the floor;
   ASSET_CAP_MS is the slow-asset valve; BLINDS_MS covers the split. */
const MIN_VISIBLE_MS = 1200;
const ASSET_CAP_MS = 4000;
const STEP_MS = 280;
const DIGIT_MS = 260;
const UNMASK_MS = 550;
const SIT_MS = 1400;
const BLINDS_MS = 520;
const REVEAL_AT = 0.95;
/* FigCraft Identity: mark 18px, divider 11×1. Scale with the rendered mark. */
const SPINE_END_RATIO = 11 / 18;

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
					<div id="app-preloader-identity">
						<div id="app-preloader-mark-mask">
							<LogoMark className="text-foreground [&_path]:[stroke-width:0.32]" />
						</div>
						<span id="app-preloader-spine" />
						<div id="app-preloader-copy-mask">
							<div id="app-preloader-copy-inner">
								<p id="app-preloader-caption">{t('components.preloader.caption')}</p>
								<p id="app-preloader-role">SOFTWARE DEVELOPER</p>
							</div>
						</div>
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
		let revealed = false;
		let frame = 0;
		let capTimer = 0;
		let fadeTimer = 0;
		const identity = document.getElementById('app-preloader-identity');
		const spine = document.getElementById('app-preloader-spine');
		const mark = identity?.querySelector('svg');
		const markH = mark?.getBoundingClientRect().height ?? 48;
		const spineEndPx = markH * SPINE_END_RATIO;
		const spineEndW = markH / 18;
		const spineStartW = 1;
		const hundreds = overlay.querySelector<HTMLElement>('.digit[data-place="h"]');
		const tens = overlay.querySelector<HTMLElement>('.digit[data-place="t"]');
		const ones = overlay.querySelector<HTMLElement>('.digit[data-place="o"]');
		const countDuration = 10 * STEP_MS;

		const paintCount = (n: number) => {
			const value = Math.min(100, Math.max(0, Math.round(n / 10) * 10));
			const digits = String(value).padStart(3, '0');
			if (hundreds) {
				setDigit(hundreds, digits[0] ?? '0');
				hundreds.classList.toggle('is-on', digits[0] !== '0');
			}
			if (tens) setDigit(tens, digits[1] ?? '0');
			if (ones) setDigit(ones, digits[2] ?? '0');
		};

		const paintSpine = (raw: number) => {
			if (!spine) return;
			const t = Math.min(1, raw / REVEAL_AT);
			const eased = 1 - (1 - t) ** 2;
			const maxH = window.innerHeight;
			spine.style.height = `${maxH + (spineEndPx - maxH) * eased}px`;
			spine.style.width = `${spineStartW + (spineEndW - spineStartW) * t ** 3}px`;
			if (!revealed && raw >= REVEAL_AT) {
				revealed = true;
				/* The identity re-flows to the content-sized box at reveal
				   start. FLIP the reflow: pin the lockup at its pre-reflow
				   position, then glide it to the centered one across the
				   unmask window, so the spine leaves viewport center with
				   the mark instead of sitting there already offset. */
				const beforeX = spine?.getBoundingClientRect().left ?? 0;
				identity?.classList.add('is-open');
				const afterX = spine?.getBoundingClientRect().left ?? 0;
				const dx = beforeX - afterX;
				if (identity && dx !== 0) {
					identity.style.transition = 'none';
					identity.style.translate = `${dx}px 0`;
					identity.getBoundingClientRect();
					identity.style.transition = `translate ${UNMASK_MS}ms var(--ease-out)`;
					identity.style.translate = '0px 0';
				}
			}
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
			paintCount(100);
			paintSpine(1);
			overlay.classList.add('is-leaving');
			fadeTimer = window.setTimeout(() => overlay.remove(), BLINDS_MS);
		};

		if (reducedMotion) {
			identity?.classList.add('is-open');
			if (spine) {
				spine.style.height = `${spineEndPx}px`;
				spine.style.width = `${spineEndW}px`;
			}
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
				const raw = Math.min(1, elapsed / countDuration);
				paintSpine(raw);
				const stepped = Math.min(100, Math.floor(elapsed / STEP_MS) * 10);
				if (stepped !== shown) {
					shown = stepped;
					paintCount(stepped);
				}
				if (
					(assetsLoaded || capped) &&
					elapsed >= MIN_VISIBLE_MS &&
					shown >= 100 &&
					elapsed >= countDuration * REVEAL_AT + UNMASK_MS + SIT_MS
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
