import { MarkdownPostProcessorContext, MarkdownRenderChild, Menu, setIcon, TAbstractFile, TFile, TFolder } from "obsidian";
import { esPdf, unirRuta } from "../archivos";
import type PaperwritePlugin from "../main";
import { abrirPdf } from "../pdf/pdfjs";

/** Lenguaje del bloque de código que muestra la galería. */
export const BLOQUE_GALERIA = "galeria-pdf";

/** Bloque que inserta el comando "Insertar galería de PDF". */
export const PLANTILLA_GALERIA = `\`\`\`${BLOQUE_GALERIA}
\`\`\`
`;

/** Ancho de las miniaturas en px CSS. */
const ANCHO_MINIATURA = 180;
const MAX_MINIATURAS_EN_CACHE = 200;

interface OpcionesGaleria {
	/** null = automático: los PDF junto a la nota y los de su subcarpeta de recursos. */
	carpeta: string | null;
	/** Toda la bóveda. */
	todo: boolean;
	subcarpetas: boolean;
	orden: "modificado" | "nombre";
	crear: boolean;
	miniaturas: boolean;
}

/**
 * Lee las opciones del bloque, una por línea con la forma "clave: valor":
 *
 *     carpeta: resources   (relativa a la nota; "/" al inicio = desde la raíz;
 *                           "." = la carpeta de la nota; "*" = toda la bóveda)
 *     subcarpetas: sí
 *     orden: nombre        (por defecto, los modificados hace menos primero)
 *     crear: no            (oculta el botón "Nuevo PDF")
 *     miniaturas: no
 */
function leerOpciones(texto: string, carpetaNota: string): OpcionesGaleria {
	const o: OpcionesGaleria = { carpeta: null, todo: false, subcarpetas: false, orden: "modificado", crear: true, miniaturas: true };
	for (const linea of texto.split("\n")) {
		const m = /^\s*([a-záéíóúñ]+)\s*:\s*(.*?)\s*$/i.exec(linea);
		if (!m) continue;
		const clave = m[1].toLowerCase();
		const valor = m[2];
		const si = !/^(no|false|0)$/i.test(valor);
		switch (clave) {
			case "carpeta":
				if (valor === "*") o.todo = true;
				else if (valor.startsWith("/")) o.carpeta = unirRuta("", valor.replace(/^\/+/, ""));
				else if (valor === "." || valor === "") o.carpeta = carpetaNota;
				else o.carpeta = unirRuta(carpetaNota, valor);
				break;
			case "subcarpetas":
				o.subcarpetas = si;
				break;
			case "orden":
				o.orden = /^nombre/i.test(valor) ? "nombre" : "modificado";
				break;
			case "crear":
				o.crear = si;
				break;
			case "miniaturas":
				o.miniaturas = si;
				break;
		}
	}
	if (o.carpeta === "/") o.carpeta = "";
	return o;
}

/** Procesador del bloque `galeria-pdf`. */
export function procesarGaleria(plugin: PaperwritePlugin, fuente: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
	ctx.addChild(new GaleriaPdf(plugin, el, fuente, ctx.sourcePath));
}

/**
 * Galería incrustada en una nota con los PDF de una carpeta: miniatura de la
 * primera página, nombre y fecha. Se actualiza sola cuando cambian los PDF.
 */
class GaleriaPdf extends MarkdownRenderChild {
	private opciones: OpcionesGaleria;
	private carpetaNota: string;
	private observador: IntersectionObserver | null = null;
	private temporizador: number | null = null;

	constructor(private plugin: PaperwritePlugin, el: HTMLElement, fuente: string, rutaNota: string) {
		super(el);
		const nota = plugin.app.vault.getAbstractFileByPath(rutaNota);
		this.carpetaNota = nota?.parent?.path ?? "";
		if (this.carpetaNota === "/") this.carpetaNota = "";
		this.opciones = leerOpciones(fuente, this.carpetaNota);
	}

	onload() {
		this.pintar();
		const alCambiar = (archivo: TAbstractFile, rutaAnterior?: string) => {
			if (esPdf(archivo) || archivo instanceof TFolder || rutaAnterior?.toLowerCase().endsWith(".pdf")) this.pintarPronto();
		};
		const vault = this.plugin.app.vault;
		this.registerEvent(vault.on("create", alCambiar));
		this.registerEvent(vault.on("delete", alCambiar));
		this.registerEvent(vault.on("rename", alCambiar));
		this.registerEvent(vault.on("modify", (f) => esPdf(f) && this.pintarPronto()));
	}

	onunload() {
		this.observador?.disconnect();
		if (this.temporizador !== null) window.clearTimeout(this.temporizador);
	}

	private pintarPronto() {
		if (this.temporizador !== null) window.clearTimeout(this.temporizador);
		this.temporizador = window.setTimeout(() => {
			this.temporizador = null;
			this.pintar();
		}, 300);
	}

	/** Carpeta de recursos de la nota ("<carpeta de la nota>/resources"). */
	private get carpetaRecursos(): string {
		return unirRuta(this.carpetaNota, this.plugin.settings.carpetaRecursos || "resources");
	}

	private buscarPdf(): TFile[] {
		const o = this.opciones;
		const enCarpeta = (f: TFile, carpeta: string, recursivo: boolean) => {
			const padre = f.parent?.path === "/" ? "" : f.parent?.path ?? "";
			if (padre === carpeta) return true;
			return recursivo && (carpeta === "" || padre.startsWith(`${carpeta}/`));
		};
		const pdf = this.plugin.app.vault.getFiles().filter((f) => {
			if (!esPdf(f)) return false;
			if (o.todo) return true;
			if (o.carpeta !== null) return enCarpeta(f, o.carpeta, o.subcarpetas);
			// Automático: sueltos junto a la nota y los de su carpeta de recursos.
			return enCarpeta(f, this.carpetaNota, false) || enCarpeta(f, this.carpetaRecursos, true);
		});
		return pdf.sort((a, b) =>
			o.orden === "nombre" ? a.basename.localeCompare(b.basename, "es", { numeric: true }) : b.stat.mtime - a.stat.mtime
		);
	}

	private pintar() {
		this.observador?.disconnect();
		const el = this.containerEl;
		el.empty();
		el.addClass("mp-galeria");
		const o = this.opciones;
		const pdf = this.buscarPdf();

		const cabecera = el.createDiv({ cls: "mp-galeria-cabecera" });
		const titulo = cabecera.createDiv({ cls: "mp-galeria-titulo" });
		setIcon(titulo.createSpan({ cls: "mp-galeria-icono" }), "files");
		titulo.createSpan({ text: `PDF (${pdf.length})` });
		cabecera.createSpan({ cls: "mp-galeria-carpeta", text: this.descripcionCarpeta() });
		if (o.crear && !o.todo) {
			const boton = cabecera.createEl("button", { cls: "mp-galeria-nuevo" });
			setIcon(boton.createSpan(), "plus");
			boton.createSpan({ text: "Nuevo PDF" });
			boton.addEventListener("click", () => {
				// Carpeta indicada: se crea ahí. Automática: junto a la nota, con la opción de recursos.
				if (o.carpeta !== null) this.plugin.nuevoPdf(o.carpeta, true);
				else this.plugin.nuevoPdf(this.carpetaNota);
			});
		}

		if (pdf.length === 0) {
			el.createDiv({ cls: "mp-galeria-vacia", text: "Todavía no hay PDF aquí." });
			return;
		}

		const rejilla = el.createDiv({ cls: "mp-galeria-rejilla" });
		if (o.miniaturas) {
			this.observador = new IntersectionObserver(
				(entradas) => {
					for (const e of entradas) {
						if (!e.isIntersecting) continue;
						this.observador?.unobserve(e.target);
						const ruta = (e.target as HTMLElement).dataset.ruta;
						const archivo = ruta ? this.plugin.app.vault.getAbstractFileByPath(ruta) : null;
						if (esPdf(archivo)) void this.ponerMiniatura(e.target as HTMLElement, archivo);
					}
				},
				{ rootMargin: "200px" }
			);
		}
		for (const archivo of pdf) this.tarjeta(rejilla, archivo);
	}

	private descripcionCarpeta(): string {
		const o = this.opciones;
		if (o.todo) return "Toda la bóveda";
		if (o.carpeta !== null) return o.carpeta || "/";
		const recursos = this.plugin.settings.carpetaRecursos || "resources";
		return `Junto a la nota y en «${recursos}»`;
	}

	private tarjeta(padre: HTMLElement, archivo: TFile) {
		const t = padre.createDiv({ cls: "mp-galeria-tarjeta", attr: { "aria-label": archivo.path, tabindex: "0" } });
		const miniatura = t.createDiv({ cls: "mp-galeria-miniatura", attr: { "data-ruta": archivo.path } });
		setIcon(miniatura, "file-text");
		const pie = t.createDiv({ cls: "mp-galeria-pie" });
		pie.createDiv({ cls: "mp-galeria-nombre", text: archivo.basename });
		const carpeta = archivo.parent?.path;
		const dentro = carpeta && carpeta !== "/" && carpeta !== this.carpetaNota ? ` · ${carpeta.split("/").pop()}` : "";
		pie.createDiv({ cls: "mp-galeria-fecha", text: `${fecha(archivo.stat.mtime)}${dentro}` });

		const abrir = () => void this.plugin.abrirEnEditor(archivo);
		t.addEventListener("click", abrir);
		t.addEventListener("keydown", (e) => {
			if (e.key === "Enter") abrir();
		});
		// Menú contextual de Obsidian para el archivo (renombrar, eliminar, visor…).
		t.addEventListener("contextmenu", (e) => {
			e.preventDefault();
			const menu = new Menu();
			this.plugin.app.workspace.trigger("file-menu", menu, archivo, "galeria-pdf");
			menu.showAtMouseEvent(e);
		});
		this.observador?.observe(miniatura);
	}

	private async ponerMiniatura(el: HTMLElement, archivo: TFile) {
		try {
			const url = await miniatura(this.plugin, archivo);
			if (!url) return;
			el.empty();
			el.createEl("img", { attr: { src: url, alt: archivo.basename, draggable: "false" } });
			el.addClass("con-imagen");
		} catch (err) {
			console.warn(`No se pudo crear la miniatura de ${archivo.path}`, err);
		}
	}
}

// ── Miniaturas ────────────────────────────────────────────────────────────────

const cacheMiniaturas = new Map<string, string>();
/** Las miniaturas se crean de una en una para no bloquear Obsidian con muchos PDF. */
let cola: Promise<unknown> = Promise.resolve();

/** Imagen (data URL) de la primera página. Se guarda en memoria por ruta y fecha. */
function miniatura(plugin: PaperwritePlugin, archivo: TFile): Promise<string | null> {
	const clave = `${archivo.path}|${archivo.stat.mtime}`;
	const guardada = cacheMiniaturas.get(clave);
	if (guardada) return Promise.resolve(guardada);
	const tarea = cola.then(async () => {
		const bytes = await plugin.app.vault.readBinary(archivo);
		const doc = await abrirPdf(bytes);
		try {
			const pagina = await doc.getPage(1);
			const base = pagina.getViewport({ scale: 1 });
			const escala = (ANCHO_MINIATURA * Math.min(window.devicePixelRatio || 1, 2)) / base.width;
			const vista = pagina.getViewport({ scale: escala });
			const canvas = createEl("canvas");
			canvas.width = Math.ceil(vista.width);
			canvas.height = Math.ceil(vista.height);
			const ctx = canvas.getContext("2d");
			if (!ctx) return null;
			ctx.fillStyle = "#ffffff";
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			await pagina.render({ canvasContext: ctx, viewport: vista }).promise;
			pagina.cleanup();
			const url = canvas.toDataURL("image/jpeg", 0.85);
			if (cacheMiniaturas.size >= MAX_MINIATURAS_EN_CACHE) {
				const [primera] = cacheMiniaturas.keys();
				if (primera !== undefined) cacheMiniaturas.delete(primera);
			}
			cacheMiniaturas.set(clave, url);
			return url;
		} finally {
			await doc.destroy();
		}
	});
	cola = tarea.catch(() => undefined);
	return tarea;
}

function fecha(ms: number): string {
	return new Date(ms).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
}
