"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowOut } from "@/components/site/marks";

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
      { id: "aplicacao", title: "Aplicação em gel", detail: "Comprimento e formato do seu jeito.", price: 170 },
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

const LEVELS = [
  { id: "delicada", title: "Nível 1 · delicada", detail: "Um detalhe ou um desenho simples.", price: 150 },
  { id: "elaborada", title: "Nível 2 · elaborada", detail: "Mais camadas, desenho e acabamento.", price: 220 },
  { id: "detalhada", title: "Nível 3 · detalhada", detail: "Arte minuciosa, pedrarias, pingentes ou adereços.", price: 300 },
] as const;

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
  const params = useSearchParams();
  const today = useMemo(() => startOfToday(), []);
  const maxMonth = useMemo(() => new Date(today.getFullYear(), today.getMonth() + 6, 1), [today]);
  const requested = ALIASES[params.get("servico") ?? ""] ?? params.get("servico");

  const [service, setService] = useState<string | null>(
    requested && MAIN_IDS.includes(requested as (typeof MAIN_IDS)[number]) ? requested : null,
  );
  const [level, setLevel] = useState<string | null>(null);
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

  const isArt = service === "art";
  const selectedService = SERVICES.flatMap((group) => [...group.items]).find((item) => item.id === service);
  const selectedLevel = LEVELS.find((item) => item.id === level);
  const chosenExtras = EXTRAS.filter((item) => extras[item.id].on);

  const priced = (() => {
    if (isArt && !selectedLevel) return null;
    if (!selectedService && chosenExtras.length === 0) return null;
    const base = selectedService ? (isArt ? (selectedLevel?.price ?? 0) : selectedService.price) : 0;
    const extraTotal = chosenExtras.reduce((sum, item) => {
      const qty = "per" in item && item.per ? clampQty(extras[item.id].qty) : 1;
      return sum + item.price * qty;
    }, 0);
    return { total: base + extraTotal };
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
        isArt ? "Escolhe o nível da nail art pra continuar." : "Escolhe um serviço ou um extra pra continuar.",
      );
      document
        .querySelector(isArt ? "#art-levels" : ".service-picker")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const data = new FormData(event.currentTarget);
    const label = selectedService?.title ?? "";
    const levelLabel = isArt ? selectedLevel?.title ?? "" : "";
    const lines = chosenExtras.map((item) => extraLine(item.id));
    const note = String(data.get("note") || "").trim();
    const email = String(data.get("email") || "").trim();
    const when = String(data.get("date")).split("-").reverse().join("/");
    const message = [
      "Oi, Gabi! Quero agendar um horário.",
      label ? `Serviço: ${label}` : "",
      levelLabel ? `Nível: ${levelLabel}` : "",
      ...lines,
      `Valor: ${brl(priced.total)}`,
      `Data: ${when}`,
      `Horário: ${data.get("time")}`,
      `Nome: ${data.get("name")}`,
      `WhatsApp: ${data.get("phone")}`,
      email ? `E-mail: ${email}` : "",
      note ? `Observação: ${note}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    setResult(
      `Pedido pronto para a Gabi.\n${[label, levelLabel, ...lines, brl(priced.total)].filter(Boolean).join("\n")}\n${when} às ${data.get("time")}\n${data.get("name")}\nO WhatsApp abre com essa mensagem. O horário só fica reservado depois que ela confirmar.`,
    );
    window.open(`https://wa.me/5581982122921?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  }

  return (
    <div className="wrap">
      <form id="booking-form" className="booking-flow" onSubmit={onSubmit}>
        <div className="booking-intro">
          <p className="eyebrow">Um horarinho pra você</p>
          <h1>
            Bora agendar o seu <em>set.</em>
          </h1>
          <p>
            Escolhe o serviço, o dia e o horário. A Gabi confirma pelo WhatsApp — o horário só fica marcado
            depois da resposta dela.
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
                        if (item.id !== "art") setLevel(null);
                        setResult("");
                      }}
                    />
                    <span className="pick-mark" aria-hidden="true" />
                    <span className="pick-copy">
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </span>
                    <span className="pick-price">{"levels" in item && item.levels ? "níveis" : brl(item.price)}</span>
                  </label>
                ))}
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

          <fieldset className="art-levels" id="art-levels" hidden={!isArt}>
            <legend>Nível da nail art</legend>
            <div className="service-picker">
              {LEVELS.map((item) => (
                <label className="pick-card" key={item.id}>
                  <input
                    type="radio"
                    name="art-level"
                    value={item.id}
                    required={isArt}
                    checked={level === item.id}
                    onChange={() => setLevel(item.id)}
                  />
                  <span className="pick-mark" aria-hidden="true" />
                  <span className="pick-copy">
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </span>
                  <span className="pick-price">{brl(item.price)}</span>
                </label>
              ))}
            </div>
          </fieldset>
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
            {priced ? `Total ${brl(priced.total)}` : ""}
          </p>
          <p className="booking-disclaimer">
            Ao enviar, o WhatsApp abre com o pedido. O horário só fica reservado depois que a Gabi confirmar.
          </p>
          <button className="btn" type="submit">
            Enviar pelo WhatsApp <ArrowOut />
          </button>
          <p id="booking-result" role="status" hidden={!result}>
            {result}
          </p>
        </div>
      </form>
    </div>
  );
}
