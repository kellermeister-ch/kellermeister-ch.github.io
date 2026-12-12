import {css, html} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {customElement, property, state} from 'lit/decorators.js';
import {Task} from '@lit/task';
import { BasePage } from "../common/base-page.ts";
import {CDI} from "../../cdi/CDI.ts";
import {getDefaultSession, type Session} from "@inrupt/solid-client-authn-browser";
import '../components/kellermeister-button.ts';
import '../components/kellermeister-footer.ts';
import "../components/order-item-component.ts";
import "../components/bottle-component.ts";
import type {RouterLocation} from "@vaadin/router";
import {ProductFilter} from "../../../domain/Product/ProductFilter";
import type {Bottle} from "../../../domain/Bottle/Bottle.ts";
import type {Cellar} from "../../../domain/Cellar/Cellar.ts";
import {CELLAR_UPDATED_EVENT} from "../events.ts";
import {SEARCH_SYNTAX_HINT} from "../components/search-syntax-hint.ts";

@customElement('cellarwork-page')
class CellarWorkPage extends BasePage {

    @property()
    sourceCellar?: Cellar;

    @state()
    session: Session = getDefaultSession()

    @state()
    cellars: Cellar[];

    @state()
    cellarIds: string[];

    @state()
    filter: ProductFilter;

    @state()
    private showSearchInput: boolean = false;

    @state()
    private searchText: string = '';

    @state()
    private busy: boolean = false;

    private expandable: boolean = false;

    private cdi: CDI = CDI.getInstance();

    private _bottlesTask = new Task(this, async () => {
        if (this.shouldIngestFromInbox() && this.session.info.isLoggedIn) {
            // Batch inbox ingestion is all-or-nothing: it resolves only after
            // every inbox order is processed AND its source document deleted.
            // If it fails part-way we deliberately do NOT fall through and render
            // the partially-ingested cellar as though ingestion had completed —
            // the error propagates so the task's `error` branch shows a retry
            // affordance instead. Orders already saved stay saved; documents not
            // yet processed remain in the inbox for the next attempt.
            const ingested = await this.cdi.getKellermeisterService().ingestOrdersFromInbox();
            if (ingested) {
                this.sourceCellar = ingested;
            }
        }
        if (this.sourceCellar) {
            return await this.cdi.getKellermeisterService().bottlesFromCellar(this.sourceCellar, this.filter);
        }
        return new Array<Bottle>();
    });

    private shouldIngestFromInbox(): boolean {
        return !this.sourceCellar || this.sourceCellar.getId() === this.cdi.getKellermeisterService().getCellarWorkId();
    }

    constructor() {
        super();
        this.filter = new ProductFilter();
        this.cellars = new Array();
        this.cellarIds = new Array();
    }

    updated(changedProperties: Map<string, unknown>) {
        if (changedProperties.has('showSearchInput') && this.showSearchInput) {
            this.shadowRoot?.querySelector<HTMLInputElement>('.search-input')?.focus();
        }
    }

    static get styles() {
        return [
            ...super.styles,
            css`
                :host {
                    display: block;
                    background: var(--km-bg, #F7F5F1);
                    overflow-x: hidden;
                }

                main {
                    overflow-x: auto;
                }

                .filter {
                    display: flex;
                    justify-content: space-evenly;
                    align-items: center;
                    padding: 12px 8px;
                }

                .table {
                    display: grid;
                    grid-template-columns: 60% repeat(var(--cellar-columns, 2), 1fr);
                }

                .header-row,
                .data-row {
                    display: contents;
                    padding: 0 8px;
                }

                .header-row span {
                    font-size: 12px;
                    font-weight: 600;
                    letter-spacing: 0.04em;
                    text-transform: uppercase;
                    color: var(--km-text-muted, #8A8278);
                    background-color: var(--km-surface, white);
                    padding: 10px 8px 10px 16px;
                    border-bottom: 1.5px solid var(--km-border-strong, #C9C3B8);
                    align-content: center;
                }

                .data-row span {
                    padding: 8px;
                    border-bottom: 1px solid var(--km-border, #E4DFD7);
                    background: var(--km-surface, white);
                    align-content: center;
                }

                span:empty {
                    display: none;
                }

                span.column2 {
                    text-align: center;
                    align-content: start;
                }

                input[type="radio"] {
                    width: 28px;
                    height: 28px;
                    cursor: pointer;
                    accent-color: var(--app-color-primary, #3A6B28);
                }

                .search-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(26, 25, 23, 0.4);
                    z-index: 2000;
                    display: flex;
                    align-items: flex-start;
                    padding-top: 90px;
                    backdrop-filter: blur(4px);
                }

                .search-container {
                    width: calc(100% - 32px);
                    margin: 0 16px;
                    background: var(--km-surface, white);
                    border-radius: 12px;
                    border: 1px solid var(--km-border, #E4DFD7);
                    padding: 12px;
                    box-shadow: 0 16px 48px rgba(26, 25, 23, 0.15);
                }

                .search-input {
                    width: 100%;
                    box-sizing: border-box;
                    padding: 10px 14px;
                    border-radius: 8px;
                    border: 1.5px solid var(--km-border, #E4DFD7);
                    background: var(--km-bg, #F7F5F1);
                    font-family: var(--app-font-family, 'DM Sans', sans-serif);
                    font-size: 16px;
                    color: var(--km-text, #1A1917);
                    outline: none;
                    transition: border-color 0.2s ease;
                }

                .search-input:focus {
                    border-color: var(--app-color-primary, #3A6B28);
                }

                /* Spinner */
                .spinner {
                    width: 28px;
                    height: 28px;
                    border: 3px solid var(--km-border, #E4DFD7);
                    border-top-color: var(--app-color-primary, #3A6B28);
                    border-radius: 50%;
                    animation: spin 0.7s linear infinite;
                    margin: 16px auto;
                }

                @keyframes spin {
                    to { transform: rotate(360deg); }
                }

                .ingest-error {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 12px;
                    padding: 24px 16px;
                    text-align: center;
                    color: var(--km-text-muted, #8A8278);
                }
            `
        ];
    }

    connectedCallback() {
        super.connectedCallback();
        this.loadBottles();
        this.fetchCellars();
        // A photo-captured order is ingested into this cellar from the footer
        // while this page may already be mounted; navigating here again is a
        // no-op, so reload the bottles when told the cellar changed.
        window.addEventListener(CELLAR_UPDATED_EVENT, this.handleCellarUpdated);
    }

    disconnectedCallback() {
        window.removeEventListener(CELLAR_UPDATED_EVENT, this.handleCellarUpdated);
        super.disconnectedCallback();
    }

    private handleCellarUpdated = () => {
        this.loadBottles();
    };

    async onBeforeEnter(location: RouterLocation) {
        const { cellarId } = location.params;
        this.filter = ProductFilter.fromSearchParams(new URLSearchParams(location.search));
        if (this.filter.textFilter) {
            this.searchText = this.filter.textFilter;
        }
        await this.loadCellar(cellarId as string);
    }

    private async loadBottles() {
        await this._bottlesTask.run();
        this.cellarIds = Array((this._bottlesTask.value ?? []).length).fill(undefined, 0);
    }

    /**
     * The cellars a bottle can be moved to. Local-first: cellars live in
     * IndexedDB, so the transfer targets are available with or without a Solid
     * session.
     */
    async fetchCellars() {
        const customCellars = await this.cdi.getKellermeisterService().getAllVisibleCellars();
        const destinationCellars = customCellars.filter(cellar => cellar.getId() != this.sourceCellar?.getId());
        const altglass = await this.cdi.getKellermeisterService().getCellarAltglass();
        if (altglass && altglass.getId() != this.sourceCellar?.getId()) {
            this.cellars = destinationCellars.concat([altglass]);
        } else {
            this.cellars = destinationCellars;
        }
    }

    render() {
        return html`
            <kellermeister-header>Kellerarbeit ${this.sourceCellar?.getName()}
                <kellermeister-button slot="actions" text="Search" @click="${this.handleTextFilterClick}" .ghost=${this.filter.isText} icon="search" size="small"></kellermeister-button>
                <kellermeister-button @click="${this.handleIngestClick}" slot="actions" text="umbuchen" icon="umbuchen" size="small"></kellermeister-button>
            </kellermeister-header>
            <div class="filter">
                <kellermeister-button text="Sprudel" @click="${this.handleSprudelFilterClick}" .ghost=${this.filter.isSprudel} icon="wine-bubble" size="small"></kellermeister-button>
                <kellermeister-button text="Rot" @click="${this.handleRedFilterClick}" .ghost=${this.filter.isRed} icon="wine-red" size="small"></kellermeister-button>
                <kellermeister-button text="Weiss" @click="${this.handleWhiteFilterClick}" .ghost=${this.filter.isWhite} icon="wine-white" size="small"></kellermeister-button>
                <kellermeister-button text="Rosé" @click="${this.handleRoseFilterClick}" .ghost=${this.filter.isRose} icon="wine-rose" size="small"></kellermeister-button>

            </div>
            ${this.showSearchInput ? html`
              <div class="search-overlay" @click="${this.handleSearchClose}">
                  <div class="search-container" @click="${(e: Event) => e.stopPropagation()}">
                      <input
                          class="search-input"
                          type="search"
                          .value="${this.searchText}"
                          @input="${this.handleSearchInput}"
                          @keydown="${(e: KeyboardEvent) => e.key === 'Escape' && this.handleSearchClose()}"
                          @search="${this.handleSearchClear}"
                          placeholder="Suchen..."
                          aria-description="${SEARCH_SYNTAX_HINT}"
                      />
                      <search-syntax-hint></search-syntax-hint>
                  </div>
              </div>
            ` : ''}
            <main>
                ${this.busy ? html`<div class="spinner"></div>` : this._bottlesTask.render({
                    pending: () => html`<div class="spinner"></div>`,
                    error: () => html`
                        <div class="ingest-error">
                            <p>Die Bestellungen im Posteingang konnten nicht vollständig verarbeitet werden.</p>
                            <kellermeister-button text="Erneut versuchen" icon="umbuchen" size="small" @click="${this.handleRetryIngest}"></kellermeister-button>
                        </div>
                    `,
                    complete: (bottles) => html`
                        <form @submit="${this.handleIngestClick}">
                            <div class="table" style="--cellar-columns: ${this.cellars.length};">
                                <div class="header-row">
                                    <span class="column1">${bottles.length} Flaschen zum umbuchen</span>
                                    ${repeat(this.cellars, (cellar) => cellar.getId(), (cellar) =>  html`
                                        <span class="column2"><kellermeister-button @click="${() => this.handleCellarClick(cellar.getId())}" class="column2" icon="cellar" ghost size="small" text="${cellar.getName()}"></kellermeister-button></span>
                                    `)}
                                </div>
                                <div class="data-row">
                                    ${repeat(bottles, (bottle) => bottle.getId(), (bottle, index) =>  html`
                                        <span class="column1">
                                            <bottle-component .bottle="${bottle}" .expandable=${this.expandable}></bottle-component>
                                        </span>
                                        ${repeat(this.cellars, (cellar) => cellar.getId(), (cellar, cellarIndex) =>  html`
                                            <span class="column2"><input @input="${this.handleCellarSelectionClick}" ${cellarIndex}" type="radio" id="${index}" name="${index}" value="${cellar.getId()}" .checked=${this.cellarIds[index] == cellar.getId()}></input></span>
                                        `)}
                                    `)}
                                </div>
                            </div>
                        </form>
                    `,
                })}
            </main>
            <footer>
                <kellermeister-footer></kellermeister-footer>
            </footer>
        `;
    }

    private async loadCellar(cellarId: string) {
        if (cellarId) {
            const cellar: Cellar | null = await this.cdi.getKellermeisterService().getCellarById(cellarId);
            if (cellar) {
                this.sourceCellar = cellar;
            }
        } else {
            console.log("loadCellar: failed, because cellarId is undefined!");
        }
    }

    private handleRetryIngest(e: Event) {
        e.preventDefault();
        // Re-run the batch; single-flight ingestion means this reads the inbox
        // afresh and retries the orders whose documents are still there.
        this.loadBottles();
    }

    private async handleIngestClick(e: Event) {
        e.preventDefault();
        const bottlesForUpdate: Bottle[] = this._bottlesTask.value ?? [];
        console.log("handleIngestClick: number of bottles: ", bottlesForUpdate.length);
        try {
            this.busy = true;
            await this.cdi.getKellermeisterService().transferBottles(bottlesForUpdate, this.cellarIds);
            await this.loadBottles();
        } finally {
            this.busy = false;
        }
    }

    private handleCellarSelectionClick(e: Event) {
        e.preventDefault();
        e.stopPropagation();
        const input = e.target as HTMLInputElement;
        this.cellarIds[Number(input.id)] = input.value;
    }

    private handleCellarClick(cellarId: string) {
        const bottles = this._bottlesTask.value ?? [];
        this.cellarIds = Array(bottles.length).fill(cellarId, 0);
    }

    private updateUrl(): void {
        const params = this.filter.toSearchParams();
        const search = params.toString() ? '?' + params.toString() : '';
        history.replaceState(null, '', window.location.pathname + search);
    }

    private handleSprudelFilterClick(): void {
        this.filter.toggleSprudelFilter();
        this.updateUrl();
        this.loadBottles();
    }

    private handleRedFilterClick(): void {
        this.filter.toggleRedFilter();
        this.updateUrl();
        this.loadBottles();
    }

    private handleWhiteFilterClick(): void {
        this.filter.toggleWhiteFilter();
        this.updateUrl();
        this.loadBottles();
    }

    private handleRoseFilterClick(): void {
        this.filter.toggleRoseFilter();
        this.updateUrl();
        this.loadBottles();
    }

    private handleTextFilterClick(): void {
        if (this.showSearchInput) {
            this.showSearchInput = false;
        } else {
            this.searchText = this.filter.textFilter?.toString() ?? '';
            this.showSearchInput = true;
        }
    }

    private handleSearchInput(e: InputEvent): void {
        this.searchText = (e.target as HTMLInputElement).value;
        this.filter.textFilter = this.searchText || null;
        this.filter.isText = !!this.searchText;
        this.updateUrl();
        this.loadBottles();
    }

    private handleSearchClose(): void {
        this.showSearchInput = false;
    }

    private handleSearchClear(): void {
        this.showSearchInput = false;
        this.filter.textFilter = null;
        this.filter.isText = false;
        this.searchText = '';
        this.updateUrl();
        this.loadBottles();
    }

}

declare global {
    interface HTMLElementTagNameMap {
        'cellarwork-page': CellarWorkPage;
    }
}