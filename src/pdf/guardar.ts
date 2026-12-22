import { LineCapStyle, PDFDocument, rgb, RGB } from "pdf-lib";
import { grosorConPresion, OPACIDAD_RESALTADOR, Trazo } from "../ink/tipos";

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

		if (trazo.herramienta === "resaltador") {
			// drawSvgPath invierte el eje Y (como SVG), por eso se niega y.
			const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)} ${(-p.y).toFixed(2)}`).join(" ");
			pagina.drawSvgPath(d, {
				x: 0,
				y: 0,
				borderColor: color,
				borderWidth: trazo.grosor,
				borderOpacity: opacidad,
				borderLineCap: LineCapStyle.Round,
			});
			continue;
		}

		for (let i = 1; i < pts.length; i++) {
			pagina.drawLine({
				start: { x: pts[i - 1].x, y: pts[i - 1].y },
				end: { x: pts[i].x, y: pts[i].y },
				thickness: grosorConPresion(trazo, (pts[i - 1].p + pts[i].p) / 2),
				color,
				lineCap: LineCapStyle.Round,
			});
		}
	}

	return doc.save();
}

function hexARgb(hex: string): RGB {
	const limpio = hex.replace("#", "");
	const completo = limpio.length === 3 ? limpio.split("").map((c) => c + c).join("") : limpio;
	const n = parseInt(completo, 16);
	if (Number.isNaN(n)) return rgb(0, 0, 0);
	return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

