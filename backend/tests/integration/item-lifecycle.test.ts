import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  request,
  createAuthenticatedUser,
  getReferenceData,
  cleanupTestData,
  TestUserContext,
} from '../helpers/test-client';

describe('R1: Item Lifecycle & Feed Filtering by Campus Block', () => {
  let author: TestUserContext;
  let otherUser: TestUserContext;
  let testBlock: { id: string; name: string };
  let otherBlock: { id: string; name: string };
  let testCategory: { id: string; name: string; slug: string };
  let lostItemId: string;
  let foundItemId: string;

  before(async () => {
    await cleanupTestData();
    const ref = await getReferenceData();
    testBlock = ref.blocks[0];
    otherBlock = ref.blocks[1] || ref.blocks[0];
    testCategory = ref.category;

    author = await createAuthenticatedUser({ name: 'Autor Teste Unochapecó' });
    otherUser = await createAuthenticatedUser({ name: 'Outro Aluno Unochapecó' });
  });

  after(async () => {
    await cleanupTestData();
  });

  it('T1.1.1: Deve criar com sucesso um item do tipo LOST (Perdido)', async () => {
    const res = await request
      .post('/api/v1/items')
      .set('Authorization', author.authHeader)
      .send({
        title: '[TEST] Calculadora Científica Casio',
        description: 'Perdida no Bloco R próximo às mesas de estudo',
        type: 'LOST',
        categoryId: testCategory.id,
        blockId: testBlock.id,
        specificLocation: 'Segundo andar, sala 204',
      });

    assert.strictEqual(res.status, 201);
    assert.ok(res.body.item);
    assert.strictEqual(res.body.item.type, 'LOST');
    assert.strictEqual(res.body.item.status, 'ACTIVE');
    assert.strictEqual(res.body.item.title, '[TEST] Calculadora Científica Casio');
    assert.strictEqual(res.body.item.blockId, testBlock.id);
    assert.strictEqual(res.body.item.categoryId, testCategory.id);
    lostItemId = res.body.item.id;
  });

  it('T1.1.2: Deve criar item do tipo FOUND e conceder +5 Unopoints ao autor', async () => {
    const initialScore = author.reputationScore;

    const res = await request
      .post('/api/v1/items')
      .set('Authorization', author.authHeader)
      .send({
        title: '[TEST] Molho de Chaves com Tag Uno',
        description: 'Encontrado no hall de entrada do Bloco',
        type: 'FOUND',
        categoryId: testCategory.id,
        blockId: testBlock.id,
        specificLocation: 'Mesa de convivência',
      });

    assert.strictEqual(res.status, 201);
    assert.ok(res.body.item);
    assert.strictEqual(res.body.item.type, 'FOUND');
    assert.strictEqual(res.body.item.status, 'ACTIVE');
    foundItemId = res.body.item.id;

    // Verificar se os pontos aumentaram no perfil
    const profileRes = await request
      .get('/api/v1/users/me')
      .set('Authorization', author.authHeader);

    assert.strictEqual(profileRes.status, 200);
    assert.strictEqual(profileRes.body.reputationScore, initialScore + 5);
  });

  it('T1.1.3: Deve consultar detalhes do item por ID com relações aninhadas', async () => {
    const res = await request.get(`/api/v1/items/${lostItemId}`);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.id, lostItemId);
    assert.ok(res.body.block, 'Deve conter relação com CampusBlock');
    assert.strictEqual(res.body.block.id, testBlock.id);
    assert.ok(res.body.category, 'Deve conter relação com Category');
    assert.strictEqual(res.body.category.id, testCategory.id);
    assert.ok(res.body.author, 'Deve conter dados públicos do autor');
    assert.strictEqual(res.body.author.id, author.id);
    assert.ok(Array.isArray(res.body.hints), 'Deve conter array de pistas');
  });

  it('T1.1.4: Deve filtrar o feed de itens pelo bloco do campus', async () => {
    const res = await request.get(`/api/v1/items?blockId=${testBlock.id}`);

    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.meta);
    assert.ok(res.body.meta.total >= 2);

    for (const item of res.body.data) {
      assert.strictEqual(
        item.blockId,
        testBlock.id,
        `Item ${item.id} deve pertencer ao bloco filtrado ${testBlock.id}`
      );
    }
  });

  it('T1.1.5: Autor deve conseguir editar informações de seu item ativo', async () => {
    const res = await request
      .put(`/api/v1/items/${lostItemId}`)
      .set('Authorization', author.authHeader)
      .send({
        title: '[TEST] Calculadora Casio fx-991LAX Atualizada',
        specificLocation: 'Armário 12 laboratório B',
      });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.item.title, '[TEST] Calculadora Casio fx-991LAX Atualizada');
    assert.strictEqual(res.body.item.specificLocation, 'Armário 12 laboratório B');
  });

  it('T2.2.2: Usuário não-autor deve ser impedido de editar item de terceiro (403)', async () => {
    const res = await request
      .put(`/api/v1/items/${lostItemId}`)
      .set('Authorization', otherUser.authHeader)
      .send({
        title: '[TEST] Tentativa Hack de Alteração',
      });

    assert.strictEqual(res.status, 403);
    assert.match(res.body.message, /permissão/i);
  });

  it('T2.2.3: Deve rejeitar criação de item com blockId ou categoryId inexistentes (400)', async () => {
    const fakeUuid = '00000000-0000-0000-0000-000000000000';

    const resBlock = await request
      .post('/api/v1/items')
      .set('Authorization', author.authHeader)
      .send({
        title: '[TEST] Item com Bloco Fantasma',
        description: 'Tentativa de cadastro com bloco inexistente',
        type: 'LOST',
        categoryId: testCategory.id,
        blockId: fakeUuid,
      });

    assert.strictEqual(resBlock.status, 400);
    assert.match(resBlock.body.message, /bloco informado não existe/i);

    const resCat = await request
      .post('/api/v1/items')
      .set('Authorization', author.authHeader)
      .send({
        title: '[TEST] Item com Categoria Fantasma',
        description: 'Tentativa com categoria inexistente',
        type: 'LOST',
        categoryId: fakeUuid,
        blockId: testBlock.id,
      });

    assert.strictEqual(resCat.status, 400);
    assert.match(resCat.body.message, /categoria informada não existe/i);
  });

  it('T2.2.4: Feed com blockId sem itens deve retornar lista vazia sem quebrar (200)', async () => {
    const fakeUuid = '00000000-0000-0000-0000-000000000000';
    const res = await request.get(`/api/v1/items?blockId=${fakeUuid}`);

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body.data, []);
    assert.strictEqual(res.body.meta.total, 0);
  });

  it('T2.2.5: Feed aceita blockId=all e ignora o filtro sem disparar erro de UUID', async () => {
    const res = await request.get('/api/v1/items?blockId=all');

    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.meta.total >= 2);
  });

  it('T2.2.1: Deve rejeitar edição quando o item possui status RETURNED (Trava RN02)', async () => {
    // Primeiro marcar como RETURNED via endpoint de devolução direta
    const markRes = await request
      .patch(`/api/v1/items/${lostItemId}/return`)
      .set('Authorization', author.authHeader);

    assert.strictEqual(markRes.status, 200);
    assert.strictEqual(markRes.body.item.status, 'RETURNED');

    // Agora tentar editar o item finalizado
    const editRes = await request
      .put(`/api/v1/items/${lostItemId}`)
      .set('Authorization', author.authHeader)
      .send({
        title: '[TEST] Tentativa de Alteração Pós Devolução',
      });

    assert.strictEqual(editRes.status, 400);
    assert.match(editRes.body.message || editRes.body.error, /devolvidos não podem ser alterados/i);
  });

  it('T2.1.0: Requisições sem token de autorização devem ser rejeitadas com 401', async () => {
    const res = await request.post('/api/v1/items').send({
      title: '[TEST] Tentativa Anônima',
      description: 'Sem auth header',
      type: 'LOST',
      categoryId: testCategory.id,
      blockId: testBlock.id,
    });

    assert.strictEqual(res.status, 401);
  });
});
