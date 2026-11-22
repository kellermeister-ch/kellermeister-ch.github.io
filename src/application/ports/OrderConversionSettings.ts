/**
 * Device-local settings for the order conversion service.
 *
 * Holds the optional API key sent with every conversion request. A port so the
 * profile page and {@link OrderConversionService} implementations never touch
 * the underlying storage directly. The key is a device setting: it is never
 * written to the Pod or synchronized.
 */
export interface OrderConversionSettings {

    /** The configured API key, or `null` when none is set. */
    getApiKey(): string | null;

    /**
     * Save the API key. Surrounding whitespace is trimmed; `null` or a blank
     * value removes the key.
     */
    setApiKey(key: string | null): void;
}
