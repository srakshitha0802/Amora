import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { app } from '../api/index.ts';

let server: http.Server;
let baseUrl: string;

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe('Amora.co Backend API', () => {
  it('GET /api/health and GET /health return ok status and catalog count', async () => {
    for (const route of ['/api/health', '/health', '/api?__path=health']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.status, 'ok');
      assert.equal(body.brand, 'Amora.co');
      assert.ok(body.catalogCount > 0);
      assert.equal(typeof body.geminiConfigured, 'boolean');
    }
  });

  it('OPTIONS preflight returns 204 with CORS headers', async () => {
    const res = await fetch(`${baseUrl}/api/quotations`, { method: 'OPTIONS' });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
  });

  it('GET /api/products returns catalog and supports bulk/personal/search filtering', async () => {
    const allRes = await fetch(`${baseUrl}/api/products`);
    assert.equal(allRes.status, 200);
    const allData = await allRes.json();
    assert.ok(allData.count >= 50);
    assert.equal(allData.products.length, allData.count);

    const bulkRes = await fetch(`${baseUrl}/api/products?mode=bulk`);
    assert.equal(bulkRes.status, 200);
    const bulkData = await bulkRes.json();
    assert.ok(bulkData.count > 0);
    assert.ok(bulkData.count < allData.count);

    const personalRes = await fetch(`${baseUrl}/api/products?mode=personal`);
    assert.equal(personalRes.status, 200);
    const personalData = await personalRes.json();
    assert.ok(personalData.count > 0);

    const searchRes = await fetch(`${baseUrl}/api/products?search=onboarding`);
    assert.equal(searchRes.status, 200);
    const searchData = await searchRes.json();
    assert.ok(
      searchData.products.some((p: { id: string }) => p.id === 'executive-onboarding-kit')
    );
  });

  it('POST /api/quotations creates a quotation ticket using real catalog prices & finish adders', async () => {
    const res = await fetch(`${baseUrl}/api/quotations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Northstar Labs',
        contactNumber: '+91 9876543210',
        email: 'procurement@northstar.example',
        products: ['Executive Onboarding Welcome Kit'],
        quantity: 50,
        finish: 'UV Print',
        requirements: 'Matte gold logo on box lid',
        deliveryLocation: 'Mumbai, Maharashtra',
        artworkFileName: 'logo.svg',
      }),
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.ok(data.ticket);
    assert.match(data.ticket.ticketId, /^AMR-\d{4}-\d{4}$/);
    assert.equal(data.ticket.quantity, 50);
    assert.equal(data.ticket.tierName, 'Starter Studio (36–74 pcs)');
    // Executive Onboarding Welcome Kit is ₹1199 + ₹25 UV Print = ₹1224
    assert.equal(data.ticket.estimatedPerUnit, 1224);
    assert.equal(data.ticket.estimatedTotalRange.low, Math.round(1224 * 50 * 0.92));
    assert.equal(data.ticket.estimatedTotalRange.high, Math.round(1224 * 50 * 1.08));
    assert.equal(data.ticket.artworkFileName, 'logo.svg');
  });

  it('POST /api/quotations applies volume discounts and short-name aliases accurately', async () => {
    const growthRes = await fetch(`${baseUrl}/api/quotations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Acme Corp',
        contactNumber: '9999999999',
        email: 'ops@acme.example',
        products: ['Hook Leather Keychain'],
        quantity: 100,
        finish: 'Screen Print',
        deliveryLocation: 'Pune',
      }),
    });
    assert.equal(growthRes.status, 201);
    const growthData = await growthRes.json();
    assert.equal(growthData.ticket.tierName, 'Growth Team (75–199 pcs)');
    // Hook Leather Keychain ₹129 + ₹0 Screen Print * 0.9 = 116.1 -> 116
    assert.equal(growthData.ticket.estimatedPerUnit, 116);

    const enterpriseRes = await fetch(`${baseUrl}/api/quotations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Global Tech',
        contactNumber: '9999999999',
        email: 'ops@globaltech.example',
        products: ['Custom Printed Coffee Mug'],
        quantity: 250,
        finish: 'Laser Engraving',
        deliveryLocation: 'Bengaluru',
      }),
    });
    assert.equal(enterpriseRes.status, 201);
    const enterpriseData = await enterpriseRes.json();
    assert.equal(enterpriseData.ticket.tierName, 'Enterprise Run (200+ pcs)');
    // Coffee Mug ₹199 + ₹35 Laser Engraving = 234 * 0.82 = 191.88 -> 192
    assert.equal(enterpriseData.ticket.estimatedPerUnit, 192);
  });

  it('POST /api/quotations enforces MOQ 36+, required fields, valid email, and JSON errors', async () => {
    const lowMoqRes = await fetch(`${baseUrl}/api/quotations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Small Order',
        contactNumber: '9876543210',
        email: 'test@example.com',
        products: ['Custom Printed Coffee Mug'],
        quantity: 35,
        deliveryLocation: 'Kalyan',
      }),
    });
    assert.equal(lowMoqRes.status, 400);
    const lowMoqBody = await lowMoqRes.json();
    assert.match(lowMoqBody.error, /36/);

    const badEmailRes = await fetch(`${baseUrl}/api/quotations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Bad Email',
        contactNumber: '9876543210',
        email: 'not-an-email',
        products: ['Custom Printed Coffee Mug'],
        quantity: 40,
        deliveryLocation: 'Kalyan',
      }),
    });
    assert.equal(badEmailRes.status, 400);

    const malformedJsonRes = await fetch(`${baseUrl}/api/quotations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(malformedJsonRes.status, 400);
    const malformedBody = await malformedJsonRes.json();
    assert.match(malformedBody.error, /Invalid JSON/);
  });

  it('POST /api/stylist handles missing API key and input validation cleanly', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    try {
      delete process.env.GEMINI_API_KEY;
      const noKeyRes = await fetch(`${baseUrl}/api/stylist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Suggest a welcome kit' }),
      });
      assert.equal(noKeyRes.status, 503);
      const noKeyBody = await noKeyRes.json();
      assert.match(noKeyBody.error, /Gemini API key/);

      process.env.GEMINI_API_KEY = 'test-dummy-key';
      const emptyMsgRes = await fetch(`${baseUrl}/api/stylist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: '   ' }),
      });
      assert.equal(emptyMsgRes.status, 400);

      const tooLongMsgRes = await fetch(`${baseUrl}/api/stylist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'a'.repeat(2001) }),
      });
      assert.equal(tooLongMsgRes.status, 400);
    } finally {
      if (prevKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });

  it('returns JSON 404 for unknown /api routes', async () => {
    const res = await fetch(`${baseUrl}/api/nonexistent-route`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, 'API route not found.');
  });
});
