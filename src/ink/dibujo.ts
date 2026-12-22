import { grosorConPresion, OPACIDAD_RESALTADOR, PuntoTrazo, Trazo } from "./tipos";

/** Convierte coordenadas PDF en píxeles CSS de la página en pantalla. */
export interface Proyeccion {
	aPantalla(x: number, y: number): [number, number];
	/** Píxeles CSS por punto PDF. */
	escala: number;
}

/** Dibuja un trazo completo en el canvas de tinta de su página. */
export function dibujarTrazo(ctx: CanvasRenderingContext2D, trazo: Trazo, proy: Proyeccion) {
	const pts = trazo.puntos;
	if (pts.length === 0) return;
	ctx.save();
	ctx.strokeStyle = trazo.color;
	ctx.fillStyle = trazo.color;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";

	if (pts.length === 1) {
		const [x, y] = proy.aPantalla(pts[0].x, pts[0].y);
		ctx.globalAlpha = trazo.herramienta === "resaltador" ? OPACIDAD_RESALTADOR : 1;
		ctx.beginPath();
		ctx.arc(x, y, (grosorConPresion(trazo, pts[0].p) * proy.escala) / 2, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
		return;
	}

	if (trazo.herramienta === "resaltador") {
		// Un solo camino para que la transparencia no se acumule en las uniones.
		ctx.globalAlpha = OPACIDAD_RESALTADOR;
		ctx.lineWidth = trazo.grosor * proy.escala;
		ctx.beginPath();
		pts.forEach((pt, i) => {
			const [x, y] = proy.aPantalla(pt.x, pt.y);
			if (i === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		});
		ctx.stroke();
	} else {
		for (let i = 1; i < pts.length; i++) dibujarSegmento(ctx, trazo, pts[i - 1], pts[i], proy);
	}
	ctx.restore();
}

/** Dibuja solo el último tramo del bolígrafo, para seguir al lápiz sin redibujar todo. */
export function dibujarSegmento(
	ctx: CanvasRenderingContext2D,
	trazo: Trazo,
	a: PuntoTrazo,
	b: PuntoTrazo,
	proy: Proyeccion
) {
	const [x1, y1] = proy.aPantalla(a.x, a.y);
	const [x2, y2] = proy.aPantalla(b.x, b.y);
	ctx.save();
	ctx.strokeStyle = trazo.color;
	ctx.lineCap = "round";
	ctx.lineWidth = grosorConPresion(trazo, (a.p + b.p) / 2) * proy.escala;
	ctx.beginPath();
	ctx.moveTo(x1, y1);
	ctx.lineTo(x2, y2);
	ctx.stroke();
	ctx.restore();
}

/** Trazos de la lista que pasan a menos de `radio` (puntos PDF) del punto dado. */
export function trazosTocados(trazos: Trazo[], x: number, y: number, radio: number): Trazo[] {
	return trazos.filter((t) => {
		const margen = radio + t.grosor / 2;
		const pts = t.puntos;
		if (pts.length === 1) return Math.hypot(pts[0].x - x, pts[0].y - y) <= margen;
		for (let i = 1; i < pts.length; i++) {
			if (distanciaASegmento(x, y, pts[i - 1], pts[i]) <= margen) return true;
		}
		return false;
	});
}

function distanciaASegmento(px: number, py: number, a: PuntoTrazo, b: PuntoTrazo): number {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const largo2 = dx * dx + dy * dy;
	let t = largo2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / largo2;
	t = Math.max(0, Math.min(1, t));
	return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}
