import type { Component } from "obsidian";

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

/**
 * Qué hace el botón lateral del lápiz:
 * - "rueda": pulsación corta alterna el borrador; larga abre la rueda de herramientas.
 * - "mantener": borra mientras se mantiene pulsado.
 * - "ninguna": se ignora.
 * En todos los modos salvo "ninguna", escribir con el botón pulsado borra.
 */
export type AccionBotonLapiz = "rueda" | "mantener" | "ninguna";

export interface OpcionesEntrada {
	accionBoton(): AccionBotonLapiz;
	/** Milisegundos a partir de los que una pulsación del botón cuenta como larga. */
	pulsacionLarga(): number;
	/** Milisegundos tras la última actividad del lápiz durante los que se ignoran los toques. */
	retrasoPalma(): number;
	/** Tamaño de contacto (px CSS) a partir del cual un toque se considera palma. */
	tamanoPalma(): number;
	/** Si es true, el dedo también dibuja (útil sin lápiz). */
	dibujarConDedo(): boolean;
}

export interface ManejadoresEntrada {
	/** Empieza un trazo. `borrar` es true con el botón lateral o el extremo borrador. Devuelve false si no se acepta. */
	inicioTrazo(e: PointerEvent, borrar: boolean): boolean;
	movimientoTrazo(eventos: PointerEvent[]): void;
	finTrazo(e: PointerEvent, cancelado: boolean): void;
	desplazar(dx: number, dy: number): void;
	/** Zoom con dos dedos: factor relativo y centro en px de pantalla. */
	pellizcar(factor: number, cx: number, cy: number): void;
	finPellizco(): void;
	/** Pulsación corta del botón del lápiz (modo "rueda"). */
	botonCorto(): void;
	/** El botón lleva pulsado el tiempo de pulsación larga, en (x, y) de pantalla. */
	botonLargo(x: number, y: number): void;
	/** El lápiz se mueve con la pulsación larga activa. */
	botonMovido(x: number, y: number): void;
	/** Se suelta el botón tras una pulsación larga. */
	botonSoltado(x: number, y: number): void;
}

/** Botones del S Pen según Pointer Events: punta (1), lateral (2) y extremo borrador (32). */
const PUNTA = 1;
const BOTON_LATERAL = 2;
const BOTONES_BORRAR = BOTON_LATERAL | 32;

export class EnrutadorEntrada {
	private punteroDibujo: number | null = null;
	private ultimaActividadLapiz = 0;
	private toques = new Map<number, { x: number; y: number }>();
	private distanciaPrevia = 0;
	/** Pulsación del botón lateral en curso (modo "rueda"). */
	private gestoBoton: { id: number; temporizador: number | null; largo: boolean } | null = null;

	constructor(
		private el: HTMLElement,
		private opciones: OpcionesEntrada,
		private m: ManejadoresEntrada,
		componente: Component
	) {
		componente.registerDomEvent(el, "pointerdown", (e) => this.alBajar(e));
		componente.registerDomEvent(el, "pointermove", (e) => this.alMover(e));
		componente.registerDomEvent(el, "pointerup", (e) => this.alSubir(e, false));
		componente.registerDomEvent(el, "pointercancel", (e) => this.alSubir(e, true));
		componente.registerDomEvent(el, "pointerleave", (e) => this.notarLapiz(e));
		componente.registerDomEvent(el, "contextmenu", (e) => e.preventDefault());
		// Evita que Obsidian móvil interprete los gestos como "abrir barra lateral"
		// y que el navegador haga su propio desplazamiento o zoom.
		componente.registerDomEvent(el, "touchstart", (e) => e.stopPropagation(), { passive: true });
		componente.registerDomEvent(
			el,
			"touchmove",
			(e) => {
				e.stopPropagation();
				if (e.cancelable) e.preventDefault();
			},
			{ passive: false }
		);
	}

	private get dibujando(): boolean {
		return this.punteroDibujo !== null;
	}

	private notarLapiz(e: PointerEvent) {
		if (e.pointerType === "pen") this.ultimaActividadLapiz = Date.now();
	}

	private lapizCerca(): boolean {
		return this.dibujando || Date.now() - this.ultimaActividadLapiz < this.opciones.retrasoPalma();
	}

	private esPalma(e: PointerEvent): boolean {
		const limite = this.opciones.tamanoPalma();
		return (e.width || 0) > limite || (e.height || 0) > limite;
	}

	private alBajar(e: PointerEvent) {
		this.notarLapiz(e);
		const dedoDibuja = this.opciones.dibujarConDedo();

		if (e.pointerType === "touch" && !dedoDibuja) {
			if (this.lapizCerca() || this.esPalma(e)) return;
			this.toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
			if (this.toques.size === 2) this.distanciaPrevia = this.distanciaEntreToques();
			return;
		}

		if (this.dibujando || this.gestoBoton) return;

		// Botón lateral pulsado con el lápiz en el aire (button 2 = lo causó el botón, no la punta).
		if (e.pointerType === "pen" && e.button === BOTON_LATERAL) {
			const accion = this.opciones.accionBoton();
			if (accion === "ninguna") return;
			if (accion === "rueda") {
				this.empezarGestoBoton(e);
				return;
			}
			// "mantener": se sigue abajo como un trazo de borrado.
		}

		if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;
		if (e.pointerType === "touch" && this.lapizCerca()) return;

		// Si la palma tocó antes que el lápiz, se cancela su gesto.
		this.toques.clear();

		const conBoton = e.button === 2 || e.button === 5 || (e.pointerType === "pen" && (e.buttons & BOTONES_BORRAR) !== 0);
		const borrar = conBoton && !(e.pointerType === "pen" && this.opciones.accionBoton() === "ninguna");
		if (this.m.inicioTrazo(e, borrar)) {
			this.punteroDibujo = e.pointerId;
			this.el.setPointerCapture(e.pointerId);
			e.preventDefault();
		}
	}

	private alMover(e: PointerEvent) {
		this.notarLapiz(e);

		const gesto = this.gestoBoton;
		if (gesto && e.pointerId === gesto.id) {
			if (gesto.largo) {
				this.m.botonMovido(e.clientX, e.clientY);
			} else if ((e.buttons & PUNTA) !== 0) {
				// Tocó con la punta sin soltar el botón: se borra mientras siga así.
				this.cancelarGestoBoton();
				if (this.m.inicioTrazo(e, true)) {
					this.punteroDibujo = e.pointerId;
					this.el.setPointerCapture(e.pointerId);
				}
			}
			return;
		}

		if (e.pointerId === this.punteroDibujo) {
			const agrupados = e.getCoalescedEvents?.() ?? [];
			this.m.movimientoTrazo(agrupados.length > 0 ? agrupados : [e]);
			return;
		}

		const toque = this.toques.get(e.pointerId);
		if (!toque) return;
		if (this.lapizCerca()) {
			this.toques.clear();
			return;
		}

		const dx = e.clientX - toque.x;
		const dy = e.clientY - toque.y;
		toque.x = e.clientX;
		toque.y = e.clientY;

		if (this.toques.size === 1) {
			this.m.desplazar(dx, dy);
		} else if (this.toques.size === 2) {
			const distancia = this.distanciaEntreToques();
			if (this.distanciaPrevia > 0 && distancia > 0) {
				const [a, b] = [...this.toques.values()];
				this.m.pellizcar(distancia / this.distanciaPrevia, (a.x + b.x) / 2, (a.y + b.y) / 2);
			}
			this.distanciaPrevia = distancia;
		}
	}

	private alSubir(e: PointerEvent, cancelado: boolean) {
		this.notarLapiz(e);

		const gesto = this.gestoBoton;
		if (gesto && e.pointerId === gesto.id) {
			this.cancelarGestoBoton();
			if (gesto.largo) this.m.botonSoltado(e.clientX, e.clientY);
			else if (!cancelado) this.m.botonCorto();
			return;
		}

		if (e.pointerId === this.punteroDibujo) {
			this.punteroDibujo = null;
			if (this.el.hasPointerCapture(e.pointerId)) this.el.releasePointerCapture(e.pointerId);
			this.m.finTrazo(e, cancelado);
			return;
		}

		const habiaPellizco = this.toques.size === 2;
		if (this.toques.delete(e.pointerId) && habiaPellizco) {
			this.distanciaPrevia = 0;
			this.m.finPellizco();
		}
	}

	private empezarGestoBoton(e: PointerEvent) {
		const { pointerId, clientX, clientY } = e;
		const gesto = { id: pointerId, temporizador: null as number | null, largo: false };
		gesto.temporizador = window.setTimeout(() => {
			gesto.temporizador = null;
			gesto.largo = true;
			this.m.botonLargo(clientX, clientY);
		}, this.opciones.pulsacionLarga());
		this.gestoBoton = gesto;
		this.el.setPointerCapture(pointerId);
		e.preventDefault();
	}

	private cancelarGestoBoton() {
		const gesto = this.gestoBoton;
		if (!gesto) return;
		if (gesto.temporizador !== null) window.clearTimeout(gesto.temporizador);
		if (this.el.hasPointerCapture(gesto.id)) this.el.releasePointerCapture(gesto.id);
		this.gestoBoton = null;
	}

	private distanciaEntreToques(): number {
		const [a, b] = [...this.toques.values()];
		return Math.hypot(a.x - b.x, a.y - b.y);
	}
}
