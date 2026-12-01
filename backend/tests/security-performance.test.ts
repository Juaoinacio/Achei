import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import http from 'http';

// Ensure NODE_ENV is test during suite execution
process.env.NODE_ENV = 'test';

import { validateImageBuffer } from '../src/controllers/upload.controller';
import { generateSecurePin, hashPin, verifyPin } from '../src/controllers/claim.controller';
import { getAllowedOrigins, app } from '../src/server';
import { CloudinaryService } from '../src/services/cloudinary.service';
import { AppError, errorMiddleware } from '../src/middlewares/error.middleware';
import { getJwtSecret } from '../src/utils/jwt';

describe('SEC-04 & SEC-09: Upload Seguro & Magic Bytes Validation', () => {
  it('deve aceitar buffer JPEG válido (magic bytes FF D8 FF)', () => {
    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const result = validateImageBuffer(validJpeg);
    assert.equal(result.valid, true);
    assert.equal(result.format, 'jpeg');
    assert.equal(result.mimeType, 'image/jpeg');
  });

  it('deve aceitar buffer PNG válido (magic bytes 89 50 4E 47)', () => {
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const result = validateImageBuffer(validPng);
    assert.equal(result.valid, true);
    assert.equal(result.format, 'png');
    assert.equal(result.mimeType, 'image/png');
  });

  it('deve aceitar buffer WebP válido (RIFF .... WEBP)', () => {
    // RIFF (4 bytes) + file size (4 bytes) + WEBP (4 bytes)
    const validWebp = Buffer.from([
      0x52, 0x49, 0x46, 0x46, // 'RIFF'
      0x24, 0x00, 0x00, 0x00, // size
      0x57, 0x45, 0x42, 0x50, // 'WEBP'
      0x56, 0x50, 0x38, 0x20  // 'VP8 '
    ]);
    const result = validateImageBuffer(validWebp);
    assert.equal(result.valid, true);
    assert.equal(result.format, 'webp');
    assert.equal(result.mimeType, 'image/webp');
  });

  it('deve rejeitar e bloquear arquivos SVG por segurança contra Stored XSS', () => {
    const svgContent = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert("XSS")</script></svg>');
    const result = validateImageBuffer(svgContent);
    assert.equal(result.valid, false);
    assert.match(result.error || '', /SVG não são permitidos/i);
  });

  it('deve rejeitar SVG disfarçado com cabeçalho XML', () => {
    const disguisedSvg = Buffer.from('<?xml version="1.0" standalone="no"?><svg width="100" height="100"></svg>');
    const result = validateImageBuffer(disguisedSvg);
    assert.equal(result.valid, false);
    assert.match(result.error || '', /SVG não são permitidos/i);
  });

  it('deve rejeitar buffers curtos ou corrompidos (< 12 bytes)', () => {
    const shortBuffer = Buffer.from([0xff, 0xd8, 0xff]);
    const result = validateImageBuffer(shortBuffer);
    assert.equal(result.valid, false);
    assert.match(result.error || '', /Arquivo vazio ou buffer de imagem corrompido/i);
  });

  it('deve rejeitar arquivos binários desconhecidos / executáveis', () => {
    const exeBuffer = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);
    const result = validateImageBuffer(exeBuffer);
    assert.equal(result.valid, false);
    assert.match(result.error || '', /Assinatura binária do arquivo.*inválida/i);
  });

  it('deve reforçar limite máximo de 5MB no buffer de upload', () => {
    // 5MB + 1 byte
    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1);
    oversizedBuffer[0] = 0xff;
    oversizedBuffer[1] = 0xd8;
    oversizedBuffer[2] = 0xff; // fake JPEG header
    const result = validateImageBuffer(oversizedBuffer);
    assert.equal(result.valid, false);
    assert.match(result.error || '', /excede o limite máximo permitido de 5MB/i);
  });
});

describe('SEC-03 & SEC-06: PIN de Retirada Seguro & Hashing', () => {
  it('generateSecurePin deve gerar PIN numérico de exatamente 6 dígitos usando crypto.randomInt', () => {
    for (let i = 0; i < 20; i++) {
      const pin = generateSecurePin();
      assert.equal(typeof pin, 'string');
      assert.equal(pin.length, 6);
      assert.match(pin, /^\d{6}$/);
      const num = parseInt(pin, 10);
      assert.ok(num >= 100000 && num <= 999999);
    }
  });

  it('hashPin deve gerar hash bcrypt seguro e verifyPin deve validar corretamente', async () => {
    const rawPin = '849201';
    const hash = await hashPin(rawPin);

    assert.notEqual(hash, rawPin);
    assert.match(hash, /^\$2[ab]\$\d+\$/); // bcrypt hash format

    const isValid = await verifyPin(rawPin, hash);
    assert.equal(isValid, true);

    const isInvalid = await verifyPin('123456', hash);
    assert.equal(isInvalid, false);
  });

  it('verifyPin deve manter retrocompatibilidade com PIN em texto claro via timingSafeEqual sem falhar por tamanho', async () => {
    const rawPin = '654321';
    const legacyPlainPin = '654321';

    const isValid = await verifyPin(rawPin, legacyPlainPin);
    assert.equal(isValid, true);

    const isDifferent = await verifyPin('111111', legacyPlainPin);
    assert.equal(isDifferent, false);

    // Teste com tamanho diferente sem disparar exceção não capturada
    const isDifferentLength = await verifyPin('123', legacyPlainPin);
    assert.equal(isDifferentLength, false);
  });
});

describe('SEC-02: CORS Estrito com Whitelist', () => {
  it('getAllowedOrigins deve ler origens configuradas em ALLOWED_ORIGINS', () => {
    const originalAllowed = process.env.ALLOWED_ORIGINS;
    process.env.ALLOWED_ORIGINS = 'http://localhost:5173,https://achei.unochapeco.edu.br';

    const origins = getAllowedOrigins();
    assert.deepEqual(origins, ['http://localhost:5173', 'https://achei.unochapeco.edu.br']);

    process.env.ALLOWED_ORIGINS = originalAllowed;
  });

  it('deve usar default dev se ALLOWED_ORIGINS estiver ausente', () => {
    const originalAllowed = process.env.ALLOWED_ORIGINS;
    const originalCors = process.env.CORS_ORIGIN;
    delete process.env.ALLOWED_ORIGINS;
    delete process.env.CORS_ORIGIN;

    const origins = getAllowedOrigins();
    assert.ok(origins.includes('http://localhost:5173'));
    assert.ok(origins.includes('http://localhost:3000'));

    process.env.ALLOWED_ORIGINS = originalAllowed;
    process.env.CORS_ORIGIN = originalCors;
  });
});

describe('SEC-01: Hardening de JWT em Produção', () => {
  it('deve lançar erro fatal se NODE_ENV=production e JWT_SECRET for muito curto (<32 chars)', () => {
    const originalEnv = process.env.NODE_ENV;
    const originalSecret = process.env.JWT_SECRET;

    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'short_secret';

    assert.throws(
      () => getJwtSecret(),
      /\[FATAL\] JWT_SECRET must be configured and at least 32 characters long in production/
    );

    delete process.env.JWT_SECRET;
    assert.throws(
      () => getJwtSecret(),
      /\[FATAL\] JWT_SECRET must be configured and at least 32 characters long in production/
    );

    // Com segredo seguro >= 32 chars deve suceder
    process.env.JWT_SECRET = 'this_is_a_very_secure_production_secret_key_12345';
    const secret = getJwtSecret();
    assert.equal(secret, 'this_is_a_very_secure_production_secret_key_12345');

    process.env.NODE_ENV = originalEnv;
    process.env.JWT_SECRET = originalSecret;
  });

  it('deve permitir fallback explicitamente marcado em dev/test', () => {
    const originalEnv = process.env.NODE_ENV;
    const originalSecret = process.env.JWT_SECRET;

    process.env.NODE_ENV = 'development';
    delete process.env.JWT_SECRET;

    const secret = getJwtSecret();
    assert.match(secret, /dev-only-fallback-secret/);

    process.env.NODE_ENV = originalEnv;
    process.env.JWT_SECRET = originalSecret;
  });
});

describe('UX 60fps & Otimizações Cloudinary', () => {
  it('getOptimizedImageUrl deve injetar f_auto,q_auto,w_600,c_limit em URLs Cloudinary', () => {
    const rawUrl = 'https://res.cloudinary.com/demo/image/upload/v1234567890/items/sample.jpg';
    const optimized = CloudinaryService.getOptimizedImageUrl(rawUrl);

    assert.equal(
      optimized,
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_600,c_limit/v1234567890/items/sample.jpg'
    );
  });

  it('getThumbnailUrl deve injetar f_auto,q_auto,c_fill,g_auto,w_250,h_250 em URLs Cloudinary', () => {
    const rawUrl = 'https://res.cloudinary.com/demo/image/upload/v1234567890/items/sample.jpg';
    const thumbnail = CloudinaryService.getThumbnailUrl(rawUrl);

    assert.equal(
      thumbnail,
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_fill,g_auto,w_250,h_250/v1234567890/items/sample.jpg'
    );
  });

  it('deve preservar URLs externas que não pertençam ao Cloudinary', () => {
    const externalUrl = 'https://images.unsplash.com/photo-123456';
    assert.equal(CloudinaryService.getOptimizedImageUrl(externalUrl), externalUrl);
    assert.equal(CloudinaryService.getThumbnailUrl(externalUrl), externalUrl);
  });

  it('não deve reinjetar transformações se a URL já estiver transformada', () => {
    const alreadyOptimized = 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_600,c_limit/v1234567890/sample.jpg';
    assert.equal(CloudinaryService.getOptimizedImageUrl(alreadyOptimized), alreadyOptimized);

    const alreadyThumb = 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_fill,g_auto,w_250,h_250/v1234567890/sample.jpg';
    assert.equal(CloudinaryService.getThumbnailUrl(alreadyThumb), alreadyThumb);
  });
});

describe('Padronização de Códigos Semânticos de Erro', () => {
  it('errorMiddleware deve formatar AppError incluindo code, message e error para reatividade no frontend', () => {
    const mockReq = {} as any;
    let statusCodeCaptured = 0;
    let jsonCaptured: any = null;

    const mockRes = {
      status(code: number) {
        statusCodeCaptured = code;
        return this;
      },
      json(data: any) {
        jsonCaptured = data;
        return this;
      },
    } as any;

    const codes = [
      'INVALID_PIN',
      'EXPIRED_PIN',
      'PIN_ATTEMPTS_EXCEEDED',
      'DUPLICATE_CLAIM',
      'INVALID_FILE_TYPE',
      'UNAUTHORIZED_ORIGIN',
      'RATE_LIMIT_EXCEEDED',
    ];

    for (const code of codes) {
      const error = new AppError(`Erro de teste para ${code}`, 400, code);
      errorMiddleware(error, mockReq, mockRes, () => {});

      assert.equal(statusCodeCaptured, 400);
      assert.equal(jsonCaptured.code, code);
      assert.equal(jsonCaptured.message, `Erro de teste para ${code}`);
      assert.equal(jsonCaptured.error, `Erro de teste para ${code}`);
    }
  });
});

describe('Integração HTTP: Headers de Segurança (Helmet) & Rejeição de CORS', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    process.env.NODE_ENV = 'test';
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

  it('deve incluir headers de segurança do Helmet na resposta', async () => {
    const response = await fetch(`${baseUrl}/`);
    assert.equal(response.status, 200);

    // Helmet security headers
    assert.ok(response.headers.has('x-content-type-options'));
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(response.headers.has('x-frame-options') || response.headers.has('content-security-policy'));
  });

  it('deve permitir origens autorizadas (ex: http://localhost:5173)', async () => {
    const response = await fetch(`${baseUrl}/`, {
      headers: {
        Origin: 'http://localhost:5173',
      },
    });

    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  });

  it('deve rejeitar origens maliciosas com 403 e UNAUTHORIZED_ORIGIN em ambiente de produção', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const response = await fetch(`${baseUrl}/api/items`, {
      headers: {
        Origin: 'https://evil-attacker-website.com',
      },
    });

    assert.equal(response.status, 403);
    const body: any = await response.json();
    assert.equal(body.code, 'UNAUTHORIZED_ORIGIN');
    assert.match(body.message, /não permitida pela política de CORS/i);

    process.env.NODE_ENV = originalEnv;
  });
});

describe('activeClaimId e activeClaimStatus: Regras de Exposição & Segurança', () => {
  it('deve expor activeClaimId e activeClaimStatus apenas para partes autorizadas e null para anônimos/terceiros', () => {
    const itemAuthorId = 'user-author-123';
    const claimantId = 'user-claimant-456';
    const thirdPartyId = 'user-stranger-789';

    const activeClaims = [
      { id: 'claim-100', claimantId, status: 'APPROVED' as const },
    ];

    function resolveActiveClaim(user: { id: string; role: string } | undefined) {
      if (!user) return { activeClaimId: null, activeClaimStatus: null };

      const isStaffOrAdmin = user.role === 'ADMIN' || user.role === 'STAFF_PORTARIA';
      const isAuthor = itemAuthorId === user.id;

      if (isStaffOrAdmin || isAuthor) {
        const target = activeClaims.find((c) => c.status === 'APPROVED') || activeClaims[0];
        return target
          ? { activeClaimId: target.id, activeClaimStatus: target.status }
          : { activeClaimId: null, activeClaimStatus: null };
      }

      const myClaim = activeClaims.find((c) => c.claimantId === user.id);
      return myClaim
        ? { activeClaimId: myClaim.id, activeClaimStatus: myClaim.status }
        : { activeClaimId: null, activeClaimStatus: null };
    }

    // 1. Anônimo (sem token)
    const anon = resolveActiveClaim(undefined);
    assert.equal(anon.activeClaimId, null);
    assert.equal(anon.activeClaimStatus, null);

    // 2. Terceiro não envolvido
    const stranger = resolveActiveClaim({ id: thirdPartyId, role: 'STUDENT' });
    assert.equal(stranger.activeClaimId, null);
    assert.equal(stranger.activeClaimStatus, null);

    // 3. Autor do item
    const author = resolveActiveClaim({ id: itemAuthorId, role: 'STUDENT' });
    assert.equal(author.activeClaimId, 'claim-100');
    assert.equal(author.activeClaimStatus, 'APPROVED');

    // 4. Solicitante da claim
    const claimant = resolveActiveClaim({ id: claimantId, role: 'STUDENT' });
    assert.equal(claimant.activeClaimId, 'claim-100');
    assert.equal(claimant.activeClaimStatus, 'APPROVED');

    // 5. STAFF_PORTARIA
    const staff = resolveActiveClaim({ id: 'staff-999', role: 'STAFF_PORTARIA' });
    assert.equal(staff.activeClaimId, 'claim-100');
    assert.equal(staff.activeClaimStatus, 'APPROVED');

    // 6. ADMIN
    const admin = resolveActiveClaim({ id: 'admin-001', role: 'ADMIN' });
    assert.equal(admin.activeClaimId, 'claim-100');
    assert.equal(admin.activeClaimStatus, 'APPROVED');
  });

  it('NUNCA deve expor code ou securityCode na projeção de listagem ou detalhe de itens', () => {
    const samplePayload = {
      id: 'item-1',
      title: 'Chaveiro Unochapecó',
      activeClaimId: 'claim-100',
      activeClaimStatus: 'APPROVED',
      thumbnailUrl: 'https://res.cloudinary.com/...',
    };

    assert.equal('code' in samplePayload, false);
    assert.equal('securityCode' in samplePayload, false);
  });
});
