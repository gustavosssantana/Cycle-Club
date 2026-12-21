"use client";

import { useState } from "react";
import clsx from "clsx";
import { Bike as BikeIcon, Wrench, Zap } from "lucide-react";
import { BikeIconSpin } from "./BikeIconSpin";

export interface BikeGridSpot {
  number: number;
  row: number;
  col: number;
  /** true = bike do professor: aparece no mapa, nunca reservável. */
  isProfessorSpot?: boolean;
}

export interface BikeGridProps {
  /** Layout real da sala (posição de cada vaga) — vem da API, nunca fixo. */
  spots: BikeGridSpot[];
  /** Numero da bike do proprio aluno, se houver. */
  selectedBike?: number;
  occupiedBikes?: number[];
  maintenanceBikes?: number[];
  /** Bike favorita sugerida (historico do aluno), quando livre. */
  favoriteBike?: number;
  /** Bike que acabou de ficar ocupada por outra pessoa (corrida) — treme e avisa. */
  conflictBike?: number;
  /** Mapa de uso (%) por bike, para o relatorio de gestao — desativa a selecao. */
  usage?: Record<number, number>;
  onSelect?: (bikeNumber: number) => void;
}

/**
 * Mapa da sala: layout vem de `spots` (posição real de cada vaga, inclusive
 * a bike do professor, que a gestão pode reposicionar/esconder — EVO.md e
 * EVO-CLIENTE.md item 3). Estados: livre, ocupada, em manutencao, a minha,
 * favorita sugerida e a bike do professor — cada um com aparencia propria,
 * nunca so pela cor (rotulo no aria-label).
 *
 * REDESIGN.md: "bikes entram em onda (01→18); ao tocar, a bike 'estala'
 * (scale 0.9→1.08→1) com anel magenta expandindo". `justTapped` é só pra
 * essa animação de toque — o estado de verdade (minha bike) continua vindo
 * de `selectedBike`, que pode mudar por outro motivo (ex.: recarregar o
 * mapa) sem precisar de um toque.
 */
export function BikeGrid({
  spots,
  selectedBike,
  occupiedBikes = [],
  maintenanceBikes = [],
  favoriteBike,
  conflictBike,
  usage,
  onSelect,
}: BikeGridProps) {
  const minRow = Math.min(0, ...spots.map((s) => s.row));
  const cols = Math.max(1, ...spots.map((s) => s.col));
  const [justTapped, setJustTapped] = useState<number | null>(null);

  return (
    // AJUSTES-PREVENDA.md item 4: `minmax(44px,1fr)` (MELHORIAS.md Fase 4)
    // garantia o alvo de toque, mas com 9 colunas (18 bikes, 2 fileiras)
    // ultrapassa a largura de 360/390px e cortava as últimas bikes de cada
    // fileira sem nenhum indicativo de scroll. `minmax(0,1fr)` nunca
    // ultrapassa a largura do contêiner — as células encolhem pra caber
    // inteiras, com `aspect-square` mantendo a célula sempre quadrada (nunca
    // vira um retângulo baixo demais pro alvo de toque). REDESIGN-2.md item
    // 3: 9 colunas em ~350px de largura útil (celular) já usa quase toda a
    // largura matematicamente disponível por célula — o gap bem pequeno no
    // celular (`gap-1`) maximiza o diâmetro de cada círculo (~36-38px); o
    // espaço sobra no desktop (`lg:gap-3.5`), onde os círculos já ficam
    // bem maiores só pelo container ser mais largo.
    <div
      // REDESIGN-4.md item 1: o mapa da sala é um "palco" com aparência
      // fixa, igual numa tela de estúdio — não faz parte do modo Dia (ver
      // `.tema-fixo-noite` em app/globals.css); documenta essa decisão já
      // tomada no REDESIGN-3.md pra ninguém reintroduzir um token aqui sem
      // perceber a mistura.
      className="tema-fixo-noite grid gap-1 sm:gap-2.5 lg:gap-3.5"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      role="group"
      aria-label={`Mapa da sala, ${spots.filter((s) => !s.isProfessorSpot).length} bikes`}
    >
      {spots.map((spot) => {
        const n = spot.number;
        const isMaintenance = maintenanceBikes.includes(n);
        const isOccupied = occupiedBikes.includes(n);
        const isMine = selectedBike === n;
        const isFavorite = favoriteBike === n && !isMine && !isOccupied && !isMaintenance;
        const isConflict = conflictBike === n;
        const usagePct = usage?.[n];
        const interactive = Boolean(onSelect) && usage == null && !spot.isProfessorSpot;
        const disabled = !interactive || isMaintenance || (isOccupied && !isMine);

        let label = "livre";
        if (spot.isProfessorSpot) label = "bike do professor, não reservável";
        else if (isMaintenance) label = "em manutenção";
        else if (isMine) label = "a minha";
        else if (isFavorite) label = "favorita sugerida";
        else if (isOccupied) label = "ocupada";
        if (usagePct != null && !spot.isProfessorSpot) label = isMaintenance ? "em manutenção" : `${usagePct}% de uso`;

        const usageStyle =
          usagePct != null && !isMaintenance && !spot.isProfessorSpot
            ? {
                background: usagePct > 90 ? "#a38722" : usagePct > 80 ? "#b3195c" : "#582044",
                borderColor: "transparent",
                color: "#faf8ff",
              }
            : undefined;

        return (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => {
              if (!interactive || disabled) return;
              setJustTapped(n);
              window.setTimeout(() => setJustTapped((atual) => (atual === n ? null : atual)), 400);
              onSelect?.(n);
            }}
            aria-label={spot.isProfessorSpot ? "Bike do professor, não reservável" : `Bike ${String(n).padStart(2, "0")}, ${label}`}
            aria-pressed={isMine}
            style={{
              ...usageStyle,
              gridRow: spot.row - minRow + 1,
              gridColumn: spot.col,
              // "bikes entram em onda (01→18)" — atraso por número, não por
              // posição no DOM (que já é por número, mas deixa explícito).
              animationDelay: `${Math.max(0, n - 1) * 35}ms`,
              // REDESIGN-2.md item 3: "palco do professor como na referência
              // (trapézio roxo 'PROFESSOR')" — clip-path recorta o trapézio,
              // sem precisar de outro elemento/forma.
              ...(spot.isProfessorSpot ? { clipPath: "polygon(18% 0%, 82% 0%, 100% 100%, 0% 100%)" } : undefined),
            }}
            className={clsx(
              // REDESIGN-3.md item 4: no celular o ícone sai (só número
              // grande, como na referência 03) — o texto cresce bastante
              // (de 9px pra ~15px) pra preencher o espaço que o ícone
              // deixou e continuar fácil de ler/tocar.
              "relative flex aspect-square w-full flex-col items-center justify-center gap-0.5 border text-[15px] font-bold transition sm:gap-1 sm:text-xs motion-safe:animate-fade-up-in",
              spot.isProfessorSpot ? "rounded-none" : "rounded-full",
              justTapped === n && "motion-safe:animate-pop-select",
              isConflict && "motion-safe:animate-shake",
              spot.isProfessorSpot && "border-2 border-aviso/70 bg-roxo text-aviso",
              !spot.isProfessorSpot && !usageStyle && isMine && "border-destaque bg-destaque text-[#140007]",
              !spot.isProfessorSpot && !usageStyle && isFavorite && "border-aviso bg-[#181620] text-aviso",
              !spot.isProfessorSpot &&
                !usageStyle &&
                isMaintenance &&
                "border-transparent bg-[repeating-linear-gradient(45deg,#272330,#272330_5px,#332b3b_5px,#332b3b_10px)] text-[#a397af]",
              !spot.isProfessorSpot &&
                !usageStyle &&
                isOccupied &&
                !isMine &&
                !isMaintenance &&
                "border-transparent bg-[#342a3d] text-[#766a85]",
              !spot.isProfessorSpot &&
                !usageStyle &&
                !isMine &&
                !isFavorite &&
                !isMaintenance &&
                !isOccupied &&
                "border-[#6d5c7c] bg-[#181620] text-[#c1b6cc]",
              interactive && !disabled ? "cursor-pointer hover:brightness-110 motion-safe:hover:scale-105" : "cursor-default",
            )}
          >
            {/* REDESIGN-2.md item C.6: "mapa de bikes vivo — bikes livres com
                um brilho sutil passando de tempos em tempos; a do professor
                com os raios amarelos piscando; ao escolher, a roda da bike
                escolhida gira." */}
            {!spot.isProfessorSpot && !isMine && !isOccupied && !isMaintenance && usagePct == null && (
              <span aria-hidden className="absolute inset-0 rounded-full bg-destaque/0 motion-safe:animate-pulse-glow" style={{ boxShadow: "0 0 0 1px rgba(236,10,103,0.35)", animationDuration: "4s" }} />
            )}
            {spot.isProfessorSpot && (
              <>
                <Zap className="absolute -left-1 top-1 h-3.5 w-3.5 -rotate-12 fill-current text-aviso motion-safe:animate-pulse-glow sm:h-4 sm:w-4" style={{ animationDuration: "2s" }} aria-hidden />
                <Zap className="absolute -right-1 top-1 h-3.5 w-3.5 rotate-12 fill-current text-aviso motion-safe:animate-pulse-glow sm:h-4 sm:w-4" style={{ animationDuration: "2s", animationDelay: "0.6s" }} aria-hidden />
              </>
            )}
            {/* REDESIGN-3.md item 4: ícone só a partir do sm — no celular
                fica só o número/"Prof.", limpo, igual à referência. */}
            {!spot.isProfessorSpot && (
              <span className="hidden items-center justify-center sm:flex">
                {isMaintenance ? (
                  <Wrench className="h-5 w-5 lg:h-7 lg:w-7" aria-hidden />
                ) : (
                  <BikeIconSpin className="h-5 w-5 lg:h-7 lg:w-7" spinning={isMine} />
                )}
              </span>
            )}
            {spot.isProfessorSpot && (
              <span className="hidden sm:flex sm:items-center sm:justify-center">
                <BikeIcon className="h-5 w-5 lg:h-7 lg:w-7" aria-hidden />
              </span>
            )}
            <span className={spot.isProfessorSpot ? "text-[11px] sm:text-xs" : undefined}>
              {spot.isProfessorSpot ? "Prof." : String(n).padStart(2, "0")}
            </span>
            {usagePct != null && !spot.isProfessorSpot && (
              <small className="hidden text-[10px] font-normal sm:block">{isMaintenance ? "Manut." : `${usagePct}%`}</small>
            )}
            {isFavorite && <span aria-hidden className="absolute right-0.5 top-0.5 text-[8px] text-aviso sm:right-1.5 sm:top-1 sm:text-[10px]">★</span>}
            {justTapped === n && (
              <span aria-hidden className="absolute inset-0 rounded-full border-2 border-destaque motion-safe:animate-ring-expand" />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function BikeGridLegend({ hasProfessorSpot = true }: { hasProfessorSpot?: boolean }) {
  return (
    <div className="mt-6 flex flex-wrap gap-4 text-xs text-texto-suave">
      <span className="flex items-center gap-1.5">
        <i className="h-3 w-3 rounded-full border border-[#6d5c7c]" /> Livre
      </span>
      <span className="flex items-center gap-1.5">
        <i className="h-3 w-3 rounded-full bg-[#342a3d]" /> Ocupada
      </span>
      <span className="flex items-center gap-1.5">
        <i className="h-3 w-3 rounded-full bg-[#a397af]" /> Manutenção
      </span>
      <span className="flex items-center gap-1.5">
        <i className="h-3 w-3 rounded-full bg-destaque" /> A minha
      </span>
      <span className="flex items-center gap-1.5 text-aviso">★ Favorita sugerida</span>
      {hasProfessorSpot && (
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 border-2 border-aviso/70 bg-roxo" style={{ clipPath: "polygon(18% 0%, 82% 0%, 100% 100%, 0% 100%)" }} /> Bike
          do professor
        </span>
      )}
    </div>
  );
}
