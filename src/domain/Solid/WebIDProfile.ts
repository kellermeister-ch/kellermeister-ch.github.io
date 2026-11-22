/*
 * Class representing a WebID Profile Document according to https://solid.github.io/webid-profile/
 */
export class WebIDProfile {

    private oidcIssuers: URL[] = new Array();
    private storageUrls: URL[] = new Array();
    private inboxUrls: URL[] = new Array();

    constructor(oidcIssuerUrls: string[], storageUrls: string[], inboxUrls: string[]) {
        if (oidcIssuerUrls) {
            // A profile may list the same issuer more than once (possibly with
            // and without a trailing slash); keep the first of each, in order.
            const seen = new Set<string>();
            for (const url of oidcIssuerUrls) {
                const issuer = new URL(url);
                if (!seen.has(issuer.href)) {
                    seen.add(issuer.href);
                    this.oidcIssuers.push(issuer);
                }
            }
        }
        if (storageUrls) {
            this.storageUrls = storageUrls.map(url => new URL(url));
        }
        if (inboxUrls) {
            this.inboxUrls = inboxUrls.map(url => new URL(url));
        }
    }


    /**
     * Get the distinct oidcIssuer entries from the WebID profile, in profile order.
     */
    getIssuerUrls(): URL[] {
        return this.oidcIssuers;
    }

    getStorageUrls(): URL[] {
        return this.storageUrls;
    }

    getInboxUrl(): URL[] {
        return this.inboxUrls;
    }

}