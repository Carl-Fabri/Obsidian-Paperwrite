import { loadPdfJs } from "obsidian";

/*
 * Tipos mínimos de pdf.js. Obsidian incluye pdf.js y lo expone con loadPdfJs(),
 * así el plugin no tiene que empaquetarlo.
 */

export interface VistaPdf {
	width: number;
	height: number;
	convertToViewportPoint(x: number, y: number): number[];
	convertToPdfPoint(x: number, y: number): number[];
}

export interface TareaRender {
	promise: Promise<void>;
	cancel(): void;
}

export interface PaginaPdf {
	getViewport(opciones: { scale: number }): VistaPdf;
	render(parametros: {
		canvasContext: CanvasRenderingContext2D;
		viewport: VistaPdf;
		transform?: number[];
	}): TareaRender;
	cleanup(): void;
}

export interface DocumentoPdf {
	numPages: number;
	getPage(numero: number): Promise<PaginaPdf>;
	destroy(): Promise<void>;
}

/** Parte de pdf.js que usa el plugin (loadPdfJs() no declara tipos). */
interface PdfJs {
	getDocument(opciones: { data: Uint8Array }): { promise: Promise<DocumentoPdf> };
}

/** Abre un PDF a partir de sus bytes. Copia el buffer porque pdf.js lo transfiere al worker. */
export async function abrirPdf(bytes: ArrayBuffer): Promise<DocumentoPdf> {
	const pdfjs = (await loadPdfJs()) as PdfJs;
	return pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) }).promise;
}
