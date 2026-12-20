// Honest optional availability helper for Business Name Generator
// Never invents availability status; only reports RDAP confirmation when explicitly returned.

export type RdapLookupStatus = 'idle' | 'checking' | 'registered' | 'unregistered_rdap' | 'unverified';

export interface RdapDomainCheckResult {
  domain: string;
  status: RdapLookupStatus;
  message: string;
  source: string;
}

export async function checkDotComAvailabilityViaRdap(domainSlug: string): Promise<RdapDomainCheckResult> {
  const cleanSlug = domainSlug.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 63);
  const domain = `${cleanSlug || 'brand'}.com`;

  if (!cleanSlug || cleanSlug.length < 2) {
    return {
      domain,
      status: 'unverified',
      message: 'Domain label too short; availability has not been verified.',
      source: 'None',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(`https://rdap.verisign.com/com/v1/domain/${encodeURIComponent(domain)}`, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/rdap+json, application/json' },
    });

    if (res.status === 200) {
      return {
        domain,
        status: 'registered',
        message: `${domain} is confirmed registered in the Verisign .com RDAP registry.`,
        source: 'rdap.verisign.com',
      };
    }

    if (res.status === 404) {
      return {
        domain,
        status: 'unregistered_rdap',
        message: `No active registration record found for ${domain} via Verisign RDAP. Confirm directly with a registrar before purchase.`,
        source: 'rdap.verisign.com',
      };
    }

    return {
      domain,
      status: 'unverified',
      message: `Registry returned HTTP ${res.status}. Domain availability has not been verified.`,
      source: 'rdap.verisign.com',
    };
  } catch {
    return {
      domain,
      status: 'unverified',
      message:
        'Automated RDAP lookup could not complete from this browser/network. Availability has not been verified — use the direct registrar search links below.',
      source: 'Unavailable',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export interface AvailabilitySearchLinks {
  icannLookup: string;
  namecheapDomainSearch: string;
  instagramProfile: string;
  xProfile: string;
  tiktokProfile: string;
  youtubeSearch: string;
  wipoTrademark: string;
  usptoTrademark: string;
}

export function buildAvailabilitySearchLinks(businessName: string, domainSlug: string): AvailabilitySearchLinks {
  const cleanSlug = domainSlug.toLowerCase().replace(/[^a-z0-9]/g, '') || 'brand';
  const encodedName = encodeURIComponent(businessName.trim());

  return {
    icannLookup: `https://lookup.icann.org/en/lookup?name=${encodeURIComponent(`${cleanSlug}.com`)}`,
    namecheapDomainSearch: `https://www.namecheap.com/domains/registration/results/?domain=${encodeURIComponent(`${cleanSlug}.com`)}`,
    instagramProfile: `https://www.instagram.com/${encodeURIComponent(cleanSlug)}/`,
    xProfile: `https://x.com/${encodeURIComponent(cleanSlug)}`,
    tiktokProfile: `https://www.tiktok.com/@${encodeURIComponent(cleanSlug)}`,
    youtubeSearch: `https://www.youtube.com/results?search_query=${encodedName}`,
    wipoTrademark: `https://branddb.wipo.int/en/quicksearch/brand?q=${encodedName}`,
    usptoTrademark: `https://tmsearch.uspto.gov/search/search-results`,
  };
}
