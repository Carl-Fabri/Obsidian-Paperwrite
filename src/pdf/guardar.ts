import { LineCapStyle, PDFDocument, rgb, RGB } from "pdf-lib";
import { grosorConPresion, OPACIDAD_RESALTADOR, Trazo } from "../ink/tipos";
import { Tramo, tramosSuaves } from "../ink/tramos";

/**
 * Dibuja los trazos dentro de las páginas del PDF como gráficos vectoriales y
 * devuelve el PDF nuevo. El resultado se ve igual en cualquier lector de PDF.
 */
export async function incrustarTrazos(original: ArrayBuffer, trazos: readonly Trazo[]): Promise<Uint8Array> {
	const doc = await PDFDocument.load(original, { ignoreEncryption: true, updateMetadata: false });
	const paginas = doc.getPages();

	for (const trazo of trazos) {
		const pagina = paginas[trazo.pagina];
		const pts = trazo.puntos;
		if (!pagina || pts.length === 0) continue;
		const color = hexARgb(trazo.color);
		const opacidad = trazo.herramienta === "resaltador" ? OPACIDAD_RESALTADOR : 1;

		if (pts.length === 1) {
			pagina.drawCircle({
				x: pts[0].x,
				y: pts[0].y,
				size: grosorConPresion(trazo, pts[0].p) / 2,
				color,
				opacity: opacidad,
			});
			continue;
		}

		// Las mismas curvas que se ven en pantalla (ver ink/tramos.ts).
		const tramos = tramosSuaves(pts);
		const comun = { x: 0, y: 0, borderColor: color, borderLineCap: LineCapStyle.Round };
		if (trazo.herramienta === "resaltador") {
			// Un solo camino para que la transparencia no se acumule.
			const d = `M${coord(tramos[0].desde)} ` + tramos.map(curva).join(" ");
			pagina.drawSvgPath(d, { ...comun, borderWidth: trazo.grosor, borderOpacity: opacidad });
		} else {
			// Un tramo por camino, porque cada uno tiene su grosor según la presión.
			for (const tramo of tramos) {
				pagina.drawSvgPath(`M${coord(tramo.desde)} ${curva(tramo)}`, {
					...comun,
					borderWidth: grosorConPresion(trazo, tramo.p),
				});
			}
		}
	}

	return doc.save();
}

/** Coordenadas para drawSvgPath, que invierte el eje Y como SVG (por eso se niega y). */
function coord([x, y]: [number, number]): string {
	return `${x.toFixed(2)} ${(-y).toFixed(2)}`;
}

function curva(t: Tramo): string {
	return `Q${coord(t.control)} ${coord(t.hasta)}`;
}

function hexARgb(hex: string): RGB {
	const limpio = hex.replace("#", "");
	const completo = limpio.length === 3 ? limpio.split("").map((c) => c + c).join("") : limpio;
	const n = parseInt(completo, 16);
	if (Number.isNaN(n)) return rgb(0, 0, 0);
	return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

