'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { getLeaderboard, getCurrentUser } from '../../services/api';
import { Header } from '../../components/common/Header';
import { MobileBottomNav } from '../../components/common/MobileBottomNav';
import { Card, Avatar } from '../../components/ui';
import { UserSummary } from '../../types';

interface LeaderboardUser {
  id: string;
  name: string;
  academicCourse: string;
  avatarUrl?: string | null;
  score: number;
  returnedCount: number;
  foundCount: number;
  lostCount: number;
  hintsCount: number;
}

interface RawLeaderboardEntry {
  id: string;
  name: string;
  academicCourse?: string | null;
  avatarUrl?: string | null;
  role?: string;
  score?: number;
  reputationScore?: number;
  periodScore?: number;
  returnedCount?: number;
  returnedItemsCount?: number;
  foundCount?: number;
  foundItemsCount?: number;
  lostCount?: number;
  lostItemsCount?: number;
  hintsCount?: number;
  helpfulHintsCount?: number;
}

export default function RankPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);
  const [rankingCategory, setRankingCategory] = useState<'returned' | 'found' | 'lost'>('returned');
  const [period, setPeriod] = useState<'month' | 'semester' | 'all'>('semester');
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const now = new Date();
  const currentSemesterLabel = `Semestre ${now.getFullYear()}/${now.getMonth() < 6 ? 1 : 2}`;

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('achei_token') : null;
    const user = getCurrentUser();
    if (!token || !user) {
      router.push('/login?redirect=/rank');
      return;
    }
    setCurrentUser(user);
  }, [router]);

  useEffect(() => {
    if (!currentUser) return;
    let active = true;

    async function loadRankData() {
      setLoading(true);
      try {
        const rankRes = await getLeaderboard({
          period,
          category: rankingCategory,
          limit: 50,
        }).catch(() => null);

        if (!active) return;

        const rawList: RawLeaderboardEntry[] = Array.isArray(rankRes)
          ? rankRes
          : Array.isArray((rankRes as { data?: RawLeaderboardEntry[] })?.data)
          ? ((rankRes as { data?: RawLeaderboardEntry[] }).data || [])
          : [];

        const academicOnly = rawList.filter(
          (u) => u.role !== 'ADMIN' && u.role !== 'STAFF_PORTARIA'
        );

        setLeaderboard(
          academicOnly.map((item) => ({
            id: item.id,
            name: item.name,
            academicCourse: item.academicCourse || 'Graduação',
            avatarUrl: item.avatarUrl ?? null,
            score:
              period === 'all'
                ? item.reputationScore ?? item.score ?? 0
                : item.periodScore ?? item.reputationScore ?? item.score ?? 0,
            returnedCount: item.returnedItemsCount ?? item.returnedCount ?? 0,
            foundCount: item.foundItemsCount ?? item.foundCount ?? 0,
            lostCount: item.lostItemsCount ?? item.lostCount ?? 0,
            hintsCount: item.helpfulHintsCount ?? item.hintsCount ?? 0,
          }))
        );
      } catch (err) {
        console.error('Erro ao carregar ranking:', err);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadRankData();
    return () => {
      active = false;
    };
  }, [currentUser, period, rankingCategory]);

  const filteredLeaderboard = leaderboard.filter(
    (item) =>
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.academicCourse.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const top1 = filteredLeaderboard[0];
  const top2 = filteredLeaderboard[1];
  const top3 = filteredLeaderboard[2];
  const restList = filteredLeaderboard.slice(3);

  const leaderBadgeLabel =
    rankingCategory === 'returned'
      ? 'LÍDER EM DEVOLUÇÕES'
      : rankingCategory === 'found'
      ? 'TOP LOCALIZADOR'
      : 'MAIS DISTRAÍDO';

  const getMetricDisplay = (user: LeaderboardUser) => {
    if (rankingCategory === 'found') {
      return {
        value: user.foundCount,
        unit: user.foundCount === 1 ? 'achado' : 'achados',
        secondary: `${user.score} pts`,
      };
    }
    if (rankingCategory === 'lost') {
      return {
        value: user.lostCount,
        unit: user.lostCount === 1 ? 'perdido' : 'perdidos',
        secondary: '',
      };
    }
    return {
      value: user.returnedCount,
      unit: user.returnedCount === 1 ? 'devolução' : 'devoluções',
      secondary: `${user.score} pts`,
    };
  };

  return (
    <div className="bg-brand-bg text-brand-dark font-sans min-h-screen pb-24 selection:bg-brand-yellow selection:text-brand-dark">
      {/* 1. Header Oficial */}
      <Header
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onOpenPublishModal={() => router.push('/')}
        userName={currentUser?.name}
        userAvatar={currentUser?.avatarUrl || undefined}
      />

      {/* 2. Conteúdo Principal */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
        
        {/* Banner de Destaque */}
        <div className="bg-gradient-to-r from-brand-blue via-brand-blue to-brand-blueHover text-white rounded-custom p-6 sm:p-8 shadow-xs mb-6 relative overflow-hidden">
          <div className="absolute -right-8 -top-8 w-56 h-56 rounded-full bg-brand-lilac/25 blur-3xl pointer-events-none"></div>
          <div className="absolute -left-12 -bottom-12 w-48 h-48 rounded-full bg-brand-yellow/15 blur-2xl pointer-events-none"></div>

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white/10 border border-white/20 text-xs font-bold text-brand-yellow uppercase tracking-wider">
                <i className="bx bx-medal text-sm"></i>
                Reconhecimento Acadêmico Unochapecó
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Ranking de Solidariedade Comunitária
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Descubra os estudantes e guardiões que mais colaboram na devolução e localização de pertences no campus.
              </p>
            </div>

            {/* Filtro de Período */}
            <div className="bg-white/10 border border-white/20 p-1 rounded-xl flex items-center gap-1 self-start md:self-center shrink-0">
              <button
                onClick={() => setPeriod('month')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer min-h-[36px] ${
                  period === 'month'
                    ? 'bg-brand-yellow text-brand-dark shadow-xs'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Este Mês
              </button>
              <button
                onClick={() => setPeriod('semester')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer min-h-[36px] ${
                  period === 'semester'
                    ? 'bg-brand-yellow text-brand-dark shadow-xs'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {currentSemesterLabel}
              </button>
              <button
                onClick={() => setPeriod('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer min-h-[36px] ${
                  period === 'all'
                    ? 'bg-brand-yellow text-brand-dark shadow-xs'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Geral
              </button>
            </div>
          </div>
        </div>

        {/* Categorias do Ranking */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          <button
            onClick={() => setRankingCategory('returned')}
            className={`p-4 rounded-custom text-left shadow-xs transition-all flex items-center justify-between cursor-pointer min-h-[44px] ${
              rankingCategory === 'returned'
                ? 'bg-white border-2 border-brand-blue ring-2 ring-blue-100'
                : 'bg-white border border-brand-gray hover:border-slate-300 opacity-80 hover:opacity-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-brand-yellow text-brand-dark flex items-center justify-center font-extrabold text-2xl shadow-xs shrink-0">
                <i className="bx bx-check-shield"></i>
              </div>
              <div>
                <span className={`text-[10px] font-bold uppercase tracking-wider ${rankingCategory === 'returned' ? 'text-brand-blue' : 'text-slate-500'}`}>Top Devoluções</span>
                <h3 className="text-sm font-extrabold text-brand-dark">Mais Devolveram</h3>
                <p className="text-xs text-slate-500">Heróis do campus</p>
              </div>
            </div>
            <i className={`bx bx-chevron-right text-xl ${rankingCategory === 'returned' ? 'text-brand-blue' : 'text-slate-400'}`}></i>
          </button>

          <button
            onClick={() => setRankingCategory('found')}
            className={`p-4 rounded-custom text-left shadow-xs transition-all flex items-center justify-between cursor-pointer min-h-[44px] ${
              rankingCategory === 'found'
                ? 'bg-white border-2 border-brand-blue ring-2 ring-blue-100'
                : 'bg-white border border-brand-gray hover:border-slate-300 opacity-80 hover:opacity-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-brand-blue text-white flex items-center justify-center font-extrabold text-2xl shadow-xs shrink-0">
                <i className="bx bx-search"></i>
              </div>
              <div>
                <span className={`text-[10px] font-bold uppercase tracking-wider ${rankingCategory === 'found' ? 'text-brand-blue' : 'text-slate-500'}`}>Top Localizadores</span>
                <h3 className="text-sm font-extrabold text-brand-dark">Mais Acharam</h3>
                <p className="text-xs text-slate-500">Guardiões dos blocos</p>
              </div>
            </div>
            <i className={`bx bx-chevron-right text-xl ${rankingCategory === 'found' ? 'text-brand-blue' : 'text-slate-400'}`}></i>
          </button>

          <button
            onClick={() => setRankingCategory('lost')}
            className={`p-4 rounded-custom text-left shadow-xs transition-all flex items-center justify-between cursor-pointer min-h-[44px] ${
              rankingCategory === 'lost'
                ? 'bg-white border-2 border-brand-blue ring-2 ring-blue-100'
                : 'bg-white border border-brand-gray hover:border-slate-300 opacity-80 hover:opacity-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-brand-lilac text-white flex items-center justify-center font-extrabold text-2xl shadow-xs shrink-0">
                <i className="bx bx-help-circle"></i>
              </div>
              <div>
                <span className={`text-[10px] font-bold uppercase tracking-wider ${rankingCategory === 'lost' ? 'text-brand-blue' : 'text-slate-500'}`}>Mais Distraídos</span>
                <h3 className="text-sm font-extrabold text-brand-dark">Mais Perderam</h3>
                <p className="text-xs text-slate-500">Publicações de perda</p>
              </div>
            </div>
            <i className={`bx bx-chevron-right text-xl ${rankingCategory === 'lost' ? 'text-brand-blue' : 'text-slate-400'}`}></i>
          </button>
        </div>

        {/* Layout de 2 Colunas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Coluna Esquerda: Regras e Pontuação */}
          <aside className="hidden lg:block lg:col-span-4 space-y-5">
            <Card className="space-y-3">
              <div className="flex items-center justify-between border-b border-brand-gray pb-2">
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <i className="bx bx-award text-brand-yellow text-base"></i>
                  Como Ganhar Unopoints?
                </h3>
              </div>
              <div className="space-y-2.5 text-xs text-slate-600">
                <div className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-50 border border-brand-gray">
                  <span className="w-7 h-7 rounded-lg bg-brand-yellow text-brand-dark font-extrabold flex items-center justify-center text-xs shrink-0">
                    +20
                  </span>
                  <div>
                    <h4 className="font-bold text-brand-dark text-xs">Devolução Validada por PIN</h4>
                    <p className="text-slate-500 text-[11px]">+20 Unopoints para quem devolveu com PIN de 6 dígitos (+5 pts para o estudante que concluiu o resgate).</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-50 border border-brand-gray">
                  <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-800 font-extrabold flex items-center justify-center text-xs shrink-0 border border-amber-200">
                    +15
                  </span>
                  <div>
                    <h4 className="font-bold text-brand-dark text-xs">Devolução Direta Confirmada</h4>
                    <p className="text-slate-500 text-[11px]">+15 Unopoints ao confirmar a devolução direta de um item achado.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-50 border border-brand-gray">
                  <span className="w-7 h-7 rounded-lg bg-blue-50 text-brand-blue font-extrabold flex items-center justify-center text-xs shrink-0 border border-blue-200">
                    +5
                  </span>
                  <div>
                    <h4 className="font-bold text-brand-dark text-xs">Publicar Item Achado</h4>
                    <p className="text-slate-500 text-[11px]">+5 Unopoints ao cadastrar um pertence encontrado no campus.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-50 border border-brand-gray">
                  <span className="w-7 h-7 rounded-lg bg-purple-50 text-purple-700 font-extrabold flex items-center justify-center text-xs shrink-0 border border-purple-200">
                    +3
                  </span>
                  <div>
                    <h4 className="font-bold text-brand-dark text-xs">Pista / Comentário Útil</h4>
                    <p className="text-slate-500 text-[11px]">+1 Unopoint ao enviar uma pista e +3 Unopoints extras quando o autor confirma que ela ajudou.</p>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between border-b border-brand-gray pb-2">
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <i className="bx bx-shield-quarter text-brand-blue text-sm"></i>
                  Validação Transparente
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Todas as pontuações do ranking são auditadas pela equipe de suporte estudantil e garantidas pelo sistema de segurança com PIN único por resgate.
              </p>
            </Card>
          </aside>

          {/* Coluna Central: Pódio Animado em Cascata + Tabela */}
          <section className="col-span-1 lg:col-span-8 space-y-6">
            {/* Wave Shimmer Skeletons no Carregamento */}
            {loading ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end pt-4">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="bg-white border border-brand-gray rounded-2xl p-6 h-48 animate-shimmer relative overflow-hidden flex flex-col items-center justify-center space-y-3"
                    >
                      <div className="w-12 h-12 rounded-full bg-slate-200"></div>
                      <div className="w-24 h-4 bg-slate-200 rounded"></div>
                      <div className="w-16 h-3 bg-slate-100 rounded"></div>
                    </div>
                  ))}
                </div>
                <div className="bg-white border border-brand-gray rounded-2xl p-6 space-y-3 animate-shimmer relative overflow-hidden">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-10 bg-slate-100 rounded-xl"></div>
                  ))}
                </div>
              </div>
            ) : filteredLeaderboard.length === 0 ? (
              <Card className="text-center py-16 px-4 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 text-brand-yellow mx-auto flex items-center justify-center text-3xl border border-amber-200 shadow-xs animate-bob">
                  <i className="bx bx-trophy"></i>
                </div>
                <h3 className="font-extrabold text-base text-brand-dark">Nenhum registro neste filtro ainda</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                  {searchTerm
                    ? 'Nenhum estudante encontrado com o termo pesquisado.'
                    : 'Ainda não há movimentações registradas para esta categoria e período. Experimente alternar para "Geral" ou outra categoria.'}
                </p>
              </Card>
            ) : (
              <>
                {/* Pódio dos 3 Primeiros - Animado em Cascata (Dealt Moment) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end pt-4">
                  {/* 2º Lugar - Entrada em cascata (delay: 0.1s) */}
                  {top2 && (() => {
                    const metric = getMetricDisplay(top2);
                    return (
                      <motion.div
                        key={`p2-${period}-${rankingCategory}-${top2.id}`}
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: 0.1, ease: [0.2, 0.8, 0.2, 1] }}
                        className="order-2 sm:order-1 transform-gpu"
                      >
                        <Card className="text-center p-4 border-slate-300 space-y-2 relative">
                          <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 font-extrabold text-xs flex items-center justify-center mx-auto absolute -top-3 left-1/2 -translate-x-1/2 ring-2 ring-white">
                            2
                          </div>
                          <Avatar src={top2.avatarUrl} name={top2.name} size="md" className="mx-auto mt-2" />
                          <div>
                            <h4 className="font-bold text-xs sm:text-sm text-brand-dark truncate">{top2.name}</h4>
                            <p className="text-[10px] text-slate-500 truncate">{top2.academicCourse}</p>
                          </div>
                          <div className="pt-1">
                            <span className="text-lg font-extrabold text-slate-700">
                              {metric.value} <span className="text-xs font-bold">{metric.unit}</span>
                            </span>
                            {metric.secondary && (
                              <p className="text-[11px] text-slate-400 font-semibold">{metric.secondary}</p>
                            )}
                          </div>
                        </Card>
                      </motion.div>
                    );
                  })()}

                  {/* 1º Lugar (Destaque Amarelo Solar) - Entrada com destaque central (delay: 0.2s) */}
                  {top1 && (() => {
                    const metric = getMetricDisplay(top1);
                    return (
                      <motion.div
                        key={`p1-${period}-${rankingCategory}-${top1.id}`}
                        initial={{ opacity: 0, y: 40 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.45, delay: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
                        className={`order-1 sm:order-2 transform-gpu ${!top2 ? 'sm:col-start-2' : ''}`}
                      >
                        <div className="bg-gradient-to-b from-amber-50 to-white border-2 border-brand-yellow rounded-custom p-5 text-center shadow-md space-y-2 relative -mt-4">
                          <div className="w-8 h-8 rounded-full bg-brand-yellow text-brand-dark font-black text-sm flex items-center justify-center mx-auto absolute -top-4 left-1/2 -translate-x-1/2 shadow-xs ring-4 ring-white">
                            <i className="bx bxs-crown text-base"></i>
                          </div>
                          <Avatar src={top1.avatarUrl} name={top1.name} size="lg" className="mx-auto mt-2 ring-2 ring-brand-yellow" />
                          <div>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 bg-brand-yellow px-2 py-0.5 rounded-md">
                              {leaderBadgeLabel}
                            </span>
                            <h3 className="font-extrabold text-sm sm:text-base text-brand-dark mt-1 truncate">{top1.name}</h3>
                            <p className="text-xs text-slate-500 truncate">{top1.academicCourse}</p>
                          </div>
                          <div className="pt-2 border-t border-amber-200/60">
                            <span className="text-2xl font-black text-amber-900">{metric.value}</span>
                            <span className="text-xs text-amber-800 font-bold ml-1">{metric.unit}</span>
                            {metric.secondary && (
                              <p className="text-[11px] text-amber-700 font-semibold mt-0.5">{metric.secondary}</p>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })()}

                  {/* 3º Lugar - Entrada em cascata (delay: 0.3s) */}
                  {top3 && (() => {
                    const metric = getMetricDisplay(top3);
                    return (
                      <motion.div
                        key={`p3-${period}-${rankingCategory}-${top3.id}`}
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
                        className="order-3 sm:order-3 transform-gpu"
                      >
                        <Card className="text-center p-4 border-amber-200/80 space-y-2 relative">
                          <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-900 font-extrabold text-xs flex items-center justify-center mx-auto absolute -top-3 left-1/2 -translate-x-1/2 ring-2 ring-white">
                            3
                          </div>
                          <Avatar src={top3.avatarUrl} name={top3.name} size="md" className="mx-auto mt-2" />
                          <div>
                            <h4 className="font-bold text-xs sm:text-sm text-brand-dark truncate">{top3.name}</h4>
                            <p className="text-[10px] text-slate-500 truncate">{top3.academicCourse}</p>
                          </div>
                          <div className="pt-1">
                            <span className="text-lg font-extrabold text-amber-900">
                              {metric.value} <span className="text-xs font-bold">{metric.unit}</span>
                            </span>
                            {metric.secondary && (
                              <p className="text-[11px] text-amber-700/80 font-semibold">{metric.secondary}</p>
                            )}
                          </div>
                        </Card>
                      </motion.div>
                    );
                  })()}
                </div>

                {/* Tabela de Classificação do 4º em diante */}
                <Card className="p-0 overflow-hidden">
                  <div className="p-4 border-b border-brand-gray flex items-center justify-between bg-slate-50/50">
                    <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                      Classificação Geral ({filteredLeaderboard.length} {filteredLeaderboard.length === 1 ? 'Estudante' : 'Estudantes'})
                    </h3>
                  </div>

                  <div className="divide-y divide-brand-gray">
                    {restList.map((item, index) => {
                      const metric = getMetricDisplay(item);
                      return (
                        <div key={item.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 font-extrabold text-xs flex items-center justify-center shrink-0">
                              {index + 4}
                            </span>
                            <Avatar src={item.avatarUrl} name={item.name} size="sm" />
                            <div>
                              <h4 className="font-bold text-xs sm:text-sm text-brand-dark">{item.name}</h4>
                              <p className="text-[11px] text-slate-500">{item.academicCourse}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <span className="font-extrabold text-sm text-brand-dark">
                                {metric.value} {metric.unit}
                              </span>
                              {metric.secondary && (
                                <p className="text-[10px] text-slate-400">{metric.secondary}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {restList.length === 0 && (
                      <div className="p-6 text-center text-xs text-slate-400">
                        Nenhum estudante adicional nesta faixa de classificação.
                      </div>
                    )}
                  </div>
                </Card>
              </>
            )}
          </section>

        </div>
      </main>

      {/* 3. Navegação Mobile */}
      <MobileBottomNav onOpenPublishModal={() => router.push('/')} activeTab="rank" />
    </div>
  );
}
