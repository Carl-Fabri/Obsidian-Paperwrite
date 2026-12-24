import type { Proyeccion } from "../ink/dibujo";
import type { DocumentoPdf, PaginaPdf, TareaRender, VistaPdf } from "../pdf/pdfjs";

export const ESCALA_MIN = 0.25;
export const ESCALA_MAX = 5;
/** Máximo de píxeles por canvas, para no agotar la memoria de la tablet. */
const MAX_PIXELES_CANVAS = 4096 * 4096;
/** Separación entre páginas y con el borde, en px (debe coincidir con styles.css). */
export const SEPARACION_PAGINAS = 16;

export interface Pagina {
	indice: number;
	pdf: PaginaPdf;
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
	/** Píxeles reales por px CSS en los canvas de esta página. */
	densidad: number;
}

/**
 * Crea los elementos de cada página, aplica el zoom y pinta con pdf.js solo
 * las páginas cercanas a la pantalla (las demás liberan su memoria).
 */
export class GestorPaginas {
	paginas: Pagina[] = [];
	escala = 1;
	private observador: IntersectionObserver | null = null;
	private temporizador: number | null = null;

	constructor(
		private contenedor: HTMLElement,
		private lienzo: HTMLElement,
		/** Se llama cuando una página necesita repintar su capa de tinta. */
		private repintarTinta: (p: Pagina) => void
	) {}

	async cargar(doc: DocumentoPdf) {
		this.vaciar();
		for (let i = 0; i < doc.numPages; i++) {
			const pdf = await doc.getPage(i + 1);
			const { width, height } = pdf.getViewport({ scale: 1 });
			const el = this.lienzo.createDiv({ cls: "mp-pagina", attr: { "data-pagina": String(i) } });
			this.paginas.push({
				indice: i,
				pdf,
				anchoBase: width,
				altoBase: height,
				el,
				canvasPdf: el.createEl("canvas", { cls: "mp-canvas-pdf" }),
				canvasTinta: el.createEl("canvas", { cls: "mp-canvas-tinta" }),
				visible: false,
				escalaPintada: 0,
				tarea: null,
				densidad: 1,
			});
		}
		this.aplicarTamanos();

		this.observador = new IntersectionObserver((entradas) => this.alCambiarVisibilidad(entradas), {
			root: this.contenedor,
			rootMargin: "100% 0px",
		});
		for (const p of this.paginas) this.observador.observe(p.el);
	}

	vaciar() {
		this.observador?.disconnect();
		this.observador = null;
		if (this.temporizador !== null) window.clearTimeout(this.temporizador);
		this.temporizador = null;
		for (const p of this.paginas) {
			p.tarea?.cancel();
			p.pdf.cleanup();
		}
		this.paginas = [];
		this.lienzo.empty();
	}

	/** Escala que hace que la página más ancha ocupe el ancho disponible. */
	escalaAjustada(): number {
		const disponible = this.contenedor.clientWidth - 2 * SEPARACION_PAGINAS;
		if (disponible <= 0 || this.paginas.length === 0) return 1;
		const anchoMax = Math.max(...this.paginas.map((p) => p.anchoBase));
		return limitar(disponible / anchoMax, ESCALA_MIN, ESCALA_MAX);
	}

	/** Cambia el tamaño de las páginas. Los canvas se estiran hasta que se repintan. */
	fijarEscala(escala: number) {
		this.escala = limitar(escala, ESCALA_MIN, ESCALA_MAX);
		this.aplicarTamanos();
	}

	/** Repinta las páginas visibles tras `retraso` ms (para agrupar gestos de zoom). */
	programarRender(retraso = 0) {
		if (this.temporizador !== null) window.clearTimeout(this.temporizador);
		this.temporizador = window.setTimeout(() => {
			this.temporizador = null;
			for (const p of this.paginas) if (p.visible) void this.pintar(p);
		}, retraso);
	}

	/** Página que contiene el elemento (por ejemplo, el destino de un evento). */
	paginaDe(objetivo: EventTarget | null): Pagina | null {
		const el = (objetivo as HTMLElement | null)?.closest<HTMLElement>(".mp-pagina");
		return el ? this.paginas[Number(el.dataset.pagina)] ?? null : null;
	}

	/** Convierte una posición de pantalla en coordenadas PDF de la página. */
	aPdf(p: Pagina, clientX: number, clientY: number): [number, number] {
		const rect = p.el.getBoundingClientRect();
		const [x, y] = this.vista(p).convertToPdfPoint(clientX - rect.left, clientY - rect.top);
		return [x, y];
	}

	proyeccion(p: Pagina): Proyeccion {
		const vp = this.vista(p);
		return {
			escala: this.escala,
			aPantalla: (x, y) => {
				const [px, py] = vp.convertToViewportPoint(x, y);
				return [px, py];
			},
		};
	}

	/** Contexto del canvas de tinta con el tamaño y la densidad correctos. */
	contextoTinta(p: Pagina, limpiar: boolean): CanvasRenderingContext2D | null {
		const c = p.canvasTinta;
		const ancho = Math.floor(p.anchoBase * this.escala * p.densidad);
		const alto = Math.floor(p.altoBase * this.escala * p.densidad);
		if (c.width !== ancho || c.height !== alto) {
			c.width = ancho;
			c.height = alto;
			limpiar = false; // Cambiar el tamaño ya deja el canvas vacío.
		}
		// "desynchronized" pide al navegador un canvas de baja latencia, pensado para tinta.
		const ctx = c.getContext("2d", { desynchronized: true });
		if (!ctx) return null;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		if (limpiar) ctx.clearRect(0, 0, c.width, c.height);
		ctx.setTransform(p.densidad, 0, 0, p.densidad, 0, 0);
		return ctx;
	}

	private vista(p: Pagina): VistaPdf {
		return p.pdf.getViewport({ scale: this.escala });
	}

	private aplicarTamanos() {
		for (const p of this.paginas) {
			p.el.style.width = `${p.anchoBase * this.escala}px`;
			p.el.style.height = `${p.altoBase * this.escala}px`;
		}
	}

	private alCambiarVisibilidad(entradas: IntersectionObserverEntry[]) {
		for (const entrada of entradas) {
			const p = this.paginaDe(entrada.target);
			if (!p) continue;
			p.visible = entrada.isIntersecting;
			if (p.visible) void this.pintar(p);
			else this.liberar(p);
		}
	}

	private async pintar(p: Pagina) {
		if (p.escalaPintada === this.escala && p.tarea === null) return;
		p.tarea?.cancel();

		const escala = this.escala;
		const vp = this.vista(p);
		const densidad = Math.min(
			window.devicePixelRatio || 1,
			Math.sqrt(MAX_PIXELES_CANVAS / Math.max(1, vp.width * vp.height))
		);

		// Se pinta en un canvas aparte y se copia al terminar, para evitar parpadeos.
		const temporal = document.createElement("canvas");
		temporal.width = Math.floor(vp.width * densidad);
		temporal.height = Math.floor(vp.height * densidad);
		const ctx = temporal.getContext("2d");
		if (!ctx) return;
		ctx.fillStyle = "#ffffff";
		ctx.fillRect(0, 0, temporal.width, temporal.height);

		const tarea = p.pdf.render({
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
		if (!p.visible || escala !== this.escala) return;

		p.canvasPdf.width = temporal.width;
		p.canvasPdf.height = temporal.height;
		p.canvasPdf.getContext("2d")?.drawImage(temporal, 0, 0);
		p.escalaPintada = escala;
		p.densidad = densidad;
		this.repintarTinta(p);
	}

	private liberar(p: Pagina) {
		p.tarea?.cancel();
		p.tarea = null;
		p.escalaPintada = 0;
		for (const c of [p.canvasPdf, p.canvasTinta]) {
			c.width = 0;
			c.height = 0;
		}
	}
}

export function limitar(valor: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, valor));
}
