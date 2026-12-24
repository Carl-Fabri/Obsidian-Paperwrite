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

/**
 * Pregunta qué hacer con los trazos sin guardar al cerrar el editor.
 * Si el usuario cierra el aviso sin elegir, se guarda (para no perder trabajo).
 */
export class CambiosSinGuardarModal extends Modal {
	private respuesta: RespuestaCambios = "guardar";
	private resolver: ((r: RespuestaCambios) => void) | null = null;

	constructor(app: App, private nombreArchivo: string) {
		super(app);
	}

	preguntar(): Promise<RespuestaCambios> {
		return new Promise((resolve) => {
			this.resolver = resolve;
			this.open();
		});
	}

	onOpen() {
		this.titleEl.setText("Cambios sin guardar");
		this.contentEl.createEl("p", {
			text: `"${this.nombreArchivo}" tiene trazos sin guardar. Si cierras este aviso sin elegir, se guardarán.`,
		});
		new Setting(this.contentEl)
			.addButton((b) =>
				b.setButtonText("Descartar").setWarning().onClick(() => {
					this.respuesta = "descartar";
					this.close();
				})
			)
			.addButton((b) =>
				b.setButtonText("Guardar").setCta().onClick(() => {
					this.respuesta = "guardar";
					this.close();
				})
			);
	}

	onClose() {
		this.contentEl.empty();
		this.resolver?.(this.respuesta);
		this.resolver = null;
	}
}

/** Confirmación simple con un botón de acción y otro de cancelar. */
export class ConfirmarModal extends Modal {
	private aceptado = false;
	private resolver: ((ok: boolean) => void) | null = null;

	constructor(app: App, private titulo: string, private texto: string, private textoBoton: string) {
		super(app);
	}

	preguntar(): Promise<boolean> {
		return new Promise((resolve) => {
			this.resolver = resolve;
			this.open();
		});
	}

	onOpen() {
		this.titleEl.setText(this.titulo);
		this.contentEl.createEl("p", { text: this.texto });
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText("Cancelar").onClick(() => this.close()))
			.addButton((b) =>
				b.setButtonText(this.textoBoton).setWarning().onClick(() => {
					this.aceptado = true;
					this.close();
				})
			);
	}

	onClose() {
		this.contentEl.empty();
		this.resolver?.(this.aceptado);
		this.resolver = null;
	}
}
