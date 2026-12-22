import { Notice, normalizePath, Plugin, TFile } from "obsidian";
import { DEFAULT_SETTINGS, MiPluginSettings, MiPluginSettingTab } from "./settings";
import { EditorPdfView, VISTA_EDITOR_PDF } from "./vistas/EditorPdfView";
import { SelectorPdfModal } from "./vistas/modales";

export default class MiPlugin extends Plugin {
	settings: MiPluginSettings;

	async onload() {
		await this.loadSettings();
		this.log("Cargando plugin");

		// Vista propia del editor. No se asocia a la extensión .pdf, así el visor
		// de PDF de Obsidian sigue funcionando igual y el editor se abre a petición.
		this.registerView(VISTA_EDITOR_PDF, (leaf) => new EditorPdfView(leaf, this));

		this.addRibbonIcon("pen-tool", "Editar un PDF con lápiz", () => this.elegirPdf());

		this.addCommand({
			id: "abrir-editor-pdf",
			name: "Abrir un PDF en el editor de lápiz",
			callback: () => this.elegirPdf(),
		});

		this.addCommand({
			id: "editar-pdf-actual",
			name: "Editar el PDF actual con lápiz",
			checkCallback: (comprobando) => {
				const archivo = this.app.workspace.getActiveFile();
				if (!archivo || archivo.extension.toLowerCase() !== "pdf") return false;
				if (!comprobando) void this.abrirEnEditor(archivo);
				return true;
			},
		});

		this.addCommand({
			id: "guardar-pdf",
			name: "Guardar los trazos en el PDF",
			checkCallback: (comprobando) => this.conEditor(comprobando, (v) => void v.guardar()),
		});
		this.addCommand({
			id: "deshacer-trazo",
			name: "Deshacer trazo",
			checkCallback: (comprobando) => this.conEditor(comprobando, (v) => v.deshacer()),
		});
		this.addCommand({
			id: "rehacer-trazo",
			name: "Rehacer trazo",
			checkCallback: (comprobando) => this.conEditor(comprobando, (v) => v.rehacer()),
		});

		// Opción "Editar con lápiz" en el menú contextual de los PDF.
		this.registerEvent(
			this.app.workspace.on("file-menu", (menu, archivo) => {
				if (!(archivo instanceof TFile) || archivo.extension.toLowerCase() !== "pdf") return;
				menu.addItem((item) =>
					item
						.setTitle("Editar con lápiz")
						.setIcon("pen-tool")
						.onClick(() => void this.abrirEnEditor(archivo))
				);
			})
		);

		this.addCommand({
			id: "mostrar-saludo",
			name: "Mostrar saludo",
			callback: () => new Notice(this.settings.textoEjemplo),
		});

		this.addSettingTab(new MiPluginSettingTab(this.app, this));
	}

	onunload() {
		this.log("Descargando plugin");
	}

	elegirPdf() {
		new SelectorPdfModal(this.app, (archivo) => void this.abrirEnEditor(archivo)).open();
	}

	/** Abre el PDF en una pestaña del editor, o muestra la que ya lo tenga abierto. */
	async abrirEnEditor(archivo: TFile) {
		if (!this.settings.habilitado) {
			new Notice("Mi Plugin está deshabilitado en los ajustes.");
			return;
		}
		const existente = this.app.workspace
			.getLeavesOfType(VISTA_EDITOR_PDF)
			.find((hoja) => (hoja.view as EditorPdfView).file?.path === archivo.path);
		if (existente) {
			this.app.workspace.setActiveLeaf(existente, { focus: true });
			return;
		}
		const hoja = this.app.workspace.getLeaf("tab");
		await hoja.setViewState({ type: VISTA_EDITOR_PDF, state: { file: archivo.path }, active: true });
	}

	/** Copia el PDF original a <carpeta del plugin>/copias antes de sobrescribirlo. */
	async guardarCopiaSeguridad(archivo: TFile, bytes: ArrayBuffer) {
		const adaptador = this.app.vault.adapter;
		const carpeta = normalizePath(`${this.manifest.dir ?? ".obsidian/plugins/" + this.manifest.id}/copias`);
		if (!(await adaptador.exists(carpeta))) await adaptador.mkdir(carpeta);
		const fecha = new Date().toISOString().replace(/[:.]/g, "-");
		await adaptador.writeBinary(normalizePath(`${carpeta}/${archivo.basename}-${fecha}.pdf`), bytes);
	}

	private conEditor(comprobando: boolean, accion: (vista: EditorPdfView) => void): boolean {
		const vista = this.app.workspace.getActiveViewOfType(EditorPdfView);
		if (!vista) return false;
		if (!comprobando) accion(vista);
		return true;
	}

	log(...args: unknown[]) {
		if (this.settings?.modoDepuracion) console.log("[Mi Plugin]", ...args);
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
