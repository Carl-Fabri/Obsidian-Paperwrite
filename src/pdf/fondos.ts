import { PDFDocument, PDFName, PDFPage, rgb } from "pdf-lib";

/** Fondos de página disponibles. */
export type FondoPagina = "blanco" | "rayado" | "puntos" | "cuadricula";

export const NOMBRES_FONDO: Record<FondoPagina, string> = {
	blanco: "En blanco",
	rayado: "Rayado",
	puntos: "Puntos",
	cuadricula: "Cuadrícula",
};

/**
 * Clave propia que se guarda en cada página con su tipo de hoja, para que al
 * insertar páginas se use el mismo fondo. Los lectores de PDF la ignoran.
 */
const CLAVE_FONDO = PDFName.of("PaperwriteFondo");
/** Clave de los PDF creados cuando el plugin se llamaba "Mi Plugin". */
const CLAVE_FONDO_ANTIGUA = PDFName.of("MiPluginFondo");

/** Un milímetro en puntos PDF. */
export const MM = 72 / 25.4;

/** Tamaños de página en puntos PDF (vertical). */
export const TAMANOS_PAGINA = {
	a4: { nombre: "A4", ancho: 595.28, alto: 841.89 },
	a5: { nombre: "A5", ancho: 419.53, alto: 595.28 },
	carta: { nombre: "Carta", ancho: 612, alto: 792 },
} as const;
export type TamanoPagina = keyof typeof TAMANOS_PAGINA;

const GRIS_LINEA = rgb(0.78, 0.82, 0.87);
const GRIS_PUNTO = rgb(0.6, 0.62, 0.66);
const ROJO_MARGEN = rgb(0.93, 0.6, 0.6);

/** Separaciones de cada fondo. */
const INTERLINEADO = 8 * MM;
const PASO_PUNTOS = 5 * MM;
const PASO_CUADRICULA = 5 * MM;
const MARGEN_SUPERIOR = 25 * MM;
const MARGEN_IZQUIERDO = 25 * MM;

/**
 * Abre un PDF para modificarlo. Los PDF protegidos se rechazan: pdf-lib no los
 * descifra y al guardarlos el contenido quedaría ilegible.
 */
export async function cargarEditable(bytes: ArrayBuffer): Promise<PDFDocument> {
	const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
	if (doc.isEncrypted) throw new Error("el PDF está protegido y no se puede modificar. Quítale la protección y vuelve a intentarlo.");
	return doc;
}

/** Añade una página con el fondo indicado en la posición dada (al final si se omite). */
export function anadirPagina(doc: PDFDocument, ancho: number, alto: number, fondo: FondoPagina, indice?: number): PDFPage {
	const pagina = indice === undefined ? doc.addPage([ancho, alto]) : doc.insertPage(indice, [ancho, alto]);
	dibujarFondo(pagina, fondo);
	pagina.node.set(CLAVE_FONDO, PDFName.of(fondo));
	return pagina;
}

/** Tipo de hoja guardado en la página, o null si no tiene (portada o PDF de otro programa). */
function fondoDe(pagina: PDFPage): FondoPagina | null {
	const valor = pagina.node.get(CLAVE_FONDO) ?? pagina.node.get(CLAVE_FONDO_ANTIGUA);
	if (!(valor instanceof PDFName)) return null;
	const nombre = valor.decodeText();
	return nombre in NOMBRES_FONDO ? (nombre as FondoPagina) : null;
}

/**
 * Tipo de hoja para una página nueva junto a `indice`: el de esa página, si no
 * el de la página más cercana que lo tenga, y si ninguna lo tiene, en blanco.
 */
function fondoCercano(doc: PDFDocument, indice: number): FondoPagina {
	const paginas = doc.getPages();
	for (let d = 0; d < paginas.length; d++) {
		for (const i of [indice + d, indice - d]) {
			const fondo = i >= 0 && i < paginas.length ? fondoDe(paginas[i]) : null;
			if (fondo) return fondo;
		}
	}
	return "blanco";
}

/** Dibuja el fondo como gráficos vectoriales, para que se vea en cualquier lector. */
function dibujarFondo(pagina: PDFPage, fondo: FondoPagina) {
	const { width: ancho, height: alto } = pagina.getSize();
	switch (fondo) {
		case "rayado": {
			for (let y = alto - MARGEN_SUPERIOR; y > INTERLINEADO; y -= INTERLINEADO) {
				pagina.drawLine({ start: { x: 0, y }, end: { x: ancho, y }, thickness: 0.5, color: GRIS_LINEA });
			}
			pagina.drawLine({
				start: { x: MARGEN_IZQUIERDO, y: 0 },
				end: { x: MARGEN_IZQUIERDO, y: alto },
				thickness: 0.6,
				color: ROJO_MARGEN,
			});
			break;
		}
		case "puntos": {
			const [x0, y0] = [margenCentrado(ancho, PASO_PUNTOS), margenCentrado(alto, PASO_PUNTOS)];
			for (let x = x0; x < ancho; x += PASO_PUNTOS) {
				for (let y = y0; y < alto; y += PASO_PUNTOS) pagina.drawCircle({ x, y, size: 0.7, color: GRIS_PUNTO });
			}
			break;
		}
		case "cuadricula": {
			const [x0, y0] = [margenCentrado(ancho, PASO_CUADRICULA), margenCentrado(alto, PASO_CUADRICULA)];
			for (let x = x0; x < ancho; x += PASO_CUADRICULA) {
				pagina.drawLine({ start: { x, y: 0 }, end: { x, y: alto }, thickness: 0.35, color: GRIS_LINEA });
			}
			for (let y = y0; y < alto; y += PASO_CUADRICULA) {
				pagina.drawLine({ start: { x: 0, y }, end: { x: ancho, y }, thickness: 0.35, color: GRIS_LINEA });
			}
			break;
		}
		case "blanco":
			break;
	}
}

/** Margen para que la rejilla quede centrada en la página. */
function margenCentrado(largo: number, paso: number): number {
	const resto = largo % paso;
	return resto / 2 || paso;
}

/**
 * Inserta una página en la posición `indice` (desde 0), junto a la página
 * `referencia`, con su mismo tamaño y tipo de hoja. Devuelve el PDF nuevo.
 */
export async function insertarPagina(bytes: ArrayBuffer, referencia: number, indice: number): Promise<ArrayBuffer> {
	const doc = await cargarEditable(bytes);
	const ref = Math.min(Math.max(referencia, 0), doc.getPageCount() - 1);
	const { width, height } = doc.getPage(ref).getSize();
	anadirPagina(doc, width, height, fondoCercano(doc, ref), indice);
	return aArrayBuffer(await doc.save());
}

/** Elimina una página (índice desde 0) y devuelve el PDF nuevo. */
export async function eliminarPagina(bytes: ArrayBuffer, indice: number): Promise<ArrayBuffer> {
	const doc = await cargarEditable(bytes);
	doc.removePage(indice);
	return aArrayBuffer(await doc.save());
}

export function aArrayBuffer(datos: Uint8Array): ArrayBuffer {
	return datos.buffer.slice(datos.byteOffset, datos.byteOffset + datos.byteLength) as ArrayBuffer;
}
