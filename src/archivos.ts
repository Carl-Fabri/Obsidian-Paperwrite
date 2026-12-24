import { App, normalizePath, TFile, Vault } from "obsidian";

/** Tipo de vista del visor de PDF de Obsidian. */
export const VISOR_PDF = "pdf";

export function esExtensionPdf(extension: string): boolean {
	return extension.toLowerCase() === "pdf";
}

export function esPdf(archivo: unknown): archivo is TFile {
	return archivo instanceof TFile && esExtensionPdf(archivo.extension);
}

/** Une una carpeta de la bóveda ("" o "/" = raíz) con un nombre. */
export function unirRuta(carpeta: string, nombre: string): string {
	return normalizePath(carpeta && carpeta !== "/" ? `${carpeta}/${nombre}` : nombre);
}

/** Ruta "carpeta/nombre.pdf" que no exista todavía (añade " 1", " 2"… si hace falta). */
export function rutaLibre(vault: Vault, carpeta: string, nombre: string): string {
	let ruta = unirRuta(carpeta, `${nombre}.pdf`);
	for (let i = 1; vault.getAbstractFileByPath(ruta); i++) ruta = unirRuta(carpeta, `${nombre} ${i}.pdf`);
	return ruta;
}

/** Crea la carpeta (y las que falten por encima) si no existe. */
export async function asegurarCarpeta(vault: Vault, carpeta: string) {
	if (!carpeta || carpeta === "/" || vault.getAbstractFileByPath(carpeta)) return;
	await vault.createFolder(carpeta);
}

interface RegistroVistas {
	getTypeByExtension(extension: string): string | undefined;
	registerExtensions(extensiones: string[], tipo: string): void;
	unregisterExtensions(extensiones: string[]): void;
}

/**
 * Hace que los .pdf se abran con la vista `tipo`. Usa el registro de vistas de
 * Obsidian, que no es API pública: si cambia, no hace nada y los PDF siguen
 * abriéndose en el visor de Obsidian.
 */
export function asociarExtensionPdf(app: App, tipo: string) {
	const registro = (app as unknown as { viewRegistry?: RegistroVistas }).viewRegistry;
	if (!registro) return;
	try {
		const actual = registro.getTypeByExtension("pdf");
		if (actual === tipo) return;
		if (actual) registro.unregisterExtensions(["pdf"]);
		registro.registerExtensions(["pdf"], tipo);
	} catch (err) {
		console.error("No se pudo cambiar la vista de los PDF", err);
	}
}

export function mensajeError(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}
