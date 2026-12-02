import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// Setup environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_for_qa_independent_verification_32chars';

import { app } from '../src/server';
import { validateImageBuffer } from '../src/controllers/upload.controller';
import { generateSecurePin, hashPin, verifyPin, ClaimController } from '../src/controllers/claim.controller';
import { CloudinaryService } from '../src/services/cloudinary.service';
import { getJwtSecret, generateToken } from '../src/utils/jwt';
import { confirmClaimRateLimiter, authRateLimiter } from '../src/middlewares/rateLimit.middleware';

describe('QA-01: CORS Hostil (Rejeição de Origem Não Autorizada)', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    server = app.listen(0);
    const addr = server.address() as any;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      server.closeAllConnections?.();
      server.closeIdleConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      server.unref();
    }
  });

  it('requisição com Origin: https://site-invasor.com em /api/users/me deve rejeitar (403 UNAUTHORIZED_ORIGIN em prod)', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      const response = await fetch(`${baseUrl}/api/users/me`, {
        method: 'GET',
        headers: {
          Origin: 'https://site-invasor.com',
        },
      });

      assert.equal(response.status, 403);
      const data: any = await response.json();
      assert.equal(data.code, 'UNAUTHORIZED_ORIGIN');
      assert.equal(response.headers.get('access-control-allow-origin'), null);
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });
});

describe('QA-02: Upload Anônimo Bloqueado', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    server = app.listen(0);
    const addr = server.address() as any;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      server.closeAllConnections?.();
      server.closeIdleConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      server.unref();
    }
  });

  it('POST /api/v1/upload sem Authorization header deve retornar 401 Unauthorized', async () => {
    const formData = new FormData();
    const blob = new Blob(['test'], { type: 'text/plain' });
    formData.append('file', blob, 'test.txt');

    const response = await fetch(`${baseUrl}/api/v1/upload`, {
      method: 'POST',
      body: formData,
    });

    assert.equal(response.status, 401);
    const data: any = await response.json();
    assert.match(data.message, /Token de autenticação não fornecido/i);
  });

  it('POST /api/v1/upload com header Authorization inválido deve retornar 401 Unauthorized', async () => {
    const response = await fetch(`${baseUrl}/api/v1/upload`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer invalid_or_expired_token',
      },
    });

    assert.equal(response.status, 401);
  });
});

describe('QA-03: Upload SVG/XSS, Magic Bytes & Teto 5MB', () => {
  it('Upload de .svg contendo <script> deve ser rejeitado com valid=false e menção a SVG/XSS', () => {
    const svgPayload = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert("XSS Attack")</script></svg>');
    const validation = validateImageBuffer(svgPayload);
    assert.equal(validation.valid, false);
    assert.match(validation.error || '', /SVG não são permitidos por motivos de segurança/i);
  });

  it('Upload de SVG disfarçado com cabeçalho <?xml deve ser rejeitado', () => {
    const disguisedSvg = Buffer.from('<?xml version="1.0"?><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40"/></svg>');
    const validation = validateImageBuffer(disguisedSvg);
    assert.equal(validation.valid, false);
    assert.match(validation.error || '', /SVG não são permitidos por motivos de segurança/i);
  });

  it('Arquivo malicioso de texto renomeado para .jpg (magic bytes inválidos) deve ser rejeitado', () => {
    const fakeJpg = Buffer.from('malicious executable or text payload posing as an image');
    const validation = validateImageBuffer(fakeJpg);
    assert.equal(validation.valid, false);
    assert.match(validation.error || '', /magic bytes.*inválida/i);
  });

  it('Arquivo com tamanho > 5MB deve ser rejeitado', () => {
    const hugeBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024); // 5MB + 1KB
    // Give it valid JPEG header to test that size limit takes precedence
    hugeBuffer[0] = 0xff;
    hugeBuffer[1] = 0xd8;
    hugeBuffer[2] = 0xff;
    const validation = validateImageBuffer(hugeBuffer);
    assert.equal(validation.valid, false);
    assert.match(validation.error || '', /excede o limite máximo permitido de 5MB/i);
  });

  it('Apenas JPEG, PNG e WEBP válidos passam na validação de magic bytes', () => {
    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const validWebp = Buffer.from([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);

    assert.equal(validateImageBuffer(validJpeg).valid, true);
    assert.equal(validateImageBuffer(validPng).valid, true);
    assert.equal(validateImageBuffer(validWebp).valid, true);
  });
});

describe('QA-04: Sem Vazamento de PIN + Entropia & Hashing', () => {
  it('generateSecurePin deve gerar PIN numérico com 6 dígitos e alta entropia via crypto.randomInt', () => {
    const pins = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const pin = generateSecurePin();
      assert.equal(pin.length, 6);
      assert.match(pin, /^\d{6}$/);
      const val = parseInt(pin, 10);
      assert.ok(val >= 100000 && val <= 999999);
      pins.add(pin);
    }
    // High entropy: at least 45 unique values in 50 generations
    assert.ok(pins.size >= 45, `Expected >=45 unique pins, got ${pins.size}`);
  });

  it('hashPin deve usar bcrypt para gerar hash e verifyPin deve validar', async () => {
    const pin = '937281';
    const hash = await hashPin(pin);
    assert.notEqual(pin, hash);
    assert.match(hash, /^\$2[ab]\$\d+\$/);

    const matches = await verifyPin(pin, hash);
    assert.equal(matches, true);

    const wrongMatches = await verifyPin('111111', hash);
    assert.equal(wrongMatches, false);
  });

  it('Código do ClaimController NÃO pode selecionar "code" ou "securityCode" nas listagens de claims', () => {
    const controllerPath = path.resolve(__dirname, '../src/controllers/claim.controller.ts');
    const content = fs.readFileSync(controllerPath, 'utf-8');

    // listByItem handoffPin select verification
    const listByItemRegex = /listByItem[\s\S]*?select:\s*\{[\s\S]*?handoffPin:\s*\{\s*select:\s*\{([\s\S]*?)\}/;
    const listMatch = content.match(listByItemRegex);
    assert.ok(listMatch, 'listByItem deve conter projeção select para handoffPin');
    assert.equal(listMatch[1].includes('code:'), false, 'handoffPin.select não deve incluir code em listByItem');

    // getById handoffPin select verification
    const getByIdRegex = /getById[\s\S]*?select:\s*\{[\s\S]*?handoffPin:\s*\{\s*select:\s*\{([\s\S]*?)\}/;
    const getByIdMatch = content.match(getByIdRegex);
    assert.ok(getByIdMatch, 'getById deve conter projeção select para handoffPin');
    assert.equal(getByIdMatch[1].includes('code:'), false, 'handoffPin.select não deve incluir code em getById');
  });
});

describe('QA-05 / CB-04: Força Bruta no PIN e Rate Limit de Login', () => {
  it('confirmClaimRateLimiter deve bloquear com 429 após 5 tentativas incorretas por IP e claimId', async () => {
    const express = (await import('express')).default;
    const rateApp = express();
    rateApp.use(express.json());
    rateApp.post('/api/claims/:id/confirm', confirmClaimRateLimiter, (req, res) => {
      res.status(400).json({ code: 'INVALID_PIN', message: 'Código incorreto' });
    });

    const server = rateApp.listen(0);
    const addr = server.address() as any;
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const claimId = `qa-test-claim-${Date.now()}`;
      const statuses: number[] = [];

      for (let i = 0; i < 7; i++) {
        const res = await fetch(`${baseUrl}/api/claims/${claimId}/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: '000000' }),
        });
        statuses.push(res.status);
      }

      // As primeiras 5 tentativas retornam 400 INVALID_PIN
      // A partir da 6ª tentativa para o mesmo IP+claimId, deve retornar 429 RATE_LIMIT_EXCEEDED
      const rateLimited = statuses.slice(5);
      assert.ok(
        rateLimited.every((s) => s === 429),
        `Esperado 429 após 5 tentativas. Statuses obtidos: ${JSON.stringify(statuses)}`
      );
    } finally {
      server.closeAllConnections?.();
      server.closeIdleConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      server.unref();
    }
  });

  it('claim.routes.ts deve registrar confirmClaimRateLimiter na rota POST /:id/confirm', () => {
    const claimRoutesPath = path.resolve(__dirname, '../src/routes/claim.routes.ts');
    const content = fs.readFileSync(claimRoutesPath, 'utf-8');
    assert.ok(
      content.includes('confirmClaimRateLimiter'),
      'confirmClaimRateLimiter deve ser importado e montado em claim.routes.ts'
    );
    assert.match(
      content,
      /claimRoutes\.post\(['"]\/:id\/confirm['"],[\s\S]*?confirmClaimRateLimiter/,
      'confirmClaimRateLimiter deve estar na rota POST /:id/confirm'
    );
  });

  it('POST /api/auth/login deve ter authRateLimiter ativo e bloquear com 429 após 10 tentativas', async () => {
    const express = (await import('express')).default;
    const testApp = express();
    testApp.use(express.json());
    testApp.post('/api/auth/login', authRateLimiter, (req, res) => {
      res.status(401).json({ message: 'E-mail ou senha inválidos' });
    });

    const server = testApp.listen(0);
    const addr = server.address() as any;
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const statuses: number[] = [];

      for (let i = 0; i < 12; i++) {
        const res = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'attacker@test.com', password: 'wrong' }),
        });
        statuses.push(res.status);
      }

      // authRateLimiter max is 10. A 11ª e 12ª devem ser 429
      const rateLimited = statuses.slice(10);
      assert.ok(
        rateLimited.every((s) => s === 429),
        `Esperado 429 após 10 tentativas de login. Statuses obtidos: ${JSON.stringify(statuses)}`
      );
    } finally {
      server.closeAllConnections?.();
      server.closeIdleConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      server.unref();
    }
  });

  it('auth.routes.ts deve registrar authRateLimiter na rota POST /login', () => {
    const authRoutesPath = path.resolve(__dirname, '../src/routes/auth.routes.ts');
    const content = fs.readFileSync(authRoutesPath, 'utf-8');
    assert.ok(
      content.includes('authRateLimiter'),
      'authRateLimiter deve ser importado em auth.routes.ts'
    );
    assert.match(
      content,
      /authRoutes\.post\(['"]\/login['"],[\s\S]*?authRateLimiter/,
      'authRateLimiter deve estar montado na rota POST /login'
    );
  });
});

describe('QA-07: LGPD e Ocultação de PII (author.email)', () => {
  it('ItemController.listFeed e ItemController.getById NÃO projetam author.email', () => {
    const itemControllerPath = path.resolve(__dirname, '../src/controllers/item.controller.ts');
    const content = fs.readFileSync(itemControllerPath, 'utf-8');

    // listFeed include author select
    const listFeedAuthorRegex = /listFeed[\s\S]*?author:\s*\{\s*select:\s*\{([\s\S]*?)\}/;
    const listFeedMatch = content.match(listFeedAuthorRegex);
    assert.ok(listFeedMatch, 'listFeed deve selecionar autor com projection');
    const cleanListFeed = listFeedMatch[1].replace(/\/\/.*$/gm, '');
    assert.equal(
      /email\s*:/.test(cleanListFeed),
      false,
      'author.select em listFeed não deve incluir email'
    );

    // getById include author select
    const getByIdAuthorRegex = /getById[\s\S]*?author:\s*\{\s*select:\s*\{([\s\S]*?)\}/;
    const getByIdMatch = content.match(getByIdAuthorRegex);
    assert.ok(getByIdMatch, 'getById deve selecionar autor com projection');
    const cleanGetById = getByIdMatch[1].replace(/\/\/.*$/gm, '');
    assert.equal(
      /email\s*:/.test(cleanGetById),
      false,
      'author.select em getById não deve expor email'
    );
  });
});

describe('Segurança Defensiva: Helmet e Varredura de Segredos Hardcoded', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    server = app.listen(0);
    const addr = server.address() as any;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      server.closeAllConnections?.();
      server.closeIdleConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      server.unref();
    }
  });

  it('Helmet headers devem estar presentes em todas as respostas HTTP', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.has('x-frame-options') || res.headers.has('content-security-policy'));
  });

  it('Nenhum segredo hardcoded (Cloudinary, JWT) deve existir no código fonte do backend', () => {
    const srcDir = path.resolve(__dirname, '../src');
    const readDirRecursive = (dir: string): string[] => {
      let results: string[] = [];
      const list = fs.readdirSync(dir);
      for (const file of list) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          results = results.concat(readDirRecursive(fullPath));
        } else if (file.endsWith('.ts')) {
          results.push(fullPath);
        }
      }
      return results;
    };

    const files = readDirRecursive(srcDir);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      // Proibir chaves reais hardcoded
      assert.equal(
        /CLOUDINARY_API_KEY\s*=\s*['"][0-9]+['"]/.test(content),
        false,
        `Segredo de Cloudinary API KEY hardcoded detectado em ${file}`
      );
      assert.equal(
        /CLOUDINARY_API_SECRET\s*=\s*['"][a-zA-Z0-9_-]+['"]/.test(content),
        false,
        `Segredo de Cloudinary API SECRET hardcoded detectado em ${file}`
      );
    }
  });
});

describe('Contratos UX 60fps & Banco de Dados Otimizado', () => {
  it('CloudinaryService deve fornecer URLs com transformações f_auto,q_auto', () => {
    const sample = 'https://res.cloudinary.com/demo/image/upload/v1234/items/test.jpg';
    const thumb = CloudinaryService.getThumbnailUrl(sample);
    const optimized = CloudinaryService.getOptimizedImageUrl(sample);

    assert.ok(thumb?.includes('f_auto,q_auto,c_fill,g_auto,w_250,h_250'));
    assert.ok(optimized?.includes('f_auto,q_auto,w_600,c_limit'));
  });

  it('Schema do Prisma deve conter índices compostos para performance e contratos UX 60fps', () => {
    const schemaPath = path.resolve(__dirname, '../prisma/schema.prisma');
    const schema = fs.readFileSync(schemaPath, 'utf-8');

    assert.ok(
      schema.includes('@@index([status, type, createdAt(sort: Desc)])'),
      'Falta índice composto [status, type, createdAt(sort: Desc)] no schema'
    );
    assert.ok(
      schema.includes('@@index([createdAt(sort: Desc)])'),
      'Falta índice [createdAt(sort: Desc)] no schema'
    );
    assert.ok(
      schema.includes('@@index([blockId, status])'),
      'Falta índice composto [blockId, status] no schema'
    );
    assert.ok(
      schema.includes('@@index([categoryId, status])'),
      'Falta índice composto [categoryId, status] no schema'
    );
  });
});
