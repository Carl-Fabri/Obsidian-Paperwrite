import { App, PluginSettingTab, Setting } from "obsidian";
import type { AccionBotonLapiz } from "./ink/entrada";
import { HerramientaTinta, LIMITES_BORRADOR, LIMITES_GROSOR, ModoBorrador } from "./ink/tipos";
import type PaperwritePlugin from "./main";
import type { PreferenciasNuevoPdf } from "./vistas/NuevoPdfModal";

/** "auto" sigue el tema de Obsidian. */
export type TemaEditor = "auto" | "claro" | "oscuro";

/** Ajustes que el plugin guarda en data.json. */
export interface PaperwriteSettings {
	/** Tema del editor de PDF. */
	temaEditor: TemaEditor;

	/** Colores predeterminados de la barra (hexadecimal). */
	coloresBoligrafo: string[];
	coloresResaltador: string[];
	/** Colores añadidos por el usuario, que aparecen después de los predeterminados. */
	personalizadosBoligrafo: string[];
	personalizadosResaltador: string[];
	/** Último color usado con cada herramienta. */
	colorBoligrafo: string;
	colorResaltador: string;
	/** Grosor inicial de cada herramienta, en puntos PDF. */
	grosorBoligrafo: number;
	grosorResaltador: number;
	/** Suavizado del trazo, de 0 (ninguno) a 100 (máximo). */
	suavizadoTrazo: number;

	/** Cómo borra el borrador: solo la parte tocada o el trazo completo. */
	modoBorrador: ModoBorrador;
	/** Radio del borrador en píxeles de pantalla. */
	radioBorrador: number;

	/** Qué hace el botón lateral del lápiz. */
	accionBotonLapiz: AccionBotonLapiz;
	/** Milisegundos para que una pulsación del botón cuente como larga. */
	pulsacionLargaMs: number;

	/** Milisegundos tras usar el lápiz durante los que se ignoran los toques. */
	retrasoPalma: number;
	/** Tamaño de contacto (px) a partir del cual un toque se trata como palma. */
	tamanoPalma: number;
	/** Permite dibujar con el dedo (desactiva el desplazamiento con un dedo). */
	dibujarConDedo: boolean;

	/** Abre los PDF en el editor del plugin en lugar del visor de Obsidian. */
	abrirPdfEnEditor: boolean;
	/** Guarda una copia del PDF original antes de sobrescribirlo. */
	copiaSeguridad: boolean;

	/** Carpeta para los PDF nuevos; vacía = junto a la nota abierta. */
	carpetaNuevosPdf: string;
	/** Nombre de la subcarpeta para guardar los PDF junto a las notas. */
	carpetaRecursos: string;
	/** Guardar los PDF nuevos en la subcarpeta de recursos (se recuerda desde el diálogo). */
	usarCarpetaRecursos: boolean;
	/** Últimas opciones usadas en el diálogo "Nuevo PDF a mano". */
	nuevoPdf: PreferenciasNuevoPdf;
}

export const DEFAULT_SETTINGS: PaperwriteSettings = {
	temaEditor: "auto",

	// Negro, azul, rojo, verde y naranja.
	coloresBoligrafo: ["#1e1e1e", "#2563eb", "#dc2626", "#16a34a", "#f97316"],
	// Amarillo, verde, rosa, azul y naranja.
	coloresResaltador: ["#facc15", "#4ade80", "#f472b6", "#60a5fa", "#fb923c"],
	personalizadosBoligrafo: [],
	personalizadosResaltador: [],
	colorBoligrafo: "#1e1e1e",
	colorResaltador: "#facc15",
	grosorBoligrafo: 1.5,
	grosorResaltador: 12,
	suavizadoTrazo: 35,

	modoBorrador: "parcial",
	radioBorrador: 14,

	accionBotonLapiz: "rueda",
	pulsacionLargaMs: 400,

	retrasoPalma: 500,
	tamanoPalma: 40,
	dibujarConDedo: false,

	abrirPdfEnEditor: true,
	copiaSeguridad: true,

	carpetaNuevosPdf: "",
	carpetaRecursos: "resources",
	usarCarpetaRecursos: false,
	nuevoPdf: {
		tamano: "a4",
		horizontal: false,
		fondo: "rayado",
		conPortada: false,
		colorPortada: "#1e3a8a",
		estiloPortada: "franja",
	},
};

type ClaveNumero = { [K in keyof PaperwriteSettings]: PaperwriteSettings[K] extends number ? K : never }[keyof PaperwriteSettings];
type ClaveBooleano = { [K in keyof PaperwriteSettings]: PaperwriteSettings[K] extends boolean ? K : never }[keyof PaperwriteSettings];
type ClaveColores = "coloresBoligrafo" | "coloresResaltador";

const COLOR_HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
/** Máximo de colores personalizados por herramienta (al pasarlo se quita el más antiguo). */
export const MAX_PERSONALIZADOS = 8;

/** Claves de los ajustes de cada herramienta de tinta. */
export const CLAVES_TINTA = {
	boligrafo: { predeterminados: "coloresBoligrafo", personalizados: "personalizadosBoligrafo", ultimo: "colorBoligrafo", grosor: "grosorBoligrafo" },
	resaltador: { predeterminados: "coloresResaltador", personalizados: "personalizadosResaltador", ultimo: "colorResaltador", grosor: "grosorResaltador" },
} as const satisfies Record<HerramientaTinta, Record<string, keyof PaperwriteSettings>>;

/** Pestaña de ajustes que aparece en Ajustes → Paperwrite. */
export class PaperwriteSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: PaperwritePlugin) {
		super(app, plugin);
	}

	display(): void {
		this.containerEl.empty();

		this.titulo("Apariencia");
		new Setting(this.containerEl)
			.setName("Tema del editor")
			.setDesc("Automático sigue el tema de Obsidian. También puedes cambiarlo con el botón sol/luna del editor.")
			.addDropdown((d) =>
				d
					.addOptions({ auto: "Automático", claro: "Claro", oscuro: "Oscuro" })
					.setValue(this.plugin.settings.temaEditor)
					.onChange(async (v) => this.plugin.cambiarTema(v as TemaEditor))
			);

		this.titulo("Lápiz");
		const { boligrafo, resaltador } = LIMITES_GROSOR;
		this.deslizador("grosorBoligrafo", "Grosor del bolígrafo", "Grosor inicial, en puntos. La presión del lápiz lo hace variar.", boligrafo.min, boligrafo.max, boligrafo.paso);
		this.deslizador("grosorResaltador", "Grosor del resaltador", "Grosor inicial, en puntos.", resaltador.min, resaltador.max, resaltador.paso);
		this.deslizador(
			"suavizadoTrazo",
			"Suavizado del trazo",
			"Quita el temblor de la mano y del lápiz al escribir despacio, sin retrasar los trazos rápidos. 0 lo desactiva.",
			0,
			100,
			5
		);
		this.colores("coloresBoligrafo", "Colores del bolígrafo");
		this.personalizados("boligrafo", "Colores personalizados del bolígrafo");
		this.colores("coloresResaltador", "Colores del resaltador");
		this.personalizados("resaltador", "Colores personalizados del resaltador");

		this.titulo("Botón del lápiz");
		new Setting(this.containerEl)
			.setName("Acción del botón lateral")
			.setDesc(
				"Si al pulsar el botón se abre el menú Air Command de Samsung, desactívalo en Ajustes de Android → Funciones avanzadas → S Pen."
			)
			.addDropdown((d) =>
				d
					.addOptions({
						rueda: "Corta: borrador · Larga: rueda de herramientas",
						mantener: "Borrar mientras se mantiene pulsado",
						ninguna: "Ninguna",
					})
					.setValue(this.plugin.settings.accionBotonLapiz)
					.onChange(async (v) => this.guardar("accionBotonLapiz", v as AccionBotonLapiz))
			);
		this.deslizador(
			"pulsacionLargaMs",
			"Duración de la pulsación larga",
			"Milisegundos que hay que mantener el botón para abrir la rueda.",
			200,
			1000,
			50
		);

		this.titulo("Borrador");
		new Setting(this.containerEl)
			.setName("Modo del borrador")
			.setDesc("Parcial borra solo la parte del trazo que tocas; Trazo borra el trazo completo. También se cambia desde la barra del editor.")
			.addDropdown((d) =>
				d
					.addOptions({ parcial: "Parcial", trazo: "Trazo completo" })
					.setValue(this.plugin.settings.modoBorrador)
					.onChange(async (v) => this.guardar("modoBorrador", v as ModoBorrador))
			);
		this.deslizador("radioBorrador", "Tamaño del borrador", "Radio en píxeles de pantalla.", LIMITES_BORRADOR.min, LIMITES_BORRADOR.max, LIMITES_BORRADOR.paso);

		this.titulo("Rechazo de palma");
		this.deslizador("retrasoPalma", "Tiempo de bloqueo tras usar el lápiz", "Milisegundos durante los que se ignoran los toques después de levantar o acercar el lápiz.", 0, 2000, 100);
		this.deslizador("tamanoPalma", "Tamaño mínimo de la palma", "Los contactos más grandes que esto (en píxeles) se ignoran. Bájalo si la palma todavía mueve la página.", 10, 100, 5);
		this.interruptor("dibujarConDedo", "Dibujar con el dedo", "Para usar el editor sin lápiz. Con esta opción, un dedo dibuja en lugar de desplazar.");

		this.titulo("Abrir PDF");
		this.interruptor(
			"abrirPdfEnEditor",
			"Abrir los PDF en el editor de lápiz",
			"Al abrir un PDF se usa este editor. Desactívalo para volver al visor de PDF de Obsidian. Las dos opciones siguen en el menú del archivo."
		);

		this.titulo("Nuevos PDF");
		new Setting(this.containerEl)
			.setName("Carpeta para los PDF nuevos")
			.setDesc("Ruta dentro de la bóveda. Vacía: junto a la nota que tengas abierta. Desde el menú de una carpeta se crean siempre en esa carpeta.")
			.addText((t) =>
				t
					.setPlaceholder("Por ejemplo: Apuntes/PDF")
					.setValue(this.plugin.settings.carpetaNuevosPdf)
					.onChange(async (v) => this.guardar("carpetaNuevosPdf", v.trim().replace(/^\/+|\/+$/g, "")))
			);

		this.interruptor(
			"usarCarpetaRecursos",
			"Guardar en una subcarpeta de recursos",
			"Los PDF nuevos se guardan en una subcarpeta dentro de la carpeta elegida (se crea si no existe). También se puede cambiar en el diálogo."
		);
		new Setting(this.containerEl)
			.setName("Nombre de la subcarpeta de recursos")
			.setDesc("También es la carpeta que muestra por defecto la galería de PDF de una nota.")
			.addText((t) =>
				t
					.setPlaceholder("resources")
					.setValue(this.plugin.settings.carpetaRecursos)
					.onChange(async (v) => this.guardar("carpetaRecursos", v.trim().replace(/[\\/]+/g, "") || DEFAULT_SETTINGS.carpetaRecursos))
			);

		this.titulo("Guardado");
		this.interruptor("copiaSeguridad", "Copia de seguridad antes de guardar", "Guarda el PDF original en la carpeta del plugin (copias/) antes de sobrescribirlo.");
	}

	private titulo(texto: string) {
		new Setting(this.containerEl).setName(texto).setHeading();
	}

	private deslizador(clave: ClaveNumero, nombre: string, desc: string, min: number, max: number, paso: number) {
		new Setting(this.containerEl)
			.setName(nombre)
			.setDesc(desc)
			.addSlider((s) =>
				s
					.setLimits(min, max, paso)
					.setValue(this.plugin.settings[clave])
					.setDynamicTooltip()
					.onChange(async (v) => this.guardar(clave, v))
			);
	}

	private interruptor(clave: ClaveBooleano, nombre: string, desc: string) {
		new Setting(this.containerEl)
			.setName(nombre)
			.setDesc(desc)
			.addToggle((t) => t.setValue(this.plugin.settings[clave]).onChange(async (v) => this.guardar(clave, v)));
	}

	private colores(clave: ClaveColores, nombre: string) {
		new Setting(this.containerEl)
			.setName(nombre)
			.setDesc("Códigos hexadecimales separados por comas, por ejemplo #1e1e1e, #2563eb.")
			.addText((t) =>
				t.setValue(this.plugin.settings[clave].join(", ")).onChange(async (v) => {
					const validos = v.split(",").map((c) => c.trim()).filter((c) => COLOR_HEX.test(c));
					await this.guardar(clave, validos.length > 0 ? validos : DEFAULT_SETTINGS[clave]);
				})
			);
	}

	/** Lista de colores personalizados con botón para quitar cada uno y selector para añadir. */
	private personalizados(tinta: HerramientaTinta, nombre: string) {
		const lista = this.plugin.settings[CLAVES_TINTA[tinta].personalizados];
		const ajuste = new Setting(this.containerEl)
			.setName(nombre)
			.setDesc(
				lista.length === 0
					? "Todavía no hay ninguno. Añádelos aquí o con el botón + de la barra del editor."
					: "Pulsa un color para quitarlo. También puedes añadirlos con el botón + del editor."
			);
		for (const color of lista) {
			ajuste.addExtraButton((b) => {
				b.setIcon("x").setTooltip(`Quitar ${color}`).onClick(async () => {
					await this.plugin.quitarColorPersonalizado(tinta, color);
					this.display();
				});
				b.extraSettingsEl.addClass("mp-color-ajuste");
				b.extraSettingsEl.style.setProperty("--mp-color", color);
			});
		}
		let elegido = "#7c3aed";
		ajuste
			.addColorPicker((c) => c.setValue(elegido).onChange((v) => (elegido = v)))
			.addButton((b) =>
				b.setButtonText("Añadir").onClick(async () => {
					await this.plugin.agregarColorPersonalizado(tinta, elegido);
					this.display();
				})
			);
	}

	private async guardar<K extends keyof PaperwriteSettings>(clave: K, valor: PaperwriteSettings[K]) {
		this.plugin.settings[clave] = valor;
		await this.plugin.saveSettings();
	}
}
