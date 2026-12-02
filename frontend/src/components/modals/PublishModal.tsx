'use client';

import React, { useState, useEffect } from 'react';
import { CampusBlock, Category, ItemType } from '../../types';
import { createItem, uploadImageToCloudinary, getCurrentUser } from '../../services/api';
import { Dialog, Button, Input, Textarea, Badge } from '../ui';

interface PublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  blocks: CampusBlock[];
  categories: Category[];
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const PublishModal: React.FC<PublishModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  blocks,
  categories,
}) => {
  const currentUser = getCurrentUser();
  const isStaffOrAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'STAFF_PORTARIA';

  const [type, setType] = useState<ItemType>(isStaffOrAdmin ? 'FOUND' : 'LOST');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [blockId, setBlockId] = useState(blocks[0]?.id || '');
  const [specificLocation, setSpecificLocation] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [hasReward, setHasReward] = useState(false);
  const [isUnderStaffCustody, setIsUnderStaffCustody] = useState(isStaffOrAdmin);
  const [custodyLocation, setCustodyLocation] = useState(
    currentUser?.workLocation || 'Portaria Central'
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Cleanup local object URL
  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setErrorMsg('Formato inválido. Envie apenas imagens JPEG, PNG ou WEBP (SVG não é permitido).');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setErrorMsg('A imagem excede o limite máximo permitido de 5MB.');
      e.target.value = '';
      return;
    }

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    const preview = URL.createObjectURL(file);
    setLocalPreviewUrl(preview);

    setUploadingImage(true);
    setErrorMsg('');
    try {
      const res = await uploadImageToCloudinary(file, 'items');
      setPhotoUrl(res.url);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao enviar imagem para o Cloudinary.';
      setErrorMsg(msg);
    } finally {
      setUploadingImage(false);
    }
  }

  function handleRemovePhoto() {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    setPhotoUrl('');
  }

  // Sincronizar defaults quando modal abre ou quando categorias e blocos carregam
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        if ((!categoryId || !categories.some((c) => c.id === categoryId)) && categories.length > 0) {
          setCategoryId(categories[0].id);
        }
        if ((!blockId || !blocks.some((b) => b.id === blockId)) && blocks.length > 0) {
          setBlockId(blocks[0].id);
        }
        const user = getCurrentUser();
        const staff = user?.role === 'ADMIN' || user?.role === 'STAFF_PORTARIA';
        if (staff) {
          setType('FOUND');
          setIsUnderStaffCustody(true);
          const matchedBlock = user?.workLocation
            ? blocks.find((b) => b.name.toLowerCase() === user.workLocation!.toLowerCase())
            : undefined;
          if (matchedBlock) {
            setBlockId(matchedBlock.id);
            setCustodyLocation(`Portaria - ${matchedBlock.name}`);
          } else {
            setCustodyLocation(user?.workLocation || 'Portaria Central');
          }
        }
        setErrorMsg('');
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen, categories, blocks, categoryId, blockId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    if (!title.trim() || !description.trim()) {
      setErrorMsg('Por favor, preencha o título e a descrição do pertence.');
      return;
    }
    if (title.trim().length < 3) {
      setErrorMsg('O título deve conter no mínimo 3 caracteres.');
      return;
    }
    if (description.trim().length < 3) {
      setErrorMsg('A descrição deve conter no mínimo 3 caracteres.');
      return;
    }
    if (!categoryId || !blockId) {
      setErrorMsg('Selecione uma categoria e um bloco do campus.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      await createItem({
        title: title.trim(),
        description: description.trim(),
        type,
        categoryId,
        blockId,
        specificLocation: specificLocation.trim() || undefined,
        photoUrl: photoUrl.trim() || undefined,
        hasReward: type === 'LOST' ? hasReward : false,
        isUnderStaffCustody: type === 'FOUND' ? isUnderStaffCustody : false,
        custodyLocation: type === 'FOUND' && isUnderStaffCustody ? custodyLocation : undefined,
      });

      // Reset
      setTitle('');
      setDescription('');
      setSpecificLocation('');
      handleRemovePhoto();
      setHasReward(false);
      setIsUnderStaffCustody(false);

      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao publicar item. Verifique sua conexão.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const previewImage = localPreviewUrl || photoUrl;

  const footer = (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onClose}
        disabled={submitting}
      >
        Cancelar
      </Button>
      <Button
        type="button"
        variant="primary"
        size="sm"
        leftIcon="bx-send"
        onClick={handleSubmit}
        isLoading={submitting}
        disabled={submitting || uploadingImage}
      >
        Publicar no Feed
      </Button>
    </>
  );

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Publicar Pertence no Feed"
      subtitle="Ajude a comunidade acadêmica compartilhando detalhes do item."
      badge={
        <div className="flex items-center gap-2">
          <Badge variant="yellow">NOVA PUBLICAÇÃO</Badge>
          <span className="text-xs text-slate-400 font-medium">Campus Chapecó (Sede)</span>
        </div>
      }
      footer={footer}
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
            <i className="bx bx-error-circle text-base shrink-0"></i>
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Tipo: Perdido ou Achado (Admin/Portaria cadastra somente Achado) */}
        {isStaffOrAdmin ? (
          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center gap-2.5 text-xs text-brand-blue">
            <i className="bx bx-check-shield text-lg shrink-0"></i>
            <div>
              <span className="font-bold block">Registro da Portaria — Item Achado</span>
              <span className="text-[11px] text-slate-600">
                Itens cadastrados por contas da portaria ou administração entram automaticamente como encontrados e sob custódia.
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-brand-dark">O que aconteceu?</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setType('LOST')}
                className={`py-2.5 px-3 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] ${
                  type === 'LOST'
                    ? 'border-amber-500 bg-amber-50 text-amber-800'
                    : 'border-brand-gray bg-white text-slate-600 hover:border-slate-300'
                } disabled:opacity-50`}
              >
                <i className="bx bx-search-alt text-base"></i>
                <span>Eu Perdi (Perdido)</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setType('FOUND')}
                className={`py-2.5 px-3 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] ${
                  type === 'FOUND'
                    ? 'border-brand-blue bg-blue-50 text-brand-blue'
                    : 'border-brand-gray bg-white text-slate-600 hover:border-slate-300'
                } disabled:opacity-50`}
              >
                <i className="bx bx-check-circle text-base"></i>
                <span>Eu Achei (Achado)</span>
              </button>
            </div>
          </div>
        )}

        {/* Título do Item */}
        <Input
          label="Título do Pertence"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex: Fone JBL Tune 510 Preto, Carteira de Couro..."
          disabled={submitting}
          required
        />

        {/* Categoria e Bloco */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-brand-dark">Categoria</label>
            <select
              value={categoryId}
              disabled={submitting}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-brand-gray rounded-xl text-xs text-brand-dark focus:bg-white focus:border-brand-blue outline-none transition-all disabled:opacity-50 min-h-[44px]"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-brand-dark">Bloco do Campus</label>
            <select
              value={blockId}
              disabled={submitting}
              onChange={(e) => setBlockId(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-brand-gray rounded-xl text-xs text-brand-dark focus:bg-white focus:border-brand-blue outline-none transition-all disabled:opacity-50 min-h-[44px]"
            >
              {blocks.map((blk) => (
                <option key={blk.id} value={blk.id}>
                  {blk.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Descrição e Ponto Exato */}
        <Textarea
          label="Descrição e Ponto Exato"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ex: Esqueci na bancada 4 do Laboratório de Redes logo após o intervalo das 20h30..."
          disabled={submitting}
          required
        />

        {/* Local específico complementar */}
        <Input
          label="Local Específico"
          helperText="Opcional: sala, laboratório, piso"
          value={specificLocation}
          onChange={(e) => setSpecificLocation(e.target.value)}
          placeholder="Ex: Sala 204, 2º Andar, próximo aos bebedouros"
          disabled={submitting}
        />

        {/* Upload de Foto via Cloudinary com Preview Instantâneo Local */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-brand-dark">Foto do Pertence</label>
            <span className="text-[10px] text-slate-400 font-medium">Opcional</span>
          </div>

          {previewImage ? (
            <div className="rounded-xl border border-brand-gray overflow-hidden bg-slate-50 p-2.5 flex items-center gap-3">
              <img
                src={previewImage}
                alt="Preview do item"
                className="w-14 h-14 object-cover rounded-lg border border-brand-gray shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-brand-dark flex items-center gap-1">
                  <i className="bx bx-check-circle text-amber-600"></i>
                  {uploadingImage ? 'Enviando imagem...' : 'Foto selecionada'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {uploadingImage ? 'Aguarde o envio da foto...' : 'Imagem pronta para publicação'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRemovePhoto}
                disabled={submitting}
                className="px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer min-h-[36px]"
              >
                Remover
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-brand-gray hover:border-brand-blue rounded-xl p-4 cursor-pointer bg-slate-50 hover:bg-white transition-all text-center group">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  disabled={uploadingImage || submitting}
                  className="hidden"
                />
                <i className={`bx ${uploadingImage ? 'bx-loader-alt bx-spin text-brand-blue' : 'bx-cloud-upload text-slate-400 group-hover:text-brand-blue'} text-3xl mb-1 transition-colors`}></i>
                <p className="text-xs font-bold text-brand-dark group-hover:text-brand-blue">
                  {uploadingImage ? 'Enviando imagem para o Cloudinary...' : 'Clique para selecionar foto ou tirar pelo celular'}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">JPEG, PNG ou WEBP (máx. 5MB)</p>
              </label>
            </div>
          )}
        </div>

        {/* Opções contextuais: Recompensa ou Custódia */}
        {type === 'LOST' && (
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={hasReward}
              disabled={submitting}
              onChange={(e) => setHasReward(e.target.checked)}
              className="rounded border-slate-300 text-brand-blue focus:ring-brand-blue"
            />
            <div className="text-xs">
              <span className="font-bold text-amber-900">Oferecer Recompensa Simbólica</span>
              <p className="text-[11px] text-amber-800">Incentiva a comunidade a devolver o item rapidamente.</p>
            </div>
          </label>
        )}

        {type === 'FOUND' && (
          <div className="space-y-2 p-3 rounded-xl bg-blue-50/60 border border-blue-200">
            <label className={`flex items-center gap-2.5 ${isStaffOrAdmin ? 'cursor-default' : 'cursor-pointer'}`}>
              <input
                type="checkbox"
                checked={isStaffOrAdmin ? true : isUnderStaffCustody}
                disabled={submitting || isStaffOrAdmin}
                onChange={(e) => {
                  if (!isStaffOrAdmin) setIsUnderStaffCustody(e.target.checked);
                }}
                className="rounded border-slate-300 text-brand-blue focus:ring-brand-blue disabled:opacity-70"
              />
              <div className="text-xs">
                <span className="font-bold text-brand-blue">Entregue na Portaria / Central de Achados</span>
                <p className="text-[11px] text-slate-600">
                  {isStaffOrAdmin
                    ? 'Preenchido automaticamente com seu ponto de atendimento configurado no perfil.'
                    : 'O proprietário poderá resgatar presencialmente com o PIN de segurança.'}
                </p>
              </div>
            </label>

            {(isStaffOrAdmin || isUnderStaffCustody) && (
              <Input
                label="Local da Custódia"
                value={custodyLocation}
                disabled={submitting}
                onChange={(e) => setCustodyLocation(e.target.value)}
                placeholder="Ex: Balcão da Portaria Bloco R"
              />
            )}
          </div>
        )}
      </form>
    </Dialog>
  );
};
