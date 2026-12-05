import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { UserRole } from '@prisma/client';
import {
  request,
  prisma,
  createAuthenticatedUser,
  getReferenceData,
  cleanupTestData,
  TestUserContext,
} from '../helpers/test-client';
import { addBusinessDays, expireStaleApprovedClaims } from '../../src/utils/claimExpiration.util';

describe('R2: Admin RBAC, Custódia, Expiração 3 Dias Úteis & Ranking', () => {
  let adminUser: TestUserContext;
  let staffUser: TestUserContext;
  let studentAuthor: TestUserContext;
  let claimant1: TestUserContext;
  let claimant2: TestUserContext;
  let tempRoleTarget: TestUserContext;
  let testBlock: { id: string; name: string };
  let testCategory: { id: string; name: string; slug: string };

  let custodyItemId: string;
  let regularFoundItemId: string;
  let claim1Id: string;
  let claim2Id: string;
  let createdBlockId: string | null = null;
  let createdCategoryId: string | null = null;

  before(async () => {
    await cleanupTestData();
    const ref = await getReferenceData();
    testBlock = ref.blocks[0];
    testCategory = ref.category;

    adminUser = await createAuthenticatedUser({
      name: 'Admin Teste RBAC',
      role: UserRole.ADMIN,
    });
    staffUser = await createAuthenticatedUser({
      name: 'Portaria Teste RBAC',
      role: UserRole.STAFF_PORTARIA,
    });
    studentAuthor = await createAuthenticatedUser({
      name: 'Estudante Autor Teste',
      role: UserRole.STUDENT,
    });
    claimant1 = await createAuthenticatedUser({
      name: 'Reivindicante Um Teste',
      role: UserRole.STUDENT,
    });
    claimant2 = await createAuthenticatedUser({
      name: 'Reivindicante Dois Teste',
      role: UserRole.STUDENT,
    });
    tempRoleTarget = await createAuthenticatedUser({
      name: 'Alvo Mudanca Cargo Teste',
      role: UserRole.STAFF_PORTARIA,
    });
  });

  after(async () => {
    if (createdBlockId) {
      await prisma.campusBlock.deleteMany({ where: { id: createdBlockId } });
    }
    if (createdCategoryId) {
      await prisma.category.deleteMany({ where: { id: createdCategoryId } });
    }
    await cleanupTestData();
  });

  // ── 1. RBAC & Revogação de Sessão ──────────────────────────────────────────
  it('T2.1: STUDENT deve receber 403 em rotas administrativas (/admin/stats e /admin/users)', async () => {
    const statsRes = await request
      .get('/api/v1/admin/stats')
      .set('Authorization', studentAuthor.authHeader);
    assert.strictEqual(statsRes.status, 403);

    const roleRes = await request
      .patch(`/api/v1/admin/users/${tempRoleTarget.id}/role`)
      .set('Authorization', studentAuthor.authHeader)
      .send({ role: 'STUDENT' });
    assert.strictEqual(roleRes.status, 403);
  });

  it('T2.2: ADMIN acessa /admin/stats e alterar cargo revoga sessões ativas do usuário alvo', async () => {
    const statsRes = await request
      .get('/api/v1/admin/stats')
      .set('Authorization', adminUser.authHeader);
    assert.strictEqual(statsRes.status, 200);
    assert.strictEqual(typeof statsRes.body.activeItems, 'number');
    assert.strictEqual(typeof statsRes.body.totalUsers, 'number');

    const updateRoleRes = await request
      .patch(`/api/v1/admin/users/${tempRoleTarget.id}/role`)
      .set('Authorization', adminUser.authHeader)
      .send({ role: 'STUDENT' });
    assert.strictEqual(updateRoleRes.status, 200);
    assert.strictEqual(updateRoleRes.body.user.role, 'STUDENT');

    // Token antigo da sessão revogada não pode mais ser aceito
    const staleTokenRes = await request
      .get('/api/v1/users/me')
      .set('Authorization', tempRoleTarget.authHeader);
    assert.strictEqual(staleTokenRes.status, 401);
  });

  // ── 2. CRUD de Blocos e Categorias ─────────────────────────────────────────
  it('T2.3: Apenas ADMIN pode criar/editar/remover blocos e categorias', async () => {
    const deniedBlock = await request
      .post('/api/v1/blocks')
      .set('Authorization', studentAuthor.authHeader)
      .send({ name: '[TEST] Bloco Negado', campus: 'Chapecó' });
    assert.strictEqual(deniedBlock.status, 403);

    const uniqueSuffix = Date.now().toString(36);
    const createdBlock = await request
      .post('/api/v1/blocks')
      .set('Authorization', adminUser.authHeader)
      .send({ name: `[TEST] Bloco ${uniqueSuffix}`, campus: 'Chapecó' });
    assert.strictEqual(createdBlock.status, 201);
    createdBlockId = createdBlock.body.block.id;

    const deletedBlock = await request
      .delete(`/api/v1/blocks/${createdBlockId}`)
      .set('Authorization', adminUser.authHeader);
    assert.strictEqual(deletedBlock.status, 200);
    createdBlockId = null;

    const deniedCat = await request
      .post('/api/v1/categories')
      .set('Authorization', studentAuthor.authHeader)
      .send({ name: '[TEST] Cat Negada', iconName: 'bx-tag' });
    assert.strictEqual(deniedCat.status, 403);

    const createdCat = await request
      .post('/api/v1/categories')
      .set('Authorization', adminUser.authHeader)
      .send({ name: `[TEST] Categoria ${uniqueSuffix}`, iconName: 'bx-tag' });
    assert.strictEqual(createdCat.status, 201);
    createdCategoryId = createdCat.body.category.id;

    const deletedCat = await request
      .delete(`/api/v1/categories/${createdCategoryId}`)
      .set('Authorization', adminUser.authHeader);
    assert.strictEqual(deletedCat.status, 200);
    createdCategoryId = null;
  });

  // ── 3. Custódia da Portaria & Trava Anti-Farm de Pontos ────────────────────
  it('T2.4: Item sob custódia da Portaria só pode ser editado/excluído/devolvido por Staff/Admin', async () => {
    const createRes = await request
      .post('/api/v1/items')
      .set('Authorization', studentAuthor.authHeader)
      .send({
        title: '[TEST] Fone Bluetooth na Portaria',
        description: 'Entregue na Portaria Central do Bloco R',
        type: 'FOUND',
        categoryId: testCategory.id,
        blockId: testBlock.id,
        isUnderStaffCustody: true,
        custodyLocation: 'Portaria Central',
      });
    assert.strictEqual(createRes.status, 201);
    custodyItemId = createRes.body.item.id;

    // Estudante autor não pode editar, excluir nem marcar como devolvido
    const editRes = await request
      .put(`/api/v1/items/${custodyItemId}`)
      .set('Authorization', studentAuthor.authHeader)
      .send({ title: '[TEST] Tentativa de Edição' });
    assert.strictEqual(editRes.status, 403);

    const returnRes = await request
      .patch(`/api/v1/items/${custodyItemId}/return`)
      .set('Authorization', studentAuthor.authHeader);
    assert.strictEqual(returnRes.status, 403);

    const delRes = await request
      .delete(`/api/v1/items/${custodyItemId}`)
      .set('Authorization', studentAuthor.authHeader);
    assert.strictEqual(delRes.status, 403);

    // Staff da Portaria consegue editar
    const staffEditRes = await request
      .put(`/api/v1/items/${custodyItemId}`)
      .set('Authorization', staffUser.authHeader)
      .send({ specificLocation: 'Balcão da Portaria Central' });
    assert.strictEqual(staffEditRes.status, 200);
  });

  it('T2.5: PATCH /items/:id/return não permite duplicar devolução nem farmar pontos', async () => {
    const createRes = await request
      .post('/api/v1/items')
      .set('Authorization', studentAuthor.authHeader)
      .send({
        title: '[TEST] Garrafa Térmica Preta',
        description: 'Achada na sala 102 do Bloco R',
        type: 'FOUND',
        categoryId: testCategory.id,
        blockId: testBlock.id,
      });
    assert.strictEqual(createRes.status, 201);
    const itemId = createRes.body.item.id;

    const firstReturn = await request
      .patch(`/api/v1/items/${itemId}/return`)
      .set('Authorization', studentAuthor.authHeader);
    assert.strictEqual(firstReturn.status, 200);

    const secondReturn = await request
      .patch(`/api/v1/items/${itemId}/return`)
      .set('Authorization', studentAuthor.authHeader);
    assert.strictEqual(secondReturn.status, 400);
  });

  // ── 4. Reivindicação Única, PIN Oculto e Expiração de 3 Dias Úteis ─────────
  it('T2.6: addBusinessDays deve pular sábados e domingos corretamente', () => {
    // Sexta-feira 2026-12-04 -> +3 dias úteis = Quarta-feira 2026-12-09
    const friday = new Date(2026, 11, 4, 10, 0, 0);
    const result = addBusinessDays(friday, 3);
    assert.strictEqual(result.getFullYear(), 2026);
    assert.strictEqual(result.getMonth(), 11);
    assert.strictEqual(result.getDate(), 9);
    assert.strictEqual(result.getDay(), 3); // Quarta-feira
  });

  it('T2.7: reviewClaim não vaza PIN no JSON, bloqueia 2º PIN ativo e expira após 3 dias úteis', async () => {
    const createRes = await request
      .post('/api/v1/items')
      .set('Authorization', studentAuthor.authHeader)
      .send({
        title: '[TEST] Carteira de Couro Marrom',
        description: 'Encontrada no corredor principal',
        type: 'FOUND',
        categoryId: testCategory.id,
        blockId: testBlock.id,
      });
    assert.strictEqual(createRes.status, 201);
    regularFoundItemId = createRes.body.item.id;

    // 2 estudantes reivindicam o item
    const c1 = await request
      .post(`/api/v1/items/${regularFoundItemId}/claims`)
      .set('Authorization', claimant1.authHeader)
      .send({ secretDetails: 'Tem um adesivo azul e cartão da biblioteca dentro.' });
    assert.strictEqual(c1.status, 201);
    claim1Id = c1.body.claim.id;

    const c2 = await request
      .post(`/api/v1/items/${regularFoundItemId}/claims`)
      .set('Authorization', claimant2.authHeader)
      .send({ secretDetails: 'Carteira marrom com foto 3x4 e moedas.' });
    assert.strictEqual(c2.status, 201);
    claim2Id = c2.body.claim.id;

    // Autor aprova claim1 -> PIN NÃO deve aparecer no corpo HTTP
    const approve1 = await request
      .patch(`/api/v1/claims/${claim1Id}/review`)
      .set('Authorization', studentAuthor.authHeader)
      .send({ status: 'APPROVED' });
    assert.strictEqual(approve1.status, 200);
    assert.strictEqual(approve1.body.pin, undefined);

    // Reivindicante 1 recebeu notificação com o PIN
    const notifRes = await request
      .get('/api/v1/users/me/notifications')
      .set('Authorization', claimant1.authHeader);
    assert.strictEqual(notifRes.status, 200);
    assert.ok(
      notifRes.body.notifications.some((n: { message: string }) => /PIN\s+\d{6}/.test(n.message))
    );

    // Tentar aprovar claim2 enquanto claim1 tem PIN ativo -> bloqueado (409)
    const approve2Blocked = await request
      .patch(`/api/v1/claims/${claim2Id}/review`)
      .set('Authorization', studentAuthor.authHeader)
      .send({ status: 'APPROVED' });
    assert.strictEqual(approve2Blocked.status, 409);

    // Simula passagem dos 3 dias úteis retrocedendo expiresAt do PIN no banco
    await prisma.handoffPin.update({
      where: { claimId: claim1Id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const expiredCount = await expireStaleApprovedClaims(regularFoundItemId);
    assert.strictEqual(expiredCount, 1);

    // Agora claim2 pode ser aprovada normalmente
    const approve2Ok = await request
      .patch(`/api/v1/claims/${claim2Id}/review`)
      .set('Authorization', studentAuthor.authHeader)
      .send({ status: 'APPROVED' });
    assert.strictEqual(approve2Ok.status, 200);
  });

  // ── 5. Filtros de Ranking (/rankings) ──────────────────────────────────────
  it('T2.8: GET /rankings aceita period e category e exclui ADMIN/STAFF_PORTARIA', async () => {
    const res = await request
      .get('/api/v1/rankings?period=semester&category=found&limit=50')
      .set('Authorization', studentAuthor.authHeader);
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));
    assert.ok(
      res.body.every((u: { role: string }) => u.role !== 'ADMIN' && u.role !== 'STAFF_PORTARIA')
    );

    const authorEntry = res.body.find((u: { id: string }) => u.id === studentAuthor.id);
    assert.ok(authorEntry, 'Estudante autor deve constar no ranking de achados');
    assert.ok(authorEntry.foundItemsCount >= 3);
    assert.strictEqual(typeof authorEntry.periodScore, 'number');
  });
});
