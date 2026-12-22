import { setIcon } from "obsidian";
import type { Herramienta } from "../ink/tipos";

export interface AccionesBarra {
	elegirHerramienta(h: Herramienta): void;
	elegirColor(color: string): void;
	elegirGrosor(grosor: number): void;
	deshacer(): void;
	rehacer(): void;
	guardar(): void;
	zoom(factor: number): void;
	ajustarAncho(): void;
	irAPagina(numero: number): void;
}

export interface EstadoBarra {
	herramienta: Herramienta;
	colores: string[];
	color: string;
	grosor: number;
	grosorMin: number;
	grosorMax: number;
	puedeDeshacer: boolean;
	puedeRehacer: boolean;
	hayCambios: boolean;
	zoom: number;
	pagina: number;
	totalPaginas: number;
}

/** Barra de herramientas táctil del editor de PDF. */
export class BarraHerramientas {
	private botonesHerramienta = new Map<Herramienta, HTMLButtonElement>();
	private grupoColores: HTMLElement;
	private grosorEl: HTMLInputElement;
	private btnDeshacer: HTMLButtonElement;
	private btnRehacer: HTMLButtonElement;
	private btnGuardar: HTMLButtonElement;
	private zoomEl: HTMLElement;
	private paginaEl: HTMLInputElement;
	private totalEl: HTMLElement;

	constructor(contenedor: HTMLElement, private acciones: AccionesBarra) {
		const barra = contenedor.createDiv({ cls: "mp-barra" });

		const herramientas = barra.createDiv({ cls: "mp-grupo" });
		const opciones: [Herramienta, string, string][] = [
			["boligrafo", "pen", "Bolígrafo"],
			["resaltador", "highlighter", "Resaltador"],
			["borrador", "eraser", "Borrador (también con el botón del S Pen)"],
		];
		for (const [h, icono, nombre] of opciones) {
			const b = this.boton(herramientas, icono, nombre, () => acciones.elegirHerramienta(h));
			this.botonesHerramienta.set(h, b);
		}

		this.grupoColores = barra.createDiv({ cls: "mp-grupo mp-colores" });

		const grupoGrosor = barra.createDiv({ cls: "mp-grupo" });
		this.grosorEl = grupoGrosor.createEl("input", {
			type: "range",
			cls: "mp-grosor",
			attr: { "aria-label": "Grosor" },
		});
		this.grosorEl.addEventListener("input", () => acciones.elegirGrosor(Number(this.grosorEl.value)));

		const edicion = barra.createDiv({ cls: "mp-grupo" });
		this.btnDeshacer = this.boton(edicion, "undo-2", "Deshacer", () => acciones.deshacer());
		this.btnRehacer = this.boton(edicion, "redo-2", "Rehacer", () => acciones.rehacer());
		this.btnGuardar = this.boton(edicion, "save", "Guardar en el PDF", () => acciones.guardar());

		const zoom = barra.createDiv({ cls: "mp-grupo" });
		this.boton(zoom, "zoom-out", "Alejar", () => acciones.zoom(1 / 1.2));
		this.zoomEl = zoom.createSpan({ cls: "mp-texto" });
		this.boton(zoom, "zoom-in", "Acercar", () => acciones.zoom(1.2));
		this.boton(zoom, "move-horizontal", "Ajustar al ancho", () => acciones.ajustarAncho());

		const nav = barra.createDiv({ cls: "mp-grupo" });
		let actual = 1;
		this.boton(nav, "chevron-up", "Página anterior", () => acciones.irAPagina(actual - 1));
		this.paginaEl = nav.createEl("input", {
			type: "number",
			cls: "mp-pagina-num",
			attr: { "aria-label": "Página", min: "1" },
		});
		this.paginaEl.addEventListener("change", () => acciones.irAPagina(Number(this.paginaEl.value)));
		this.totalEl = nav.createSpan({ cls: "mp-texto" });
		this.boton(nav, "chevron-down", "Página siguiente", () => acciones.irAPagina(actual + 1));
		this.fijarPagina = (n) => (actual = n);
	}

	private fijarPagina: (n: number) => void;

	actualizar(e: EstadoBarra) {
		for (const [h, b] of this.botonesHerramienta) b.toggleClass("is-active", h === e.herramienta);

		this.grupoColores.empty();
		this.grupoColores.toggleClass("mp-oculto", e.herramienta === "borrador");
		for (const color of e.colores) {
			const b = this.grupoColores.createEl("button", {
				cls: "mp-color",
				attr: { "aria-label": color },
			});
			b.style.setProperty("--mp-color", color);
			b.toggleClass("is-active", color.toLowerCase() === e.color.toLowerCase());
			b.addEventListener("click", () => this.acciones.elegirColor(color));
		}

		this.grosorEl.parentElement?.toggleClass("mp-oculto", e.herramienta === "borrador");
		this.grosorEl.min = String(e.grosorMin);
		this.grosorEl.max = String(e.grosorMax);
		this.grosorEl.step = "0.5";
		this.grosorEl.value = String(e.grosor);

		this.btnDeshacer.disabled = !e.puedeDeshacer;
		this.btnRehacer.disabled = !e.puedeRehacer;
		this.btnGuardar.toggleClass("mp-sin-guardar", e.hayCambios);

		this.zoomEl.setText(`${Math.round(e.zoom * 100)}%`);
		this.fijarPagina(e.pagina);
		if (document.activeElement !== this.paginaEl) this.paginaEl.value = String(e.pagina);
		this.paginaEl.max = String(e.totalPaginas);
		this.totalEl.setText(`/ ${e.totalPaginas}`);
	}

	private boton(padre: HTMLElement, icono: string, nombre: string, accion: () => void): HTMLButtonElement {
		const b = padre.createEl("button", { cls: "mp-boton clickable-icon", attr: { "aria-label": nombre } });
		setIcon(b, icono);
		b.addEventListener("click", accion);
		return b;
	}
}
