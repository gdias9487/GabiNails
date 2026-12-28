"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowOut, NailArtComplexMark, NailArtMark } from "@/components/site/marks";
import { appointmentHoldsTime, bookingDurationMinutes, publicDaySlots, publicHoursFor } from "@/lib/booking-calendar";
import { clearPixDraft, PIX_TTL_MS, readPixDraft, writePixDraft } from "@/lib/booking-draft";
import { createTxid } from "@/lib/pix-mock";
import { useAppData } from "@/hooks/use-app-data";
import { groupCatalogByCategory } from "@/lib/service-categories";
import { findServiceByName, isQuotedServiceName } from "@/lib/service-price";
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

const CATALOG = [
  { id: "aplicacao", title: "Aplicação em gel", detail: "Extensor tips, no tamanho que você quiser.", price: 170, fallbackGroup: "Gel", fallbackSort: 0 },
  { id: "banho", title: "Banho de gel", detail: "Brilho e resistência, no seu tamanho.", price: 125, fallbackGroup: "Gel", fallbackSort: 0 },
  { id: "esmaltacao", title: "Esmaltação em gel", detail: "Cor em gel, com acabamento duradouro.", price: 80, fallbackGroup: "Gel", fallbackSort: 0 },
  { id: "manutencao-gel", title: "Manutenção gel", detail: "O alongamento em dia.", price: 115, fallbackGroup: "Manutenção", fallbackSort: 1 },
  { id: "manutencao-banho", title: "Manutenção banho", detail: "O banho de gel renovado.", price: 105, fallbackGroup: "Manutenção", fallbackSort: 1 },
  { id: "art", title: "Nail art", detail: "Desenho à mão livre, do traço fino ao detalhe.", price: 0, quote: true, mark: "art", fallbackGroup: "Nail art", fallbackSort: 2 },
  { id: "art-complex", title: "Nail art complexa", detail: "Mais camadas, volume e desenho elaborado.", price: 0, quote: true, mark: "complex", fallbackGroup: "Nail art", fallbackSort: 2 },
] as const;

const EXTRAS = [
  { id: "remocao", title: "Remoção", detail: "Tirar o gel com cuidado.", price: 60 },
  { id: "remocao-aplicacao", title: "Remoção para nova aplicação", detail: "Valor fixo, para a aplicação nova.", price: 20 },
  { id: "recolocacao", title: "Recolocação de unha", detail: "R$ 10 por unha.", price: 10, per: true },
  { id: "long", title: "Unhas longas", detail: "Acrescenta no serviço escolhido.", price: 20, plus: true },
] as const;

const MAIN_IDS = CATALOG.map((item) => item.id);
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

  const [picked, setPicked] = useState<string[]>(
    requested && MAIN_IDS.includes(requested as (typeof MAIN_IDS)[number]) ? [requested] : [],
  );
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
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsChecked, setTermsChecked] = useState(false);

  function blankExtras() {
    const initial = Object.fromEntries(EXTRAS.map((item) => [item.id, { on: false, qty: 1 }])) as Record<
      ExtraId,
      { on: boolean; qty: number }
    >;
    if (requested && requested in initial) initial[requested as ExtraId] = { on: true, qty: 1 };
    return initial;
  }

  function writeField(name: string, value: string) {
    const form = document.getElementById("booking-form");
    if (!(form instanceof HTMLFormElement)) return;
    const field = form.elements.namedItem(name);
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.value = value;
  }

  useEffect(() => {
    const draft = readPixDraft();
    if (!draft) return;
    if (draft.paidAt) {
      clearPixDraft();
      setPicked(requested && MAIN_IDS.includes(requested as (typeof MAIN_IDS)[number]) ? [requested] : []);
      setExtras(blankExtras());
      setDate("");
      setTime("");
      setStep(1);
      setViewYear(today.getFullYear());
      setViewMonth(today.getMonth());
      for (const name of ["name", "email", "phone", "note"]) writeField(name, "");
      return;
    }
    const saved = (draft.services?.length ? draft.services : draft.service ? [draft.service] : []).filter((id) =>
      MAIN_IDS.includes(id as (typeof MAIN_IDS)[number]),
    );
    if (saved.length > 0) setPicked(saved);
    setExtras((current) => {
      const next = { ...current };
      for (const item of EXTRAS) {
        const savedExtra = draft.extras[item.id];
        if (savedExtra) next[item.id] = { on: savedExtra.on, qty: clampQty(savedExtra.qty) };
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
    writeField("name", draft.name);
    writeField("email", draft.email);
    writeField("phone", draft.phone);
    writeField("note", draft.note);
  }, []);

  const catalog = [...CATALOG];
  const serviceGroups = useMemo(
    () => groupCatalogByCategory(CATALOG, studio.categories, studio.services),
    [studio.categories, studio.services],
  );
  const chosenServices = picked
    .map((id) => catalog.find((item) => item.id === id))
    .filter((item): item is (typeof catalog)[number] => Boolean(item));
  const chosenExtras = EXTRAS.filter((item) => extras[item.id].on);

  function serviceAmount(item: (typeof catalog)[number]) {
    if ("quote" in item && item.quote) return { quote: true, amount: 0 };
    if (isQuotedServiceName(studio.services, item.title)) return { quote: true, amount: 0 };
    if (item.id === "art") {
      const saved = findServiceByName(studio.services, item.title);
      if (saved && saved.price > 0) return { quote: false, amount: saved.price };
    }
    return { quote: false, amount: item.price };
  }

  const priced = (() => {
    if (chosenServices.length === 0 && chosenExtras.length === 0) return null;
    const quote = chosenServices.some((item) => serviceAmount(item).quote);
    const extraTotal = chosenExtras.reduce((sum, item) => {
      const qty = "per" in item && item.per ? clampQty(extras[item.id].qty) : 1;
      return sum + item.price * qty;
    }, 0);
    const serviceTotal = chosenServices.reduce((sum, item) => sum + serviceAmount(item).amount, 0);
    return { total: quote ? 0 : serviceTotal + extraTotal, quote };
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

  function addService(id: string) {
    setPicked((current) => (current.includes(id) ? current : [...current, id]));
    setResult("");
  }

  function removeService(id: string) {
    setPicked((current) => current.filter((item) => item !== id));
    setResult("");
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

  function slotsFor(iso: string) {
    if (!iso) return [];
    const offered = publicDaySlots({
      date: iso,
      durationMinutes: bookingDurationMinutes(picked),
      slotIntervalMinutes: studio.settings.slotIntervalMinutes,
      hours: publicHoursFor(iso, studio.settings.schedule, studio.settings.lunchBreak),
      blocks: studio.blockedPeriods,
      busy: studio.appointments
        .filter((item) => appointmentHoldsTime(item.status))
        .map((item) => ({ startAt: item.startAt, endAt: item.endAt })),
    });
    if (iso !== todayIso) return offered;
    const now = new Date();
    const current = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    return offered.filter((time) => time > current);
  }

  function dayClosed(iso: string) {
    return slotsFor(iso).length === 0;
  }

  function showStep(next: 1 | 2 | 3) {
    setResult("");
    setStep(next);
    document.querySelector(".booking-intro")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function goToServices() {
    const form = document.getElementById("booking-form");
    if (form instanceof HTMLFormElement && !form.reportValidity()) return;
    showStep(2);
  }

  function goToSchedule() {
    if (!priced) {
      setResult("Adiciona um serviço ou um extra pra continuar.");
      document.querySelector("#services")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    showStep(3);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      goToServices();
      return;
    }
    if (step === 2) {
      goToSchedule();
      return;
    }
    if (!priced) {
      setResult("Adiciona um serviço ou um extra pra continuar.");
      setStep(2);
      return;
    }
    if (!date) {
      setResult("Escolhe um dia no calendário pra continuar.");
      document.querySelector(".time-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!time || !slotsFor(date).includes(time)) {
      setResult(time ? "Esse horário não está mais livre. Escolhe outro." : "Escolhe um horário pra continuar.");
      document.querySelector(".slots")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!event.currentTarget.reportValidity()) return;
    const data = new FormData(event.currentTarget);
    const label = chosenServices.map((item) => item.title).join(" + ");
    const lines = chosenExtras.map((item) => extraLine(item.id));
    const note = String(data.get("note") || "").trim();
    const email = String(data.get("email") || "").trim();
    writePixDraft({
      service: picked[0] ?? null,
      services: picked,
      level: null,
      extras,
      serviceLabel: label,
      levelLabel: "",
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

  const depositLabel = brl(depositSetting);

  useEffect(() => {
    if (!date || !time || slotsFor(date).includes(time)) return;
    setTime("");
    setResult("Esse horário não está mais livre. Escolhe outro.");
  }, [date, time, picked, studio.blockedPeriods, studio.appointments, studio.settings]);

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
              <li>Venha sem esmalte comum.</li>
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
          <p>O sinal reserva o horário. O restante você paga comigo no dia.</p>
          <ol className="booking-progress">
            {(
              [
                [1, "Dados"],
                [2, "Serviços"],
                [3, "Horário"],
              ] as const
            ).map(([id, label]) => (
              <li key={id} className={step === id ? "is-current" : step > id ? "is-done" : ""}>
                {step > id ? (
                  <button type="button" onClick={() => showStep(id)}>
                    {label}
                  </button>
                ) : (
                  label
                )}
              </li>
            ))}
            <li>Pagamento</li>
          </ol>
        </div>

        <fieldset className="booking-step" hidden={step !== 1}>
          <legend>Seus dados</legend>
          <div className="detail-stack">
            <label>
              <span>Nome</span>
              <input id="name" name="name" autoComplete="name" required={step === 1} placeholder="Seu nome completo" />
            </label>
            <label>
              <span>E-mail</span>
              <input id="email" name="email" type="email" autoComplete="email" placeholder="Opcional" />
            </label>
            <label>
              <span>WhatsApp</span>
              <input id="phone" name="phone" type="tel" autoComplete="tel" required={step === 1} placeholder="DDD + número" />
            </label>
          </div>
          <div className="booking-submit">
            <button className="btn" type="button" onClick={goToServices}>
              Escolher serviços <ArrowOut />
            </button>
            <p id="booking-result" role="status" hidden={!result}>
              {result}
            </p>
          </div>
        </fieldset>

        <fieldset className="booking-step" hidden={step !== 2}>
          <legend>Adicione os serviços</legend>
          <div className="extra-list" id="services">
            {serviceGroups.map((group) => (
              <div key={group.id} className="menu-group">
                <p className="pick-group">{group.name}</p>
                {group.items.map((item) => {
                  const added = picked.includes(item.id);
                  const amount = serviceAmount(item);
                  return (
                    <label className="extra-check" key={item.id}>
                      <input
                        type="checkbox"
                        name="service"
                        value={item.id}
                        checked={added}
                        onChange={(event) => (event.target.checked ? addService(item.id) : removeService(item.id))}
                      />
                      <span className="pick-copy">
                        <strong>
                          {"mark" in item && item.mark === "art" ? <NailArtMark /> : null}
                          {"mark" in item && item.mark === "complex" ? <NailArtComplexMark /> : null}
                          {item.title}
                        </strong>
                        <small>{item.detail}</small>
                      </span>
                      <span className="pick-price">{amount.quote ? "A combinar" : brl(amount.amount)}</span>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>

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
                      aria-label="Menos uma unha na recolocação"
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
                      aria-label="Quantidade de unhas na recolocação"
                      onChange={(event) => {
                        const qty = clampQty(Number(event.target.value));
                        setExtra(item.id, { on: qty > 0 || extras[item.id].on, qty });
                      }}
                    />
                    <button
                      type="button"
                      aria-label="Mais uma unha na recolocação"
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

          {priced ? (
            <div className="set-summary">
              <p>Seu set</p>
              <strong>
                {[...chosenServices.map((item) => item.title), ...chosenExtras.map((item) => item.title)].join(" + ")}
              </strong>
              <span>
                {priced.quote
                  ? "A combinar comigo. O sinal reserva o horário e é abatido no dia."
                  : `${brl(priced.total)}. O restante, ${brl(calculateRemaining(priced.total, depositSetting))}, você paga comigo no dia.`}
              </span>
            </div>
          ) : null}

          <div className="note-box">
            <p>Conta a cor, o formato ou a referência, se quiser.</p>
            <label className="note-label" htmlFor="note">
              Observação
            </label>
            <textarea id="note" name="note" placeholder="Opcional" />
          </div>

          <div className="booking-submit">
            <button className="btn" type="button" onClick={goToSchedule}>
              Escolher horário <ArrowOut />
            </button>
            <button className="text-link" type="button" onClick={() => showStep(1)}>
              Voltar
            </button>
            <p role="status" hidden={!result}>
              {result}
            </p>
          </div>
        </fieldset>

        <fieldset className="booking-step" hidden={step !== 3}>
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
                  const closed = dayClosed(value);
                  const disabled = new Date(viewYear, viewMonth, day) < today || closed;
                  return (
                    <button
                      key={value}
                      type="button"
                      className={`cal-day${value === todayIso ? " is-today" : ""}${date === value ? " is-selected" : ""}`}
                      disabled={disabled}
                      aria-pressed={date === value}
                      aria-label={`${day} de ${MONTHS[viewMonth]} de ${viewYear}${closed ? ", fechado" : ""}`}
                      onClick={() => {
                        setDate(value);
                        setResult("");
                        if (time && !slotsFor(value).includes(time)) setTime("");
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
                {(date ? slotsFor(date) : []).map((slot) => (
                  <label className="slot" key={slot}>
                    <input
                      type="radio"
                      name="time"
                      value={slot}
                      checked={time === slot}
                      onChange={() => setTime(slot)}
                    />
                    <span>{slot}</span>
                  </label>
                ))}
              </div>
              <p className="tz-note">
                {date && slotsFor(date).length === 0
                  ? "Esse dia está fechado. Escolhe outro."
                  : "Os horários seguem a agenda. Depois de um atendimento, o próximo começa quando ele termina. Fuso de Recife."}
              </p>
            </div>
          </div>
          <input id="date" name="date" type="hidden" value={date} readOnly />
        </fieldset>

        <div className="booking-submit" hidden={step !== 3}>
          {priced && !priced.quote ? (
            <p className="booking-disclaimer">
              {`${chosenServices.length > 1 ? "Os serviços ficam" : "O serviço fica"} ${brl(priced.total)}, uma estimativa. O restante, ${brl(calculateRemaining(priced.total, depositSetting))}, você paga comigo no dia.`}
            </p>
          ) : null}
          <button className="btn" type="submit">
            Ir para o pagamento <ArrowOut />
          </button>
          <button
            className="text-link"
            type="button"
            onClick={() => {
              showStep(2);
            }}
          >
            Voltar
          </button>
          <p role="status" hidden={!result}>
            {result}
          </p>
        </div>
      </form>
    </div>
  );
}
