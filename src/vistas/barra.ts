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
	alternarTema(): void;
}

export interface EstadoBarra {
	herramienta: Herramienta;
	/** Colores y grosor de la herramienta actual (sin uso con el borrador). */
	colores: string[];
	color: string;
	grosor: number;
	grosorMin: number;
	grosorMax: number;
	grosorPaso: number;
	puedeDeshacer: boolean;
	puedeRehacer: boolean;
	hayCambios: boolean;
	zoom: number;
	pagina: number;
	totalPaginas: number;
	temaOscuro: boolean;
}

const HERRAMIENTAS: { id: Herramienta; icono: string; nombre: string }[] = [
	{ id: "boligrafo", icono: "pen", nombre: "Bolígrafo" },
	{ id: "resaltador", icono: "highlighter", nombre: "Resaltador" },
	{ id: "borrador", icono: "eraser", nombre: "Borrador (también con el botón del S Pen)" },
];

/** Barra de herramientas táctil del editor de PDF. */
export class BarraHerramientas {
	private botonesHerramienta = new Map<Herramienta, HTMLButtonElement>();
	private grupoColores: HTMLElement;
	private grupoGrosor: HTMLElement;
	private grosorEl: HTMLInputElement;
	private btnDeshacer: HTMLButtonElement;
	private btnRehacer: HTMLButtonElement;
	private btnGuardar: HTMLButtonElement;
	private btnTema: HTMLButtonElement;
	private zoomEl: HTMLElement;
	private paginaEl: HTMLInputElement;
	private totalEl: HTMLElement;

	private pagina = 1;
	private clavesColores = "";
	private temaOscuro: boolean | null = null;

	constructor(contenedor: HTMLElement, private acciones: AccionesBarra) {
		const barra = contenedor.createDiv({ cls: "mp-barra" });

		const herramientas = barra.createDiv({ cls: "mp-grupo" });
		for (const h of HERRAMIENTAS) {
			this.botonesHerramienta.set(h.id, this.boton(herramientas, h.icono, h.nombre, () => acciones.elegirHerramienta(h.id)));
		}

		this.grupoColores = barra.createDiv({ cls: "mp-grupo" });

		this.grupoGrosor = barra.createDiv({ cls: "mp-grupo" });
		this.grosorEl = this.grupoGrosor.createEl("input", { type: "range", cls: "mp-grosor", attr: { "aria-label": "Grosor" } });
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
		this.boton(nav, "chevron-up", "Página anterior", () => acciones.irAPagina(this.pagina - 1));
		this.paginaEl = nav.createEl("input", { type: "number", cls: "mp-pagina-num", attr: { "aria-label": "Página", min: "1" } });
		this.paginaEl.addEventListener("change", () => acciones.irAPagina(Number(this.paginaEl.value)));
		this.totalEl = nav.createSpan({ cls: "mp-texto" });
		this.boton(nav, "chevron-down", "Página siguiente", () => acciones.irAPagina(this.pagina + 1));

		const vista = barra.createDiv({ cls: "mp-grupo" });
		this.btnTema = this.boton(vista, "moon", "Cambiar a tema oscuro", () => acciones.alternarTema());
	}

	actualizar(e: EstadoBarra) {
		for (const [h, b] of this.botonesHerramienta) b.toggleClass("is-active", h === e.herramienta);

		const conTinta = e.herramienta !== "borrador";
		this.grupoColores.toggleClass("mp-oculto", !conTinta);
		this.grupoGrosor.toggleClass("mp-oculto", !conTinta);
		if (conTinta) {
			this.pintarColores(e.colores, e.color);
			this.grosorEl.min = String(e.grosorMin);
			this.grosorEl.max = String(e.grosorMax);
			this.grosorEl.step = String(e.grosorPaso);
			this.grosorEl.value = String(e.grosor);
		}

		this.btnDeshacer.disabled = !e.puedeDeshacer;
		this.btnRehacer.disabled = !e.puedeRehacer;
		this.btnGuardar.toggleClass("mp-sin-guardar", e.hayCambios);

		this.zoomEl.setText(`${Math.round(e.zoom * 100)}%`);
		this.pagina = e.pagina;
		if (document.activeElement !== this.paginaEl) this.paginaEl.value = String(e.pagina);
		this.paginaEl.max = String(e.totalPaginas);
		this.totalEl.setText(`/ ${e.totalPaginas}`);

		if (this.temaOscuro !== e.temaOscuro) {
			this.temaOscuro = e.temaOscuro;
			setIcon(this.btnTema, e.temaOscuro ? "sun" : "moon");
			this.btnTema.setAttr("aria-label", e.temaOscuro ? "Cambiar a tema claro" : "Cambiar a tema oscuro");
		}
	}

	/** Recrea las muestras de color solo si cambió la lista. */
	private pintarColores(colores: string[], actual: string) {
		const claves = colores.join(",");
		if (claves !== this.clavesColores) {
			this.clavesColores = claves;
			this.grupoColores.empty();
			for (const color of colores) {
				const b = this.grupoColores.createEl("button", { cls: "mp-color", attr: { "aria-label": color, "data-color": color } });
				b.style.setProperty("--mp-color", color);
				b.addEventListener("click", () => this.acciones.elegirColor(color));
			}
		}
		this.grupoColores.querySelectorAll<HTMLElement>(".mp-color").forEach((b) => {
			b.toggleClass("is-active", b.dataset.color?.toLowerCase() === actual.toLowerCase());
		});
	}

	private boton(padre: HTMLElement, icono: string, nombre: string, accion: () => void): HTMLButtonElement {
		const b = padre.createEl("button", { cls: "mp-boton clickable-icon", attr: { "aria-label": nombre } });
		setIcon(b, icono);
		b.addEventListener("click", accion);
		return b;
	}
}
