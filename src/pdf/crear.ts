import { PDFDocument, PDFFont, PDFPage, rgb, RGB, StandardFonts } from "pdf-lib";
import { aArrayBuffer, anadirPagina, FondoPagina, MM, TAMANOS_PAGINA, TamanoPagina } from "./fondos";

/** Estilos de portada. */
export type EstiloPortada = "solida" | "franja" | "minimal";

export const NOMBRES_ESTILO_PORTADA: Record<EstiloPortada, string> = {
	solida: "Color completo",
	franja: "Franja",
	minimal: "Minimalista",
};

export interface OpcionesPortada {
	titulo: string;
	subtitulo: string;
	/** Texto de la fecha, o null para no mostrarla. */
	fecha: string | null;
	/** Color principal en hexadecimal. */
	color: string;
	estilo: EstiloPortada;
}

export interface OpcionesNuevoPdf {
	tamano: TamanoPagina;
	horizontal: boolean;
	fondo: FondoPagina;
	/** Páginas de escritura (sin contar la portada). */
	paginas: number;
	portada: OpcionesPortada | null;
}

/** Crea un PDF nuevo con portada opcional y páginas con fondo. */
export async function crearPdf(o: OpcionesNuevoPdf): Promise<ArrayBuffer> {
	const doc = await PDFDocument.create();
	const t = TAMANOS_PAGINA[o.tamano];
	const [ancho, alto] = o.horizontal ? [t.alto, t.ancho] : [t.ancho, t.alto];

	if (o.portada) {
		doc.setTitle(o.portada.titulo);
		await dibujarPortada(doc, doc.addPage([ancho, alto]), o.portada);
	}
	for (let i = 0; i < Math.max(1, o.paginas); i++) anadirPagina(doc, ancho, alto, o.fondo);
	doc.setCreator("Mi Plugin para Obsidian");
	return aArrayBuffer(await doc.save());
}

async function dibujarPortada(doc: PDFDocument, pagina: PDFPage, p: OpcionesPortada) {
	const negrita = await doc.embedFont(StandardFonts.HelveticaBold);
	const normal = await doc.embedFont(StandardFonts.Helvetica);
	const { width: ancho, height: alto } = pagina.getSize();
	const color = hexARgb(p.color);
	const oscuro = rgb(0.13, 0.13, 0.15);
	const gris = rgb(0.42, 0.42, 0.46);
	const sobreColor = esClaro(p.color) ? oscuro : rgb(1, 1, 1);
	const titulo = textoSeguro(negrita, p.titulo.trim() || "Sin título");
	const subtitulo = textoSeguro(normal, p.subtitulo.trim());
	const fecha = p.fecha ? textoSeguro(normal, p.fecha) : "";
	const margen = 22 * MM;
	const anchoTexto = ancho - 2 * margen;

	switch (p.estilo) {
		case "solida": {
			pagina.drawRectangle({ x: 0, y: 0, width: ancho, height: alto, color });
			let y = alto * 0.58;
			y = textoCentrado(pagina, negrita, titulo, 40, anchoTexto, ancho, y, sobreColor);
			if (subtitulo) textoCentrado(pagina, normal, subtitulo, 16, anchoTexto, ancho, y - 14, sobreColor, 0.85);
			if (fecha) textoCentrado(pagina, normal, fecha, 12, anchoTexto, ancho, margen, sobreColor, 0.8);
			break;
		}
		case "franja": {
			const altoFranja = alto * 0.38;
			pagina.drawRectangle({ x: 0, y: alto - altoFranja, width: ancho, height: altoFranja, color });
			let y = alto - altoFranja / 2 + 14;
			y = textoIzquierda(pagina, negrita, titulo, 36, anchoTexto, margen, y, sobreColor);
			if (subtitulo) textoIzquierda(pagina, normal, subtitulo, 15, anchoTexto, margen, alto - altoFranja - 32, oscuro);
			if (fecha) textoIzquierda(pagina, normal, fecha, 12, anchoTexto, margen, margen, gris);
			break;
		}
		case "minimal": {
			let y = alto * 0.56;
			y = textoCentrado(pagina, negrita, titulo, 34, anchoTexto, ancho, y, oscuro);
			const largoLinea = Math.min(ancho * 0.3, 140);
			pagina.drawRectangle({ x: (ancho - largoLinea) / 2, y: y - 4, width: largoLinea, height: 3, color });
			if (subtitulo) textoCentrado(pagina, normal, subtitulo, 14, anchoTexto, ancho, y - 30, gris);
			if (fecha) textoCentrado(pagina, normal, fecha, 11, anchoTexto, ancho, margen, gris);
			break;
		}
	}
}

/**
 * Parte el texto en líneas que caben en `anchoMax`, reduciendo la letra si
 * hace falta (como mucho 3 líneas). Devuelve las líneas y el tamaño usado.
 */
function ajustarTexto(fuente: PDFFont, texto: string, tamano: number, anchoMax: number): { lineas: string[]; tamano: number } {
	for (let t = tamano; t >= 12; t -= 2) {
		const lineas = partirEnLineas(fuente, texto, t, anchoMax);
		if (lineas.length <= 3) return { lineas, tamano: t };
	}
	return { lineas: partirEnLineas(fuente, texto, 12, anchoMax).slice(0, 3), tamano: 12 };
}

function partirEnLineas(fuente: PDFFont, texto: string, tamano: number, anchoMax: number): string[] {
	const lineas: string[] = [];
	let actual = "";
	for (const palabra of texto.split(/\s+/)) {
		const prueba = actual ? `${actual} ${palabra}` : palabra;
		if (fuente.widthOfTextAtSize(prueba, tamano) <= anchoMax || !actual) actual = prueba;
		else {
			lineas.push(actual);
			actual = palabra;
		}
	}
	if (actual) lineas.push(actual);
	return lineas;
}

/** Escribe texto centrado desde la línea base `y` hacia abajo y devuelve la `y` final. */
function textoCentrado(
	pagina: PDFPage,
	fuente: PDFFont,
	texto: string,
	tamano: number,
	anchoMax: number,
	anchoPagina: number,
	y: number,
	color: RGB,
	opacidad = 1
): number {
	const ajuste = ajustarTexto(fuente, texto, tamano, anchoMax);
	for (const linea of ajuste.lineas) {
		const w = fuente.widthOfTextAtSize(linea, ajuste.tamano);
		pagina.drawText(linea, { x: (anchoPagina - w) / 2, y, size: ajuste.tamano, font: fuente, color, opacity: opacidad });
		y -= ajuste.tamano * 1.2;
	}
	return y;
}

function textoIzquierda(
	pagina: PDFPage,
	fuente: PDFFont,
	texto: string,
	tamano: number,
	anchoMax: number,
	x: number,
	y: number,
	color: RGB
): number {
	const ajuste = ajustarTexto(fuente, texto, tamano, anchoMax);
	for (const linea of ajuste.lineas) {
		pagina.drawText(linea, { x, y, size: ajuste.tamano, font: fuente, color });
		y -= ajuste.tamano * 1.2;
	}
	return y;
}

/** Las fuentes estándar del PDF no tienen todos los caracteres: se cambian los que faltan por "?". */
function textoSeguro(fuente: PDFFont, texto: string): string {
	return [...texto]
		.map((c) => {
			try {
				fuente.encodeText(c);
				return c;
			} catch {
				return "?";
			}
		})
		.join("");
}

function hexARgb(hex: string): RGB {
	const [r, g, b] = componentes(hex);
	return rgb(r, g, b);
}

function componentes(hex: string): [number, number, number] {
	const limpio = hex.replace("#", "");
	const completo = limpio.length === 3 ? limpio.split("").map((c) => c + c).join("") : limpio;
	const n = parseInt(completo, 16) || 0;
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** true si el color es claro (el texto encima debe ser oscuro). */
export function esClaro(hex: string): boolean {
	const [r, g, b] = componentes(hex);
	return 0.299 * r + 0.587 * g + 0.114 * b > 0.62;
}
