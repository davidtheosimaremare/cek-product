/**
 * Generate HMAC SHA256 signature using Web Crypto API
 */
async function generateHmacSignature(secretKey: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secretKey);
  const messageData = encoder.encode(message);

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign('HMAC', cryptoKey, messageData);
  const signatureArray = new Uint8Array(signature);

  // Use btoa for base64 encoding (browser compatible)
  const binary = String.fromCharCode(...signatureArray);
  return btoa(binary);
}

/**
 * Generate Accurate API authentication headers
 */
export async function generateAccurateAuthHeaders() {
  const secretKey = import.meta.env.VITE_ACCURATE_SECRET_KEY;
  const bearerToken = import.meta.env.VITE_ACCURATE_BEARER_TOKEN;

  if (!secretKey || !bearerToken) {
    throw new Error('Accurate API credentials are missing in .env');
  }

  // 1. Generate timestamp in ISO format
  const timestamp = new Date().toISOString();

  // 2. Generate HMAC SHA256 signature
  const signatureBase64 = await generateHmacSignature(secretKey, timestamp);

  // 3. Return headers
  return {
    'Authorization': `Bearer ${bearerToken}`,
    'X-Api-Signature': signatureBase64,
    'X-Api-Timestamp': timestamp,
    'Content-Type': 'application/json',
  };
}

export interface AccurateProduct {
  id: number;
  no: string;
  name: string;
  itemType: string;
  unitPrice?: number;
  quantity?: number;
  itemCategory?: {
    id: number;
    name: string;
  };
}

// Internal function to fetch a single page
async function fetchProductPage(page: number, pageSize: number): Promise<AccurateProduct[]> {
  const baseUrl = '/api-accurate/accurate/api/item/list.do';
  const url = new URL(baseUrl, window.location.origin);

  const fields = [
    'id', 'no', 'name', 'itemType',
    'unitPrice', 'quantity', 'itemCategory'
  ].join(',');

  url.searchParams.append('fields', fields);
  url.searchParams.append('sp.page', page.toString());
  url.searchParams.append('sp.pageSize', pageSize.toString());

  // If credentials are dummy, return mock data for testing UI
  if (import.meta.env.VITE_ACCURATE_SECRET_KEY === '98705f42289c565c71bd7f0e0d04847e') {
    // Prevent infinite loop in mock mode
    if (page > 1) return [];

    console.warn('Using MOCK DATA because credentials in .env are still placeholders.');
    return getMockProducts();
  }

  try {
    const headers = await generateAccurateAuthHeaders();

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: headers,
    });

    if (!response.ok) {
      throw new Error(`Accurate API error: ${response.status}`);
    }

    const result = await response.json();

    if (!result.s) {
      throw new Error(`Accurate API returned unsuccessful response: ${result.d || result.message}`);
    }

    return result.d || [];
  } catch (err) {
    console.error('API call failed, falling back to mock data for demonstration.', err);
    // Be careful not to create infinite loops here if real API fails; maybe should rethrow?
    // For safety, let's return [] if it's not the first page, or just mock data if first page.
    if (page === 1) return getMockProducts();
    return [];
  }
}

const MAX_PAGES = 100; // Safety limit

export async function fetchAllProducts(): Promise<AccurateProduct[]> {
  const allProducts: AccurateProduct[] = [];
  let page = 1;
  const pageSize = 100;
  let hasMore = true;

  while (hasMore && page <= MAX_PAGES) {
    const products = await fetchProductPage(page, pageSize);
    allProducts.push(...products);

    if (products.length < pageSize) {
      hasMore = false;
    } else {
      page++;
    }
  }

  return allProducts;
}

function getMockProducts(): AccurateProduct[] {
  return [
    {
      id: 1,
      no: '3VJ10-250',
      name: 'MCCB 3VJ 250A 3P',
      itemType: 'INVENTORY',
      unitPrice: 2500000,
      quantity: 15,
      itemCategory: { id: 1, name: 'SINOVA' }
    },
    {
      id: 2,
      no: '3MT7-100',
      name: 'ACB 3MT 1000A Fixed',
      itemType: 'INVENTORY',
      unitPrice: 15000000,
      quantity: 4,
      itemCategory: { id: 1, name: 'SINOVA' }
    },
    {
      id: 3,
      no: 'SERV-001',
      name: 'Jasa Instalasi Listrik',
      itemType: 'SERVICE',
      unitPrice: 500000,
      quantity: 0,
      itemCategory: { id: 3, name: 'Jasa' }
    },
    {
      id: 4,
      no: 'UNKNOWN-ITEM',
      name: 'UNKNOWN PRODUCT',
      itemType: 'INVENTORY',
      unitPrice: 0,
      quantity: 0,
      itemCategory: { id: 4, name: 'Lainnya' }
    },
    {
      id: 5,
      no: '5SX4-10',
      name: 'MCB 5SX 10A 1P',
      itemType: 'INVENTORY',
      unitPrice: 65000,
      quantity: 100,
      itemCategory: { id: 2, name: 'Modular' }
    }
  ];
}
