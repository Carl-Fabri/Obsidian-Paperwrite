import { FileView, Menu, Notice, Scope, TFile, WorkspaceLeaf } from "obsidian";
import type MiPlugin from "../main";
import { borrarDeTrazo, dibujarTrazo, dibujarUltimoTramo } from "../ink/dibujo";
import { EnrutadorEntrada } from "../ink/entrada";
import { HistorialTrazos } from "../ink/historial";
import { SuavizadorTrazo } from "../ink/suavizado";
import { Herramienta, HerramientaTinta, LIMITES_BORRADOR, LIMITES_GROSOR, PuntoTrazo, Trazo } from "../ink/tipos";
import { aArrayBuffer, eliminarPagina, insertarPagina } from "../pdf/fondos";
import { incrustarTrazos } from "../pdf/guardar";
import { abrirPdf, DocumentoPdf } from "../pdf/pdfjs";
import { BarraHerramientas } from "./barra";
import { OpcionRueda, RuedaHerramientas } from "./rueda";
import { CambiosSinGuardarModal, ConfirmarModal } from "./modales";
import { GestorPaginas, limitar, Pagina, SEPARACION_PAGINAS } from "./paginas";

export const VISTA_EDITOR_PDF = "mi-plugin-editor-pdf";

/** Distancia mínima entre puntos de un trazo, en píxeles de pantalla (evita inflar el archivo). */
const DISTANCIA_MIN_PX = 0.5;

/**
 * Editor de PDF con lápiz, en su propia pestaña de Obsidian. Por defecto
 * abre todos los PDF (ver `abrirPdfEnEditor` en los ajustes).
 */
export class EditorPdfView extends FileView {
	allowNoFile = false;
	navigation = true;

	/** PDF actual en memoria (con las páginas insertadas o eliminadas, sin los trazos). */
	private bytes: ArrayBuffer | null = null;
	/** PDF tal como está en el disco, para la copia de seguridad. */
	private bytesArchivo: ArrayBuffer | null = null;
	/** Se insertaron o eliminaron páginas desde el último guardado. */
	private paginasModificadas = false;
	private doc: DocumentoPdf | null = null;
	/** Ajusta el zoom al ancho de la pestaña. Por defecto se abre al 100 %. */
	private ajustarAlAncho = false;
	private paginaActual = 1;
	private guardando = false;

	private historial = new HistorialTrazos();
	private herramienta: Herramienta = "boligrafo";
	/** Herramienta a la que vuelve la pulsación corta del botón del lápiz. */
	private herramientaAnterior: HerramientaTinta = "boligrafo";
	private rueda!: RuedaHerramientas;
	private colores: Record<HerramientaTinta, string>;
	private grosores: Record<HerramientaTinta, number>;
	/** Trazo que se está dibujando, o null si no hay ninguno o se está borrando. */
	private trazoActual: Trazo | null = null;
	private paginaTrazo: Pagina | null = null;
	private suavizador: SuavizadorTrazo | null = null;
	/** Trazos tocados por el borrador en el gesto actual (se ocultan hasta soltar). */
	/**
	 * Mientras se borra: trazos originales afectados (ocultos hasta soltar) y
	 * los trozos que quedan de ellos. Al soltar se guarda como un solo cambio.
	 */
	private quitadosGesto = new Map<number, Trazo>();
	private trozosGesto: Trazo[] = [];
	private cursorBorrador!: HTMLElement;

	private barra!: BarraHerramientas;
	private contenedor!: HTMLElement;
	private paginas!: GestorPaginas;

	constructor(leaf: WorkspaceLeaf, private plugin: MiPlugin) {
		super(leaf);
		const s = plugin.settings;
		this.colores = { boligrafo: s.colorBoligrafo, resaltador: s.colorResaltador };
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
			elegirHerramienta: (h) => this.elegirHerramienta(h),
			elegirColor: (c) => this.elegirColor(c),
			agregarColor: (c) => {
				if (this.herramienta === "borrador") return;
				this.colores[this.herramienta] = c.toLowerCase();
				void this.plugin.agregarColorPersonalizado(this.herramienta, c).then(() => this.actualizarBarra());
			},
			quitarColor: (c) => {
				if (this.herramienta === "borrador") return;
				const tinta = this.herramienta;
				void this.plugin.quitarColorPersonalizado(tinta, c).then(() => {
					new Notice(`Color ${c} quitado de la paleta.`);
					if (this.colores[tinta].toLowerCase() === c.toLowerCase()) this.elegirColor(this.plugin.coloresDe(tinta).predeterminados[0]);
					this.actualizarBarra();
				});
			},
			elegirTamano: (v) => this.elegirTamano(v),
			elegirModoBorrador: (m) => {
				this.plugin.settings.modoBorrador = m;
				this.plugin.guardarAjustesPronto();
				this.actualizarBarra();
			},
			deshacer: () => this.deshacer(),
			rehacer: () => this.rehacer(),
			guardar: () => void this.guardar(),
			zoom: (f) => this.cambiarEscala(this.paginas.escala * f),
			ajustarAncho: () => {
				this.ajustarAlAncho = true;
				this.cambiarEscala(this.paginas.escalaAjustada());
			},
			irAPagina: (n) => this.irAPagina(n),
			menuPaginas: (e) => this.menuPaginas(e),
			alternarTema: () => void this.plugin.cambiarTema(this.plugin.temaOscuro() ? "claro" : "oscuro"),
		});

		this.contenedor = this.contentEl.createDiv({ cls: "mp-contenedor" });
		const lienzo = this.contenedor.createDiv({ cls: "mp-lienzo" });
		this.cursorBorrador = this.contenedor.createDiv({ cls: "mp-cursor-borrador mp-oculto" });
		this.rueda = new RuedaHerramientas(this.contentEl);
		this.paginas = new GestorPaginas(this.contenedor, lienzo, (p) => this.dibujarTinta(p));

		const s = this.plugin.settings;
		new EnrutadorEntrada(
			this.contenedor,
			{
				accionBoton: () => s.accionBotonLapiz,
				pulsacionLarga: () => s.pulsacionLargaMs,
				retrasoPalma: () => s.retrasoPalma,
				tamanoPalma: () => s.tamanoPalma,
				dibujarConDedo: () => s.dibujarConDedo,
			},
			{
				inicioTrazo: (e, borrar) => this.inicioTrazo(e, borrar),
				movimientoTrazo: (eventos) => this.movimientoTrazo(eventos),
				finTrazo: (e, cancelado) => this.finTrazo(e, cancelado),
				desplazar: (dx, dy) => {
					this.contenedor.scrollLeft -= dx;
					this.contenedor.scrollTop -= dy;
				},
				pellizcar: (factor, cx, cy) => this.cambiarEscala(this.paginas.escala * factor, cx, cy, 250),
				finPellizco: () => this.paginas.programarRender(),
				botonCorto: () => this.alternarBorrador(),
				botonLargo: (x, y) => this.abrirRueda(x, y),
				botonMovido: (x, y) => this.rueda.resaltarEn(x, y),
				// Si se suelta sin apuntar a ninguna opción, la rueda queda abierta para tocarla.
				botonSoltado: () => void this.rueda.confirmar(),
			},
			this
		);

		this.registerDomEvent(this.contenedor, "scroll", () => this.detectarPaginaActual());
		// Ctrl + rueda (o pellizco en el touchpad): hacia arriba acerca, hacia abajo aleja.
		this.registerDomEvent(this.contenedor, "wheel", (e) => this.zoomConRueda(e), { passive: false });
		this.registerDomEvent(this.contenedor, "pointermove", (e) => this.moverCursorBorrador(e));
		this.registerDomEvent(this.contenedor, "pointerleave", () => this.ocultarCursorBorrador());
		// En modo automático, seguir los cambios de tema de Obsidian.
		this.registerEvent(this.app.workspace.on("css-change", () => this.aplicarTema()));
		this.aplicarTema();
	}

	async onClose() {
		this.rueda?.cerrar();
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
			const bytes = await this.app.vault.readBinary(file);
			await this.cargarBytes(bytes, false);
			this.bytesArchivo = bytes;
			this.paginasModificadas = false;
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

	private get hayCambiosSinGuardar(): boolean {
		return this.historial.hayCambios || this.paginasModificadas;
	}

	/** Abre el PDF en el editor. Con `mantenerTrazos`, conserva los trazos sin guardar. */
	private async cargarBytes(bytes: ArrayBuffer, conservarPosicion: boolean, mantenerTrazos = false) {
		const { scrollLeft, scrollTop } = this.contenedor;
		await this.cerrarDocumento(mantenerTrazos);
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

	private async cerrarDocumento(mantenerTrazos = false) {
		this.paginas?.vaciar();
		this.trazoActual = null;
		this.quitadosGesto.clear();
		this.trozosGesto = [];
		if (!mantenerTrazos) this.historial.limpiar();
		const doc = this.doc;
		this.doc = null;
		this.bytes = null;
		await doc?.destroy();
	}

	/** Si hay cambios sin guardar, pregunta si se guardan antes de cerrar. */
	private async confirmarCambios(file: TFile) {
		if (!this.hayCambiosSinGuardar) return;
		const respuesta = await new CambiosSinGuardarModal(this.app, file.name).preguntar();
		if (respuesta === "guardar") {
			await this.guardar(false, file);
		} else {
			this.historial.limpiar();
			this.paginasModificadas = false;
		}
	}

	/** Dibuja los trazos dentro del PDF y lo sobrescribe. Devuelve true si se guardó. */
	async guardar(recargar = true, archivo: TFile | null = this.file): Promise<boolean> {
		if (!archivo || !this.bytes || this.guardando) return false;
		if (!this.hayCambiosSinGuardar) {
			if (recargar) new Notice("No hay cambios que guardar.");
			return false;
		}
		this.guardando = true;
		try {
			if (this.plugin.settings.copiaSeguridad) {
				await this.plugin.guardarCopiaSeguridad(archivo, this.bytesArchivo ?? this.bytes);
			}
			const buffer = aArrayBuffer(await incrustarTrazos(this.bytes, this.historial.todos()));
			await this.app.vault.modifyBinary(archivo, buffer);
			this.historial.limpiar();
			this.bytesArchivo = buffer;
			this.paginasModificadas = false;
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

	private zoomConRueda(e: WheelEvent) {
		if (!e.ctrlKey && !e.metaKey) return;
		e.preventDefault();
		// deltaY < 0 al girar hacia arriba. Se usa una exponencial para que el
		// paso sea parecido con ratón (saltos grandes) y con touchpad (pequeños).
		const pixeles = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 16 : e.deltaY;
		const factor = Math.exp(-limitar(pixeles, -100, 100) * 0.002);
		this.cambiarEscala(this.paginas.escala * factor, e.clientX, e.clientY, 150);
	}

	// ── Trazos ────────────────────────────────────────────────────────────────

	/** Repinta la capa de tinta de una página. */
	private dibujarTinta(p: Pagina) {
		if (!p.visible) return;
		const ctx = this.paginas.contextoTinta(p, true);
		if (!ctx) return;
		const proy = this.paginas.proyeccion(p);
		for (const t of this.historial.dePagina(p.indice)) {
			if (!this.quitadosGesto.has(t.id)) dibujarTrazo(ctx, t, proy);
		}
		for (const t of this.trozosGesto) if (t.pagina === p.indice) dibujarTrazo(ctx, t, proy);
		if (this.trazoActual?.pagina === p.indice) dibujarTrazo(ctx, this.trazoActual, proy);
	}

	/** Punto del trazo en coordenadas PDF. Con `suavizar`, pasa antes por el suavizador. */
	private punto(p: Pagina, e: PointerEvent, suavizar = false): PuntoTrazo {
		// El ratón no informa presión real; algunos lápices informan 0 en el primer punto.
		let presion = e.pointerType === "pen" ? e.pressure || 0.5 : 0.5;
		let { clientX, clientY } = e;
		if (suavizar && this.suavizador) {
			const f = this.suavizador.filtrar(clientX, clientY, presion, e.timeStamp);
			clientX = f.x;
			clientY = f.y;
			presion = f.p;
		}
		const [x, y] = this.paginas.aPdf(p, clientX, clientY);
		return { x, y, p: limitar(presion, 0.05, 1) };
	}

	/** Añade un punto al trazo actual si se alejó lo suficiente del anterior. */
	private anadirPunto(t: Trazo, punto: PuntoTrazo): boolean {
		const previo = t.puntos[t.puntos.length - 1];
		if (Math.hypot(punto.x - previo.x, punto.y - previo.y) < DISTANCIA_MIN_PX / this.paginas.escala) return false;
		t.puntos.push(punto);
		return true;
	}

	private inicioTrazo(e: PointerEvent, borrar: boolean): boolean {
		if (this.guardando) return false;
		// Tocar la página con la rueda abierta solo la cierra.
		if (this.rueda.abierta) {
			this.rueda.cerrar();
			return false;
		}
		const p = this.paginas.paginaDe(e.target);
		if (!p) return false;
		this.paginaTrazo = p;

		if (borrar || this.herramienta === "borrador") {
			this.borrarEn(p, e);
			return true;
		}

		const herramienta = this.herramienta;
		this.suavizador = new SuavizadorTrazo(this.plugin.settings.suavizadoTrazo / 100);
		this.trazoActual = {
			id: this.historial.nuevoId(),
			pagina: p.indice,
			herramienta,
			color: this.colores[herramienta],
			grosor: this.grosores[herramienta],
			puntos: [this.punto(p, e, true)],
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
			if (this.anadirPunto(t, this.punto(p, e, true)) && ctx) dibujarUltimoTramo(ctx, t, proy);
		}
		if (!ctx) this.dibujarTinta(p);
	}

	private finTrazo(e: PointerEvent, cancelado: boolean) {
		const p = this.paginaTrazo;
		this.paginaTrazo = null;
		const t = this.trazoActual;
		this.trazoActual = null;
		this.suavizador = null;
		// El suavizado va un poco por detrás del lápiz: el trazo termina donde se levantó.
		if (t && p && !cancelado) this.anadirPunto(t, this.punto(p, e));

		if (t && (!cancelado || t.puntos.length > 1)) this.historial.agregar(t);
		if (this.quitadosGesto.size > 0) {
			this.historial.reemplazar([...this.quitadosGesto.values()], this.trozosGesto);
			this.quitadosGesto.clear();
			this.trozosGesto = [];
		}
		if (p) this.dibujarTinta(p);
		this.actualizarBarra();
	}

	private borrarEn(p: Pagina, e: PointerEvent) {
		const { x, y } = this.punto(p, e);
		const { radioBorrador, modoBorrador } = this.plugin.settings;
		const radio = radioBorrador / this.paginas.escala;
		const nuevoId = () => this.historial.nuevoId();
		let cambio = false;

		// Trazos guardados en el historial que este gesto aún no ha tocado.
		for (const t of this.historial.dePagina(p.indice)) {
			if (this.quitadosGesto.has(t.id)) continue;
			const resto = borrarDeTrazo(t, x, y, radio, modoBorrador, nuevoId);
			if (!resto) continue;
			this.quitadosGesto.set(t.id, t);
			this.trozosGesto.push(...resto);
			cambio = true;
		}

		// Trozos que quedaron de pasadas anteriores del mismo gesto.
		const trozos: Trazo[] = [];
		for (const t of this.trozosGesto) {
			const resto = t.pagina === p.indice ? borrarDeTrazo(t, x, y, radio, modoBorrador, nuevoId) : null;
			if (resto) cambio = true;
			trozos.push(...(resto ?? [t]));
		}
		this.trozosGesto = trozos;

		if (cambio) this.dibujarTinta(p);
	}

	// ── Círculo guía del borrador ─────────────────────────────────────────────

	/** Muestra un círculo del tamaño del borrador bajo el lápiz o el ratón. */
	private moverCursorBorrador(e: PointerEvent) {
		const borrando =
			this.herramienta === "borrador" || (e.pointerType === "pen" && (e.buttons & (2 | 32)) !== 0);
		if (!borrando || e.pointerType === "touch") {
			this.ocultarCursorBorrador();
			return;
		}
		const r = this.plugin.settings.radioBorrador;
		const rect = this.contenedor.getBoundingClientRect();
		const c = this.cursorBorrador;
		c.style.width = c.style.height = `${r * 2}px`;
		c.style.left = `${e.clientX - rect.left + this.contenedor.scrollLeft - r}px`;
		c.style.top = `${e.clientY - rect.top + this.contenedor.scrollTop - r}px`;
		c.removeClass("mp-oculto");
	}

	private ocultarCursorBorrador() {
		this.cursorBorrador?.addClass("mp-oculto");
	}

	elegirHerramienta(h: Herramienta) {
		if (h !== "borrador") this.herramientaAnterior = h;
		this.herramienta = h;
		if (h !== "borrador") this.ocultarCursorBorrador();
		this.actualizarBarra();
	}

	/** Pulsación corta del botón del lápiz: pasa al borrador o vuelve a la herramienta anterior. */
	private alternarBorrador() {
		this.elegirHerramienta(this.herramienta === "borrador" ? this.herramientaAnterior : "borrador");
	}

	/** Abre la rueda de herramientas en (x, y) de pantalla; sin coordenadas, en el centro. */
	abrirRueda(x?: number, y?: number) {
		const rect = this.contenedor.getBoundingClientRect();
		const tinta: HerramientaTinta = this.herramienta === "borrador" ? this.herramientaAnterior : this.herramienta;
		const h = this.herramienta;
		const acciones: OpcionRueda[] = [
			{ nombre: "Bolígrafo", icono: "pen", activa: h === "boligrafo", accion: () => this.elegirHerramienta("boligrafo") },
			{ nombre: "Resaltador", icono: "highlighter", activa: h === "resaltador", accion: () => this.elegirHerramienta("resaltador") },
			{ nombre: "Borrador", icono: "eraser", activa: h === "borrador", accion: () => this.elegirHerramienta("borrador") },
			{ nombre: "Deshacer", icono: "undo-2", accion: () => this.deshacer() },
			{ nombre: "Rehacer", icono: "redo-2", accion: () => this.rehacer() },
			{ nombre: "Guardar", icono: "save", accion: () => void this.guardar() },
		];
		const colores: OpcionRueda[] = this.plugin.coloresDe(tinta).predeterminados.map((color) => ({
			nombre: color,
			icono: null,
			color,
			activa: color.toLowerCase() === this.colores[tinta].toLowerCase(),
			accion: () => {
				// Elegir un color desde el borrador vuelve a la herramienta de tinta.
				if (this.herramienta === "borrador") this.elegirHerramienta(tinta);
				this.elegirColor(color);
			},
		}));
		this.ocultarCursorBorrador();
		this.rueda.abrir(x ?? rect.left + rect.width / 2, y ?? rect.top + rect.height / 2, acciones, colores);
	}

	/** Cambia el color de la herramienta actual y lo recuerda para la próxima vez. */
	private elegirColor(color: string) {
		if (this.herramienta === "borrador") return;
		this.colores[this.herramienta] = color;
		this.plugin.settings[this.herramienta === "boligrafo" ? "colorBoligrafo" : "colorResaltador"] = color;
		this.plugin.guardarAjustesPronto();
		this.actualizarBarra();
	}

	/**
	 * Cambia el grosor de la herramienta actual (o el tamaño del borrador) y lo
	 * recuerda como valor inicial para la próxima vez.
	 */
	private elegirTamano(valor: number) {
		const s = this.plugin.settings;
		if (this.herramienta === "borrador") {
			s.radioBorrador = valor;
		} else {
			this.grosores[this.herramienta] = valor;
			if (this.herramienta === "boligrafo") s.grosorBoligrafo = valor;
			else s.grosorResaltador = valor;
		}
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

	// ── Páginas ───────────────────────────────────────────────────────────────

	private menuPaginas(e: MouseEvent) {
		const n = this.paginaActual;
		const menu = new Menu();
		menu.addItem((i) =>
			i
				.setTitle(`Insertar página antes de la ${n}`)
				.setIcon("arrow-up-to-line")
				.onClick(() => void this.insertarPagina("antes"))
		);
		menu.addItem((i) =>
			i
				.setTitle(`Insertar página después de la ${n}`)
				.setIcon("arrow-down-to-line")
				.onClick(() => void this.insertarPagina("despues"))
		);
		menu.addSeparator();
		menu.addItem((i) =>
			i
				.setTitle(`Eliminar la página ${n}`)
				.setIcon("trash-2")
				.setWarning(true)
				.onClick(() => void this.eliminarPaginaActual())
		);
		menu.showAtMouseEvent(e);
	}

	/**
	 * Inserta una página antes o después de la actual, con el mismo tipo de hoja
	 * que eligió al crear el PDF. Se escribe en el archivo al guardar.
	 */
	async insertarPagina(donde: "antes" | "despues") {
		if (!this.bytes || this.guardando) return;
		try {
			const actual = this.paginaActual - 1;
			const indice = donde === "antes" ? actual : actual + 1;
			const nuevos = await insertarPagina(this.bytes, actual, indice);
			this.historial.desplazarPaginas(indice, 1);
			this.paginasModificadas = true;
			await this.cargarBytes(nuevos, true, true);
			this.irAPagina(indice + 1);
		} catch (err) {
			console.error(err);
			new Notice(`No se pudo insertar la página: ${mensaje(err)}`);
		}
	}

	private async eliminarPaginaActual() {
		if (!this.bytes || this.guardando) return;
		const total = this.paginas.paginas.length;
		if (total <= 1) {
			new Notice("El PDF tiene una sola página: no se puede eliminar.");
			return;
		}
		const indice = this.paginaActual - 1;
		const confirmado = await new ConfirmarModal(
			this.app,
			"Eliminar página",
			`Se eliminará la página ${indice + 1} con lo que tenga escrito. El archivo no cambia hasta que guardes. No se puede deshacer con Deshacer.`,
			"Eliminar"
		).preguntar();
		if (!confirmado || !this.bytes) return;
		try {
			const nuevos = await eliminarPagina(this.bytes, indice);
			this.historial.eliminarPagina(indice);
			this.paginasModificadas = true;
			await this.cargarBytes(nuevos, true, true);
			this.irAPagina(Math.min(indice + 1, total - 1));
		} catch (err) {
			console.error(err);
			new Notice(`No se pudo eliminar la página: ${mensaje(err)}`);
		}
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
			colores: this.plugin.coloresDe(tinta).predeterminados,
			personalizados: this.plugin.coloresDe(tinta).personalizados,
			color: this.colores[tinta],
			tamano:
				h === "borrador"
					? { ...LIMITES_BORRADOR, valor: s.radioBorrador, unidad: "px", color: null }
					: { ...LIMITES_GROSOR[h], valor: this.grosores[h], unidad: "pt", color: this.colores[h] },
			modoBorrador: s.modoBorrador,
			puedeDeshacer: this.historial.puedeDeshacer,
			puedeRehacer: this.historial.puedeRehacer,
			hayCambios: this.hayCambiosSinGuardar,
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
