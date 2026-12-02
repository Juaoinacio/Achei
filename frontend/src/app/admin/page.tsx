'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  getCurrentUser,
  getAuthToken,
  getAdminStats,
  getAdminUsers,
  createStaffMember,
  updateAdminUserRole,
  getCampusBlocks,
  createCampusBlock,
  updateCampusBlock,
  deleteCampusBlock,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getFeedItems,
  AdminStats,
  AdminUserItem,
} from '../../services/api';
import { CampusBlock, Category, Item, UserSummary } from '../../types';
import { Header } from '../../components/common/Header';
import { MobileBottomNav } from '../../components/common/MobileBottomNav';
import { Card, Badge, Button, Avatar, Dialog, Input, Toast } from '../../components/ui';
import { PublishModal } from '../../components/modals/PublishModal';
import { ItemDetailModal } from '../../components/modals/ItemDetailModal';
import { HandoffPinModal } from '../../components/modals/HandoffPinModal';
import { EditItemModal } from '../../components/modals/EditItemModal';

type AdminTab = 'overview' | 'blocks' | 'categories' | 'team';

const ICON_OPTIONS = [
  { name: 'bx-key', label: 'Chaves' },
  { name: 'bx-id-card', label: 'Documentos' },
  { name: 'bx-devices', label: 'Eletrônicos' },
  { name: 'bx-coffee-togo', label: 'Garrafas' },
  { name: 'bx-briefcase', label: 'Mochilas' },
  { name: 'bx-book', label: 'Livros' },
  { name: 'bx-glasses', label: 'Óculos' },
  { name: 'bx-closet', label: 'Roupas' },
  { name: 'bx-wallet', label: 'Carteira' },
  { name: 'bx-headphone', label: 'Fones' },
  { name: 'bx-umbrella', label: 'Guarda-chuva' },
  { name: 'bx-tag', label: 'Outros' },
];

export default function AdminPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Dados
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [custodyItems, setCustodyItems] = useState<Item[]>([]);
  const [blocks, setBlocks] = useState<CampusBlock[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'ADMIN' | 'STAFF_PORTARIA' | 'STUDENT'>('ALL');

  // Modais de itens
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [selectedDetailItem, setSelectedDetailItem] = useState<Item | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedPinItem, setSelectedPinItem] = useState<Item | null>(null);
  const [isPinOpen, setIsPinOpen] = useState(false);
  const [selectedEditItem, setSelectedEditItem] = useState<Item | null>(null);
  const [isEditItemOpen, setIsEditItemOpen] = useState(false);

  // Modal de Bloco (Criar/Editar)
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<CampusBlock | null>(null);
  const [blockName, setBlockName] = useState('');
  const [blockDescription, setBlockDescription] = useState('');
  const [blockCampus, setBlockCampus] = useState('Campus Chapecó - Sede');
  const [savingBlock, setSavingBlock] = useState(false);

  // Modal de Categoria (Criar/Editar)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('bx-tag');
  const [savingCategory, setSavingCategory] = useState(false);

  // Modal de Novo Membro Staff/Admin
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'STAFF_PORTARIA' | 'ADMIN'>('STAFF_PORTARIA');
  const [staffDepartment, setStaffDepartment] = useState('Central de Achados - Portaria');
  const [staffWorkLocation, setStaffWorkLocation] = useState('');
  const [savingStaff, setSavingStaff] = useState(false);

  // Modal de Alterar Cargo / Ponto de Usuário
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [editUserRole, setEditUserRole] = useState<'STUDENT' | 'STAFF_PORTARIA' | 'ADMIN'>('STUDENT');
  const [editUserLocation, setEditUserLocation] = useState('');
  const [savingUserRole, setSavingUserRole] = useState(false);

  const isAdmin = currentUser?.role === 'ADMIN';

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  const loadAllData = useCallback(async (userObj: UserSummary) => {
    setLoading(true);
    try {
      const adminOnly = userObj.role === 'ADMIN';
      const [statsData, custodyRes, blocksData, catsData, usersData] = await Promise.all([
        getAdminStats().catch(() => null),
        getFeedItems({ isCustody: true, status: 'ALL', limit: 100 }).catch(() => null),
        getCampusBlocks().catch(() => []),
        getCategories().catch(() => []),
        adminOnly ? getAdminUsers().catch(() => []) : Promise.resolve([]),
      ]);

      setStats(statsData);
      setCustodyItems((custodyRes?.data || []).filter((i) => i.status !== 'RETURNED'));
      setBlocks(blocksData || []);
      setCategories(catsData || []);
      setUsers(usersData || []);
    } catch (err) {
      console.error('Erro ao carregar painel administrativo:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    const user = getCurrentUser();
    if (!token || !user) {
      router.push('/login?redirect=/admin');
      return;
    }
    if (user.role !== 'ADMIN' && user.role !== 'STAFF_PORTARIA') {
      router.push('/');
      return;
    }
    setCurrentUser(user);
    loadAllData(user);
  }, [router, loadAllData]);

  // ── Handlers de Blocos ─────────────────────────────────────────────────────
  function openCreateBlock() {
    setEditingBlock(null);
    setBlockName('');
    setBlockDescription('');
    setBlockCampus('Campus Chapecó - Sede');
    setIsBlockModalOpen(true);
  }

  function openEditBlock(block: CampusBlock) {
    setEditingBlock(block);
    setBlockName(block.name);
    setBlockDescription(block.description || '');
    setBlockCampus(block.campus || 'Campus Chapecó - Sede');
    setIsBlockModalOpen(true);
  }

  async function handleSaveBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!blockName.trim() || savingBlock) return;
    setSavingBlock(true);
    try {
      if (editingBlock) {
        await updateCampusBlock(editingBlock.id, {
          name: blockName.trim(),
          description: blockDescription.trim() || null,
          campus: blockCampus.trim() || 'Campus Chapecó - Sede',
        });
        showToast('Bloco atualizado com sucesso!');
      } else {
        await createCampusBlock({
          name: blockName.trim(),
          description: blockDescription.trim() || null,
          campus: blockCampus.trim() || 'Campus Chapecó - Sede',
        });
        showToast('Bloco cadastrado com sucesso!');
      }
      setIsBlockModalOpen(false);
      if (currentUser) loadAllData(currentUser);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar bloco.', 'error');
    } finally {
      setSavingBlock(false);
    }
  }

  async function handleDeleteBlock(block: CampusBlock) {
    if (!window.confirm(`Deseja realmente excluir o bloco "${block.name}"?`)) return;
    try {
      await deleteCampusBlock(block.id);
      showToast('Bloco excluído com sucesso!');
      if (currentUser) loadAllData(currentUser);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Não foi possível excluir o bloco.', 'error');
    }
  }

  // ── Handlers de Categorias ─────────────────────────────────────────────────
  function openCreateCategory() {
    setEditingCategory(null);
    setCatName('');
    setCatIcon('bx-tag');
    setIsCategoryModalOpen(true);
  }

  function openEditCategory(cat: Category) {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatIcon(cat.iconName || 'bx-tag');
    setIsCategoryModalOpen(true);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim() || savingCategory) return;
    setSavingCategory(true);
    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, {
          name: catName.trim(),
          iconName: catIcon,
        });
        showToast('Categoria atualizada com sucesso!');
      } else {
        await createCategory({
          name: catName.trim(),
          iconName: catIcon,
        });
        showToast('Categoria cadastrada com sucesso!');
      }
      setIsCategoryModalOpen(false);
      if (currentUser) loadAllData(currentUser);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar categoria.', 'error');
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleDeleteCategory(cat: Category) {
    if (!window.confirm(`Deseja realmente excluir a categoria "${cat.name}"?`)) return;
    try {
      await deleteCategory(cat.id);
      showToast('Categoria excluída com sucesso!');
      if (currentUser) loadAllData(currentUser);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Não foi possível excluir a categoria.', 'error');
    }
  }

  // ── Handlers de Equipe / Usuários ──────────────────────────────────────────
  function openCreateStaff() {
    setStaffName('');
    setStaffEmail('');
    setStaffPassword('');
    setStaffRole('STAFF_PORTARIA');
    setStaffDepartment('Central de Achados - Portaria');
    setStaffWorkLocation(blocks[0]?.name || '');
    setIsStaffModalOpen(true);
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim() || !staffPassword.trim() || savingStaff) return;
    setSavingStaff(true);
    try {
      await createStaffMember({
        name: staffName.trim(),
        email: staffEmail.trim(),
        password: staffPassword,
        role: staffRole,
        academicCourse: staffDepartment.trim() || undefined,
        workLocation: staffWorkLocation || null,
      });
      showToast('Membro da equipe cadastrado com sucesso!');
      setIsStaffModalOpen(false);
      if (currentUser) loadAllData(currentUser);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao cadastrar membro.', 'error');
    } finally {
      setSavingStaff(false);
    }
  }

  function openEditUserRole(userItem: AdminUserItem) {
    setEditingUser(userItem);
    setEditUserRole((userItem.role as 'STUDENT' | 'STAFF_PORTARIA' | 'ADMIN') || 'STUDENT');
    setEditUserLocation(userItem.workLocation || '');
  }

  async function handleSaveUserRole(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser || savingUserRole) return;
    setSavingUserRole(true);
    try {
      await updateAdminUserRole(editingUser.id, {
        role: editUserRole,
        workLocation: editUserRole === 'STUDENT' ? null : editUserLocation || null,
      });
      showToast('Permissões atualizadas com sucesso!');
      setEditingUser(null);
      if (currentUser) loadAllData(currentUser);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar permissões.', 'error');
    } finally {
      setSavingUserRole(false);
    }
  }

  const tabs: Array<{ key: AdminTab; label: string; icon: string; count?: number }> = [
    { key: 'overview', label: 'Visão Geral', icon: 'bx-grid-alt' },
    ...(isAdmin
      ? [
          { key: 'blocks' as AdminTab, label: 'Blocos', icon: 'bx-buildings', count: blocks.length },
          { key: 'categories' as AdminTab, label: 'Categorias', icon: 'bx-category-alt', count: categories.length },
          { key: 'team' as AdminTab, label: 'Equipe & Usuários', icon: 'bx-group', count: users.length },
        ]
      : []),
  ];

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      u.name.toLowerCase().includes(q) ||
      (u.email && u.email.toLowerCase().includes(q));
    return matchesRole && matchesSearch;
  });

  const filteredBlocks = blocks.filter((b) =>
    !searchTerm.trim() ||
    b.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (b.description && b.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const filteredCategories = categories.filter((c) =>
    !searchTerm.trim() || c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredCustodyItems = custodyItems.filter((it) =>
    !searchTerm.trim() ||
    it.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    it.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="bg-brand-bg text-brand-dark font-sans min-h-screen pb-24 selection:bg-brand-yellow selection:text-brand-dark">
      <Header
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onOpenPublishModal={() => setIsPublishOpen(true)}
        userName={currentUser?.name}
        userAvatar={currentUser?.avatarUrl || undefined}
      />

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Banner Superior do Painel Admin/Portaria */}
        <div className="bg-gradient-to-r from-brand-blue via-brand-blue to-brand-lilac rounded-custom p-5 sm:p-7 text-white shadow-md relative overflow-hidden">
          <div className="absolute -right-8 -top-8 w-44 h-44 bg-brand-yellow/10 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-brand-yellow text-[11px] font-bold uppercase tracking-wider">
                <i className="bx bx-shield-quarter text-sm"></i>
                <span>{isAdmin ? 'Administração do Sistema' : 'Central de Achados — Portaria'}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {isAdmin ? 'Painel Administrativo' : 'Painel da Portaria'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 max-w-xl">
                Gerencie itens sob guarda da portaria, blocos do campus, categorias de pertences e a equipe autorizada.
              </p>
              {currentUser?.workLocation && (
                <div className="inline-flex items-center gap-1.5 text-xs text-white/90 pt-1">
                  <i className="bx bx-map-pin text-brand-yellow"></i>
                  <span>
                    Seu ponto de atendimento: <strong>{currentUser.workLocation}</strong>
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <Link href="/">
                <Button variant="outline" size="sm" leftIcon="bx-arrow-back" className="bg-white/10 text-white border-white/25 hover:bg-white/20">
                  Voltar ao Feed
                </Button>
              </Link>
              <Button
                variant="primary"
                size="sm"
                leftIcon="bx-plus"
                onClick={() => setIsPublishOpen(true)}
              >
                Registrar Item Achado
              </Button>
            </div>
          </div>
        </div>

        {/* Abas de Navegação com Indicador Deslizante */}
        <div className="flex items-center gap-1 bg-white border border-brand-gray rounded-custom p-1.5 shadow-xs overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`relative px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 z-10 ${
                  isActive ? 'text-white' : 'text-slate-600 hover:text-brand-dark'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="adminActiveTab"
                    className="absolute inset-0 bg-brand-blue rounded-lg -z-10 shadow-xs"
                    transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                )}
                <i className={`bx ${tab.icon} text-sm`}></i>
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] leading-none font-bold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ================================================================ */}
        {/* ABA 1: VISÃO GERAL (ADMIN + STAFF)                               */}
        {/* ================================================================ */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Cards de Métricas Reais */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <Card className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Na Portaria</span>
                  <i className="bx bx-shield-alt-2 text-lg text-purple-600"></i>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-brand-dark">{stats?.custodyItems ?? custodyItems.length}</p>
                <p className="text-[11px] text-slate-400">itens ativos sob guarda</p>
              </Card>

              <Card className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Pendentes</span>
                  <i className="bx bx-user-check text-lg text-amber-600"></i>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-amber-700">{stats?.pendingClaims ?? 0}</p>
                <p className="text-[11px] text-slate-400">reivindicações para analisar</p>
              </Card>

              <Card className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Aguardando PIN</span>
                  <i className="bx bx-key text-lg text-brand-blue"></i>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-brand-blue">{stats?.approvedClaims ?? 0}</p>
                <p className="text-[11px] text-slate-400">retiradas aprovadas</p>
              </Card>

              <Card className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Devolvidos</span>
                  <i className="bx bx-check-double text-lg text-emerald-600"></i>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-brand-dark">{stats?.returnedItems ?? 0}</p>
                <p className="text-[11px] text-slate-400">entregas concluídas</p>
              </Card>
            </div>

            {/* Lista de Itens Ativos sob Custódia da Portaria */}
            <Card className="p-0 overflow-hidden">
              <div className="p-4 border-b border-brand-gray bg-slate-50/70 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="font-extrabold text-sm text-brand-dark flex items-center gap-1.5">
                    <i className="bx bx-package text-brand-blue text-base"></i>
                    Itens Sob Guarda da Portaria ({filteredCustodyItems.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Analise reivindicações, valide o PIN na retirada presencial ou edite os detalhes do item.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon="bx-refresh"
                  onClick={() => currentUser && loadAllData(currentUser)}
                >
                  Atualizar
                </Button>
              </div>

              {loading ? (
                <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <i className="bx bx-loader-alt bx-spin text-brand-blue text-lg"></i>
                  <span>Carregando itens da portaria...</span>
                </div>
              ) : filteredCustodyItems.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <div className="w-12 h-12 rounded-full bg-blue-50 text-brand-blue flex items-center justify-center text-2xl mx-auto">
                    <i className="bx bx-check-shield"></i>
                  </div>
                  <p className="font-bold text-sm text-brand-dark">Nenhum item pendente na portaria</p>
                  <p className="text-xs text-slate-500">Todos os itens registrados sob custódia já foram devolvidos.</p>
                </div>
              ) : (
                <div className="divide-y divide-brand-gray">
                  {filteredCustodyItems.map((item) => {
                    const claimsCount = item._count?.claims ?? 0;
                    const isApproved = item.activeClaimStatus === 'APPROVED' || item.hasApprovedClaim;
                    return (
                      <div
                        key={item.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {item.thumbnailUrl || item.photoUrl ? (
                            <img
                              src={item.thumbnailUrl || item.photoUrl || ''}
                              alt={item.title}
                              className="w-12 h-12 rounded-xl object-cover border border-brand-gray shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-slate-100 text-brand-blue flex items-center justify-center text-xl shrink-0 border border-brand-gray">
                              <i className={`bx ${item.category?.iconName || 'bx-cube'}`}></i>
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-bold text-sm text-brand-dark truncate">{item.title}</h3>
                              {isApproved ? (
                                <Badge variant="blue" size="sm">Aguardando PIN</Badge>
                              ) : claimsCount > 0 ? (
                                <Badge variant="yellow" size="sm">{claimsCount} reivindicação(ões)</Badge>
                              ) : (
                                <Badge variant="portaria" size="sm">Em guarda</Badge>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {item.block?.name}
                              {item.custodyLocation ? ` • Guarda: ${item.custodyLocation}` : ''} • {item.category?.name}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon="bx-edit"
                            onClick={() => {
                              setSelectedEditItem(item);
                              setIsEditItemOpen(true);
                            }}
                          >
                            Editar
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon="bx-user-check"
                            onClick={() => {
                              setSelectedDetailItem(item);
                              setIsDetailOpen(true);
                            }}
                          >
                            {isApproved ? 'Ver Aprovado' : `Reivindicações (${claimsCount})`}
                          </Button>
                          {isApproved && (
                            <Button
                              variant="primary"
                              size="sm"
                              leftIcon="bx-key"
                              onClick={() => {
                                setSelectedPinItem(item);
                                setIsPinOpen(true);
                              }}
                            >
                              Validar PIN
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* ================================================================ */}
        {/* ABA 2: BLOCOS DO CAMPUS (APENAS ADMIN)                           */}
        {/* ================================================================ */}
        {activeTab === 'blocks' && isAdmin && (
          <Card className="p-0 overflow-hidden">
            <div className="p-4 border-b border-brand-gray bg-slate-50/70 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="font-extrabold text-sm text-brand-dark flex items-center gap-1.5">
                  <i className="bx bx-buildings text-brand-blue text-base"></i>
                  Blocos do Campus ({filteredBlocks.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Cadastre e gerencie os blocos oficiais usados nos filtros, publicações e pontos da portaria.
                </p>
              </div>
              <Button variant="primary" size="sm" leftIcon="bx-plus" onClick={openCreateBlock}>
                Novo Bloco
              </Button>
            </div>

            <div className="divide-y divide-brand-gray">
              {filteredBlocks.map((block) => (
                <div
                  key={block.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-brand-dark">{block.name}</span>
                      <Badge variant="neutral" size="sm">
                        {block._count?.items ?? 0} ativo(s)
                      </Badge>
                    </div>
                    {block.description && (
                      <p className="text-xs text-slate-500 mt-0.5">{block.description}</p>
                    )}
                    <p className="text-[11px] text-slate-400 mt-0.5">{block.campus}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button variant="outline" size="sm" leftIcon="bx-edit" onClick={() => openEditBlock(block)}>
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon="bx-trash"
                      onClick={() => handleDeleteBlock(block)}
                      className="text-red-600 hover:bg-red-50"
                    >
                      Excluir
                    </Button>
                  </div>
                </div>
              ))}

              {filteredBlocks.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">Nenhum bloco encontrado.</div>
              )}
            </div>
          </Card>
        )}

        {/* ================================================================ */}
        {/* ABA 3: CATEGORIAS (APENAS ADMIN)                                 */}
        {/* ================================================================ */}
        {activeTab === 'categories' && isAdmin && (
          <Card className="p-0 overflow-hidden">
            <div className="p-4 border-b border-brand-gray bg-slate-50/70 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="font-extrabold text-sm text-brand-dark flex items-center gap-1.5">
                  <i className="bx bx-category-alt text-brand-blue text-base"></i>
                  Categorias de Pertences ({filteredCategories.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Gerencie as categorias disponíveis para classificação e filtragem de itens.
                </p>
              </div>
              <Button variant="primary" size="sm" leftIcon="bx-plus" onClick={openCreateCategory}>
                Nova Categoria
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
              {filteredCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-3.5 rounded-xl border border-brand-gray bg-white flex items-center justify-between gap-3 hover:border-brand-blue/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-brand-blueLight text-brand-blue flex items-center justify-center text-xl shrink-0">
                      <i className={`bx ${cat.iconName || 'bx-tag'}`}></i>
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-brand-dark truncate">{cat.name}</p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">
                        {cat.slug} • {cat._count?.items ?? 0} ativo(s)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      className="p-2 rounded-lg text-slate-500 hover:text-brand-blue hover:bg-blue-50 transition-colors cursor-pointer"
                      title="Editar categoria"
                    >
                      <i className="bx bx-edit text-base"></i>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      title="Excluir categoria"
                    >
                      <i className="bx bx-trash text-base"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* ================================================================ */}
        {/* ABA 4: EQUIPE & USUÁRIOS (APENAS ADMIN)                          */}
        {/* ================================================================ */}
        {activeTab === 'team' && isAdmin && (
          <Card className="p-0 overflow-hidden">
            <div className="p-4 border-b border-brand-gray bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-extrabold text-sm text-brand-dark flex items-center gap-1.5">
                  <i className="bx bx-group text-brand-blue text-base"></i>
                  Equipe & Usuários ({filteredUsers.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Cadastre operadores da portaria/administradores ou altere permissões e ponto de atendimento.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                  className="px-3 py-1.5 rounded-lg border border-brand-gray bg-white text-xs font-semibold text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-blue"
                >
                  <option value="ALL">Todos os Papéis</option>
                  <option value="ADMIN">Administradores</option>
                  <option value="STAFF_PORTARIA">Portaria / Staff</option>
                  <option value="STUDENT">Estudantes</option>
                </select>
                <Button variant="primary" size="sm" leftIcon="bx-user-plus" onClick={openCreateStaff}>
                  Novo Staff / Admin
                </Button>
              </div>
            </div>

            <div className="divide-y divide-brand-gray">
              {filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={u.avatarUrl} name={u.name} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-brand-dark truncate">{u.name}</span>
                        {u.role === 'ADMIN' ? (
                          <Badge variant="portaria" size="sm">ADMIN</Badge>
                        ) : u.role === 'STAFF_PORTARIA' ? (
                          <Badge variant="blue" size="sm">PORTARIA</Badge>
                        ) : (
                          <Badge variant="neutral" size="sm">ESTUDANTE</Badge>
                        )}
                        {u.workLocation && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-semibold">
                            <i className="bx bx-map-pin"></i>
                            {u.workLocation}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">{u.email}</p>
                      <p className="text-[11px] text-slate-400">
                        {u.academicCourse || 'Unochapecó'} • {u._count?.items ?? 0} publicação(ões)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon="bx-cog"
                      onClick={() => openEditUserRole(u)}
                    >
                      Cargo / Ponto
                    </Button>
                  </div>
                </div>
              ))}

              {filteredUsers.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">Nenhum usuário encontrado.</div>
              )}
            </div>
          </Card>
        )}
      </main>

      {/* ── Modal: Criar/Editar Bloco ──────────────────────────────────────── */}
      <Dialog
        isOpen={isBlockModalOpen}
        onClose={() => setIsBlockModalOpen(false)}
        title={editingBlock ? 'Editar Bloco' : 'Cadastrar Novo Bloco'}
        subtitle="Os blocos cadastrados aparecem nos filtros, publicações e pontos da portaria."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setIsBlockModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon="bx-check"
              isLoading={savingBlock}
              onClick={handleSaveBlock}
            >
              {editingBlock ? 'Salvar Alterações' : 'Cadastrar Bloco'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveBlock} className="space-y-3.5">
          <Input
            label="Nome do Bloco *"
            value={blockName}
            onChange={(e) => setBlockName(e.target.value)}
            placeholder="Ex: Bloco D, Auditório Central..."
            required
          />
          <Input
            label="Descrição / Referência"
            value={blockDescription}
            onChange={(e) => setBlockDescription(e.target.value)}
            placeholder="Ex: Salas de aula e laboratórios de engenharia"
          />
          <Input
            label="Campus"
            value={blockCampus}
            onChange={(e) => setBlockCampus(e.target.value)}
            placeholder="Campus Chapecó - Sede"
          />
        </form>
      </Dialog>

      {/* ── Modal: Criar/Editar Categoria ──────────────────────────────────── */}
      <Dialog
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title={editingCategory ? 'Editar Categoria' : 'Cadastrar Nova Categoria'}
        subtitle="Escolha um nome e um ícone para identificar os pertences desta categoria."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setIsCategoryModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon="bx-check"
              isLoading={savingCategory}
              onClick={handleSaveCategory}
            >
              {editingCategory ? 'Salvar Alterações' : 'Cadastrar Categoria'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <Input
            label="Nome da Categoria *"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Ex: Materiais Escolares, Acessórios..."
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">Ícone da Categoria</label>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.name}
                  type="button"
                  onClick={() => setCatIcon(opt.name)}
                  className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    catIcon === opt.name
                      ? 'bg-brand-blueLight border-brand-blue text-brand-blue font-bold'
                      : 'bg-slate-50 border-brand-gray text-slate-600 hover:bg-white'
                  }`}
                  title={opt.label}
                >
                  <i className={`bx ${opt.name} text-xl`}></i>
                  <span className="text-[10px] truncate w-full text-center">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </form>
      </Dialog>

      {/* ── Modal: Cadastrar Novo Staff / Admin ────────────────────────────── */}
      <Dialog
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        title="Cadastrar Membro da Equipe"
        subtitle="Crie uma conta verificada para operadores da Portaria ou Administradores."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setIsStaffModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon="bx-user-plus"
              isLoading={savingStaff}
              onClick={handleCreateStaff}
            >
              Cadastrar Membro
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateStaff} className="space-y-3.5">
          <Input
            label="Nome Completo *"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder="Ex: Carlos Portaria Bloco G"
            required
          />
          <Input
            label="E-mail Institucional *"
            type="email"
            value={staffEmail}
            onChange={(e) => setStaffEmail(e.target.value)}
            placeholder="portaria.g@unochapeco.edu.br"
            required
          />
          <Input
            label="Senha Inicial *"
            type="password"
            value={staffPassword}
            onChange={(e) => setStaffPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Papel / Permissão</label>
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as 'STAFF_PORTARIA' | 'ADMIN')}
                className="w-full px-3 py-2.5 rounded-lg border border-brand-gray bg-white text-sm text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-blue"
              >
                <option value="STAFF_PORTARIA">Portaria / Staff</option>
                <option value="ADMIN">Administrador</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Bloco de Atendimento</label>
              <select
                value={staffWorkLocation}
                onChange={(e) => setStaffWorkLocation(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-brand-gray bg-white text-sm text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-blue"
              >
                <option value="">Selecione um bloco...</option>
                {blocks.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label="Setor / Departamento"
            value={staffDepartment}
            onChange={(e) => setStaffDepartment(e.target.value)}
            placeholder="Ex: Central de Achados - Portaria"
          />
        </form>
      </Dialog>

      {/* ── Modal: Alterar Cargo e Bloco de Atendimento de Usuário ─────────── */}
      <Dialog
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        title="Gerenciar Permissões"
        subtitle={editingUser ? `${editingUser.name} (${editingUser.email})` : ''}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditingUser(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon="bx-check"
              isLoading={savingUserRole}
              onClick={handleSaveUserRole}
            >
              Salvar Permissões
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveUserRole} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Papel no Sistema</label>
            <select
              value={editUserRole}
              onChange={(e) => setEditUserRole(e.target.value as 'STUDENT' | 'STAFF_PORTARIA' | 'ADMIN')}
              className="w-full px-3 py-2.5 rounded-lg border border-brand-gray bg-white text-sm text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-blue"
            >
              <option value="STUDENT">Estudante</option>
              <option value="STAFF_PORTARIA">Portaria / Staff</option>
              <option value="ADMIN">Administrador</option>
            </select>
          </div>

          {editUserRole !== 'STUDENT' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Bloco / Ponto de Atendimento</label>
              <select
                value={editUserLocation}
                onChange={(e) => setEditUserLocation(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-brand-gray bg-white text-sm text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-blue"
              >
                <option value="">Selecione um bloco cadastrado...</option>
                {blocks.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </form>
      </Dialog>

      {/* Modais de Itens (Publicar, Detalhes/Reivindicações, PIN, Editar) */}
      <PublishModal
        isOpen={isPublishOpen}
        onClose={() => setIsPublishOpen(false)}
        onSuccess={() => currentUser && loadAllData(currentUser)}
        blocks={blocks}
        categories={categories}
      />

      <ItemDetailModal
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedDetailItem(null);
        }}
        item={selectedDetailItem}
        onItemUpdated={() => currentUser && loadAllData(currentUser)}
        onOpenPinModal={(it) => {
          setSelectedPinItem(it);
          setIsPinOpen(true);
        }}
        onOpenEditModal={(it) => {
          setSelectedEditItem(it);
          setIsEditItemOpen(true);
        }}
      />

      <HandoffPinModal
        isOpen={isPinOpen}
        onClose={() => {
          setIsPinOpen(false);
          setSelectedPinItem(null);
        }}
        onSuccess={() => {
          if (currentUser) loadAllData(currentUser);
          if (isDetailOpen) {
            setIsDetailOpen(false);
            setSelectedDetailItem(null);
          }
        }}
        item={selectedPinItem}
      />

      <EditItemModal
        isOpen={isEditItemOpen}
        onClose={() => {
          setIsEditItemOpen(false);
          setSelectedEditItem(null);
        }}
        onSuccess={() => currentUser && loadAllData(currentUser)}
        onDeleteSuccess={() => {
          setIsEditItemOpen(false);
          setSelectedEditItem(null);
          if (isDetailOpen) {
            setIsDetailOpen(false);
            setSelectedDetailItem(null);
          }
          if (currentUser) loadAllData(currentUser);
        }}
        item={selectedEditItem}
        blocks={blocks}
        categories={categories}
      />

      <MobileBottomNav onOpenPublishModal={() => setIsPublishOpen(true)} activeTab="feed" />
    </div>
  );
}
