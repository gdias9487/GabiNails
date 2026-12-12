"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowOut } from "@/components/site/marks";
import { PIX_TTL_MS, readPixDraft, writePixDraft } from "@/lib/booking-draft";
import { createTxid } from "@/lib/pix-mock";
import { useAppData } from "@/hooks/use-app-data";
import { ART_LEVELS, SERVICES_WITH_ART } from "@/lib/booking-calendar";
import { isQuotedServiceName } from "@/lib/service-price";
import { calculateDeposit, calculateRemaining } from "@/lib/utils";

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const SLOTS = ["09:00", "10:30", "13:00", "14:30", "16:00"];

const SERVICES = [
  {
    group: "Gel",
    items: [
      { id: "aplicacao", title: "Aplicação em gel", detail: "Extensor tips, no tamanho que você quiser.", price: 170 },
      { id: "banho", title: "Banho de gel", detail: "Brilho e resistência, no seu tamanho.", price: 125 },
      { id: "esmaltacao", title: "Esmaltação em gel", detail: "Cor em gel, com acabamento duradouro.", price: 80 },
    ],
  },
  {
    group: "Manutenção",
    items: [
      { id: "manutencao-gel", title: "Manutenção gel", detail: "O alongamento em dia.", price: 115 },
      { id: "manutencao-banho", title: "Manutenção banho", detail: "O banho de gel renovado.", price: 105 },
    ],
  },
  {
    group: "Nail art",
    items: [
      {
        id: "art",
        title: "Nail art à mão livre",
        detail: "O valor sobe com o nível de detalhe.",
        price: 0,
        levels: true,
      },
    ],
  },
] as const;

const LEVELS = ART_LEVELS;

const EXTRAS = [
  { id: "remocao", title: "Remoção", detail: "Tirar o gel com cuidado.", price: 60 },
  { id: "remocao-aplicacao", title: "Remoção para aplicação", detail: "R$ 20 por unha.", price: 20, per: true },
  { id: "recolocacao", title: "Recolocação de unha", detail: "R$ 10 por unha.", price: 10, per: true },
  { id: "long", title: "Unhas longas", detail: "Acrescenta no serviço escolhido.", price: 20, plus: true },
] as const;

const MAIN_IDS = SERVICES.flatMap((group) => group.items.map((item) => item.id));
const ALIASES: Record<string, string> = { classic: "esmaltacao", gel: "aplicacao" };

type ExtraId = (typeof EXTRAS)[number]["id"];

function brl(value: number) {
  return `R$ ${value}`;
}

function isoFrom(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function clampQty(value: number) {
  return Math.min(10, Math.max(1, Math.round(Number.isFinite(value) ? value : 1)));
}

export function BookingForm() {
  const router = useRouter();
  const params = useSearchParams();
  const studio = useAppData();
  const depositSetting = studio.settings.depositAmount;
  const today = useMemo(() => startOfToday(), []);
  const maxMonth = useMemo(() => new Date(today.getFullYear(), today.getMonth() + 6, 1), [today]);
  const requested = ALIASES[params.get("servico") ?? ""] ?? params.get("servico");

  const [service, setService] = useState<string | null>(
    requested && MAIN_IDS.includes(requested as (typeof MAIN_IDS)[number]) ? requested : null,
  );
  const [level, setLevel] = useState<string | null>(null);
  const [wantArt, setWantArt] = useState(false);
  const [extras, setExtras] = useState<Record<ExtraId, { on: boolean; qty: number }>>(() => {
    const initial = Object.fromEntries(EXTRAS.map((item) => [item.id, { on: false, qty: 1 }])) as Record<
      ExtraId,
      { on: boolean; qty: number }
    >;
    if (requested && requested in initial) initial[requested as ExtraId] = { on: true, qty: 1 };
    return initial;
  });
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [result, setResult] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsChecked, setTermsChecked] = useState(false);

  useEffect(() => {
    const draft = readPixDraft();
    if (!draft) return;
    if (draft.service && MAIN_IDS.includes(draft.service as (typeof MAIN_IDS)[number])) {
      setService(draft.service);
    }
    setLevel(draft.level);
    setWantArt(Boolean(draft.service && draft.service !== "art" && draft.level));
    setExtras((current) => {
      const next = { ...current };
      for (const item of EXTRAS) {
        const saved = draft.extras[item.id];
        if (saved) next[item.id] = { on: saved.on, qty: clampQty(saved.qty) };
      }
      return next;
    });
    if (draft.date) {
      const [year, month] = draft.date.split("-").map(Number);
      setDate(draft.date);
      setViewYear(year);
      setViewMonth(month - 1);
    }
    setTime(draft.time);
    const form = document.getElementById("booking-form");
    if (!(form instanceof HTMLFormElement)) return;
    const setValue = (name: string, value: string) => {
      const field = form.elements.namedItem(name);
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.value = value;
    };
    setValue("name", draft.name);
    setValue("email", draft.email);
    setValue("phone", draft.phone);
    setValue("note", draft.note);
  }, []);

  const isArt = service === "art";
  const canAddArt = Boolean(service && SERVICES_WITH_ART.has(service));
  const selectedService = SERVICES.flatMap((group) => [...group.items]).find((item) => item.id === service);
  const serviceQuote = selectedService ? isQuotedServiceName(studio.services, selectedService.title) : false;
  const artQuote = isQuotedServiceName(studio.services, "Nail art à mão livre");
  const addingArt = isArt || (canAddArt && wantArt);
  const selectedLevel = LEVELS.find((item) => item.id === level);
  const chosenExtras = EXTRAS.filter((item) => extras[item.id].on);
  const quote = serviceQuote || (addingArt && artQuote);

  const priced = (() => {
    if (isArt && !selectedLevel && !artQuote) return null;
    if (canAddArt && wantArt && !selectedLevel) return null;
    if (!selectedService && chosenExtras.length === 0) return null;
    const base = !selectedService || serviceQuote || isArt ? 0 : selectedService.price;
    const artPrice = !addingArt || !selectedLevel || quote ? 0 : selectedLevel.price;
    const extraTotal = chosenExtras.reduce((sum, item) => {
      const qty = "per" in item && item.per ? clampQty(extras[item.id].qty) : 1;
      return sum + item.price * qty;
    }, 0);
    return { total: base + artPrice + extraTotal, quote };
  })();

  const days = useMemo(() => {
    const startPad = new Date(viewYear, viewMonth, 1).getDay();
    const count = new Date(viewYear, viewMonth + 1, 0).getDate();
    return { startPad, count };
  }, [viewMonth, viewYear]);

  const viewStart = new Date(viewYear, viewMonth, 1);
  const prevDisabled = viewStart <= new Date(today.getFullYear(), today.getMonth(), 1);
  const nextDisabled = viewStart >= maxMonth;
  const todayIso = isoFrom(today.getFullYear(), today.getMonth(), today.getDate());

  function shiftMonth(step: number) {
    const next = new Date(viewYear, viewMonth + step, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  function setExtra(id: ExtraId, patch: Partial<{ on: boolean; qty: number }>) {
    setExtras((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  }

  function extraAmount(id: ExtraId) {
    const item = EXTRAS.find((entry) => entry.id === id)!;
    const qty = "per" in item && item.per ? clampQty(extras[id].qty) : 1;
    return item.price * qty;
  }

  function extraPriceLabel(id: ExtraId) {
    const item = EXTRAS.find((entry) => entry.id === id)!;
    if ("per" in item && item.per) return extras[id].on ? brl(extraAmount(id)) : `${brl(item.price)} / unha`;
    if ("plus" in item && item.plus) return `+ ${brl(item.price)}`;
    return brl(item.price);
  }

  function extraLine(id: ExtraId) {
    const item = EXTRAS.find((entry) => entry.id === id)!;
    const amount = extraAmount(id);
    if ("per" in item && item.per) {
      const qty = clampQty(extras[id].qty);
      return `${item.title}: ${qty} ${qty === 1 ? "unha" : "unhas"} · ${brl(amount)}`;
    }
    return `${item.title}: ${"plus" in item && item.plus ? "+ " : ""}${brl(amount)}`;
  }

  function slotDisabled(value: string, forDate = date) {
    if (forDate !== todayIso) return false;
    const [hour, minute] = value.split(":").map(Number);
    const now = new Date();
    return hour < now.getHours() || (hour === now.getHours() && minute <= now.getMinutes());
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!date) {
      setResult("Escolhe um dia no calendário pra continuar.");
      document.querySelector(".time-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!event.currentTarget.reportValidity()) return;
    if (!priced) {
      setResult(
        isArt || wantArt ? "Escolhe o nível da nail art pra continuar." : "Escolhe um serviço ou um extra pra continuar.",
      );
      document
        .querySelector(isArt || wantArt ? "#art-levels" : ".service-picker")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const data = new FormData(event.currentTarget);
    const label = selectedService?.title ?? "";
    const levelLabel = addingArt ? (selectedLevel?.title ?? "") : "";
    const lines = chosenExtras.map((item) => extraLine(item.id));
    const note = String(data.get("note") || "").trim();
    const email = String(data.get("email") || "").trim();
    writePixDraft({
      service,
      level,
      extras,
      serviceLabel: label,
      levelLabel,
      lines,
      total: priced.quote ? 0 : priced.total,
      deposit: priced.quote ? depositSetting : calculateDeposit(priced.total, depositSetting),
      quote: priced.quote,
      date: String(data.get("date")),
      time: String(data.get("time")),
      name: String(data.get("name")),
      phone: String(data.get("phone")),
      email,
      note,
      txid: createTxid(),
      expiresAt: Date.now() + PIX_TTL_MS,
      paidAt: null,
    });
    router.push("/agendar/pagamento");
  }

  const sinal = priced ? (priced.quote ? depositSetting : calculateDeposit(priced.total, depositSetting)) : depositSetting;
  const depositLabel = brl(sinal);

  useEffect(() => {
    if (termsAccepted) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.getElementById("terms-title")?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [termsAccepted]);

  return (
    <div className="wrap">
      {termsAccepted ? null : (
        <div className="terms-modal" role="dialog" aria-modal="true" aria-labelledby="terms-title">
          <div className="terms-modal-card booking-terms">
            <h2 id="terms-title" tabIndex={-1}>
              Termos do agendamento
            </h2>
            <p>Leia e concorde para seguir com o horário.</p>
            <ol>
              <li>
                Os valores do site são uma estimativa. O valor real varia de acordo com as necessidades de
                cada cliente e é estipulado na hora do atendimento.
              </li>
              <li>
                O sinal de {depositLabel} não é devolvido. Com aviso de até 48 horas antes, ele pode ser
                reaproveitado.
              </li>
              <li>Chegue no horário. A agenda é fechada, uma cliente seguida da outra.</li>
              <li>Venha sem esmalte.</li>
              <li>A tolerância de atraso é de 15 minutos. Passou disso, o atendimento não é feito.</li>
              <li>Chegar depois do horário combinado afeta a decoração.</li>
              <li>Saia cedo e se programe, principalmente em dia de chuva ou horário de pico.</li>
              <li>Traga em mente a referência de como quer o set.</li>
            </ol>
            <label className="terms-check">
              <input
                type="checkbox"
                checked={termsChecked}
                onChange={(event) => setTermsChecked(event.target.checked)}
              />
              <span>Li e concordo com os termos do agendamento.</span>
            </label>
            <button
              className="btn"
              type="button"
              disabled={!termsChecked}
              onClick={() => setTermsAccepted(true)}
            >
              Continuar para o agendamento
            </button>
          </div>
        </div>
      )}
      <form id="booking-form" className="booking-flow" onSubmit={onSubmit} inert={termsAccepted ? undefined : true}>
        <div className="booking-intro">
          <p className="eyebrow">Um horarinho pra você</p>
          <h1>
            Bora agendar o seu <em>set.</em>
          </h1>
          <p>
            Escolhe o serviço, o dia e o horário. O Pix reserva com o sinal. Depois do pagamento, envia
            o comprovante no WhatsApp da Gabi. Ela confirma o agendamento manualmente. O restante é
            pago no atendimento.
          </p>
        </div>

        <fieldset className="booking-step">
          <legend>Escolha o serviço</legend>
          <div className="service-picker">
            {SERVICES.map((group) => (
              <div key={group.group} style={{ display: "contents" }}>
                <p className="pick-group">{group.group}</p>
                {group.items.map((item) => (
                  <label className="pick-card" key={item.id}>
                    <input
                      type="radio"
                      name="service"
                      value={item.id}
                      checked={service === item.id}
                      onChange={() => {
                        setService(item.id);
                        if (item.id === "art") setWantArt(false);
                        if (item.id !== "art" && !SERVICES_WITH_ART.has(item.id)) {
                          setWantArt(false);
                          setLevel(null);
                        }
                        setResult("");
                      }}
                    />
                    <span className="pick-mark" aria-hidden="true" />
                    <span className="pick-copy">
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </span>
                    <span className="pick-price">
                      {isQuotedServiceName(studio.services, item.title)
                        ? "A combinar"
                        : "levels" in item && item.levels
                          ? "níveis"
                          : brl(item.price)}
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </div>

          {canAddArt ? (
            <div className="extra-list">
              <p className="pick-group">No mesmo horário</p>
              <label className="extra-check">
                <input
                  type="checkbox"
                  checked={wantArt}
                  onChange={(event) => {
                    const on = event.target.checked;
                    setWantArt(on);
                    if (!on) setLevel(null);
                    setResult("");
                  }}
                />
                <span className="pick-copy">
                  <strong>Nail art junto</strong>
                  <small>Desenho à mão livre no mesmo horário do alongamento.</small>
                </span>
              </label>
            </div>
          ) : null}

          <fieldset className="art-levels" id="art-levels" hidden={!(isArt || (canAddArt && wantArt))}>
            <legend>{isArt ? "Nível da nail art" : "Nível do desenho"}</legend>
            <div className="service-picker">
              {LEVELS.map((item) => (
                <label className="pick-card" key={item.id}>
                  <input
                    type="radio"
                    name="art-level"
                    value={item.id}
                    required={(isArt || wantArt) && !artQuote}
                    checked={level === item.id}
                    onChange={() => setLevel(item.id)}
                  />
                  <span className="pick-mark" aria-hidden="true" />
                  <span className="pick-copy">
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </span>
                  <span className="pick-price">{artQuote ? "A combinar" : isArt ? brl(item.price) : `+ ${brl(item.price)}`}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="extra-list">
            <p className="pick-group">Extras</p>
            {EXTRAS.map((item) =>
              "per" in item && item.per ? (
                <div className="extra-check" key={item.id}>
                  <label>
                    <input
                      type="checkbox"
                      name="extra"
                      value={item.id}
                      checked={extras[item.id].on}
                      onChange={(event) => setExtra(item.id, { on: event.target.checked })}
                    />
                    <span className="pick-copy">
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </span>
                  </label>
                  <span className="qty">
                    <button
                      type="button"
                      aria-label={
                        item.id === "remocao-aplicacao"
                          ? "Menos uma unha na remoção"
                          : "Menos uma unha na recolocação"
                      }
                      onClick={() => setExtra(item.id, { on: true, qty: clampQty(extras[item.id].qty - 1) })}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      value={extras[item.id].qty}
                      min={1}
                      max={10}
                      inputMode="numeric"
                      aria-label={
                        item.id === "remocao-aplicacao"
                          ? "Quantidade de unhas na remoção para aplicação"
                          : "Quantidade de unhas na recolocação"
                      }
                      onChange={(event) => {
                        const qty = clampQty(Number(event.target.value));
                        setExtra(item.id, { on: qty > 0 || extras[item.id].on, qty });
                      }}
                    />
                    <button
                      type="button"
                      aria-label={
                        item.id === "remocao-aplicacao"
                          ? "Mais uma unha na remoção"
                          : "Mais uma unha na recolocação"
                      }
                      onClick={() => setExtra(item.id, { on: true, qty: clampQty(extras[item.id].qty + 1) })}
                    >
                      +
                    </button>
                  </span>
                  <span className="pick-price">{extraPriceLabel(item.id)}</span>
                </div>
              ) : (
                <label className="extra-check" key={item.id}>
                  <input
                    id={item.id === "long" ? "long" : undefined}
                    type="checkbox"
                    name="extra"
                    value={item.id}
                    checked={extras[item.id].on}
                    onChange={(event) => setExtra(item.id, { on: event.target.checked })}
                  />
                  <span className="pick-copy">
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </span>
                  <span className="pick-price">{extraPriceLabel(item.id)}</span>
                </label>
              ),
            )}
          </div>

        </fieldset>

        <fieldset className="booking-step">
          <legend>Escolha o horário</legend>
          <div className="time-panel">
            <div className="calendar">
              <div className="cal-nav">
                <button type="button" aria-label="Mês anterior" disabled={prevDisabled} onClick={() => shiftMonth(-1)}>
                  ‹
                </button>
                <p>
                  {MONTHS[viewMonth]} {viewYear}
                </p>
                <button type="button" aria-label="Próximo mês" disabled={nextDisabled} onClick={() => shiftMonth(1)}>
                  ›
                </button>
              </div>
              <div className="cal-week" aria-hidden="true">
                {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>
              <div className="cal-days">
                {Array.from({ length: days.startPad }, (_, index) => (
                  <span className="cal-blank" key={`blank-${index}`} />
                ))}
                {Array.from({ length: days.count }, (_, index) => {
                  const day = index + 1;
                  const value = isoFrom(viewYear, viewMonth, day);
                  const disabled = new Date(viewYear, viewMonth, day) < today;
                  return (
                    <button
                      key={value}
                      type="button"
                      className={`cal-day${value === todayIso ? " is-today" : ""}${date === value ? " is-selected" : ""}`}
                      disabled={disabled}
                      aria-pressed={date === value}
                      aria-label={`${day} de ${MONTHS[viewMonth]} de ${viewYear}`}
                      onClick={() => {
                        setDate(value);
                        setResult("");
                        if (time && slotDisabled(time, value)) setTime("");
                      }}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="slots">
              <div className="slot-grid">
                {SLOTS.map((slot) => {
                  const disabled = slotDisabled(slot);
                  return (
                    <label className="slot" key={slot}>
                      <input
                        type="radio"
                        name="time"
                        value={slot}
                        required
                        disabled={disabled}
                        checked={time === slot}
                        onChange={() => setTime(slot)}
                      />
                      <span>{slot}</span>
                    </label>
                  );
                })}
              </div>
              <p className="tz-note">Horários no fuso de Recife (horário de Brasília).</p>
            </div>
          </div>
          <input id="date" name="date" type="hidden" value={date} readOnly />
        </fieldset>

        <fieldset className="booking-step">
          <legend>Seus dados</legend>
          <div className="details-grid">
            <div className="detail-stack">
              <label>
                <span>Nome</span>
                <input id="name" name="name" autoComplete="name" required placeholder="Seu nome completo" />
              </label>
              <label>
                <span>E-mail</span>
                <input id="email" name="email" type="email" autoComplete="email" placeholder="Opcional" />
              </label>
              <label>
                <span>WhatsApp</span>
                <input id="phone" name="phone" type="tel" autoComplete="tel" required placeholder="DDD + número" />
              </label>
            </div>
            <div className="note-box">
              <p>Conta a cor, o formato ou a referência, se quiser.</p>
              <label className="note-label" htmlFor="note">
                Observação
              </label>
              <textarea id="note" name="note" placeholder="Opcional" />
            </div>
          </div>
        </fieldset>

        <div className="booking-submit">
          <p className="booking-total" hidden={!priced}>
            {priced ? `Sinal ${brl(sinal)}` : ""}
          </p>
          <p className="booking-disclaimer">
            {priced?.quote
              ? `O valor fica a combinar com a Gabi na hora do agendamento. O Pix reserva com o sinal de ${brl(depositSetting)}.`
              : priced
                ? `O serviço fica ${brl(priced.total)}, uma estimativa. O restante, ${brl(calculateRemaining(priced.total, depositSetting))}, é pago no dia. O valor real é definido no atendimento.`
                : "Os valores do site são uma estimativa. O valor real é definido no atendimento. O Pix da próxima tela é só o sinal, no valor que a Gabi definiu."}{" "}
            A tela é uma simulação. Nenhum valor sai da conta.
          </p>
          <button className="btn" type="submit">
            Ir para o pagamento <ArrowOut />
          </button>
          <p id="booking-result" role="status" hidden={!result}>
            {result}
          </p>
        </div>
      </form>
    </div>
  );
}
