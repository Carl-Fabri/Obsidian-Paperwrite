import { setIcon } from "obsidian";

export interface OpcionRueda {
	nombre: string;
	/** Icono de Obsidian/Lucide, o null si es una muestra de color. */
	icono: string | null;
	color?: string;
	activa?: boolean;
	accion: () => void;
}

/** Radios (px) de los anillos de la rueda y zona muerta del centro. */
const RADIO_EXTERIOR = 84;
const RADIO_INTERIOR = 44;
const ZONA_MUERTA = 20;
const LIMITE_ANILLOS = (RADIO_EXTERIOR + RADIO_INTERIOR) / 2;
const TAMANO = 2 * RADIO_EXTERIOR + 56;

interface Elemento {
	opcion: OpcionRueda;
	el: HTMLElement;
	angulo: number;
}

/**
 * Rueda de herramientas que aparece junto al lápiz al mantener pulsado su
 * botón. Anillo exterior: acciones; anillo interior: colores.
 * Se elige moviendo el lápiz hacia una opción y soltando el botón, o tocándola.
 */
export class RuedaHerramientas {
	private el: HTMLElement | null = null;
	private centro = { x: 0, y: 0 };
	private exterior: Elemento[] = [];
	private interior: Elemento[] = [];
	private resaltada: Elemento | null = null;
	private alTocarFuera = (e: PointerEvent) => {
		if (this.el && !this.el.contains(e.target as Node)) this.cerrar();
	};

	constructor(private padre: HTMLElement) {}

	get abierta(): boolean {
		return this.el !== null;
	}

	/** Abre la rueda centrada en (x, y), en px de pantalla. */
	abrir(x: number, y: number, acciones: OpcionRueda[], colores: OpcionRueda[]) {
		this.cerrar();
		const rect = this.padre.getBoundingClientRect();
		const mitad = TAMANO / 2;
		// Que no se salga del editor.
		const cx = Math.min(Math.max(x - rect.left, mitad), Math.max(rect.width - mitad, mitad));
		const cy = Math.min(Math.max(y - rect.top, mitad), Math.max(rect.height - mitad, mitad));
		this.centro = { x: rect.left + cx, y: rect.top + cy };

		const el = this.padre.createDiv({ cls: "mp-rueda" });
		el.style.left = `${cx - mitad}px`;
		el.style.top = `${cy - mitad}px`;
		el.style.width = el.style.height = `${TAMANO}px`;
		el.createDiv({ cls: "mp-rueda-centro" });
		this.el = el;

		this.exterior = this.colocar(acciones, RADIO_EXTERIOR, "mp-rueda-opcion");
		this.interior = this.colocar(colores, RADIO_INTERIOR, "mp-rueda-color");
		// En el siguiente ciclo, para no capturar el propio toque que abrió la rueda.
		window.setTimeout(() => this.padre.doc.addEventListener("pointerdown", this.alTocarFuera, true), 0);
	}

	/** Resalta la opción hacia la que apunta (x, y), según el ángulo y la distancia al centro. */
	resaltarEn(x: number, y: number) {
		if (!this.el) return;
		const dx = x - this.centro.x;
		const dy = y - this.centro.y;
		const distancia = Math.hypot(dx, dy);
		let elegida: Elemento | null = null;
		if (distancia > ZONA_MUERTA) {
			const anillo = distancia < LIMITE_ANILLOS && this.interior.length > 0 ? this.interior : this.exterior;
			const angulo = Math.atan2(dy, dx);
			let mejor = Infinity;
			for (const e of anillo) {
				const diferencia = Math.abs(Math.atan2(Math.sin(angulo - e.angulo), Math.cos(angulo - e.angulo)));
				if (diferencia < mejor) {
					mejor = diferencia;
					elegida = e;
				}
			}
		}
		if (elegida === this.resaltada) return;
		this.resaltada?.el.removeClass("is-resaltada");
		elegida?.el.addClass("is-resaltada");
		this.resaltada = elegida;
	}

	/** Ejecuta la opción resaltada y cierra. Devuelve false si no había ninguna (la rueda sigue abierta). */
	confirmar(): boolean {
		const opcion = this.resaltada?.opcion;
		if (!opcion) return false;
		this.cerrar();
		opcion.accion();
		return true;
	}

	cerrar() {
		this.padre.doc.removeEventListener("pointerdown", this.alTocarFuera, true);
		this.el?.remove();
		this.el = null;
		this.exterior = [];
		this.interior = [];
		this.resaltada = null;
	}

	private colocar(opciones: OpcionRueda[], radio: number, cls: string): Elemento[] {
		const el = this.el;
		if (!el) return [];
		return opciones.map((opcion, i) => {
			// Empieza arriba y sigue en el sentido de las agujas del reloj.
			const angulo = -Math.PI / 2 + (i * 2 * Math.PI) / opciones.length;
			const b = el.createEl("button", { cls, attr: { "aria-label": opcion.nombre } });
			b.style.left = `${TAMANO / 2 + radio * Math.cos(angulo)}px`;
			b.style.top = `${TAMANO / 2 + radio * Math.sin(angulo)}px`;
			if (opcion.icono) setIcon(b, opcion.icono);
			if (opcion.color) b.style.setProperty("--mp-color", opcion.color);
			if (opcion.activa) b.addClass("is-active");
			b.addEventListener("click", () => {
				this.cerrar();
				opcion.accion();
			});
			return { opcion, el: b, angulo };
		});
	}
}
