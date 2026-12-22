import { FileView, Notice, Scope, TFile, WorkspaceLeaf } from "obsidian";
import type MiPlugin from "../main";
import { dibujarSegmento, dibujarTrazo, Proyeccion, trazosTocados } from "../ink/dibujo";
import { EnrutadorEntrada } from "../ink/entrada";
import { HistorialTrazos } from "../ink/historial";
import { Herramienta, HerramientaTinta, Trazo } from "../ink/tipos";
import { incrustarTrazos } from "../pdf/guardar";
import { abrirPdf, DocumentoPdf, PaginaPdf, TareaRender, VistaPdf } from "../pdf/pdfjs";
import { BarraHerramientas } from "./barra";
import { CambiosSinGuardarModal } from "./modales";

export const VISTA_EDITOR_PDF = "mi-plugin-editor-pdf";

const ESCALA_MIN = 0.25;
const ESCALA_MAX = 5;
/** Máximo de píxeles por canvas, para no agotar la memoria de la tablet. */
const MAX_PIXELES_CANVAS = 4096 * 4096;
/** Radio del borrador en píxeles de pantalla. */
const RADIO_BORRADOR_PX = 10;
/** Separación vertical entre páginas (debe coincidir con styles.css). */
const SEPARACION_PAGINAS = 16;

interface EstadoPagina {
	indice: number;
	pagina: PaginaPdf;
	/** Tamaño en px CSS con zoom 1. */
	anchoBase: number;
	altoBase: number;
	el: HTMLElement;
	canvasPdf: HTMLCanvasElement;
	canvasTinta: HTMLCanvasElement;
	visible: boolean;
	/** Escala con la que está pintado el canvas del PDF (0 = sin pintar). */
	escalaPintada: number;
	tarea: TareaRender | null;
	/** Densidad de píxeles usada en los canvas de esta página. */
	densidad: number;
}

/**
 * Editor de PDF con lápiz. Se abre en su propia pestaña de Obsidian y no
 * sustituye al visor de PDF de Obsidian.
 */
export class EditorPdfView extends FileView {
	allowNoFile = false;
	navigation = true;

	private bytes: ArrayBuffer | null = null;
	private doc: DocumentoPdf | null = null;
	private paginas: EstadoPagina[] = [];
	private escala = 1;
	private ajustarAlAncho = true;
	private paginaActual = 1;
	private observador: IntersectionObserver | null = null;
	private temporizadorRender: number | null = null;
	private guardando = false;

	private historial = new HistorialTrazos();
	private herramienta: Herramienta = "boligrafo";
	private colores: Record<HerramientaTinta, string>;
	private grosores: Record<HerramientaTinta, number>;
	private trazoActual: Trazo | null = null;
	private paginaTrazo: EstadoPagina | null = null;
	private ocultos = new Set<number>();
	private aBorrar: Trazo[] = [];

	private barra!: BarraHerramientas;
	private contenedor!: HTMLElement;
	private lienzo!: HTMLElement;

	constructor(leaf: WorkspaceLeaf, private plugin: MiPlugin) {
		super(leaf);
		const s = plugin.settings;
		this.colores = { boligrafo: s.coloresBoligrafo[0], resaltador: s.coloresResaltador[0] };
		this.grosores = { boligrafo: s.grosorBoligrafo, resaltador: s.grosorResaltador };

		this.scope = new Scope(this.app.scope);
		this.scope.register(["Mod"], "z", () => (this.deshacer(), false));
		this.scope.register(["Mod", "Shift"], "z", () => (this.rehacer(), false));
		this.scope.register(["Mod"], "y", () => (this.rehacer(), false));
		this.scope.register(["Mod"], "s", () => (void this.guardar(), false));
		this.scope.register([], "PageDown", () => (this.irAPagina(this.paginaActual + 1), false));
		this.scope.register([], "PageUp", () => (this.irAPagina(this.paginaActual - 1), false));
	}

	getViewType(): string {
		return VISTA_EDITOR_PDF;
	}

	getDisplayText(): string {
		return this.file ? `✏️ ${this.file.basename}` : "Editor de PDF";
	}

	getIcon(): string {
		return "pen-tool";
	}

	canAcceptExtension(extension: string): boolean {
		return extension.toLowerCase() === "pdf";
	}

	async onOpen() {
		this.contentEl.empty();
		this.contentEl.addClass("mp-editor");

		this.barra = new BarraHerramientas(this.contentEl, {
			elegirHerramienta: (h) => {
				this.herramienta = h;
				this.actualizarBarra();
			},
			elegirColor: (c) => {
				if (this.herramienta !== "borrador") this.colores[this.herramienta] = c;
				this.actualizarBarra();
			},
			elegirGrosor: (g) => {
				if (this.herramienta !== "borrador") this.grosores[this.herramienta] = g;
			},
			deshacer: () => this.deshacer(),
			rehacer: () => this.rehacer(),
			guardar: () => void this.guardar(),
			zoom: (f) => {
				this.ajustarAlAncho = false;
				this.cambiarEscala(this.escala * f);
			},
			ajustarAncho: () => {
				this.ajustarAlAncho = true;
				this.cambiarEscala(this.escalaAjustada());
			},
			irAPagina: (n) => this.irAPagina(n),
		});

		this.contenedor = this.contentEl.createDiv({ cls: "mp-contenedor" });
		this.lienzo = this.contenedor.createDiv({ cls: "mp-lienzo" });

		new EnrutadorEntrada(
			this.contenedor,
			{
				retrasoPalma: () => this.plugin.settings.retrasoPalma,
				tamanoPalma: () => this.plugin.settings.tamanoPalma,
				dibujarConDedo: () => this.plugin.settings.dibujarConDedo,
			},
			{
				inicioTrazo: (e, borrar) => this.inicioTrazo(e, borrar),
				movimientoTrazo: (eventos) => this.movimientoTrazo(eventos),
				finTrazo: (_e, cancelado) => this.finTrazo(cancelado),
				desplazar: (dx, dy) => {
					this.contenedor.scrollLeft -= dx;
					this.contenedor.scrollTop -= dy;
				},
				pellizcar: (factor, cx, cy) => this.cambiarEscala(this.escala * factor, cx, cy, false),
				finPellizco: () => this.programarRender(0),
			},
			(el, tipo, fn, opts) => this.registerDomEvent(el, tipo as keyof HTMLElementEventMap, fn, opts)
		);

		this.registerDomEvent(this.contenedor, "scroll", () => this.detectarPaginaActual());
		this.actualizarBarra();
	}

	async onClose() {
		if (this.file) await this.confirmarCambios(this.file);
		await this.cerrarDocumento();
		await super.onClose();
		this.contentEl.empty();
	}

	onResize() {
		if (this.ajustarAlAncho && this.paginas.length > 0) this.cambiarEscala(this.escalaAjustada());
	}

	async onLoadFile(file: TFile) {
		try {
			const bytes = await this.app.vault.readBinary(file);
			await this.cargarBytes(bytes, false);
		} catch (err) {
			console.error(err);
			this.lienzo.empty();
			this.lienzo.createDiv({ cls: "mp-error", text: `No se pudo abrir el PDF: ${mensaje(err)}` });
		}
	}

	async onUnloadFile(file: TFile) {
		await this.confirmarCambios(file);
		await this.cerrarDocumento();
	}

	/** Si hay trazos sin guardar, pregunta si se guardan antes de cerrar. */
	private async confirmarCambios(file: TFile) {
		if (!this.historial.hayCambios) return;
		const respuesta = await new CambiosSinGuardarModal(this.app, file.name).preguntar();
		if (respuesta === "guardar") await this.guardar(false, file);
		else this.historial.limpiar();
	}

	// ── Documento ─────────────────────────────────────────────────────────────

	private async cargarBytes(bytes: ArrayBuffer, conservarPosicion: boolean) {
		const scrollPrevio = { x: this.contenedor.scrollLeft, y: this.contenedor.scrollTop };
		await this.cerrarDocumento();
		this.bytes = bytes;
		this.doc = await abrirPdf(bytes);

		for (let i = 0; i < this.doc.numPages; i++) {
			const pagina = await this.doc.getPage(i + 1);
			const vp = pagina.getViewport({ scale: 1 });
			const el = this.lienzo.createDiv({ cls: "mp-pagina", attr: { "data-pagina": String(i) } });
			const canvasPdf = el.createEl("canvas", { cls: "mp-canvas-pdf" });
			const canvasTinta = el.createEl("canvas", { cls: "mp-canvas-tinta" });
			this.paginas.push({
				indice: i,
				pagina,
				anchoBase: vp.width,
				altoBase: vp.height,
				el,
				canvasPdf,
				canvasTinta,
				visible: false,
				escalaPintada: 0,
				tarea: null,
				densidad: 1,
			});
		}

		if (!conservarPosicion && this.ajustarAlAncho) this.escala = this.escalaAjustada();
		this.aplicarTamanos();

		this.observador = new IntersectionObserver((entradas) => this.alCambiarVisibilidad(entradas), {
			root: this.contenedor,
			rootMargin: "100% 0px",
		});
		for (const p of this.paginas) this.observador.observe(p.el);

		if (conservarPosicion) {
			this.contenedor.scrollLeft = scrollPrevio.x;
			this.contenedor.scrollTop = scrollPrevio.y;
		} else {
			this.contenedor.scrollTop = 0;
		}
		this.detectarPaginaActual();
		this.actualizarBarra();
	}

	private async cerrarDocumento() {
		this.observador?.disconnect();
		this.observador = null;
		if (this.temporizadorRender !== null) window.clearTimeout(this.temporizadorRender);
		for (const p of this.paginas) {
			p.tarea?.cancel();
			p.pagina.cleanup();
		}
		this.paginas = [];
		this.lienzo?.empty();
		this.trazoActual = null;
		this.historial.limpiar();
		this.ocultos.clear();
		const doc = this.doc;
		this.doc = null;
		this.bytes = null;
		if (doc) await doc.destroy();
	}

	/** Guarda los trazos dentro del PDF. Devuelve true si se guardó. */
	async guardar(recargar = true, archivo: TFile | null = this.file): Promise<boolean> {
		if (!archivo || !this.bytes || this.guardando) return false;
		if (!this.historial.hayCambios) {
			if (recargar) new Notice("No hay trazos nuevos que guardar.");
			return false;
		}
		this.guardando = true;
		try {
			if (this.plugin.settings.copiaSeguridad) await this.plugin.guardarCopiaSeguridad(archivo, this.bytes);
			const nuevo = await incrustarTrazos(this.bytes, this.historial.todos());
			const buffer = nuevo.buffer.slice(nuevo.byteOffset, nuevo.byteOffset + nuevo.byteLength) as ArrayBuffer;
			await this.app.vault.modifyBinary(archivo, buffer);
			this.historial.limpiar();
			if (recargar) await this.cargarBytes(buffer, true);
			new Notice(`PDF guardado: ${archivo.name}`);
			return true;
		} catch (err) {
			console.error(err);
			new Notice(`No se pudo guardar el PDF: ${mensaje(err)}`);
			return false;
		} finally {
			this.guardando = false;
			this.actualizarBarra();
		}
	}

	// ── Zoom y renderizado ────────────────────────────────────────────────────

	private escalaAjustada(): number {
		const anchoMax = Math.max(1, ...this.paginas.map((p) => p.anchoBase));
		const disponible = this.contenedor.clientWidth - 2 * SEPARACION_PAGINAS;
		if (disponible <= 0) return 1;
		return limitar(disponible / anchoMax, ESCALA_MIN, ESCALA_MAX);
	}

	/**
	 * Cambia el zoom manteniendo fijo el punto (cx, cy) de la pantalla.
	 * Si `pintar` es false, solo se estiran los canvas y se repinta después.
	 */
	private cambiarEscala(nueva: number, cx?: number, cy?: number, pintar = true) {
		nueva = limitar(nueva, ESCALA_MIN, ESCALA_MAX);
		if (Math.abs(nueva - this.escala) < 1e-4 && pintar) return;
		const rect = this.contenedor.getBoundingClientRect();
		const ox = (cx ?? rect.left + rect.width / 2) - rect.left;
		const oy = (cy ?? rect.top + rect.height / 2) - rect.top;
		const ratio = nueva / this.escala;
		const sx = (this.contenedor.scrollLeft + ox) * ratio - ox;
		const sy = (this.contenedor.scrollTop + oy) * ratio - oy;

		if (cx !== undefined) this.ajustarAlAncho = false;
		this.escala = nueva;
		this.aplicarTamanos();
		this.contenedor.scrollLeft = sx;
		this.contenedor.scrollTop = sy;
		for (const p of this.paginas) this.dibujarTinta(p);
		this.programarRender(pintar ? 0 : 250);
		this.actualizarBarra();
	}

	private aplicarTamanos() {
		for (const p of this.paginas) {
			p.el.style.width = `${p.anchoBase * this.escala}px`;
			p.el.style.height = `${p.altoBase * this.escala}px`;
		}
	}

	private programarRender(retraso: number) {
		if (this.temporizadorRender !== null) window.clearTimeout(this.temporizadorRender);
		this.temporizadorRender = window.setTimeout(() => {
			this.temporizadorRender = null;
			for (const p of this.paginas) if (p.visible) void this.pintarPagina(p);
		}, retraso);
	}

	private alCambiarVisibilidad(entradas: IntersectionObserverEntry[]) {
		for (const entrada of entradas) {
			const p = this.paginas[Number((entrada.target as HTMLElement).dataset.pagina)];
			if (!p) continue;
			p.visible = entrada.isIntersecting;
			if (p.visible) void this.pintarPagina(p);
			else this.liberarPagina(p);
		}
	}

	private vista(p: EstadoPagina): VistaPdf {
		return p.pagina.getViewport({ scale: this.escala });
	}

	private async pintarPagina(p: EstadoPagina) {
		if (p.escalaPintada === this.escala && p.tarea === null) return;
		p.tarea?.cancel();

		const vp = this.vista(p);
		const densidad = Math.min(
			window.devicePixelRatio || 1,
			Math.sqrt(MAX_PIXELES_CANVAS / Math.max(1, vp.width * vp.height))
		);
		const escalaObjetivo = this.escala;

		// Se pinta en un canvas aparte y se copia al terminar, para evitar parpadeos.
		const temporal = document.createElement("canvas");
		temporal.width = Math.floor(vp.width * densidad);
		temporal.height = Math.floor(vp.height * densidad);
		const ctx = temporal.getContext("2d");
		if (!ctx) return;
		ctx.fillStyle = "#ffffff";
		ctx.fillRect(0, 0, temporal.width, temporal.height);

		const tarea = p.pagina.render({
			canvasContext: ctx,
			viewport: vp,
			transform: densidad !== 1 ? [densidad, 0, 0, densidad, 0, 0] : undefined,
		});
		p.tarea = tarea;
		try {
			await tarea.promise;
		} catch {
			return; // Cancelada por un nuevo zoom o porque la página dejó de verse.
		} finally {
			if (p.tarea === tarea) p.tarea = null;
		}
		if (!p.visible || escalaObjetivo !== this.escala) return;

		p.canvasPdf.width = temporal.width;
		p.canvasPdf.height = temporal.height;
		p.canvasPdf.getContext("2d")?.drawImage(temporal, 0, 0);
		p.escalaPintada = escalaObjetivo;
		p.densidad = densidad;
		this.dibujarTinta(p);
	}

	private liberarPagina(p: EstadoPagina) {
		p.tarea?.cancel();
		p.tarea = null;
		p.escalaPintada = 0;
		p.canvasPdf.width = 0;
		p.canvasPdf.height = 0;
		p.canvasTinta.width = 0;
		p.canvasTinta.height = 0;
	}

	private proyeccion(p: EstadoPagina): Proyeccion {
		const vp = this.vista(p);
		return {
			escala: this.escala,
			aPantalla: (x, y) => {
				const [px, py] = vp.convertToViewportPoint(x, y);
				return [px, py];
			},
		};
	}

	/** Repinta la capa de tinta de una página. */
	private dibujarTinta(p: EstadoPagina) {
		if (!p.visible) return;
		const c = p.canvasTinta;
		const ancho = Math.floor(p.anchoBase * this.escala * p.densidad);
		const alto = Math.floor(p.altoBase * this.escala * p.densidad);
		if (c.width !== ancho || c.height !== alto) {
			c.width = ancho;
			c.height = alto;
		}
		const ctx = c.getContext("2d");
		if (!ctx) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, c.width, c.height);
		ctx.setTransform(p.densidad, 0, 0, p.densidad, 0, 0);
		const proy = this.proyeccion(p);
		for (const t of this.historial.dePagina(p.indice)) {
			if (!this.ocultos.has(t.id)) dibujarTrazo(ctx, t, proy);
		}
		if (this.trazoActual && this.trazoActual.pagina === p.indice) dibujarTrazo(ctx, this.trazoActual, proy);
	}

	// ── Trazos ────────────────────────────────────────────────────────────────

	private paginaEn(e: PointerEvent): EstadoPagina | null {
		const el = (e.target as HTMLElement | null)?.closest(".mp-pagina") as HTMLElement | null;
		if (!el) return null;
		return this.paginas[Number(el.dataset.pagina)] ?? null;
	}

	private aPdf(p: EstadoPagina, e: PointerEvent): { x: number; y: number; p: number } {
		const rect = p.el.getBoundingClientRect();
		const [x, y] = this.vista(p).convertToPdfPoint(e.clientX - rect.left, e.clientY - rect.top);
		// El ratón informa 0.5 al pulsar; algunos lápices informan 0 en el primer punto.
		const presion = e.pointerType === "pen" ? e.pressure || 0.5 : 0.5;
		return { x, y, p: limitar(presion, 0.05, 1) };
	}

	private inicioTrazo(e: PointerEvent, borrar: boolean): boolean {
		if (!this.plugin.settings.habilitado || this.guardando) return false;
		const p = this.paginaEn(e);
		if (!p) return false;
		this.paginaTrazo = p;

		if (borrar || this.herramienta === "borrador") {
			this.aBorrar = [];
			this.borrarEn(p, e);
			return true;
		}

		const herramienta = this.herramienta;
		this.trazoActual = {
			id: this.historial.nuevoId(),
			pagina: p.indice,
			herramienta,
			color: this.colores[herramienta],
			grosor: this.grosores[herramienta],
			puntos: [this.aPdf(p, e)],
		};
		this.dibujarTinta(p);
		return true;
	}

	private movimientoTrazo(eventos: PointerEvent[]) {
		const p = this.paginaTrazo;
		if (!p) return;
		if (!this.trazoActual) {
			for (const e of eventos) this.borrarEn(p, e);
			return;
		}
		const t = this.trazoActual;
		const ctx = p.canvasTinta.getContext("2d");
		const proy = this.proyeccion(p);
		for (const e of eventos) {
			const punto = this.aPdf(p, e);
			const previo = t.puntos[t.puntos.length - 1];
			// Ignora puntos casi iguales para no inflar el PDF.
			if (Math.hypot(punto.x - previo.x, punto.y - previo.y) < 0.3) continue;
			t.puntos.push(punto);
			if (t.herramienta === "boligrafo" && ctx) {
				ctx.setTransform(p.densidad, 0, 0, p.densidad, 0, 0);
				dibujarSegmento(ctx, t, previo, punto, proy);
			}
		}
		if (t.herramienta === "resaltador") this.dibujarTinta(p);
	}

	private finTrazo(cancelado: boolean) {
		const p = this.paginaTrazo;
		this.paginaTrazo = null;
		if (this.trazoActual) {
			const t = this.trazoActual;
			this.trazoActual = null;
			if (!cancelado || t.puntos.length > 1) this.historial.agregar(t);
		} else if (this.aBorrar.length > 0) {
			this.historial.borrar(this.aBorrar);
			this.aBorrar = [];
			this.ocultos.clear();
		}
		if (p) this.dibujarTinta(p);
		this.actualizarBarra();
	}

	private borrarEn(p: EstadoPagina, e: PointerEvent) {
		const { x, y } = this.aPdf(p, e);
		const candidatos = this.historial.dePagina(p.indice).filter((t) => !this.ocultos.has(t.id));
		const tocados = trazosTocados(candidatos, x, y, RADIO_BORRADOR_PX / this.escala);
		if (tocados.length === 0) return;
		for (const t of tocados) this.ocultos.add(t.id);
		this.aBorrar.push(...tocados);
		this.dibujarTinta(p);
	}

	deshacer() {
		for (const i of this.historial.deshacer()) if (this.paginas[i]) this.dibujarTinta(this.paginas[i]);
		this.actualizarBarra();
	}

	rehacer() {
		for (const i of this.historial.rehacer()) if (this.paginas[i]) this.dibujarTinta(this.paginas[i]);
		this.actualizarBarra();
	}

	// ── Navegación ────────────────────────────────────────────────────────────

	irAPagina(numero: number) {
		if (this.paginas.length === 0 || Number.isNaN(numero)) return;
		const n = limitar(Math.round(numero), 1, this.paginas.length);
		this.contenedor.scrollTop = this.paginas[n - 1].el.offsetTop - SEPARACION_PAGINAS;
		this.paginaActual = n;
		this.actualizarBarra();
	}

	private detectarPaginaActual() {
		const referencia = this.contenedor.scrollTop + this.contenedor.clientHeight / 3;
		let actual = 1;
		for (const p of this.paginas) {
			if (p.el.offsetTop <= referencia) actual = p.indice + 1;
			else break;
		}
		if (actual !== this.paginaActual) {
			this.paginaActual = actual;
			this.actualizarBarra();
		}
	}

	private actualizarBarra() {
		if (!this.barra) return;
		const h = this.herramienta;
		const s = this.plugin.settings;
		this.barra.actualizar({
			herramienta: h,
			colores: h === "resaltador" ? s.coloresResaltador : s.coloresBoligrafo,
			color: h === "borrador" ? "" : this.colores[h],
			grosor: h === "borrador" ? 0 : this.grosores[h],
			grosorMin: h === "resaltador" ? 4 : 0.5,
			grosorMax: h === "resaltador" ? 30 : 8,
			puedeDeshacer: this.historial.puedeDeshacer,
			puedeRehacer: this.historial.puedeRehacer,
			hayCambios: this.historial.hayCambios,
			zoom: this.escala,
			pagina: this.paginaActual,
			totalPaginas: this.paginas.length,
		});
	}
}

function limitar(valor: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, valor));
}

function mensaje(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}
