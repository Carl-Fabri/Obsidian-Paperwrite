/**
 * Enrutador de entrada con rechazo de palma.
 *
 * Reglas (ver specs/constitucion.md, punto 3):
 * - El lápiz (y el ratón en escritorio) dibuja.
 * - Un dedo desplaza el documento; dos dedos hacen zoom.
 * - Se ignora cualquier toque mientras el lápiz está apoyado, durante un breve
 *   tiempo después de usarlo o mientras está cerca de la pantalla (hover del
 *   S Pen), y los contactos demasiado grandes para ser un dedo (la palma).
 */

export interface OpcionesEntrada {
	/** Milisegundos tras la última actividad del lápiz durante los que se ignoran los toques. */
	retrasoPalma: () => number;
	/** Tamaño de contacto (px CSS) a partir del cual un toque se considera palma. */
	tamanoPalma: () => number;
	/** Si es true, el dedo también dibuja (útil sin lápiz). */
	dibujarConDedo: () => boolean;
}

export interface ManejadoresEntrada {
	/** Empieza un trazo. `borrar` es true si se usa el botón lateral o el extremo borrador. */
	inicioTrazo(e: PointerEvent, borrar: boolean): boolean;
	movimientoTrazo(eventos: PointerEvent[]): void;
	finTrazo(e: PointerEvent, cancelado: boolean): void;
	desplazar(dx: number, dy: number): void;
	/** Zoom con dos dedos: factor relativo y centro en px de pantalla. */
	pellizcar(factor: number, cx: number, cy: number): void;
	finPellizco(): void;
}

interface Toque {
	x: number;
	y: number;
}

export class EnrutadorEntrada {
	private punteroDibujo: number | null = null;
	private ultimaActividadLapiz = 0;
	private toques = new Map<number, Toque>();
	private ignorados = new Set<number>();
	private distanciaPrevia = 0;
	private pellizcando = false;

	constructor(
		private el: HTMLElement,
		private opciones: OpcionesEntrada,
		private m: ManejadoresEntrada,
		registrar: (el: HTMLElement, tipo: string, fn: (e: Event) => void, opts?: AddEventListenerOptions) => void
	) {
		registrar(el, "pointerdown", (e) => this.alBajar(e as PointerEvent));
		registrar(el, "pointermove", (e) => this.alMover(e as PointerEvent));
		registrar(el, "pointerup", (e) => this.alSubir(e as PointerEvent, false));
		registrar(el, "pointercancel", (e) => this.alSubir(e as PointerEvent, true));
		registrar(el, "pointerleave", (e) => {
			const pe = e as PointerEvent;
			if (pe.pointerType === "pen") this.ultimaActividadLapiz = Date.now();
		});
		registrar(el, "contextmenu", (e) => e.preventDefault());
		// Evita que Obsidian móvil interprete los gestos como "abrir barra lateral"
		// y que el navegador haga su propio desplazamiento o zoom.
		registrar(el, "touchstart", (e) => e.stopPropagation(), { passive: true });
		registrar(
			el,
			"touchmove",
			(e) => {
				e.stopPropagation();
				if (e.cancelable) e.preventDefault();
			},
			{ passive: false }
		);
	}

	get dibujando(): boolean {
		return this.punteroDibujo !== null;
	}

	private lapizCerca(): boolean {
		return this.dibujando || Date.now() - this.ultimaActividadLapiz < this.opciones.retrasoPalma();
	}

	private esPalma(e: PointerEvent): boolean {
		const limite = this.opciones.tamanoPalma();
		return (e.width || 0) > limite || (e.height || 0) > limite;
	}

	private dibujaEste(e: PointerEvent): boolean {
		if (e.pointerType === "pen") return true;
		if (e.pointerType === "mouse") return e.button === 0 || e.button === 2;
		return this.opciones.dibujarConDedo() && !this.lapizCerca();
	}

	private alBajar(e: PointerEvent) {
		if (e.pointerType === "pen") this.ultimaActividadLapiz = Date.now();

		if (e.pointerType === "touch" && !this.opciones.dibujarConDedo()) {
			if (this.lapizCerca() || this.esPalma(e)) {
				this.ignorados.add(e.pointerId);
				return;
			}
			this.toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
			if (this.toques.size === 2) this.empezarPellizco();
			return;
		}

		if (this.dibujando || !this.dibujaEste(e)) return;

		if (e.pointerType === "pen") {
			// Si la palma tocó antes que el lápiz, se cancela su gesto.
			this.toques.clear();
			this.pellizcando = false;
		}

		// Botón lateral del S Pen (2) o extremo borrador (5) → borrar.
		const borrar =
			e.button === 2 || e.button === 5 || (e.pointerType === "pen" && (e.buttons & (2 | 32)) !== 0);
		if (this.m.inicioTrazo(e, borrar)) {
			this.punteroDibujo = e.pointerId;
			this.el.setPointerCapture(e.pointerId);
			e.preventDefault();
		}
	}

	private alMover(e: PointerEvent) {
		if (e.pointerType === "pen") this.ultimaActividadLapiz = Date.now();

		if (e.pointerId === this.punteroDibujo) {
			const eventos = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
			this.m.movimientoTrazo(eventos.length > 0 ? eventos : [e]);
			return;
		}

		const toque = this.toques.get(e.pointerId);
		if (!toque) return;
		if (this.lapizCerca()) {
			this.toques.clear();
			return;
		}

		if (this.toques.size === 1) {
			this.m.desplazar(e.clientX - toque.x, e.clientY - toque.y);
			toque.x = e.clientX;
			toque.y = e.clientY;
		} else if (this.toques.size === 2) {
			toque.x = e.clientX;
			toque.y = e.clientY;
			const [a, b] = [...this.toques.values()];
			const distancia = Math.hypot(a.x - b.x, a.y - b.y);
			if (this.distanciaPrevia > 0 && distancia > 0) {
				this.m.pellizcar(distancia / this.distanciaPrevia, (a.x + b.x) / 2, (a.y + b.y) / 2);
			}
			this.distanciaPrevia = distancia;
		}
	}

	private alSubir(e: PointerEvent, cancelado: boolean) {
		if (e.pointerType === "pen") this.ultimaActividadLapiz = Date.now();
		this.ignorados.delete(e.pointerId);

		if (e.pointerId === this.punteroDibujo) {
			this.punteroDibujo = null;
			if (this.el.hasPointerCapture(e.pointerId)) this.el.releasePointerCapture(e.pointerId);
			this.m.finTrazo(e, cancelado);
			return;
		}

		if (this.toques.delete(e.pointerId) && this.pellizcando && this.toques.size < 2) {
			this.pellizcando = false;
			this.distanciaPrevia = 0;
			this.m.finPellizco();
		}
	}

	private empezarPellizco() {
		const [a, b] = [...this.toques.values()];
		this.distanciaPrevia = Math.hypot(a.x - b.x, a.y - b.y);
		this.pellizcando = true;
	}
}
