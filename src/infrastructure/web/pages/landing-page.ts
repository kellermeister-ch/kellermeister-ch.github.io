import {css, html} from 'lit';
import {customElement, property, state} from 'lit/decorators.js';
import {Task} from '@lit/task';
import {Router} from "@vaadin/router";
import {EVENTS, getDefaultSession, Session} from "@inrupt/solid-client-authn-browser";
import {router} from "../router.ts";
import {BasePage} from "../common/base-page.ts";
import {CDI} from "../../cdi/CDI.ts";
import {probeKellermeisterAccess, resolveKellermeisterContainer} from "../../solid/podContainerResolution.ts";
import type {WebIDProfile} from "../../../domain/Solid/WebIDProfile.ts";
import '../components/kellermeister-button.ts';
import '../components/kellermeister-header.ts';
import '../components/kellermeister-footer.ts';
import '../components/sync-status.ts';
import type {Cellar} from "../../../domain/Cellar/Cellar.ts";
import {shouldRememberSync, syncFailureAction} from "../sync-ui-action.ts";
import type {SyncStatus} from "../../../application/sync/SyncCoordinator.ts";
import {formatLastSync} from "../components/sync-status-format.ts";
import {effectiveLoginWebId, type IdentitySwitchChoice} from "../../../application/ports/AppStateStore.ts";

@customElement('landing-page')
class LandingPage extends BasePage {

    private static readonly WEBID_HISTORY_KEY = 'kellermeister_webid_history';

    @property()
    session: Session = getDefaultSession();

    @property()
    isLoggedIn: boolean = this.session.info.isLoggedIn;

    @state()
    private showWebIdDialog: boolean = false;

    @state()
    private webIdInput: string = '';

    @state()
    private webIdSelected: string = '__new__';

    @state()
    private webIdHistory: string[] = [];

    @state()
    private webIdError: string = '';

    @state()
    private webIdLoading: boolean = false;

    @state()
    private showImageLightbox: boolean = false;

    /**
     * The WebID awaiting the choice of which data to keep, with the identity it
     * replaces and the amount of local data (null while still counting).
     */
    @state()
    private switchToChoose: {webId: string; previousWebId: string; cellars: number | null; bottles: number | null} | null = null;

    @state()
    private status: SyncStatus = {state: "idle", lastSyncedAt: null, error: null, progress: null};

    /**
     * The distinct OIDC issuers of the WebID being logged in with, while the
     * user chooses one (only shown when the profile lists more than one).
     */
    @state()
    private issuersToChoose: URL[] | null = null;

    /**
     * The typed (data) WebID and the different WebID the identity provider
     * authenticated, while the user decides whether to go on (see
     * confirmLoginWebId).
     */
    @state()
    private loginMismatch: {dataWebId: string; loginWebId: string} | null = null;

    private _mismatchResolve: ((proceed: boolean) => void) | null = null;

    private _webIdResolve: ((login: {profile: WebIDProfile; issuer: URL} | null) => void) | null = null;
    private _issuerResolve: ((issuer: URL | null) => void) | null = null;
    private _switchResolve: ((choice: IdentitySwitchChoice | null) => void) | null = null;

    private cdi: CDI = CDI.getInstance();
    private unsubscribe: (() => void) | null = null;

    private _cellarsTask = new Task(this, async () => {
        return await this.cdi.getKellermeisterService().getCellars();
    });

    constructor() {
        super();
    }


    private loadWebIdHistory(): string[] {
        try {
            const stored = localStorage.getItem(LandingPage.WEBID_HISTORY_KEY);
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    }

    private saveWebIdToHistory(webId: string) {
        const history = this.loadWebIdHistory().filter(id => id !== webId);
        history.unshift(webId);
        localStorage.setItem(LandingPage.WEBID_HISTORY_KEY, JSON.stringify(history));
    }

    connectedCallback() {
        this.unsubscribe = this.cdi.getSyncCoordinator().onStatusChange((status) => {
            // A finished sync may have pulled cellars in from the Pod (and has
            // dropped the service's caches), so re-read them.
            const syncFinished = this.status.state === "syncing" && status.state !== "syncing";
            this.status = status;
            if (syncFinished) {
                this.loadCellars();
            }
        });
        super.connectedCallback();
        console.log("connectedCallback: logged in", this.isLoggedIn);

        this.session.events.on(EVENTS.LOGIN, () => {
            console.log("connectedCallback: on EVENTS.LOGIN");
            this.sessionChangedCallback(getDefaultSession());
        });
        this.session.events.on(EVENTS.SESSION_RESTORED, () => {
            console.log("connectedCallback: on EVENTS.SESSION_RESTORED");
            this.sessionChangedCallback(getDefaultSession());
        });
        this.session.events.on(EVENTS.LOGOUT, () => {
            console.log("connectedCallback: on EVENTS.LOGOUT");
            this.sessionChangedCallback(getDefaultSession());
        });
        this.loadCellars();
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this.unsubscribe?.();
        this.unsubscribe = null;
    }

    async sessionChangedCallback(session: Session) {
        if (session.info.isLoggedIn && session.info.webId != null) {
            const loginWebId = session.info.webId;
            const appState = this.cdi.getAppStateStore();
            // The data WebID — whose Pod is used and to whom the local data
            // belongs — is the one the user typed (kept across the redirect), or
            // for a restored session the recorded one. The identity provider may
            // have authenticated someone else (loginWebId).
            const dataWebId = (await appState.getPendingLogin())?.webId
                ?? await appState.getWebId()
                ?? loginWebId;
            console.log(`sessionChangedCallback: data WebID ${dataWebId}, logged in as ${loginWebId}`);

            // Everything below up to adoptIdentity runs BEFORE any local data is
            // changed, so declining or a refused access leaves everything as it was.
            if (!await this.confirmLoginWebId(dataWebId, loginWebId)) {
                await this.abortLogin();
                return;
            }
            const webIDProfile: WebIDProfile | null = await this.cdi.getSolidService().getWebIDProfile(new URL(dataWebId));
            if (!webIDProfile) {
                console.log("sessionChangedCallback: failed to read the profile of", dataWebId);
                alert("No storage found in Pod, you will not be able to store any data.");
                await this.abortLogin();
                Router.go(router.urlForName('landing-page'));
                return;
            }
            const storages = webIDProfile.getStorageUrls();
            if (storages.length !== 1) {
                alert(storages.length === 0
                    ? "Das WebID Profil enthält keine Storage URL."
                    : "Das WebID Profil enthält mehrere Storage URLs: " + storages);
                await this.abortLogin();
                return;
            }
            const storageRoot = storages[0].toString();
            const authenticatedFetch = this.cdi.getSolidService().getAuthenticatedFetch();
            if (!await this.hasKellermeisterAccess(storageRoot, authenticatedFetch, dataWebId, loginWebId)) {
                await this.abortLogin();
                return;
            }
            // Authoritative identity check, BEFORE the session is used (before the
            // container is resolved and before any sync). This also records the
            // data and login WebIDs — they must NOT be written independently, or
            // the next switch would be undetectable.
            if (!await this.adoptIdentity(dataWebId, loginWebId)) {
                return;
            }
            await appState.setPendingLogin(null);
            this.session = session;
            this.isLoggedIn = session.info.isLoggedIn;
            // Resolve (provision if missing) the Pod container. This does
            // NOT sync: a restored session is not a request to sync, so a
            // reload stays local. Only a remembered request (the user
            // pressed Sync, which sent them through login) runs here —
            // this is where a first login first learns the container base.
            const base = await resolveKellermeisterContainer(
                storageRoot,
                authenticatedFetch,
                () => this.cdi.getCellarRepository().ensureWellKnownCellars(),
            );
            this.cdi.setPodContainerBase(base);
            await this.cdi.getPendingSync().run();
            this.loadCellars();
        } else {
            this.isLoggedIn = false;
            console.log("sessionChangedCallback: logout");
            Router.go(router.urlForName('landing-page'));
        }
    }

    /**
     * When the identity provider authenticated a different WebID than the data
     * WebID, ask whether to use the data WebID's Pod as that login WebID. A pair
     * already recorded (confirmed earlier) is not asked again.
     */
    private async confirmLoginWebId(dataWebId: string, loginWebId: string): Promise<boolean> {
        if (loginWebId === dataWebId) {
            return true;
        }
        const appState = this.cdi.getAppStateStore();
        if (await appState.getWebId() === dataWebId && await effectiveLoginWebId(appState) === loginWebId) {
            return true;
        }
        this.loginMismatch = {dataWebId, loginWebId};
        return new Promise((resolve) => {
            this._mismatchResolve = resolve;
        });
    }

    private handleMismatchChoice(proceed: boolean) {
        this.loginMismatch = null;
        this._mismatchResolve?.(proceed);
        this._mismatchResolve = null;
    }

    /**
     * Whether the session may use the Kellermeister container in the data
     * WebID's storage. Says why when it may not (or when that cannot be checked).
     */
    private async hasKellermeisterAccess(storageRoot: string, authenticatedFetch: typeof fetch, dataWebId: string, loginWebId: string): Promise<boolean> {
        try {
            if (await probeKellermeisterAccess(storageRoot, authenticatedFetch) === "ok") {
                return true;
            }
            alert(`${loginWebId} hat keinen Zugriff auf den Kellermeister-Speicher von ${dataWebId}.`);
        } catch (error) {
            console.error("hasKellermeisterAccess: probe failed", error);
            alert(`Der Zugriff auf den Pod von ${dataWebId} konnte nicht geprüft werden. Bitte melde dich erneut an.`);
        }
        return false;
    }

    /** End a login that is not adopted: forget the typed WebID and log out. */
    private async abortLogin(): Promise<void> {
        await this.cdi.getAppStateStore().setPendingLogin(null);
        await this.cdi.getSolidService().logout();
    }

    loadCellars() {
        // Local-first: cellars live in IndexedDB and are available with or
        // without a Solid session.
        this._cellarsTask.run();
    }

    render() {
        return html`
            ${this.showImageLightbox ? html`
                <div class="lightbox-overlay" @click="${() => this.showImageLightbox = false}">
                    <img class="lightbox-img" src="/Prozess_Foto.png" />
                </div>
            ` : ''}
            ${this.loginMismatch ? html`
                <div class="dialog-overlay" @click="${() => this.handleMismatchChoice(false)}">
                    <div class="dialog" role="dialog" aria-modal="true" aria-label="Andere Anmeldung" @click="${(e: Event) => e.stopPropagation()}">
                        <h2>Andere Anmeldung</h2>
                        <p>Du bist als <strong>${this.loginMismatch.loginWebId}</strong> angemeldet, nicht als die eingegebene WebID.</p>
                        <p>Daten von <strong>${this.loginMismatch.dataWebId}</strong> verwenden? Das ist nur möglich, wenn dessen Pod dieser Anmeldung Zugriff gewährt.</p>
                        <div class="dialog-actions">
                            <button class="dialog-btn dialog-btn-cancel" @click="${() => this.handleMismatchChoice(false)}">Abmelden</button>
                            <button class="dialog-btn dialog-btn-ok" @click="${() => this.handleMismatchChoice(true)}">Daten verwenden</button>
                        </div>
                    </div>
                </div>
            ` : ''}
            ${this.issuersToChoose ? html`
                <div class="dialog-overlay" @click="${() => this.handleIssuerChoice(null)}">
                    <div class="dialog" role="dialog" aria-modal="true" aria-label="Anmeldedienst wählen" @click="${(e: Event) => e.stopPropagation()}">
                        <h2>Anmeldedienst wählen</h2>
                        <p>Deine WebID nennt mehrere Anmeldedienste. Bei welchem möchtest du dich anmelden?</p>
                        ${this.issuersToChoose.map(issuer => html`
                            <div class="dialog-choice">
                                <button class="dialog-btn dialog-btn-choice" @click="${() => this.handleIssuerChoice(issuer)}">${issuer.host}</button>
                                <p class="dialog-choice-hint dialog-choice-url">${issuer.href}</p>
                            </div>
                        `)}
                        <div class="dialog-actions">
                            <button class="dialog-btn dialog-btn-cancel" @click="${() => this.handleIssuerChoice(null)}">Abbrechen</button>
                        </div>
                    </div>
                </div>
            ` : ''}
            ${this.switchToChoose ? html`
                <div class="dialog-overlay" @click="${this.handleSwitchCancel}">
                    <div class="dialog" role="dialog" aria-modal="true" aria-label="Andere WebID" @click="${(e: Event) => e.stopPropagation()}">
                        <h2>Andere WebID</h2>
                        <p>
                            Auf diesem Gerät wurde zuletzt <strong>${this.switchToChoose.previousWebId}</strong> verwendet.
                            Lokal gespeichert sind ${this.localDataSummary()}.
                        </p>
                        <p>Welche Daten sollen für <strong>${this.switchToChoose.webId}</strong> gelten?</p>
                        <div class="dialog-choice">
                            <button class="dialog-btn dialog-btn-choice" @click="${() => this.handleSwitchChoice("keep-pod")}">Daten aus dem Pod übernehmen</button>
                            <p class="dialog-choice-hint">
                                Die lokalen Daten auf diesem Gerät werden gelöscht. Was noch nicht mit dem Pod von
                                ${this.switchToChoose.previousWebId} synchronisiert wurde, ist danach unwiederbringlich verloren.
                            </p>
                        </div>
                        <div class="dialog-choice">
                            <button class="dialog-btn dialog-btn-choice" @click="${() => this.handleSwitchChoice("keep-local")}">Lokale Daten behalten</button>
                            <p class="dialog-choice-hint">
                                Die Kellermeister-Daten (Keller, Flaschen, Weine, Einkäufe) im Pod von ${this.switchToChoose.webId}
                                werden gelöscht und durch die lokalen Daten ersetzt. Andere Daten in diesem Pod und der Pod von
                                ${this.switchToChoose.previousWebId} bleiben unverändert.
                            </p>
                        </div>
                        <div class="dialog-actions">
                            <button class="dialog-btn dialog-btn-cancel" @click="${this.handleSwitchCancel}">Abbrechen</button>
                        </div>
                    </div>
                </div>
            ` : ''}
            ${this.showWebIdDialog ? html`
                <div class="dialog-overlay" @click="${this.handleWebIdCancel}">
                    <div class="dialog" role="dialog" aria-modal="true" aria-label="WebID eingeben" @click="${(e: Event) => e.stopPropagation()}">
                        <h2>WebID eingeben</h2>
                        <p>Bitte gib deine WebID ein, um dich anzumelden.</p>
                        ${this.webIdHistory.length > 0 ? html`
                            <select
                                class="dialog-select"
                                .value="${this.webIdSelected}"
                                @change="${(e: Event) => this.webIdSelected = (e.target as HTMLSelectElement).value}"
                                ?disabled="${this.webIdLoading}"
                            >
                                ${this.webIdHistory.map(id => html`<option value="${id}">${id}</option>`)}
                                <option value="__new__">— Neue WebID eingeben —</option>
                            </select>
                        ` : ''}
                        ${this.webIdSelected === '__new__' ? html`
                            <input
                                class="dialog-input"
                                type="url"
                                .value="${this.webIdInput}"
                                @input="${(e: InputEvent) => this.webIdInput = (e.target as HTMLInputElement).value}"
                                @keydown="${(e: KeyboardEvent) => e.key === 'Enter' && this.handleWebIdOk()}"
                                placeholder="z.B. https://mypod.example/profile/card#me"
                                ?disabled="${this.webIdLoading}"
                                ?autofocus="${this.webIdHistory.length === 0}"
                            />
                        ` : ''}
                        ${this.webIdError ? html`<p class="dialog-error">${this.webIdError}</p>` : ''}
                        <div class="dialog-actions">
                            <button class="dialog-btn dialog-btn-cancel" @click="${this.handleWebIdCancel}" ?disabled="${this.webIdLoading}">Abbrechen</button>
                            <button class="dialog-btn dialog-btn-ok" @click="${this.handleWebIdOk}" ?disabled="${this.webIdLoading}">
                                ${this.webIdLoading ? 'Prüfe...' : 'OK'}
                            </button>
                        </div>
                    </div>
                </div>
            ` : ''}
            <kellermeister-header>Kellermeister
                <kellermeister-button icon="search" text="Suche" @click="${this.handleSearchClick}" slot="actions" data-testid="new-cellar-button" size="small"></kellermeister-button>
            </kellermeister-header>
            <main>
                <div class="cellar-grid">
                    ${this._cellarsTask.render({
                        pending: () => html`<div class="spinner"></div>`,
                        complete: (cellars) => html`
                            ${cellars.map(cellar => html`
                                <kellermeister-button text="${this.cellarName(cellar)}" @click="${() => this.handleCellarClick(cellar.getId())}" ghost icon="${this.cellarIconName(cellar.getId())}"></kellermeister-button>
                            `)}
                            <kellermeister-button text="${this.syncLabel()}" @click="${this.handleSyncClick}" ?disabled="${this.status.state === "syncing"}" ghost icon="sync"></kellermeister-button>
                        `,
                    })}
                </div>
            </main>
            <kellermeister-footer></kellermeister-footer>
        `
    }

    private syncLabel(): string {
        switch (this.status.state) {
            case "syncing":
                return "Synchronisiert…";
            case "error":
                return "Fehler";
            default:
                return this.status.lastSyncedAt ? `Sync - ${formatLastSync(this.status.lastSyncedAt)}` : "Sync - Nur lokal";
        }
    }

    private handleSearchClick() {
        Router.go(router.urlForName('search-page'));
    }

    private async handleLoginClick() {
        console.log("handleLoginClick: session info is logged in:", getDefaultSession().info.isLoggedIn);
        if (getDefaultSession().info.isLoggedIn) {
            this.session = getDefaultSession();
            return;
        }
        const chosen = await this.getWebID();
        console.log("handleLoginClick: login with", chosen);
        if (chosen) {
            this.cdi.getSolidService().login(chosen.issuer);
        }
    }

    /**
     * Ask for the WebID and resolve it to its profile and the OIDC issuer to log
     * in with; null when the user cancels anywhere along the way.
     */
    private getWebID(): Promise<{profile: WebIDProfile; issuer: URL} | null> {
        this.webIdHistory = this.loadWebIdHistory();
        this.webIdSelected = this.webIdHistory.length > 0 ? this.webIdHistory[0] : '__new__';
        this.webIdInput = '';
        this.webIdError = '';
        this.webIdLoading = false;
        this.showWebIdDialog = true;
        return new Promise((resolve) => {
            this._webIdResolve = resolve;
        });
    }

    /** Ask which of several OIDC issuers to log in with; null when the user cancels. */
    private chooseIssuer(issuers: URL[]): Promise<URL | null> {
        this.issuersToChoose = issuers;
        return new Promise((resolve) => {
            this._issuerResolve = resolve;
        });
    }

    private handleIssuerChoice(issuer: URL | null) {
        this.issuersToChoose = null;
        this._issuerResolve?.(issuer);
        this._issuerResolve = null;
    }

    /**
     * Ask whether the local data of `previousWebId` may be deleted so `webId`
     * can be adopted. Resolves false when the user cancels or dismisses.
     */
    /** Ask which data to keep on a WebID switch; null when the user cancels. */
    private chooseIdentitySwitch(webId: string, previousWebId: string): Promise<IdentitySwitchChoice | null> {
        this.switchToChoose = {webId, previousWebId, cellars: null, bottles: null};
        void this.countLocalData(webId);
        return new Promise((resolve) => {
            this._switchResolve = resolve;
        });
    }

    /** Fill in the dialog's local data summary, unless it was closed meanwhile. */
    private async countLocalData(webId: string): Promise<void> {
        const service = this.cdi.getKellermeisterService();
        const wellKnown = [service.getCellarWorkId(), service.getAltglassId()];
        const cellars = (await service.getCellars()).filter((cellar) => !wellKnown.includes(cellar.getId())).length;
        const bottles = await service.countBottles();
        if (this.switchToChoose?.webId === webId) {
            this.switchToChoose = {...this.switchToChoose, cellars, bottles};
        }
    }

    private localDataSummary(): string {
        const {cellars, bottles} = this.switchToChoose ?? {cellars: null, bottles: null};
        if (cellars === null || bottles === null) {
            return "…";
        }
        return `${cellars} Keller und ${bottles} ${bottles === 1 ? "Flasche" : "Flaschen"}`;
    }

    private handleSwitchChoice(choice: IdentitySwitchChoice) {
        this.switchToChoose = null;
        this._switchResolve?.(choice);
        this._switchResolve = null;
    }

    private handleSwitchCancel() {
        this.switchToChoose = null;
        this._switchResolve?.(null);
        this._switchResolve = null;
    }

    private async handleWebIdOk() {
        const input = (this.webIdSelected === '__new__' ? this.webIdInput : this.webIdSelected).trim();
        if (!input) {
            this.webIdError = 'Bitte gib deine WebID ein.';
            return;
        }
        this.webIdLoading = true;
        this.webIdError = '';
        try {
            const webID = new URL(input);
            const profile = await this.cdi.getSolidService().getWebIDProfile(webID);
            if (profile) {
                const issuers = profile.getIssuerUrls();
                if (issuers.length === 0) {
                    this.webIdError = 'Dein WebID-Profil nennt keinen Anmeldedienst (solid:oidcIssuer).';
                    return;
                }
                this.saveWebIdToHistory(input);
                this.showWebIdDialog = false;
                // Choose the issuer FIRST: cancelling here must not leave an
                // identity-switch choice recorded below.
                const issuer = issuers.length === 1 ? issuers[0] : await this.chooseIssuer(issuers);
                if (!issuer) {
                    this._webIdResolve?.(null);
                    this._webIdResolve = null;
                    return;
                }
                // The chosen WebID is known here, BEFORE the OIDC redirect
                // navigates away — the only point where the choice is genuinely
                // in advance. Cancelling starts no login and touches nothing.
                if (!await this.chooseIdentitySwitchIfNeeded(input)) {
                    this._webIdResolve?.(null);
                    this._webIdResolve = null;
                    return;
                }
                // Keep the typed WebID across the OIDC redirect: it decides whose
                // Pod is used, whoever the identity provider authenticates.
                await this.cdi.getAppStateStore().setPendingLogin({webId: input});
                this._webIdResolve?.({profile, issuer});
                this._webIdResolve = null;
            } else {
                this.webIdError = `Kein WebID Profil Dokument gefunden. Ist "${input}" wirklich deine WebID?`;
            }
        } catch (e) {
            if (e instanceof TypeError) {
                this.webIdError = 'Ungültige URL. Bitte gib eine gültige WebID ein.';
            } else {
                this.webIdError = `Fehler beim Laden des WebID Profils.`;
            }
            console.log("handleWebIdOk: failed with error:", e);
        } finally {
            this.webIdLoading = false;
        }
    }

    /**
     * Adopt `webId` as this device's identity. For a different WebID, the user's
     * choice (made before the login flow, or asked now) decides whether the
     * local data is deleted or kept for the new identity. Returns whether the
     * session may be used.
     *
     * Either choice leaves in-memory holders stale — CDI's eagerly built
     * repositories, the cellar bootstrap promise, the service's cached read
     * models, the container registry — so the page is reloaded rather than
     * re-initialised by hand: the startup path is the one exercised on every
     * visit. Cancelling does NOT adopt the session: log out and keep the data.
     */
    private async adoptIdentity(webId: string, loginWebId: string): Promise<boolean> {
        const appState = this.cdi.getAppStateStore();
        const check = await this.cdi.getSwitchIdentity().check(webId);
        if (check.kind === "proceed") {
            // Drop any choice left over for a WebID that was never adopted
            // (e.g. the provider authenticated someone else), so it cannot
            // pre-empt the question for a real switch to that WebID later.
            if (await appState.getIdentitySwitchChoice()) {
                await appState.setIdentitySwitchChoice(null);
            }
            await this.cdi.getSwitchIdentity().switchTo(webId, loginWebId);
            return true;
        }
        const remembered = await appState.getIdentitySwitchChoice();
        const choice = remembered?.webId === webId
            ? remembered.choice
            : await this.chooseIdentitySwitch(webId, check.previousWebId);
        if (!choice) {
            await appState.setIdentitySwitchChoice(null);
            await this.abortLogin();
            return false;
        }
        try {
            await this.cdi.getSwitchIdentity().switchTo(webId, loginWebId, choice);
            await appState.setIdentitySwitchChoice(null);
        } catch (error) {
            // Deleting the local data can fail while another tab of the app
            // holds the local database open. Adopting the session anyway would
            // show the previous identity's data to the new one, so refuse and say why.
            console.error("adoptIdentity: switching the identity failed", error);
            alert(choice === "keep-pod"
                ? "Die lokalen Daten konnten nicht gelöscht werden. Bitte schliesse andere offene Tabs von Kellermeister und melde dich erneut an."
                : "Die lokalen Daten konnten nicht für die neue WebID übernommen werden. Bitte melde dich erneut an.");
            await this.abortLogin();
            return false;
        }
        // The switch recorded the data WebID; the typed one is no longer needed.
        await appState.setPendingLogin(null);
        window.location.reload();
        return false; // the reload takes over; do not continue with stale state
    }

    /**
     * Ask which data to keep for a WebID switch before it happens. Returns
     * whether to go ahead. The choice is remembered against that WebID so the
     * session-establishment check does not ask again after the OIDC redirect.
     */
    private async chooseIdentitySwitchIfNeeded(webId: string): Promise<boolean> {
        const check = await this.cdi.getSwitchIdentity().check(webId);
        if (check.kind === "proceed") {
            return true;
        }
        const choice = await this.chooseIdentitySwitch(webId, check.previousWebId);
        if (choice) {
            await this.cdi.getAppStateStore().setIdentitySwitchChoice({webId, choice});
        }
        return choice !== null;
    }

    private cellarIconName(cellarId: string): string {
        if (cellarId === this.cdi?.getKellermeisterService().getCellarWorkId()) {
            return "work";
        } else if (cellarId === this.cdi?.getKellermeisterService().getAltglassId()) {
            return "trash";
        } else {
            return "cellar";
        }
    }

    private cellarName(cellar: Cellar): string {
        if (cellar.getId() === this.cdi?.getKellermeisterService().getCellarWorkId()) {
            return "Eingang";
        } else {
            return cellar.getName() as string;
        }
    }

    private handleWebIdCancel() {
        this.showWebIdDialog = false;
        this._webIdResolve?.(null);
        this._webIdResolve = null;
    }

    private async handleCellarClick(cellarId: string) {
        // Every cellar — including the well-known cellarwork cellar — opens to its
        // normal bottle view. The cellarwork cellar's work display is a drill-in
        // from the "Kellerarbeit" action in the cellar view's header.
        Router.go(router.urlForName('cellar-page', {cellarId: cellarId}));
    }

    private async handleSyncClick(): Promise<void> {
        console.log("handleSyncClick: session info is logged in:", getDefaultSession().info.isLoggedIn);

        try {
            await this.cdi.getSyncCoordinator().requestSync("manual");
            if (shouldRememberSync(this.cdi.getSyncCoordinator().getStatus().state)) {
                // The run failed — typically offline. Remember it so coming back
                // online completes the sync the user asked for.
                await this.cdi.getPendingSync().remember();
            }
        } catch (error) {
            // The manual path only rejects with NotAuthenticatedError; a
            // logged-in run captures its own failures into the sync status
            // (surfaced by syncLabel() as "Fehler"). Pressing Sync while logged
            // out expresses the intent to sync, so remember it and start the
            // login flow — the sync itself runs post-login (see main.ts).
            if (syncFailureAction(error).kind === "login") {
                await this.cdi.getPendingSync().remember();
                await this.handleLoginClick();
            } else {
                console.warn("handleSyncClick: sync failed", error);
            }
        }
    }


    static get styles() {
        return [
            ...super.styles,
            css`
                header {
                    display: contents;
                }

                h1 {
                    position: fixed;
                    top: 10px;
                    left: 12px;
                    right: 12px;
                    height: 64px;
                    background-color: var(--km-bg);
                    backdrop-filter: blur(5px);
                    -webkit-backdrop-filter: blur(20px);
                    border-radius: 20px;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    color: var(--app-color-primary, #3A6B28);
                    font-family: var(--app-font-family-display);
                    font-style: italic;
                    font-size: 30px;
                    font-weight: 500;
                    z-index: 1000;
                }

                /* Spinner */
                .spinner {
                    width: 28px;
                    height: 28px;
                    border: 3px solid var(--km-border, #E4DFD7);
                    border-top-color: var(--app-color-primary, #3A6B28);
                    border-radius: 50%;
                    animation: spin 0.7s linear infinite;
                }

                @keyframes spin {
                    to { transform: rotate(360deg); }
                }

                /* Cellar grid layout (logged in) */
                .cellar-grid {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 20px;
                    padding: 24px 20px;
                }

                /* Login CTA section */
                .login-cta {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 32px 20px 20px;
                    gap: 8px;
                }

                .login-cta-label {
                    font-size: 13px;
                    font-weight: 500;
                    letter-spacing: 0.06em;
                    text-transform: uppercase;
                    color: var(--km-text-muted, #8A8278);
                }

                /* Intro section */
                .intro {
                    padding: 8px 20px 24px;
                    max-width: 600px;
                    margin: 0 auto;
                }

                .intro p {
                    font-size: 15px;
                    line-height: 1.75;
                    color: var(--app-primary-on-white-background, #8A8278);
                    margin-bottom: 20px;
                }

                .intro em {
                    font-style: italic;
                    color: var(--app-color-primary, #3A6B28);
                }

                .intro a {
                    color: var(--app-color-primary, #3A6B28);
                    font-weight: bold;
                    text-decoration: none;
                    border-bottom: 1px solid var(--km-border, #E4DFD7);
                }

                details {
                    border-top: 1px solid var(--km-border, #E4DFD7);
                    padding: 0;
                }

                details:last-of-type {
                    border-bottom: 1px solid var(--km-border, #E4DFD7);
                    margin-bottom: 20px;
                }

                summary {
                    font-size: 14px;
                    font-weight: 500;
                    color: var(--app-primary-on-white-background, #1A1917);
                    padding: 14px 4px;
                    cursor: pointer;
                    list-style: none;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    letter-spacing: 0.01em;
                }

                summary::after {
                    content: '+';
                    font-size: 18px;
                    font-weight: 300;
                    color: var(--km-text-muted, #8A8278);
                    transition: transform 0.2s ease;
                }

                details[open] summary::after {
                    transform: rotate(45deg);
                }

                details p {
                    padding: 0 4px 16px;
                    font-size: 14px;
                    line-height: 1.75;
                    color: var(--km-text-muted, #8A8278);
                }

                /* Dialog */
                .dialog-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(26, 25, 23, 0.5);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 2000;
                    backdrop-filter: blur(4px);
                }

                .dialog {
                    background: var(--km-surface, #fff);
                    border-radius: 16px;
                    border: 1px solid var(--km-border, #E4DFD7);
                    box-shadow: 0 20px 60px rgba(26, 25, 23, 0.15);
                    padding: 32px 28px 24px;
                    width: min(440px, 92vw);
                    color: var(--km-text, #1A1917);
                    display: flex;
                    flex-direction: column;
                    gap: 14px;
                }

                .dialog h2 {
                    font-family: var(--app-font-family-display, Georgia, serif);
                    font-size: 22px;
                    font-weight: 500;
                    font-style: italic;
                    color: var(--app-color-primary, #3A6B28);
                    margin: 0;
                    letter-spacing: 0.01em;
                }

                .dialog p {
                    margin: 0;
                    font-size: 14px;
                    color: var(--km-text-muted, #8A8278);
                    line-height: 1.6;
                }

                .dialog-select,
                .dialog-input {
                    width: 100%;
                    box-sizing: border-box;
                    padding: 10px 14px;
                    border-radius: 8px;
                    border: 1.5px solid var(--km-border, #E4DFD7);
                    background: var(--km-bg, #F7F5F1);
                    color: var(--km-text, #1A1917);
                    font-family: var(--app-font-family, 'DM Sans', sans-serif);
                    font-size: 16px;
                    outline: none;
                    transition: border-color 0.2s ease;
                }

                .dialog-select:focus,
                .dialog-input:focus {
                    border-color: var(--app-color-primary, #3A6B28);
                }

                .dialog-select:disabled,
                .dialog-input:disabled {
                    opacity: 0.5;
                }

                .dialog-error {
                    margin: 0;
                    font-size: 13px;
                    color: #b91c1c;
                }

                .dialog-actions {
                    display: flex;
                    justify-content: flex-end;
                    gap: 10px;
                    margin-top: 4px;
                }

                .dialog-btn {
                    padding: 10px 22px;
                    border-radius: 8px;
                    border: none;
                    font-family: var(--app-font-family, 'DM Sans', sans-serif);
                    font-size: 14px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: opacity 0.2s ease, transform 0.1s ease;
                    letter-spacing: 0.02em;
                }

                .dialog-btn:active {
                    transform: scale(0.97);
                }

                .dialog-btn:disabled {
                    opacity: 0.45;
                    cursor: not-allowed;
                }

                .dialog-btn-cancel {
                    background: var(--km-bg, #F7F5F1);
                    color: var(--km-text-muted, #8A8278);
                    border: 1px solid var(--km-border, #E4DFD7);
                }

                .dialog-btn-ok {
                    background: var(--app-color-primary, #3A6B28);
                    color: #fff;
                }

                .dialog-btn-ok:hover:not(:disabled) {
                    opacity: 0.85;
                }

                /* Switch dialog: two destructive options of equal weight. */
                .dialog-choice {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    padding: 12px;
                    border: 1px solid var(--km-border, #E4DFD7);
                    border-radius: 8px;
                }

                .dialog-btn-choice {
                    background: var(--km-surface, #fff);
                    color: var(--app-color-primary, #3A6B28);
                    border: 1px solid var(--app-color-primary, #3A6B28);
                }

                .dialog-btn-choice:hover {
                    opacity: 0.85;
                }

                .dialog .dialog-choice-hint {
                    margin: 0;
                    font-size: 13px;
                    color: var(--km-text-muted, #8A8278);
                }

                /* Issuer dialog: the full issuer URL under its host. */
                .dialog .dialog-choice-url {
                    font-family: var(--app-font-family-monospace);
                    font-size: 12px;
                    word-break: break-all;
                }

                /* Version info */
                .version-info {
                    display: flex;
                    flex-direction: row;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    padding: 20px;
                    color: var(--km-text-muted, #8A8278);
                }

                .version-label {
                    font-size: 11px;
                    font-weight: 500;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                }

                .version-number {
                    font-family: var(--app-font-family-monospace);
                    font-size: 11px;
                    opacity: 0.7;
                }

                /* Process image thumbnail */
                .process-img {
                    display: block;
                    max-width: 100%;
                    width: 100%;
                    border-radius: 8px;
                    margin-top: 10px;
                    cursor: zoom-in;
                    transition: opacity 0.15s ease;
                }

                .process-img:hover {
                    opacity: 0.85;
                }

                /* Lightbox overlay */
                .lightbox-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(26, 25, 23, 0.88);
                    z-index: 3000;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: zoom-out;
                    backdrop-filter: blur(6px);
                    -webkit-backdrop-filter: blur(6px);
                }

                .lightbox-img {
                    max-width: 95vw;
                    max-height: 95vh;
                    object-fit: contain;
                    border-radius: 8px;
                    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.5);
                }

                .gif-responsive {
                    width: 100%;
                    max-width: 430px;
                    height: auto;
                }
            `
        ];
    }

}

declare global {
    interface HTMLElementTagNameMap {
        'landing-page': LandingPage;
    }
}