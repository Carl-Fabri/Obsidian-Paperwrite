import { setIcon } from "obsidian";
import type { Herramienta, LimitesTamano, ModoBorrador } from "../ink/tipos";

export interface AccionesBarra {
	elegirHerramienta(h: Herramienta): void;
	elegirColor(color: string): void;
	agregarColor(color: string): void;
	quitarColor(color: string): void;
	/** Grosor del bolígrafo o resaltador, o radio del borrador. */
	elegirTamano(valor: number): void;
	elegirModoBorrador(modo: ModoBorrador): void;
	deshacer(): void;
	rehacer(): void;
	guardar(): void;
	zoom(factor: number): void;
	ajustarAncho(): void;
	irAPagina(numero: number): void;
	/** Menú para insertar o eliminar páginas. */
	menuPaginas(e: MouseEvent): void;
	alternarTema(): void;
}

export interface EstadoBarra {
	herramienta: Herramienta;
	/** Colores de la herramienta actual (sin uso con el borrador). */
	colores: string[];
	/** Colores añadidos por el usuario (se pueden quitar con una pulsación larga). */
	personalizados: string[];
	color: string;
	/** Control de tamaño de la herramienta actual, o null si no tiene. */
	tamano: EstadoTamano | null;
	modoBorrador: ModoBorrador;
	puedeDeshacer: boolean;
	puedeRehacer: boolean;
	hayCambios: boolean;
	zoom: number;
	pagina: number;
	totalPaginas: number;
	temaOscuro: boolean;
}

export interface EstadoTamano extends LimitesTamano {
	valor: number;
	/** Unidad que se muestra junto al valor, por ejemplo "pt". */
	unidad: string;
	/** Color de la muestra (el del trazo, o null para un círculo sin relleno). */
	color: string | null;
}

/** Diámetro máximo, en px, de las muestras de tamaño de la barra. */
const MUESTRA_MAX_PX = 22;

/** Milisegundos de pulsación para quitar un color personalizado. */
const PULSACION_QUITAR_MS = 600;

const HERRAMIENTAS: { id: Herramienta; icono: string; nombre: string }[] = [
	{ id: "boligrafo", icono: "pen", nombre: "Bolígrafo" },
	{ id: "resaltador", icono: "highlighter", nombre: "Resaltador" },
	{ id: "borrador", icono: "eraser", nombre: "Borrador (también con el botón del S Pen)" },
];

/** Barra de herramientas táctil del editor de PDF. */
export class BarraHerramientas {
	private botonesHerramienta = new Map<Herramienta, HTMLButtonElement>();
	private grupoColores: HTMLElement;
	private selectorColor: HTMLInputElement;
	private grupoModoBorrador: HTMLElement;
	private botonesModo = new Map<ModoBorrador, HTMLButtonElement>();
	private grupoTamano: HTMLElement;
	private rapidosEl: HTMLElement;
	private tamanoEl: HTMLInputElement;
	private tamanoTexto: HTMLElement;
	private clavesRapidos = "";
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
		// Selector de color del sistema, oculto; lo abre el botón + de la paleta.
		this.selectorColor = barra.createEl("input", { type: "color", cls: "mp-selector-color" });
		this.selectorColor.addEventListener("change", () => acciones.agregarColor(this.selectorColor.value));

		// Modo del borrador (solo visible con el borrador).
		this.grupoModoBorrador = barra.createDiv({ cls: "mp-grupo mp-segmentado" });
		const modos: [ModoBorrador, string, string][] = [
			["parcial", "Parcial", "Borrar solo la parte que toco"],
			["trazo", "Trazo", "Borrar el trazo completo"],
		];
		for (const [modo, texto, desc] of modos) {
			const b = this.grupoModoBorrador.createEl("button", { cls: "mp-boton mp-boton-texto", text: texto, attr: { "aria-label": desc } });
			b.addEventListener("click", () => acciones.elegirModoBorrador(modo));
			this.botonesModo.set(modo, b);
		}

		// Tamaño: botones rápidos con una muestra, deslizador para el ajuste fino y valor.
		this.grupoTamano = barra.createDiv({ cls: "mp-grupo" });
		this.rapidosEl = this.grupoTamano.createDiv({ cls: "mp-grupo" });
		this.tamanoEl = this.grupoTamano.createEl("input", { type: "range", cls: "mp-tamano", attr: { "aria-label": "Grosor" } });
		this.tamanoEl.addEventListener("input", () => acciones.elegirTamano(Number(this.tamanoEl.value)));
		this.tamanoTexto = this.grupoTamano.createSpan({ cls: "mp-texto mp-tamano-valor" });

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
		this.boton(nav, "file-plus-2", "Insertar o eliminar página", (e) => acciones.menuPaginas(e));

		const vista = barra.createDiv({ cls: "mp-grupo" });
		this.btnTema = this.boton(vista, "moon", "Cambiar a tema oscuro", () => acciones.alternarTema());
	}

	actualizar(e: EstadoBarra) {
		for (const [h, b] of this.botonesHerramienta) b.toggleClass("is-active", h === e.herramienta);

		const conTinta = e.herramienta !== "borrador";
		this.grupoColores.toggleClass("mp-oculto", !conTinta);
		if (conTinta) this.pintarColores(e.colores, e.personalizados, e.color);

		this.grupoModoBorrador.toggleClass("mp-oculto", conTinta);
		for (const [modo, b] of this.botonesModo) b.toggleClass("is-active", modo === e.modoBorrador);

		this.grupoTamano.toggleClass("mp-oculto", e.tamano === null);
		this.tamanoEl.setAttr("aria-label", conTinta ? "Grosor" : "Tamaño del borrador");
		if (e.tamano) this.pintarTamano(e.tamano);

		this.btnDeshacer.disabled = !e.puedeDeshacer;
		this.btnRehacer.disabled = !e.puedeRehacer;
		this.btnGuardar.toggleClass("mp-sin-guardar", e.hayCambios);

		this.zoomEl.setText(`${Math.round(e.zoom * 100)}%`);
		this.pagina = e.pagina;
		if (this.paginaEl.doc.activeElement !== this.paginaEl) this.paginaEl.value = String(e.pagina);
		this.paginaEl.max = String(e.totalPaginas);
		this.totalEl.setText(`/ ${e.totalPaginas}`);

		if (this.temaOscuro !== e.temaOscuro) {
			this.temaOscuro = e.temaOscuro;
			setIcon(this.btnTema, e.temaOscuro ? "sun" : "moon");
			this.btnTema.setAttr("aria-label", e.temaOscuro ? "Cambiar a tema claro" : "Cambiar a tema oscuro");
		}
	}

	private pintarTamano(t: EstadoTamano) {
		const claves = `${t.rapidos.join(",")}|${t.color}|${t.min}|${t.max}`;
		if (claves !== this.clavesRapidos) {
			this.clavesRapidos = claves;
			this.rapidosEl.empty();
			for (const v of t.rapidos) {
				const b = this.rapidosEl.createEl("button", {
					cls: "mp-boton mp-rapido clickable-icon",
					attr: { "aria-label": `${formatear(v)} ${t.unidad}`, "data-valor": String(v) },
				});
				const muestra = b.createSpan({ cls: "mp-muestra" });
				const diametro = 4 + ((v - t.min) / (t.max - t.min)) * (MUESTRA_MAX_PX - 4);
				muestra.style.width = muestra.style.height = `${Math.round(diametro)}px`;
				if (t.color) muestra.style.background = t.color;
				else muestra.addClass("mp-muestra-hueca");
				b.addEventListener("click", () => this.acciones.elegirTamano(v));
			}
		}
		this.rapidosEl.querySelectorAll<HTMLElement>(".mp-rapido").forEach((b) => {
			b.toggleClass("is-active", Math.abs(Number(b.dataset.valor) - t.valor) < 1e-6);
		});

		this.tamanoEl.min = String(t.min);
		this.tamanoEl.max = String(t.max);
		this.tamanoEl.step = String(t.paso);
		this.tamanoEl.value = String(t.valor);
		this.tamanoTexto.setText(`${formatear(t.valor)} ${t.unidad}`);
	}

	/** Recrea las muestras de color solo si cambió alguna lista. */
	private pintarColores(colores: string[], personalizados: string[], actual: string) {
		const claves = `${colores.join(",")}|${personalizados.join(",")}`;
		if (claves !== this.clavesColores) {
			this.clavesColores = claves;
			this.grupoColores.empty();
			for (const color of colores) this.muestraColor(color, false);
			if (personalizados.length > 0) this.grupoColores.createDiv({ cls: "mp-separador" });
			for (const color of personalizados) this.muestraColor(color, true);
			const mas = this.boton(this.grupoColores, "plus", "Añadir un color personalizado", () => {
				this.selectorColor.value = actual || "#7c3aed";
				this.selectorColor.click();
			});
			mas.addClass("mp-color-mas");
		}
		this.grupoColores.querySelectorAll<HTMLElement>(".mp-color").forEach((b) => {
			b.toggleClass("is-active", b.dataset.color?.toLowerCase() === actual.toLowerCase());
		});
	}

	private muestraColor(color: string, personalizado: boolean) {
		const nombre = personalizado ? `${color} (mantén pulsado para quitarlo)` : color;
		const b = this.grupoColores.createEl("button", { cls: "mp-color", attr: { "aria-label": nombre, "data-color": color } });
		b.style.setProperty("--mp-color", color);
		b.addEventListener("click", () => this.acciones.elegirColor(color));
		if (!personalizado) return;

		b.addClass("mp-personalizado");
		// Pulsación larga (dedo o lápiz) o clic derecho: quitar el color.
		let temporizador: number | null = null;
		const cancelar = () => {
			if (temporizador !== null) window.clearTimeout(temporizador);
			temporizador = null;
		};
		b.addEventListener("pointerdown", () => {
			cancelar();
			temporizador = window.setTimeout(() => {
				temporizador = null;
				this.acciones.quitarColor(color);
			}, PULSACION_QUITAR_MS);
		});
		b.addEventListener("pointerup", cancelar);
		b.addEventListener("pointerleave", cancelar);
		b.addEventListener("contextmenu", (e) => {
			e.preventDefault();
			cancelar();
			this.acciones.quitarColor(color);
		});
	}

	private boton(padre: HTMLElement, icono: string, nombre: string, accion: (e: MouseEvent) => void): HTMLButtonElement {
		const b = padre.createEl("button", { cls: "mp-boton clickable-icon", attr: { "aria-label": nombre } });
		setIcon(b, icono);
		b.addEventListener("click", accion);
		return b;
	}
}

function formatear(valor: number): string {
	return valor.toLocaleString("es", { maximumFractionDigits: 1 });
}
