import { rgb, RGB } from "pdf-lib";

/** Color hexadecimal ("#rgb" o "#rrggbb") para pdf-lib. Si no es válido, negro. */
export function hexARgb(hex: string): RGB {
	const [r, g, b] = componentes(hex);
	return rgb(r, g, b);
}

/** true si el color es claro (el texto encima debe ser oscuro). */
export function esClaro(hex: string): boolean {
	const [r, g, b] = componentes(hex);
	return 0.299 * r + 0.587 * g + 0.114 * b > 0.62;
}

/** Componentes rojo, verde y azul, de 0 a 1. */
function componentes(hex: string): [number, number, number] {
	const limpio = hex.replace("#", "");
	const completo = limpio.length === 3 ? limpio.split("").map((c) => c + c).join("") : limpio;
	const n = parseInt(completo, 16) || 0;
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
