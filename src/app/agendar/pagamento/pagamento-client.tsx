"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { ArrowOut } from "@/components/site/marks";
import { confirmDepositPayment } from "@/lib/confirm-deposit";
import { readPixDraft, writePixDraft, PIX_TTL_MS, type PixDraft } from "@/lib/booking-draft";
import { buildMockPixPayload, createTxid } from "@/lib/pix-mock";

const WHATSAPP = "5581995303343";

function money(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function whenLabel(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

function remainingLabel(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function whatsappMessage(draft: PixDraft) {
  return [
    `Oi, Gabi! Aqui é ${draft.name}. Meu horário é ${whenLabel(draft.date)} às ${draft.time}.`,
    `WhatsApp: ${draft.phone}`,
    draft.email ? `E-mail: ${draft.email}` : "",
    draft.levelLabel ? (draft.service && draft.service !== "art" ? `Nail art junto: ${draft.levelLabel}` : draft.levelLabel) : "",
    draft.quote ? "O valor do serviço fica a combinar." : "",
    "Paguei o sinal. Vou enviar o comprovante nesta conversa.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function PagamentoClient() {
  const [draft, setDraft] = useState<PixDraft | null>(null);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setDraft(readPixDraft());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!draft || draft.paidAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [draft]);

  const payload = useMemo(
    () => (draft ? buildMockPixPayload(draft.deposit, draft.txid) : ""),
    [draft],
  );

  function save(next: PixDraft) {
    writePixDraft(next);
    setDraft(next);
  }

  async function approve() {
    if (!draft || draft.paidAt || now >= draft.expiresAt || saving) return;
    setSaving(true);
    setError("");
    const result = await confirmDepositPayment({
      service: draft.service,
      serviceLabel: draft.serviceLabel,
      levelLabel: draft.levelLabel,
      lines: draft.lines,
      total: draft.total,
      date: draft.date,
      time: draft.time,
      name: draft.name,
      phone: draft.phone,
      email: draft.email,
      note: draft.note,
      txid: draft.txid,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    save({ ...draft, paidAt: Date.now() });
  }

  function renew() {
    if (!draft) return;
    save({
      ...draft,
      txid: createTxid(),
      expiresAt: Date.now() + PIX_TTL_MS,
      paidAt: null,
    });
    setNow(Date.now());
    setCopied(false);
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (!ready) {
    return (
      <div className="wrap">
        <p className="pay-note">Carregando o pagamento…</p>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="wrap">
        <div className="booking-flow">
          <div className="booking-intro">
            <p className="eyebrow">Pagamento</p>
            <h1>
              Nenhum pedido <em>aberto.</em>
            </h1>
            <p>Escolhe o serviço e o horário primeiro. O Pix simulado aparece em seguida.</p>
          </div>
          <Link className="btn" href="/agendar">
            Voltar ao agendamento <ArrowOut />
          </Link>
        </div>
      </div>
    );
  }

  const expired = !draft.paidAt && now >= draft.expiresAt;
  const left = draft.expiresAt - now;

  return (
    <div className="wrap">
      <div className="booking-flow pay-flow">
        <div className="booking-intro">
          <p className="eyebrow">Simulação de Pix</p>
          <h1>
            {draft.paidAt ? (
              <>
                Sinal <em>simulado.</em>
              </>
            ) : (
              <>
                Paga o sinal com <em>Pix.</em>
              </>
            )}
          </h1>
          <p>
            {draft.paidAt
              ? `O horário ficou reservado no nome de ${draft.name}. Envia o comprovante no WhatsApp da Gabi. Ela confirma o agendamento depois de receber.`
              : "O Pix é só o sinal para reservar. O restante fica para o dia do atendimento. Este QR é de mentira: escanear não cobra ninguém. Depois do pagamento, envia o comprovante no WhatsApp da Gabi. Ela confirma o horário manualmente."}
          </p>
        </div>

        <div className="pay-grid">
          <dl className="pay-summary">
            {draft.serviceLabel ? (
              <div className="pay-row">
                <dt>Serviço</dt>
                <dd>{draft.serviceLabel}</dd>
              </div>
            ) : null}
            {draft.levelLabel ? (
              <div className="pay-row">
                <dt>{draft.service && draft.service !== "art" ? "Nail art" : "Nível"}</dt>
                <dd>{draft.levelLabel}</dd>
              </div>
            ) : null}
            {draft.lines.map((line) => (
              <div className="pay-row" key={line}>
                <dt>Extra</dt>
                <dd>{line}</dd>
              </div>
            ))}
            <div className="pay-row">
              <dt>Data</dt>
              <dd>
                {whenLabel(draft.date)} às {draft.time}
              </dd>
            </div>
            <div className="pay-row">
              <dt>Nome</dt>
              <dd>{draft.name}</dd>
            </div>
            <div className="pay-row">
              <dt>Total</dt>
              <dd>{draft.quote ? "A combinar" : money(draft.total)}</dd>
            </div>
            <div className="pay-row">
              <dt>Sinal</dt>
              <dd>{money(draft.deposit)}</dd>
            </div>
            <div className="pay-row">
              <dt>No dia</dt>
              <dd>{draft.quote ? "A combinar" : money(Math.max(0, draft.total - draft.deposit))}</dd>
            </div>
          </dl>

          <div className="pay-card">
            {draft.paidAt ? (
              <>
                <p className="pay-timer">Aprovado na simulação</p>
                <p className="booking-total">{money(draft.deposit)}</p>
                <p className="pay-note">
                  Envia o comprovante no WhatsApp da Gabi, com o seu nome. Ela confirma o horário
                  depois de receber.{" "}
                  {draft.quote
                    ? "O valor do serviço fica a combinar com a Gabi."
                    : `O restante, ${money(Math.max(0, draft.total - draft.deposit))}, fica para o dia.`}
                </p>
                <div className="pay-actions">
                  <a
                    className="btn"
                    href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(whatsappMessage(draft))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Enviar comprovante no WhatsApp <ArrowOut />
                  </a>
                  <Link className="btn btn-line" href="/">
                    Voltar ao início
                  </Link>
                </div>
              </>
            ) : expired ? (
              <>
                <p className="pay-timer">Código expirado</p>
                <p className="pay-note">O Pix simulado vale 15 minutos. Gera outro código para continuar.</p>
                <button className="btn" type="button" onClick={renew}>
                  Gerar outro código
                </button>
              </>
            ) : (
              <>
                <p className="pay-timer" aria-live="polite">
                  Expira em {remainingLabel(left)}
                </p>
                <QRCodeSVG
                  value={payload}
                  size={196}
                  bgColor="#F8E5D7"
                  fgColor="#530F0E"
                  marginSize={2}
                  title="QR Code Pix simulado"
                />
                <p className="pay-note">Sinal</p>
                <p className="booking-total">{money(draft.deposit)}</p>
                <label className="pay-copy">
                  <span>Pix copia e cola</span>
                  <textarea className="pay-code" readOnly value={payload} rows={4} />
                </label>
                <div className="pay-actions">
                  <button className="btn btn-line" type="button" onClick={copyCode}>
                    {copied ? "Código copiado" : "Copiar código"}
                  </button>
                  <button className="btn" type="button" onClick={approve} disabled={saving}>
                    {saving ? "Confirmando o sinal…" : "Simular pagamento aprovado"}
                  </button>
                </div>
                {error ? (
                  <p className="pay-note" role="alert">
                    {error}
                  </p>
                ) : null}
              </>
            )}
          </div>
        </div>

        {!draft.paidAt ? (
          <Link className="text-link" href="/agendar">
            Voltar e editar o pedido
          </Link>
        ) : null}
      </div>
    </div>
  );
}
