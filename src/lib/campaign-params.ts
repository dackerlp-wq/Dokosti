const CAMPAIGN_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_id", "utm_content", "utm_term"];

export function copyCampaignParams(source: URLSearchParams, target: URLSearchParams) {
  for (const key of CAMPAIGN_KEYS) {
    const value = source.get(key);
    if (value && /^[a-z0-9_-]{1,80}$/i.test(value)) target.set(key, value);
  }
}
