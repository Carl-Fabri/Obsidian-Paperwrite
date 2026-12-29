import { App, FuzzySuggestModal, Modal, Setting, TFile } from "obsidian";
import { esPdf } from "../archivos";

/** Lista los PDF de la bóveda para abrir uno en el editor. */
export class SelectorPdfModal extends FuzzySuggestModal<TFile> {
	constructor(app: App, private alElegir: (archivo: TFile) => void) {
		super(app);
		this.setPlaceholder("Elige un PDF para editar con el lápiz");
	}

	getItems(): TFile[] {
		return this.app.vault.getFiles().filter(esPdf);
	}

	getItemText(archivo: TFile): string {
		return archivo.path;
	}

	onChooseItem(archivo: TFile): void {
		this.alElegir(archivo);
	}
}

export type RespuestaCambios = "guardar" | "descartar";

/** Diálogo que se espera con `await`: devuelve la respuesta al cerrarse. */
abstract class PreguntaModal<T> extends Modal {
	private resolver: ((r: T) => void) | null = null;

	/** `respuesta` es la que se devuelve si se cierra sin elegir. */
	constructor(app: App, private respuesta: T) {
		super(app);
	}

	preguntar(): Promise<T> {
		return new Promise((resolve) => {
			this.resolver = resolve;
			this.open();
		});
	}

	protected responder(respuesta: T) {
		this.respuesta = respuesta;
		this.close();
	}

	onClose() {
		this.contentEl.empty();
		this.resolver?.(this.respuesta);
		this.resolver = null;
	}
}

/**
 * Pregunta qué hacer con los trazos sin guardar al cerrar el editor.
 * Si el usuario cierra el aviso sin elegir, se guarda (para no perder trabajo).
 */
export class CambiosSinGuardarModal extends PreguntaModal<RespuestaCambios> {
	constructor(app: App, private nombreArchivo: string) {
		super(app, "guardar");
	}

	onOpen() {
		this.titleEl.setText("Cambios sin guardar");
		this.contentEl.createEl("p", {
			text: `"${this.nombreArchivo}" tiene trazos sin guardar. Si cierras este aviso sin elegir, se guardarán.`,
		});
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText("Descartar").setWarning().onClick(() => this.responder("descartar")))
			.addButton((b) => b.setButtonText("Guardar").setCta().onClick(() => this.responder("guardar")));
	}
}

/** Confirmación simple con un botón de acción y otro de cancelar. */
export class ConfirmarModal extends PreguntaModal<boolean> {
	constructor(app: App, private titulo: string, private texto: string, private textoBoton: string) {
		super(app, false);
	}

	onOpen() {
		this.titleEl.setText(this.titulo);
		this.contentEl.createEl("p", { text: this.texto });
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText("Cancelar").onClick(() => this.close()))
			.addButton((b) => b.setButtonText(this.textoBoton).setWarning().onClick(() => this.responder(true)));
	}
}
