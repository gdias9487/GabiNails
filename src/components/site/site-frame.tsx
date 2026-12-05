"use client";

import { useState, type ReactNode } from "react";
import { ArrowOut, Instagram } from "@/components/site/marks";

const NAV = [
  { href: "/#home", label: "Início" },
  { href: "/#services", label: "Serviços" },
  { href: "/#gallery", label: "Galeria" },
  { href: "/#about", label: "Sobre mim" },
];

export function SiteFrame({
  children,
  booking = false,
}: {
  children: ReactNode;
  booking?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const year = new Date().getFullYear();

  function close() {
    setOpen(false);
  }

  return (
    <div className="site">
      <a
        className="announcement"
        href="https://www.instagram.com/gabibarrosnails/"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Instagram da Gabi, @gabibarrosnails"
      >
        Instagram da Gabi
        <strong>
          <Instagram />
          gabibarrosnails
        </strong>
        <ArrowOut />
      </a>

      <header className="header wrap">
        <a className="logo" href={booking ? "/" : "#home"} aria-label="Gabi Barros Nails — Início">
          <i>gabi barros</i>
          <span>nails.</span>
        </a>

        <button
          className="menu-toggle"
          type="button"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          aria-controls="navigation"
          onClick={() => setOpen((value) => !value)}
        >
          ☰
        </button>

        <nav id="navigation" className={open ? "open" : undefined} aria-label="Menu principal">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} onClick={close}>
              {item.label}
            </a>
          ))}
          <a className="btn btn-small" href="/agendar" onClick={close}>
            Agendar <ArrowOut />
          </a>
        </nav>
      </header>

      <main id={booking ? undefined : "home"} className={booking ? "booking-page" : undefined}>
        {children}
      </main>

      <footer className="footer wrap">
        <a className="footer-logo" href={booking ? "/" : "#home"}>
          gabi barros nails.
        </a>
        <p>
          Unhas criativas e autênticas © <span>{year}</span>
        </p>
        <a href="https://www.instagram.com/gabibarrosnails/" target="_blank" rel="noopener noreferrer">
          Instagram <ArrowOut />
        </a>
        <a href="https://wa.me/5581982122921" target="_blank" rel="noopener noreferrer">
          WhatsApp <ArrowOut />
        </a>
        <a href={booking ? "/" : "#home"}>{booking ? "Voltar ao início ↑" : "Voltar ao topo ↑"}</a>
        <a href="https://maps.app.goo.gl/xHxXZkE8vMqjG4s26" target="_blank" rel="noopener noreferrer">
          Endereço: Rua José Veloso, 31, San Martin, Recife - PE, 50761-250.
        </a>
      </footer>
    </div>
  );
}
