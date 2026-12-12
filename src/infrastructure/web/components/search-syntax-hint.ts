import {css, html, LitElement} from "lit";
import {customElement} from "lit/decorators.js";

/**
 * The special text-filter queries, as shown below every search overlay's input.
 * Keep in sync with `ProductFilter` (`bis <year>`, `top <N>`, `<min> - <max>`).
 */
const BIS_EXAMPLE = '"bis 2026"';
const TOP_EXAMPLE = '"top 3"';
const PRICE_EXAMPLE = '"20-30"';

/** Plain-text hint, also used as the search inputs' `aria-description`. */
export const SEARCH_SYNTAX_HINT = `${BIS_EXAMPLE} für Trinkfenster, ${TOP_EXAMPLE} für Rating, ${PRICE_EXAMPLE} für Preis`;

/** Muted hint explaining the special search syntax. */
@customElement("search-syntax-hint")
class SearchSyntaxHint extends LitElement {

    static styles = css`
        :host {
            display: block;
            margin-top: 8px;
            padding: 0 2px;
            font-family: var(--app-font-family, 'DM Sans', sans-serif);
            font-size: 12px;
            line-height: 1.5;
            color: var(--km-text-muted, #8A8278);
        }

        /* Keep each example with its label; wrap only between items. */
        .item {
            white-space: nowrap;
        }

        .example {
            font-weight: 600;
            color: var(--km-text, #1A1917);
        }
    `;

    render() {
        return html`<span class="item"><span class="example">${BIS_EXAMPLE}</span> für Trinkfenster,</span> <span class="item"><span class="example">${TOP_EXAMPLE}</span> für Rating,</span> <span class="item"><span class="example">${PRICE_EXAMPLE}</span> für Preis</span>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "search-syntax-hint": SearchSyntaxHint;
    }
}
