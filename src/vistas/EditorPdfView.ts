import { FileView, Notice, Scope, TFile, WorkspaceLeaf } from "obsidian";
import type MiPlugin from "../main";
import { dibujarSegmento, dibujarTrazo, trazosTocados } from "../ink/dibujo";
import { EnrutadorEntrada } from "../ink/entrada";
import { HistorialTrazos } from "../ink/historial";
import { Herramienta, HerramientaTinta, LIMITES_GROSOR, PuntoTrazo, Trazo } from "../ink/tipos";
import { incrustarTrazos } from "../pdf/guardar";
import { abrirPdf, DocumentoPdf } from "../pdf/pdfjs";
import { BarraHerramientas } from "./barra";
import { CambiosSinGuardarModal } from "./modales";
import { GestorPaginas, limitar, Pagina, SEPARACION_PAGINAS } from "./paginas";

export const VISTA_EDITOR_PDF = "mi-plugin-editor-pdf";

/** Radio del borrador en píxeles de pantalla. */
const RADIO_BORRADOR_PX = 10;
/** Distancia mínima entre puntos de un trazo, en puntos PDF (evita inflar el archivo). */
const DISTANCIA_MIN_PUNTOS = 0.3;

/**
 * Editor de PDF con lápiz. Se abre en su propia pestaña de Obsidian y no
 * sustituye al visor de PDF de Obsidian.
 */
export class EditorPdfView extends FileView {
	allowNoFile = false;
	navigation = true;

	private bytes: ArrayBuffer | null = null;
	private doc: DocumentoPdf | null = null;
	private ajustarAlAncho = true;
	private paginaActual = 1;
	private guardando = false;

	private historial = new HistorialTrazos();
	private herramienta: Herramienta = "boligrafo";
	private colores: Record<HerramientaTinta, string>;
	private grosores: Record<HerramientaTinta, number>;
	/** Trazo que se está dibujando, o null si no hay ninguno o se está borrando. */
	private trazoActual: Trazo | null = null;
	private paginaTrazo: Pagina | null = null;
	/** Trazos tocados por el borrador en el gesto actual (se ocultan hasta soltar). */
	private aBorrar = new Map<number, Trazo>();

	private barra!: BarraHerramientas;
	private contenedor!: HTMLElement;
	private paginas!: GestorPaginas;

	constructor(leaf: WorkspaceLeaf, private plugin: MiPlugin) {
		super(leaf);
		const s = plugin.settings;
		this.colores = { boligrafo: s.coloresBoligrafo[0], resaltador: s.coloresResaltador[0] };
		this.grosores = { boligrafo: s.grosorBoligrafo, resaltador: s.grosorResaltador };

		this.scope = new Scope(this.app.scope);
		const atajo = (mods: ("Mod" | "Shift")[], tecla: string, accion: () => void) =>
			this.scope?.register(mods, tecla, () => {
				accion();
				return false;
			});
		atajo(["Mod"], "z", () => this.deshacer());
		atajo(["Mod", "Shift"], "z", () => this.rehacer());
		atajo(["Mod"], "y", () => this.rehacer());
		atajo(["Mod"], "s", () => void this.guardar());
		atajo([], "PageDown", () => this.irAPagina(this.paginaActual + 1));
		atajo([], "PageUp", () => this.irAPagina(this.paginaActual - 1));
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
			elegirGrosor: (g) => this.elegirGrosor(g),
			deshacer: () => this.deshacer(),
			rehacer: () => this.rehacer(),
			guardar: () => void this.guardar(),
			zoom: (f) => this.cambiarEscala(this.paginas.escala * f),
			ajustarAncho: () => {
				this.ajustarAlAncho = true;
				this.cambiarEscala(this.paginas.escalaAjustada());
			},
			irAPagina: (n) => this.irAPagina(n),
			alternarTema: () => void this.plugin.cambiarTema(this.plugin.temaOscuro() ? "claro" : "oscuro"),
		});

		this.contenedor = this.contentEl.createDiv({ cls: "mp-contenedor" });
		const lienzo = this.contenedor.createDiv({ cls: "mp-lienzo" });
		this.paginas = new GestorPaginas(this.contenedor, lienzo, (p) => this.dibujarTinta(p));

		const s = this.plugin.settings;
		new EnrutadorEntrada(
			this.contenedor,
			{
				retrasoPalma: () => s.retrasoPalma,
				tamanoPalma: () => s.tamanoPalma,
				dibujarConDedo: () => s.dibujarConDedo,
			},
			{
				inicioTrazo: (e, borrar) => this.inicioTrazo(e, borrar),
				movimientoTrazo: (eventos) => this.movimientoTrazo(eventos),
				finTrazo: (cancelado) => this.finTrazo(cancelado),
				desplazar: (dx, dy) => {
					this.contenedor.scrollLeft -= dx;
					this.contenedor.scrollTop -= dy;
				},
				pellizcar: (factor, cx, cy) => this.cambiarEscala(this.paginas.escala * factor, cx, cy, 250),
				finPellizco: () => this.paginas.programarRender(),
			},
			this
		);

		this.registerDomEvent(this.contenedor, "scroll", () => this.detectarPaginaActual());
		// En modo automático, seguir los cambios de tema de Obsidian.
		this.registerEvent(this.app.workspace.on("css-change", () => this.aplicarTema()));
		this.aplicarTema();
	}

	async onClose() {
		if (this.file) await this.confirmarCambios(this.file);
		await this.cerrarDocumento();
		this.contentEl.empty();
		await super.onClose();
	}

	onResize() {
		if (this.ajustarAlAncho && this.paginas.paginas.length > 0) this.cambiarEscala(this.paginas.escalaAjustada());
	}

	async onLoadFile(file: TFile) {
		this.contenedor.querySelector(".mp-error")?.remove();
		try {
			await this.cargarBytes(await this.app.vault.readBinary(file), false);
		} catch (err) {
			console.error(err);
			this.contenedor.createDiv({ cls: "mp-error", text: `No se pudo abrir el PDF: ${mensaje(err)}` });
		}
	}

	async onUnloadFile(file: TFile) {
		await this.confirmarCambios(file);
		await this.cerrarDocumento();
	}

	// ── Tema ──────────────────────────────────────────────────────────────────

	/** Aplica el tema claro u oscuro a la barra, el fondo y las páginas. */
	aplicarTema() {
		const oscuro = this.plugin.temaOscuro();
		this.contentEl.toggleClass("mp-oscuro", oscuro);
		this.contentEl.toggleClass("mp-claro", !oscuro);
		this.actualizarBarra();
	}

	// ── Documento ─────────────────────────────────────────────────────────────

	private async cargarBytes(bytes: ArrayBuffer, conservarPosicion: boolean) {
		const { scrollLeft, scrollTop } = this.contenedor;
		await this.cerrarDocumento();
		this.bytes = bytes;
		this.doc = await abrirPdf(bytes);
		await this.paginas.cargar(this.doc);

		if (conservarPosicion) {
			this.contenedor.scrollLeft = scrollLeft;
			this.contenedor.scrollTop = scrollTop;
		} else {
			if (this.ajustarAlAncho) this.paginas.fijarEscala(this.paginas.escalaAjustada());
			this.contenedor.scrollTop = 0;
		}
		this.detectarPaginaActual();
		this.actualizarBarra();
	}

	private async cerrarDocumento() {
		this.paginas?.vaciar();
		this.trazoActual = null;
		this.aBorrar.clear();
		this.historial.limpiar();
		const doc = this.doc;
		this.doc = null;
		this.bytes = null;
		await doc?.destroy();
	}

	/** Si hay trazos sin guardar, pregunta si se guardan antes de cerrar. */
	private async confirmarCambios(file: TFile) {
		if (!this.historial.hayCambios) return;
		const respuesta = await new CambiosSinGuardarModal(this.app, file.name).preguntar();
		if (respuesta === "guardar") await this.guardar(false, file);
		else this.historial.limpiar();
	}

	/** Dibuja los trazos dentro del PDF y lo sobrescribe. Devuelve true si se guardó. */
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

	// ── Zoom ──────────────────────────────────────────────────────────────────

	/**
	 * Cambia el zoom manteniendo fijo el punto (cx, cy) de la pantalla (por
	 * defecto, el centro). Las páginas se repintan tras `retrasoRender` ms.
	 */
	private cambiarEscala(nueva: number, cx?: number, cy?: number, retrasoRender = 0) {
		const anterior = this.paginas.escala;
		this.paginas.fijarEscala(nueva);
		const ratio = this.paginas.escala / anterior;
		if (ratio === 1) return;

		const rect = this.contenedor.getBoundingClientRect();
		const ox = (cx ?? rect.left + rect.width / 2) - rect.left;
		const oy = (cy ?? rect.top + rect.height / 2) - rect.top;
		this.contenedor.scrollLeft = (this.contenedor.scrollLeft + ox) * ratio - ox;
		this.contenedor.scrollTop = (this.contenedor.scrollTop + oy) * ratio - oy;

		// Cualquier zoom distinto de "ajustar al ancho" desactiva el ajuste automático.
		this.ajustarAlAncho = Math.abs(this.paginas.escala - this.paginas.escalaAjustada()) < 1e-3;
		for (const p of this.paginas.paginas) this.dibujarTinta(p);
		this.paginas.programarRender(retrasoRender);
		this.actualizarBarra();
	}

	// ── Trazos ────────────────────────────────────────────────────────────────

	/** Repinta la capa de tinta de una página. */
	private dibujarTinta(p: Pagina) {
		if (!p.visible) return;
		const ctx = this.paginas.contextoTinta(p, true);
		if (!ctx) return;
		const proy = this.paginas.proyeccion(p);
		for (const t of this.historial.dePagina(p.indice)) {
			if (!this.aBorrar.has(t.id)) dibujarTrazo(ctx, t, proy);
		}
		if (this.trazoActual?.pagina === p.indice) dibujarTrazo(ctx, this.trazoActual, proy);
	}

	private punto(p: Pagina, e: PointerEvent): PuntoTrazo {
		const [x, y] = this.paginas.aPdf(p, e.clientX, e.clientY);
		// El ratón no informa presión real; algunos lápices informan 0 en el primer punto.
		const presion = e.pointerType === "pen" ? e.pressure || 0.5 : 0.5;
		return { x, y, p: limitar(presion, 0.05, 1) };
	}

	private inicioTrazo(e: PointerEvent, borrar: boolean): boolean {
		if (this.guardando) return false;
		const p = this.paginas.paginaDe(e.target);
		if (!p) return false;
		this.paginaTrazo = p;

		if (borrar || this.herramienta === "borrador") {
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
			puntos: [this.punto(p, e)],
		};
		this.dibujarTinta(p);
		return true;
	}

	private movimientoTrazo(eventos: PointerEvent[]) {
		const p = this.paginaTrazo;
		if (!p) return;
		const t = this.trazoActual;
		if (!t) {
			for (const e of eventos) this.borrarEn(p, e);
			return;
		}

		// El bolígrafo pinta solo el tramo nuevo; el resaltador se repinta entero
		// para que su transparencia no se acumule.
		const ctx = t.herramienta === "boligrafo" ? this.paginas.contextoTinta(p, false) : null;
		const proy = this.paginas.proyeccion(p);
		for (const e of eventos) {
			const nuevo = this.punto(p, e);
			const previo = t.puntos[t.puntos.length - 1];
			if (Math.hypot(nuevo.x - previo.x, nuevo.y - previo.y) < DISTANCIA_MIN_PUNTOS) continue;
			t.puntos.push(nuevo);
			if (ctx) dibujarSegmento(ctx, t, previo, nuevo, proy);
		}
		if (!ctx) this.dibujarTinta(p);
	}

	private finTrazo(cancelado: boolean) {
		const p = this.paginaTrazo;
		this.paginaTrazo = null;
		const t = this.trazoActual;
		this.trazoActual = null;

		if (t && (!cancelado || t.puntos.length > 1)) this.historial.agregar(t);
		if (this.aBorrar.size > 0) {
			this.historial.borrar([...this.aBorrar.values()]);
			this.aBorrar.clear();
		}
		if (p) this.dibujarTinta(p);
		this.actualizarBarra();
	}

	private borrarEn(p: Pagina, e: PointerEvent) {
		const { x, y } = this.punto(p, e);
		const candidatos = this.historial.dePagina(p.indice).filter((t) => !this.aBorrar.has(t.id));
		const tocados = trazosTocados(candidatos, x, y, RADIO_BORRADOR_PX / this.paginas.escala);
		if (tocados.length === 0) return;
		for (const t of tocados) this.aBorrar.set(t.id, t);
		this.dibujarTinta(p);
	}

	/** Cambia el grosor de la herramienta actual y lo recuerda como valor inicial. */
	private elegirGrosor(valor: number) {
		if (this.herramienta === "borrador") return;
		this.grosores[this.herramienta] = valor;
		const clave = this.herramienta === "boligrafo" ? "grosorBoligrafo" : "grosorResaltador";
		this.plugin.settings[clave] = valor;
		this.plugin.guardarAjustesPronto();
		this.actualizarBarra();
	}

	deshacer() {
		this.repintarPaginas(this.historial.deshacer());
	}

	rehacer() {
		this.repintarPaginas(this.historial.rehacer());
	}

	private repintarPaginas(indices: number[]) {
		for (const i of indices) {
			const p = this.paginas.paginas[i];
			if (p) this.dibujarTinta(p);
		}
		this.actualizarBarra();
	}

	// ── Navegación ────────────────────────────────────────────────────────────

	irAPagina(numero: number) {
		const total = this.paginas.paginas.length;
		if (total === 0 || Number.isNaN(numero)) return;
		const n = limitar(Math.round(numero), 1, total);
		this.contenedor.scrollTop = this.paginas.paginas[n - 1].el.offsetTop - SEPARACION_PAGINAS;
		this.paginaActual = n;
		this.actualizarBarra();
	}

	private detectarPaginaActual() {
		const referencia = this.contenedor.scrollTop + this.contenedor.clientHeight / 3;
		let actual = 1;
		for (const p of this.paginas.paginas) {
			if (p.el.offsetTop > referencia) break;
			actual = p.indice + 1;
		}
		if (actual !== this.paginaActual) {
			this.paginaActual = actual;
			this.actualizarBarra();
		}
	}

	private actualizarBarra() {
		if (!this.barra) return;
		const h = this.herramienta;
		const tinta: HerramientaTinta = h === "borrador" ? "boligrafo" : h;
		const s = this.plugin.settings;
		this.barra.actualizar({
			herramienta: h,
			colores: tinta === "resaltador" ? s.coloresResaltador : s.coloresBoligrafo,
			color: this.colores[tinta],
			tamano:
				h === "borrador"
					? null
					: { ...LIMITES_GROSOR[h], valor: this.grosores[h], unidad: "pt", color: this.colores[h] },
			puedeDeshacer: this.historial.puedeDeshacer,
			puedeRehacer: this.historial.puedeRehacer,
			hayCambios: this.historial.hayCambios,
			zoom: this.paginas?.escala ?? 1,
			pagina: this.paginaActual,
			totalPaginas: this.paginas?.paginas.length ?? 0,
			temaOscuro: this.plugin.temaOscuro(),
		});
	}
}

function mensaje(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}
