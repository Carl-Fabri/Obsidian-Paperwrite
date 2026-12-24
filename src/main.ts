import { debounce, Notice, normalizePath, Plugin, TFile, TFolder } from "obsidian";
import { crearPdf } from "./pdf/crear";
import { NuevoPdfModal } from "./vistas/NuevoPdfModal";
import { HerramientaTinta } from "./ink/tipos";
import { CLAVES_COLOR, DEFAULT_SETTINGS, MAX_PERSONALIZADOS, MiPluginSettings, MiPluginSettingTab, TemaEditor } from "./settings";
import { EditorPdfView, VISTA_EDITOR_PDF } from "./vistas/EditorPdfView";
import { SelectorPdfModal } from "./vistas/modales";

export default class MiPlugin extends Plugin {
	settings: MiPluginSettings;

	async onload() {
		await this.loadSettings();

		this.registerView(VISTA_EDITOR_PDF, (leaf) => new EditorPdfView(leaf, this));
		// Si está activado, los PDF se abren en el editor en lugar del visor de Obsidian.
		this.app.workspace.onLayoutReady(() => this.asociarPdf(this.settings.abrirPdfEnEditor));

		this.addRibbonIcon("pen-tool", "Editar un PDF con lápiz", () => this.elegirPdf());
		this.addRibbonIcon("file-plus-2", "Nuevo PDF a mano", () => this.nuevoPdf());

		this.addCommand({
			id: "abrir-editor-pdf",
			name: "Abrir un PDF en el editor de lápiz",
			callback: () => this.elegirPdf(),
		});
		this.addCommand({
			id: "nuevo-pdf",
			name: "Crear un PDF a mano nuevo",
			callback: () => this.nuevoPdf(),
		});
		this.addCommand({
			id: "editar-pdf-actual",
			name: "Editar el PDF actual con lápiz",
			checkCallback: (comprobando) => {
				const archivo = this.app.workspace.getActiveFile();
				if (!esPdf(archivo)) return false;
				if (!comprobando) void this.abrirEnEditor(archivo);
				return true;
			},
		});
		this.comandoDeEditor("guardar-pdf", "Guardar los trazos en el PDF", (v) => void v.guardar());
		this.comandoDeEditor("deshacer-trazo", "Deshacer trazo", (v) => v.deshacer());
		this.comandoDeEditor("rehacer-trazo", "Rehacer trazo", (v) => v.rehacer());
		this.comandoDeEditor("insertar-pagina", "Insertar una página después de la actual", (v) => void v.insertarPagina("despues"));
		this.comandoDeEditor("insertar-pagina-antes", "Insertar una página antes de la actual", (v) => void v.insertarPagina("antes"));
		this.comandoDeEditor("abrir-rueda", "Mostrar la rueda de herramientas", (v) => v.abrirRueda());
		this.addCommand({
			id: "alternar-tema-editor",
			name: "Alternar tema claro/oscuro del editor",
			callback: () => void this.cambiarTema(this.temaOscuro() ? "claro" : "oscuro"),
		});

		// Opción "Editar con lápiz" en el menú contextual de los PDF.
		this.registerEvent(
			this.app.workspace.on("file-menu", (menu, archivo) => {
				if (archivo instanceof TFolder) {
					menu.addItem((item) =>
						item
							.setTitle("Nuevo PDF a mano")
							.setIcon("file-plus-2")
							.onClick(() => this.nuevoPdf(archivo))
					);
					return;
				}
				if (!esPdf(archivo)) return;
				menu.addItem((item) =>
					item
						.setTitle("Editar con lápiz")
						.setIcon("pen-tool")
						.onClick(() => void this.abrirEnEditor(archivo))
				);
				if (this.settings.abrirPdfEnEditor) {
					menu.addItem((item) =>
						item
							.setTitle("Abrir con el visor de PDF de Obsidian")
							.setIcon("file-text")
							.onClick(() => void this.abrirEnVisor(archivo))
					);
				}
			})
		);

		this.addSettingTab(new MiPluginSettingTab(this.app, this));
	}

	elegirPdf() {
		new SelectorPdfModal(this.app, (archivo) => void this.abrirEnEditor(archivo)).open();
	}

	/** Abre el diálogo para crear un PDF nuevo en la carpeta dada (o la que toque por defecto). */
	nuevoPdf(carpeta?: TFolder) {
		const destino = carpeta?.path ?? this.carpetaPorDefecto();
		new NuevoPdfModal(this.app, destino === "/" ? "" : destino, this.settings.nuevoPdf, async ({ nombre, opciones, preferencias }) => {
			try {
				this.settings.nuevoPdf = preferencias;
				await this.saveSettings();
				const ruta = await this.rutaLibre(destino, nombre);
				if (destino && destino !== "/" && !this.app.vault.getAbstractFileByPath(destino)) await this.app.vault.createFolder(destino);
				const archivo = await this.app.vault.createBinary(ruta, await crearPdf(opciones));
				await this.abrirEnEditor(archivo);
			} catch (err) {
				console.error(err);
				new Notice(`No se pudo crear el PDF: ${err instanceof Error ? err.message : String(err)}`);
			}
		}).open();
	}

	private carpetaPorDefecto(): string {
		if (this.settings.carpetaNuevosPdf) return normalizePath(this.settings.carpetaNuevosPdf);
		return this.app.workspace.getActiveFile()?.parent?.path ?? "";
	}

	/** Ruta "carpeta/nombre.pdf" que no exista todavía (añade " 1", " 2"… si hace falta). */
	private async rutaLibre(carpeta: string, nombre: string): Promise<string> {
		const base = carpeta && carpeta !== "/" ? `${carpeta}/` : "";
		let ruta = normalizePath(`${base}${nombre}.pdf`);
		for (let i = 1; this.app.vault.getAbstractFileByPath(ruta); i++) ruta = normalizePath(`${base}${nombre} ${i}.pdf`);
		return ruta;
	}

	/** Abre el PDF en una pestaña del editor, o muestra la que ya lo tenga abierto. */
	async abrirEnEditor(archivo: TFile) {
		const existente = this.editoresAbiertos().find((v) => v.file?.path === archivo.path);
		if (existente) {
			this.app.workspace.setActiveLeaf(existente.leaf, { focus: true });
			return;
		}
		const hoja = this.app.workspace.getLeaf("tab");
		await hoja.setViewState({ type: VISTA_EDITOR_PDF, state: { file: archivo.path }, active: true });
	}

	/** Abre el PDF con el visor de Obsidian, aunque el editor sea el predeterminado. */
	async abrirEnVisor(archivo: TFile) {
		const hoja = this.app.workspace.getLeaf("tab");
		await hoja.setViewState({ type: VISOR_PDF, state: { file: archivo.path }, active: true });
	}

	/**
	 * Asocia la extensión .pdf al editor (true) o al visor de Obsidian (false).
	 * Usa el registro de vistas de Obsidian, que no es API pública: si cambia,
	 * los PDF siguen abriéndose en el visor y el editor se abre desde su menú.
	 */
	asociarPdf(editor: boolean) {
		const registro = (this.app as unknown as { viewRegistry?: RegistroVistas }).viewRegistry;
		if (!registro) return;
		const deseado = editor ? VISTA_EDITOR_PDF : VISOR_PDF;
		try {
			const actual = registro.getTypeByExtension("pdf");
			if (actual === deseado) return;
			if (actual) registro.unregisterExtensions(["pdf"]);
			registro.registerExtensions(["pdf"], deseado);
		} catch (err) {
			console.error("No se pudo cambiar la vista de los PDF", err);
		}
	}

	/** Tema efectivo del editor: en "auto" sigue el tema de Obsidian. */
	temaOscuro(): boolean {
		const tema = this.settings.temaEditor;
		return tema === "auto" ? document.body.hasClass("theme-dark") : tema === "oscuro";
	}

	/** Guarda el tema elegido y lo aplica a todos los editores abiertos. */
	async cambiarTema(tema: TemaEditor) {
		this.settings.temaEditor = tema;
		await this.saveSettings();
		for (const v of this.editoresAbiertos()) v.aplicarTema();
	}

	/** Copia el PDF original a <carpeta del plugin>/copias antes de sobrescribirlo. */
	async guardarCopiaSeguridad(archivo: TFile, bytes: ArrayBuffer) {
		const adaptador = this.app.vault.adapter;
		const carpeta = normalizePath(`${this.manifest.dir ?? `.obsidian/plugins/${this.manifest.id}`}/copias`);
		if (!(await adaptador.exists(carpeta))) await adaptador.mkdir(carpeta);
		const fecha = new Date().toISOString().replace(/[:.]/g, "-");
		await adaptador.writeBinary(normalizePath(`${carpeta}/${archivo.basename}-${fecha}.pdf`), bytes);
	}

	/** Carga los ajustes guardados; descarta claves que ya no existen. */
	async loadSettings() {
		const guardados: Partial<MiPluginSettings> = (await this.loadData()) ?? {};
		this.settings = { ...DEFAULT_SETTINGS };
		for (const clave of Object.keys(DEFAULT_SETTINGS) as (keyof MiPluginSettings)[]) {
			if (guardados[clave] !== undefined) Object.assign(this.settings, { [clave]: guardados[clave] });
		}
		// Quien tenía las paletas antiguas de 4 colores pasa a las nuevas de 5.
		const antiguas: Record<"coloresBoligrafo" | "coloresResaltador", string> = {
			coloresBoligrafo: "#1e1e1e,#2563eb,#dc2626,#16a34a",
			coloresResaltador: "#facc15,#4ade80,#f472b6,#60a5fa",
		};
		for (const [clave, antigua] of Object.entries(antiguas) as [keyof typeof antiguas, string][]) {
			if (this.settings[clave].join(",") === antigua) this.settings[clave] = [...DEFAULT_SETTINGS[clave]];
		}
	}

	/** Colores de la barra para una herramienta: predeterminados y luego personalizados. */
	coloresDe(tinta: HerramientaTinta): { predeterminados: string[]; personalizados: string[] } {
		const claves = CLAVES_COLOR[tinta];
		return { predeterminados: this.settings[claves.predeterminados], personalizados: this.settings[claves.personalizados] };
	}

	async agregarColorPersonalizado(tinta: HerramientaTinta, color: string) {
		const claves = CLAVES_COLOR[tinta];
		const normal = color.toLowerCase();
		const { predeterminados, personalizados } = this.coloresDe(tinta);
		if (![...predeterminados, ...personalizados].some((c) => c.toLowerCase() === normal)) {
			this.settings[claves.personalizados] = [...personalizados, normal].slice(-MAX_PERSONALIZADOS);
		}
		this.settings[claves.ultimo] = normal;
		await this.saveSettings();
	}

	async quitarColorPersonalizado(tinta: HerramientaTinta, color: string) {
		const claves = CLAVES_COLOR[tinta];
		this.settings[claves.personalizados] = this.settings[claves.personalizados].filter(
			(c) => c.toLowerCase() !== color.toLowerCase()
		);
		await this.saveSettings();
	}

	onunload() {
		// Devuelve los PDF al visor de Obsidian.
		this.asociarPdf(false);
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.asociarPdf(this.settings.abrirPdfEnEditor);
	}

	/** Guarda los ajustes tras una pausa, para cambios seguidos como mover un deslizador. */
	guardarAjustesPronto = debounce(() => void this.saveSettings(), 800, true);

	private editoresAbiertos(): EditorPdfView[] {
		return this.app.workspace
			.getLeavesOfType(VISTA_EDITOR_PDF)
			.map((hoja) => hoja.view)
			.filter((v): v is EditorPdfView => v instanceof EditorPdfView);
	}

	/** Comando que solo está disponible con un editor de PDF activo. */
	private comandoDeEditor(id: string, nombre: string, accion: (vista: EditorPdfView) => void) {
		this.addCommand({
			id,
			name: nombre,
			checkCallback: (comprobando) => {
				const vista = this.app.workspace.getActiveViewOfType(EditorPdfView);
				if (!vista) return false;
				if (!comprobando) accion(vista);
				return true;
			},
		});
	}
}

/** Tipo de vista del visor de PDF de Obsidian. */
const VISOR_PDF = "pdf";

interface RegistroVistas {
	getTypeByExtension(extension: string): string | undefined;
	registerExtensions(extensiones: string[], tipo: string): void;
	unregisterExtensions(extensiones: string[]): void;
}

function esPdf(archivo: unknown): archivo is TFile {
	return archivo instanceof TFile && archivo.extension.toLowerCase() === "pdf";
}
